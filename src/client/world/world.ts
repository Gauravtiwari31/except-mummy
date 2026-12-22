import type {
	Ping,
	PingFace,
	ShiftLog,
	Verdict,
	Vip,
	WorldEvent,
	WorldInput,
	WorldView,
} from "../../shared/contract.ts";
import { createRandom, type Random } from "./random.ts";
import type {
	Actor,
	ActorState,
	Door,
	DoorPhase,
	GameWorld,
	GameWorldOptions,
	Scene,
} from "./scene.ts";
import { TUNING as T, WORK_PACE } from "./tuning.ts";
import { guess, matchedWords } from "./words.ts";

type Flick = NonNullable<WorldInput["flick"]>;

export const createWorld = (options: GameWorldOptions): GameWorld => new ShiftWorld(options);

/** Only what the bouncer may see. Whether it is junk never leaves this file. */
const faceOf = ({ id, app, icon, kind, from, text }: Ping): PingFace => ({
	id,
	app,
	icon,
	kind,
	from,
	text,
});

const enter = (actor: Actor, state: ActorState): void => {
	actor.state = state;
	actor.t = 0;
};

const isBothering = ({ state }: Actor): boolean => state === "intruding" || state === "tugging";
const isUnsure = (p: number): boolean => p >= T.verdict.unsureFrom && p <= T.verdict.unsureTo;

export function formatClock(minutesAfterMidnight: number): string {
	const total = Math.floor(minutesAfterMidnight + 1e-6) % (24 * 60);
	const hour = Math.floor(total / 60);
	const minute = String(total % 60).padStart(2, "0");
	return `${hour % 12 || 12}:${minute} ${hour < 12 ? "AM" : "PM"}`;
}

class ShiftWorld implements GameWorld {
	readonly log: ShiftLog = {
		letIn: [],
		keptOut: [],
		missedVips: [],
		scrollMinutes: 0,
		timesTrapped: 0,
		callsTaken: 0,
		interruptionMinutes: 0,
		looksUp: 0,
		decisions: [],
	};
	readonly scene: Scene;

	private readonly options: GameWorldOptions;
	private readonly random: Random;
	private readonly waves: number;
	/** How likely each ping is to get in, by the id of the ping it is judged as. */
	private readonly verdicts = new Map<string, number>();
	/** Those of them that no AI had a say in. */
	private readonly guesses = new Set<string>();
	/** Goes up with every rule, so a late answer about an old rule is ignored. */
	private ruleNumber = 0;
	private rule: string;
	private queue: Actor[] = [];
	/** Junk of the last wave, which keeps coming back as reminders. */
	private nags: Ping[] = [];
	private nagged = 0;
	private events: WorldEvent[] = [];
	/** People you turned away, and how long until they call. */
	private missed: { vip: Vip; seconds: number }[] = [];
	/** Nobody calls twice in one wave. */
	private readonly called = new Set<Vip>();
	private pace = 1;
	private unspent = 0;
	private work = 0;
	private flow = 1;
	private focusing = false;
	/** Seconds since the player last looked at the work. */
	private lookingUp = 0;
	private oyes: number = T.oyes;
	private wave: number;
	private rest = 0;
	/** The last answer never came, so the next one gets much less time. */
	private silent = false;
	/** Seconds in which nobody may bother you, just after The Scroll. */
	private peace = 0;
	private shouted = false;
	private flicks: Flick[] = [];

	constructor(options: GameWorldOptions) {
		this.options = options;
		this.random = createRandom(options.seed);
		this.waves = options.waves ?? T.waves;
		this.wave = (options.firstWave ?? 1) - 1;
		this.rule = options.rule;
		this.scene = {
			time: 0,
			actors: [],
			door: {
				phase: "empty",
				t: 0,
				actor: null,
				letIn: null,
				flipped: false,
				matched: [],
				sure: null,
			},
			trap: null,
			call: null,
			chai: 0,
			sinceShout: 99,
			elapsed: 0,
			minutes: options.shift.minutes,
			clockStopped: true,
			lesson: options.shift.id === "hostel" && this.wave === 0,
			phase: "idle",
		};
	}

	get view(): WorldView {
		const { scene } = this;
		return {
			clock: formatClock(this.options.shift.startsAt + scene.elapsed),
			minutesLeft: this.minutesLeft(),
			work: Math.min(1, this.work),
			flow: this.flow,
			focusing: this.focusing,
			wave: this.wave,
			waves: this.waves,
			waiting: this.queue.length + (scene.door.actor?.state === "door" ? 1 : 0),
			oyes: this.oyes,
			trapped: scene.trap !== null,
			rule: this.rule,
		};
	}

	startWave(pings: Ping[]): void {
		const { scene } = this;
		if (scene.phase === "over") return;
		if (this.wave > 0) scene.minutes += this.options.minutesPerWave ?? 0;
		this.wave += 1;
		scene.phase = "wave";
		this.rest = 0;
		this.called.clear();
		this.queue = pings.map((ping, index) => this.arrive(ping, index * T.street.arriveEvery));
		scene.actors.push(...this.queue);
		this.nags = this.wave >= this.waves ? pings.filter((ping) => ping.truth !== "vip") : [];
		this.askAbout(pings);
	}

	setRule(rule: string): void {
		if (rule === this.rule) return;
		this.rule = rule;
		this.ruleNumber += 1;
		if (this.scene.phase !== "wave") return;
		const { door } = this.scene;
		const outside = this.queue.map((actor) => actor.judgedAs);
		const stamped = door.phase === "stamped" || door.phase === "acting";
		if (door.actor && !stamped) {
			outside.unshift(door.actor.judgedAs);
			if (door.phase === "stepping") door.matched = matchedWords(rule, door.actor.ping);
			else if (door.phase !== "waiting") this.goTo(door, "waiting");
		}
		this.askAbout([...new Set([...outside, ...this.nags])]);
	}

	setPace(pace: number): void {
		this.pace = Math.min(1, Math.max(0, pace));
	}

	update(dt: number, input: WorldInput): void {
		if (input.oye) this.shouted = true;
		if (input.flick) this.flicks.push(input.flick);
		// A laptop waking from sleep must not play out the whole evening at once.
		this.unspent += Math.min(0.25, Math.max(0, dt || 0));
		while (this.unspent >= T.step - 1e-9) {
			this.unspent -= T.step;
			this.step(T.step * this.pace, input);
			this.shouted = false;
			this.flicks = [];
		}
	}

	takeEvents(): WorldEvent[] {
		const { events } = this;
		this.events = [];
		return events;
	}

	/* ---------- One step ---------- */

	private step(dt: number, input: WorldInput): void {
		const { scene } = this;
		scene.time += dt;
		scene.sinceShout += dt;
		scene.clockStopped = true;
		this.focusing = false;
		if (scene.trap) {
			this.stepTrap(dt, input.puttingDown);
			return;
		}
		this.peace = Math.max(0, this.peace - dt);
		this.moveActors(dt);
		if (scene.phase !== "wave" || scene.trap) return;

		if (this.shouted) this.shout();
		for (const flick of this.flicks) this.flickOut(flick);
		if (this.peace === 0) this.stepDoor(dt);
		this.stepCall(dt);

		// Work counts from the first second. The clock waits until one visitor has been dealt with.
		this.stepWork(dt, input.focus);
		if (scene.lesson) return;
		scene.clockStopped = scene.door.phase === "waiting" && !scene.call;
		if (scene.call) this.passTime((dt * T.call.minutes) / T.call.lasts);
		else if (!scene.clockStopped) this.passTime(dt * T.clock.minutesPerSecond);
		this.checkWave(dt);
	}

	private stepWork(dt: number, wantsFocus: boolean): void {
		const { scene } = this;
		scene.chai = Math.max(0, scene.chai - dt);
		const tugged = scene.actors.some(({ state }) => state === "tugging");
		this.focusing = wantsFocus && !tugged && !scene.call;
		if (wantsFocus) this.lookingUp = 0;
		else {
			if (this.lookingUp === 0 && !scene.lesson) this.log.looksUp = (this.log.looksUp ?? 0) + 1;
			this.lookingUp += dt;
		}

		const { max, rise, fall, glance, glanceFall } = T.flow;
		const fallRate = this.lookingUp < glance ? glanceFall : 1;
		if (scene.chai > 0) this.flow = max;
		else if (scene.call || scene.actors.some(isBothering)) this.flow = 1;
		else if (this.focusing) this.flow = Math.min(max, this.flow + ((max - 1) / rise) * dt);
		else this.flow = Math.max(1, this.flow - ((max - 1) / fall) * fallRate * dt);

		if (this.focusing)
			this.addWork(T.work.perSecond * WORK_PACE[this.options.shift.id] * this.flow * dt);
	}

	private addWork(amount: number): void {
		if (this.scene.phase === "over") return;
		this.work += amount;
		if (this.work < 1 - 1e-9) return;
		this.work = 1;
		this.scene.phase = "over";
		this.events.push({ type: "finished", minutesLeft: this.minutesLeft() });
	}

	private passTime(minutes: number): void {
		const { scene } = this;
		if (scene.phase === "over") return;
		scene.elapsed = Math.min(scene.minutes, scene.elapsed + minutes);
		if (scene.elapsed < scene.minutes) return;
		scene.phase = "over";
		scene.trap = null;
		this.events.push({ type: "deadline", work: this.work });
	}

	private exactMinutesLeft(): number {
		return Math.max(0, this.scene.minutes - this.scene.elapsed);
	}

	/** Whole minutes, rounded the same way everywhere. */
	private minutesLeft(): number {
		return Math.ceil(this.exactMinutesLeft() - 1e-6);
	}

	/** A wave ends once nobody is outside and nobody is bothering you. The last one never does. */
	private checkWave(dt: number): void {
		const { scene } = this;
		if (scene.phase !== "wave" || this.wave >= this.waves) return;
		const street = this.queue.length > 0 || scene.door.actor !== null;
		if (!street) for (const each of this.missed) each.seconds = 0;
		const busy =
			street ||
			this.missed.length > 0 ||
			scene.call !== null ||
			scene.actors.some(
				(actor) => isBothering(actor) || actor.state === "entering" || actor.state === "visiting",
			);
		this.rest = busy ? 0 : this.rest + dt;
		if (this.rest < T.waveRest) return;
		scene.phase = "idle";
		this.events.push({ type: "wave-over", wave: this.wave });
	}

	/* ---------- The door ---------- */

	private arrive(ping: Ping, delay: number, judgedAs = ping): Actor {
		return {
			ping,
			judgedAs,
			quirk: this.random.next(),
			state: "queue",
			place: "street",
			x: T.street.spawnX,
			y: T.street.floor + this.random.between(-6, 10),
			vx: 0,
			vy: 0,
			angle: 0,
			spin: 0,
			t: 0,
			walked: this.random.between(0, 60),
			moving: false,
			delay: delay === 0 ? 0 : delay + this.random.between(-0.5, 0.5),
		};
	}

	private askAbout(pings: Ping[]): void {
		const { rule, ruleNumber } = this;
		for (const ping of pings) this.verdicts.delete(ping.id);
		if (pings.length === 0) return;
		if (rule.trim() === "") {
			// No rule, no bouncer. Nobody needs an AI for that.
			for (const ping of pings) {
				this.verdicts.set(ping.id, 1);
				this.guesses.add(ping.id);
			}
			return;
		}
		const store = (answers: Map<string, Verdict>): void => {
			this.silent = false;
			if (ruleNumber !== this.ruleNumber) return;
			for (const ping of pings) {
				const answer = answers.get(ping.id);
				const usable = answer !== undefined && Number.isFinite(answer.p);
				this.verdicts.set(ping.id, usable ? Math.min(1, Math.max(0, answer.p)) : guess(rule, ping));
				if (usable && !answer.guess) this.guesses.delete(ping.id);
				else this.guesses.add(ping.id);
			}
		};
		this.options.ask(rule, pings.map(faceOf)).then(
			(verdicts) => store(new Map(verdicts.map((verdict) => [verdict.id, verdict]))),
			() => store(new Map()),
		);
	}

	private verdictOn(actor: Actor): number | undefined {
		return this.verdicts.get(actor.judgedAs.id);
	}

	private goTo(door: Door, phase: DoorPhase): void {
		door.phase = phase;
		door.t = 0;
		if (phase !== "waiting" && phase !== "reading") return;
		door.letIn = null;
		door.flipped = false;
		door.matched = door.actor ? matchedWords(this.rule, door.actor.ping) : [];
	}

	private stepDoor(dt: number): void {
		const { door } = this.scene;
		door.t += dt;
		const { actor } = door;
		if (!actor) {
			this.callNext(door);
			return;
		}
		switch (door.phase) {
			case "stepping":
				if (actor.moving) return;
				this.goTo(door, this.verdictOn(actor) === undefined ? "waiting" : "reading");
				this.events.push({ type: "at-door", ping: actor.ping });
				return;
			case "waiting":
				if (this.verdictOn(actor) === undefined) {
					if (door.t < (this.silent ? T.door.impatience : T.door.patience)) return;
					this.giveUpWaiting();
				}
				this.goTo(door, "reading");
				return;
			case "reading":
				if (door.t < T.door.read) return;
				if (isUnsure(this.verdictOn(actor) ?? 0)) this.goTo(door, "unsure");
				else this.stamp(door, actor);
				return;
			case "unsure":
				if (door.t >= T.door.unsure) this.stamp(door, actor);
				return;
			case "stamped":
				if (door.t >= (door.flipped ? T.door.stampAgain : T.door.stamp)) this.goTo(door, "acting");
				return;
			case "acting":
				if (actor.state === "door" && door.t >= T.door.lands) this.settle(door, actor);
				if (door.t < T.door.act) return;
				door.actor = null;
				this.goTo(door, "empty");
				return;
			default:
				return;
		}
	}

	/** The answer is too late. Everybody still outside is judged by keywords, so nobody waits twice. */
	private giveUpWaiting(): void {
		this.silent = true;
		this.ruleNumber += 1;
		for (const { judgedAs, state } of this.scene.actors) {
			if (state !== "queue" && state !== "door") continue;
			if (this.verdicts.has(judgedAs.id)) continue;
			this.verdicts.set(judgedAs.id, guess(this.rule, judgedAs));
			this.guesses.add(judgedAs.id);
		}
	}

	private callNext(door: Door): void {
		if (this.nags.length > 0 && this.queue.length < 3) this.nag();
		const next = this.queue[0];
		if (!next || next.delay > 0) return;
		this.queue.shift();
		enter(next, "door");
		next.moving = true;
		door.actor = next;
		door.letIn = null;
		door.flipped = false;
		door.matched = matchedWords(this.rule, next.ping);
		this.goTo(door, "stepping");
	}

	/** The last wave never runs dry: its junk comes back with the same verdict. */
	private nag(): void {
		const original = this.nags[this.nagged % this.nags.length];
		if (!original) return;
		this.nagged += 1;
		const ping = {
			...original,
			id: `${original.id}-again-${this.nagged}`,
			text: `Reminder: ${original.text}`,
		};
		const wait = Math.max(0, this.queue.at(-1)?.delay ?? 0) + T.street.arriveEvery;
		const actor = this.arrive(ping, wait, original);
		this.queue.push(actor);
		this.scene.actors.push(actor);
	}

	private stamp(door: Door, actor: Actor): void {
		const p = this.verdictOn(actor) ?? 0;
		door.letIn = p >= T.verdict.letIn !== door.flipped;
		door.sure = this.guesses.has(actor.judgedAs.id) ? null : Math.max(p, 1 - p);
		this.goTo(door, "stamped");
		this.events.push({
			type: "decided",
			ping: actor.ping,
			letIn: door.letIn,
			p,
			unsure: isUnsure(p),
			matched: door.matched,
			flipped: door.flipped,
		});
	}

	/** "Oye!" turns the stamp round, as long as nobody has been kicked yet. */
	private shout(): void {
		const { door } = this.scene;
		const inTime = door.phase === "stamped" || door.phase === "acting";
		if (!inTime || door.flipped || door.actor?.state !== "door" || this.oyes <= 0) return;
		this.oyes -= 1;
		this.scene.sinceShout = 0;
		door.flipped = true;
		this.stamp(door, door.actor);
	}

	/** The kick lands, or the way is clear. */
	private settle(door: Door, actor: Actor): void {
		const { ping } = actor;
		const isReminder = actor.judgedAs !== ping;
		const letIn = door.letIn === true;
		this.scene.lesson = false;
		if (!isReminder) {
			this.log.decisions?.push({
				ping,
				p: this.verdictOn(actor) ?? 0,
				letIn,
				flipped: door.flipped,
				...(door.sure === null && { guess: true }),
			});
		}
		if (letIn) {
			if (!isReminder) this.log.letIn.push(ping);
			enter(actor, "entering");
			return;
		}
		if (!isReminder) this.log.keptOut.push(ping);
		this.launch(actor, "kicked", -1, -0.62, 940);
		if (ping.truth !== "vip") return;
		this.log.missedVips.push(ping);
		this.events.push({ type: "vip-missed", ping });
		const vip = this.vipOf(ping);
		if (!vip || this.called.has(vip)) return;
		this.called.add(vip);
		this.missed.push({ vip, seconds: T.call.after });
	}

	private vipOf(ping: Ping): Vip | undefined {
		const { vips } = this.options.shift;
		return vips.find((vip) => vip.id === ping.vip) ?? vips[0];
	}

	/* ---------- Calls from people you turned away ---------- */

	private stepCall(dt: number): void {
		const { scene } = this;
		if (scene.call) {
			scene.call.t += dt;
			if (scene.call.t >= T.call.lasts) scene.call = null;
			return;
		}
		for (const each of this.missed) each.seconds -= dt;
		const due = this.missed.find((each) => each.seconds <= 0);
		if (!due) return;
		this.missed.splice(this.missed.indexOf(due), 1);
		scene.call = { vip: due.vip, t: 0 };
		scene.chai = 0;
		this.log.callsTaken += 1;
		this.events.push({ type: "call", vip: due.vip });
	}

	/* ---------- The Scroll ---------- */

	private openTrap(ping: Ping): void {
		const { scene } = this;
		this.log.timesTrapped += 1;
		const times = this.log.timesTrapped;
		for (const actor of scene.actors) if (isBothering(actor)) enter(actor, "gone");
		scene.chai = 0;
		this.flow = 1;
		const { dodges } = T.scroll;
		scene.trap = {
			ping,
			times,
			t: 0,
			minutes: 0,
			hold: 0,
			dodgesLeft: dodges[Math.min(times, dodges.length) - 1] ?? 1,
			// Whatever was held down when it opened doesn't count.
			mustRelease: true,
			spot: { x: 0.5, y: 0.74 },
		};
		this.events.push({ type: "trapped", ping, times });
	}

	private stepTrap(dt: number, puttingDown: boolean): void {
		const { trap } = this.scene;
		if (!trap) return;
		trap.t += dt;
		const minutes = Math.min(T.scroll.minutesPerSecond * dt, this.exactMinutesLeft());
		trap.minutes += minutes;
		this.log.scrollMinutes += minutes;

		if (!puttingDown) {
			trap.mustRelease = false;
			trap.hold = Math.max(0, trap.hold - dt * 2);
		} else if (!trap.mustRelease) {
			trap.hold += dt / T.scroll.hold;
			if (trap.dodgesLeft > 0 && trap.hold >= T.scroll.dodgeAt) this.dodge();
		}
		if (trap.hold >= 1) {
			this.scene.trap = null;
			this.peace = T.scroll.peace;
			this.events.push({ type: "escaped", minutesLost: Math.max(1, Math.round(trap.minutes)) });
		}
		this.passTime(minutes);
	}

	private dodge(): void {
		const { trap } = this.scene;
		if (!trap) return;
		trap.dodgesLeft -= 1;
		trap.hold = 0;
		trap.mustRelease = true;
		// Jump to the other side, so that it is never just a nudge.
		const { x, y } = trap.spot;
		trap.spot = {
			x: x > 0.5 ? this.random.between(0.16, 0.4) : this.random.between(0.6, 0.84),
			y: y > 0.5 ? this.random.between(0.24, 0.46) : this.random.between(0.6, 0.82),
		};
	}

	/* ---------- Walking, flying and being thrown ---------- */

	private flickOut({ id, dx, dy }: Flick): void {
		const actor = this.scene.actors.find((each) => each.ping.id === id && isBothering(each));
		if (!actor) return;
		const length = Math.hypot(dx, dy);
		const [x, y] = length > 0.001 ? [dx / length, dy / length] : [-0.85, -0.5];
		// A tap is enough. A real swipe throws further, and always a little upwards.
		this.launch(actor, "flicked", x, Math.min(y, -0.3), 850 + Math.min(length, 1) * 350);
		this.events.push({ type: "flicked", ping: actor.ping });
	}

	private launch(
		actor: Actor,
		state: "kicked" | "flicked",
		x: number,
		y: number,
		speed: number,
	): void {
		enter(actor, state);
		actor.vx = x * speed;
		actor.vy = y * speed;
		actor.spin = (x < 0 ? -1 : 1) * this.random.between(9, 15);
		actor.moving = false;
	}

	private moveActors(dt: number): void {
		const { scene } = this;
		let place = 0;
		let ahead = 0;
		for (const actor of scene.actors) {
			actor.t += dt;
			switch (actor.state) {
				case "queue":
					actor.delay -= dt;
					place += 1;
					if (actor.delay <= 0)
						this.walk(actor, T.street.doorX - T.street.gap * place, T.speed.queue, dt);
					break;
				case "door": {
					const far = T.street.doorX - actor.x > T.street.gap + 1;
					this.walk(actor, T.street.doorX, far ? T.speed.hurry : T.speed.stepUp, dt);
					break;
				}
				case "entering":
					if (this.walk(actor, T.street.exitX, T.speed.goIn, dt)) this.comeIn(actor);
					break;
				case "intruding": {
					const target = T.room.deskX - T.room.gap * ahead;
					ahead += 1;
					if (this.peace > 0) break;
					const speed = (T.room.deskX - T.room.enterX) / T.intruder.walk;
					if (this.walk(actor, target, speed, dt)) enter(actor, "tugging");
					break;
				}
				case "tugging":
					ahead += 1;
					if (actor.t >= T.intruder.tug && scene.phase === "wave" && !scene.trap)
						this.openTrap(actor.ping);
					break;
				case "visiting":
					if (this.walk(actor, T.room.deskX - 6, T.speed.vip, dt)) this.deliver(actor);
					break;
				case "leaving":
					if (actor.t > T.vip.stay && this.walk(actor, T.room.enterX - 70, T.speed.vip, dt))
						enter(actor, "gone");
					break;
				case "kicked":
				case "flicked":
					this.fly(actor, dt);
					break;
				default:
					break;
			}
		}
		scene.actors = scene.actors.filter((actor) => actor.state !== "gone");
	}

	/** Returns true once it has arrived. */
	private walk(actor: Actor, target: number, speed: number, dt: number): boolean {
		const left = target - actor.x;
		const reach = speed * dt;
		actor.moving = Math.abs(left) > reach;
		const travelled = actor.moving ? Math.sign(left) * reach : left;
		actor.x += travelled;
		actor.walked += Math.abs(travelled);
		return !actor.moving;
	}

	private comeIn(actor: Actor): void {
		actor.place = "room";
		actor.x = T.room.enterX;
		actor.y = T.room.floor + this.random.between(-4, 10);
		if (actor.ping.truth === "vip") {
			enter(actor, "visiting");
			return;
		}
		enter(actor, "intruding");
		if (this.scene.phase !== "wave") return;
		this.events.push({ type: "intruder", ping: actor.ping });
		this.log.interruptionMinutes = (this.log.interruptionMinutes ?? 0) + T.intruder.minutes;
		this.passTime(T.intruder.minutes);
	}

	private deliver(actor: Actor): void {
		enter(actor, "leaving");
		if (this.scene.phase === "over") return;
		const boost = this.vipOf(actor.ping)?.boost ?? "chai";
		if (boost === "chai") this.scene.chai = T.vip.chaiSeconds;
		if (boost === "time") this.scene.minutes += T.vip.minutes;
		this.events.push({ type: "vip-in", ping: actor.ping });
		if (boost === "work") this.addWork(T.vip.work);
	}

	private fly(actor: Actor, dt: number): void {
		const floor = actor.place === "street" ? T.street.floor : T.room.floor;
		actor.vy += 1700 * dt;
		actor.x += actor.vx * dt;
		actor.y += actor.vy * dt;
		actor.angle += actor.spin * dt;
		if (actor.y > floor && actor.vy > 0) {
			actor.y = floor;
			actor.vy *= -0.4;
			actor.vx *= 0.7;
			actor.spin *= 0.6;
		}
		if (actor.t > 1.6) enter(actor, "gone");
	}
}
