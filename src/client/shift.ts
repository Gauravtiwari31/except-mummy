import { backupWave, describePing } from "../shared/content/index.ts";
import type {
	Api,
	Decision,
	JudgeShift,
	Ping,
	Screens,
	Setup,
	Shift,
	ShiftResult,
	WaveReply,
	WorldEvent,
	WorldInput,
} from "../shared/contract.ts";
import type { Stage } from "./draw/stage.ts";
import { Hints } from "./hints.ts";
import type { Controls } from "./input.ts";
import type { Scroll } from "./scroll/scroll.ts";
import { holdSound, hum, muffle, play, setMusic, startMusic, step, stopMusic } from "./sound.ts";
import { mixWave } from "./world/mix.ts";
import type { GameWorld } from "./world/scene.ts";
import { TUNING } from "./world/tuning.ts";
import { createWorld } from "./world/world.ts";

/** Everything a shift needs from the rest of the page. */
export interface Kit {
	stage: Stage;
	scroll: Scroll;
	controls: Controls;
	screens: Screens;
	api: Api;
	judge: JudgeShift;
}

export interface Start {
	shift: Shift;
	setup: Setup;
	rule: string;
	seed: number;
	/** For test links. */
	firstWave?: number;
}

type Mode = "playing" | "slate" | "algorithm" | "cost" | "ending";

/** Ask for the next wave when this many of the current one have been judged. */
const ASK_AFTER = 2;
/** The longest the Algorithm may think, in milliseconds, before written bait steps in. */
const LONGEST_WAIT = 6000;
/** How warm the work has to be for the next gear. */
const GEARS = [0.33, 0.66, 0.999];
const CURTAIN_SECONDS = 2.8;
const IDLE: WorldInput = { focus: false, oye: false, flick: null, puttingDown: false };

/** One evening: runs the world, the drawing, the sound and the screens together. */
export class ShiftRun {
	readonly world: GameWorld;
	readonly result: Promise<ShiftResult>;
	private finish: (result: ShiftResult) => void = () => {};
	private readonly kit: Kit;
	private readonly start: Start;
	private readonly hints: Hints;
	private readonly task: string;
	private mode: Mode = "playing";
	private paused = false;
	private curtain = CURTAIN_SECONDS;
	private usedBackup = false;
	private readonly judged = new Set<string>();
	/** Replies for the coming wave, newest first, with the rule each was written for. */
	private asked: { rule: string; reply: Promise<WaveReply> }[] = [];
	private spare: WaveReply | null = null;
	private lastRule: string | undefined;
	private unseen: Decision[] = [];
	private tugBeat = 0;
	private working = false;
	/** Seconds of unbroken work, the gear it has reached, and the pages finished so far. */
	private held = 0;
	private gear = 0;
	private pages = 0;
	private readonly steps = new Map<string, number>();

	constructor(kit: Kit, start: Start) {
		this.kit = kit;
		this.start = start;
		const { shift, setup, rule, seed, firstWave = 1 } = start;
		this.task = setup.task.trim() || shift.task;
		this.hints = new Hints(shift.id === "hostel");
		this.result = new Promise((done) => (this.finish = done));
		const endless = setup.mode === "allnighter";
		this.world = createWorld({
			shift,
			bouncer: setup.bouncer,
			seed,
			rule,
			firstWave,
			...(endless ? { waves: Number.POSITIVE_INFINITY, minutesPerWave: 20 } : {}),
			ask: async (words, faces) => {
				const { source, verdicts } = await kit.api.askDoor(setup.bouncer, words, faces);
				const guess = source === "backup";
				this.noteSource(guess);
				return guess ? verdicts.map((verdict) => ({ ...verdict, guess })) : verdicts;
			},
		});
		kit.stage.open(shift, setup.bouncer);
		kit.controls.set("play");
		kit.stage.canvas.focus();
		startMusic();
		const first = firstWave > 1 ? backupWave(shift.id, firstWave, rule).pings : shift.openers;
		this.world.startWave(firstWave > 1 ? mixWave(first, this.vipsFor(firstWave)) : first);
	}

	get screen(): string {
		if (this.paused) return "paused";
		if (this.world.view.trapped) return "scroll";
		return this.mode;
	}

	/* ---------- Every frame ---------- */

	frame(dt: number): void {
		const { stage, scroll, controls, screens } = this.kit;
		if (this.paused) {
			const how = controls.touch ? "Tap to go on" : "Press P to go on";
			if (scroll.isOpen) scroll.drawPaused(how);
			else stage.drawPaused(how);
			return;
		}
		if (this.mode === "cost") {
			if (!scroll.drawCost(dt)) this.leaveScroll();
			return;
		}

		const input = this.mode === "playing" ? controls.read() : IDLE;
		if (scroll.held) input.puttingDown = true;
		const { world } = this;
		const dodges = world.scene.trap?.dodgesLeft;
		world.update(dt, input);
		for (const event of world.takeEvents()) this.hear(event);
		const { trap } = world.scene;
		if (trap && dodges !== undefined && trap.dodgesLeft < dodges) play("dodge");

		const { view, scene } = world;
		if (view.focusing && !this.working) {
			stage.press();
			play("tap");
		}
		this.rewardWork(dt);
		screens.status(view);
		muffle(view.focusing);
		setMusic(Math.min(1, Math.max(0, 1.3 - view.minutesLeft / 28)), view.focusing);
		if (this.mode === "ending") {
			this.curtain -= dt;
			if (this.curtain <= 0) this.close();
		}
		if (trap) {
			scroll.draw(trap, view.clock, dt, !controls.touch);
			return;
		}
		this.footsteps(dt);
		const hint = this.mode === "playing" ? this.hints.next(scene, view, controls.touch) : null;
		stage.draw({ scene, view, task: this.task, hint, dt });
	}

	/** The hold is what the player does most, so it keeps paying: gears, pages, a hum, and a sigh at the end. */
	private rewardWork(dt: number): void {
		const { stage } = this.kit;
		const { view, scene } = this.world;
		if (this.working && !view.focusing) {
			if (this.held > 1) {
				play("sigh");
				stage.letGo(Math.min(1.7, 0.7 + this.held * 0.1));
			}
			this.held = 0;
		}
		this.working = view.focusing;
		if (view.focusing) this.held += dt;
		const { max } = TUNING.flow;
		const heat = (view.flow - 1) / (max - 1);
		hum(view.focusing && !view.trapped ? Math.min(1, heat * 0.85 + Math.min(0.15, this.held * 0.008)) : null);

		const gear = GEARS.filter((from) => heat >= from).length + Math.floor(Math.max(0, this.held - 9) / 5);
		if (gear > this.gear && view.focusing && scene.chai === 0) {
			play("gear");
			stage.shiftUp();
		}
		this.gear = gear;

		const pages = Math.floor(view.work * 10 + 1e-6);
		for (; this.pages < pages; this.pages += 1) {
			play("page");
			stage.finishPage(this.pages + 1);
		}
	}

	private footsteps(dt: number): void {
		const { scene } = this.world;
		for (const { ping, walked, moving, place, state } of scene.actors) {
			if (!moving || state === "queue") continue;
			const beat = Math.floor(walked / 26);
			if (this.steps.get(ping.id) === beat) continue;
			this.steps.set(ping.id, beat);
			step(ping.kind, place === "room" ? 0.8 : 1);
		}
		const tugging = scene.actors.some(({ state }) => state === "tugging");
		this.tugBeat = tugging ? this.tugBeat - dt : 0;
		if (tugging && this.tugBeat <= 0) {
			this.tugBeat = 0.48;
			play("tug");
		}
	}

	/* ---------- What the world tells us ---------- */

	private hear(event: WorldEvent): void {
		const { stage, scroll } = this.kit;
		stage.react(event);
		this.hints.hear(event);
		switch (event.type) {
			case "at-door":
				play("buzz");
				break;
			case "decided":
				play(event.flipped ? "oye" : "stamp");
				this.judged.add(event.ping.id);
				this.noteUnseen(event);
				if (this.judged.size === ASK_AFTER) this.askAhead();
				break;
			case "intruder":
				play("unmask");
				break;
			case "flicked":
				play("throw");
				break;
			case "vip-in":
				play("chai");
				break;
			case "call":
				play("ring");
				break;
			case "trapped":
				play("trap");
				scroll.open(this.start.seed + event.times, stage.phone, event.times > 1 ? this.start.setup.tempt.trim() : "");
				break;
			case "escaped":
				this.mode = "cost";
				this.kit.controls.set("off");
				hum(null);
				holdSound(true);
				scroll.showCost(event.minutesLost);
				break;
			case "wave-over":
				void this.betweenWaves(event.wave + 1);
				break;
			case "finished":
			case "deadline":
				this.end(event.type === "finished");
				break;
			default:
				break;
		}
	}

	/** Whatever was decided behind the player's back is shown between the waves. */
	private noteUnseen({ ping, letIn, p, flipped }: Extract<WorldEvent, { type: "decided" }>): void {
		this.unseen = this.unseen.filter((each) => each.ping.id !== ping.id);
		if (this.world.view.focusing) this.unseen.push({ ping, letIn, p, flipped });
	}

	private leaveScroll(): void {
		hum(null);
		this.kit.scroll.close();
		holdSound(false);
		if (this.world.scene.phase === "over") {
			this.mode = "ending";
			return;
		}
		this.mode = "playing";
		this.kit.controls.set("play");
	}

	private end(won: boolean): void {
		this.kit.controls.set("off");
		if (this.mode !== "cost") {
			this.mode = "ending";
			this.kit.scroll.close();
		}
		stopMusic();
		hum(null);
		play(won ? "done" : "whistle");
	}

	private close(): void {
		const { world, start } = this;
		const { view, log } = world;
		this.curtain = Number.POSITIVE_INFINITY;
		muffle(false);
		this.finish(
			this.kit.judge({
				setup: start.setup,
				shift: start.shift,
				won: view.work >= 1,
				minutesLeft: view.minutesLeft,
				work: view.work,
				rule: view.rule,
				log,
				usedBackup: this.usedBackup,
			}),
		);
	}

	/* ---------- The Algorithm ---------- */

	private vipsFor(wave: number): Ping[] {
		const { laterVips } = this.start.shift;
		return laterVips[(wave - 2) % laterVips.length] ?? [];
	}

	/** Asks early, so that the player almost never waits. A new rule is asked about once more. */
	private askAhead(): void {
		const { world, start } = this;
		const { wave, waves, rule } = world.view;
		if (wave >= waves || this.asked.length >= 2 || this.asked[0]?.rule === rule) return;
		const { letIn, keptOut } = world.log;
		const describe = (pings: Ping[]): string[] =>
			pings.filter((ping) => ping.truth !== "vip").slice(-8).map(describePing);
		const reply = this.kit.api.askWave({
			shift: start.shift.id,
			wave: wave + 1,
			bouncer: start.setup.bouncer,
			rule,
			task: this.task,
			tempt: start.setup.tempt,
			gotIn: describe(letIn),
			blocked: describe(keptOut),
			...(this.lastRule === undefined ? {} : { lastRule: this.lastRule }),
		});
		this.asked.unshift({ rule, reply });
		void reply.then((answer) => {
			// An older answer is kept in case the newest one is late.
			if (this.asked.some((each) => each.reply === reply)) this.spare ??= answer;
		});
	}

	private async betweenWaves(wave: number): Promise<void> {
		const { screens, controls } = this.kit;
		this.mode = "algorithm";
		hum(null);
		controls.set("off");
		this.askAhead();
		const { rule } = this.world.view;
		const { shift, setup } = this.start;
		const newest = this.asked[0]?.reply;
		const inTime = new Promise<WaveReply>((done) => {
			const timer = setTimeout(() => done(this.spare ?? backupWave(shift.id, wave, rule)), LONGEST_WAIT);
			void newest?.then((answer) => {
				clearTimeout(timer);
				done(answer);
			});
		});
		const next = await screens.algorithm(inTime, rule, shift.wordLimit, this.world.log, this.unseen);
		this.unseen = [];
		const reply = await inTime;
		this.noteSource(reply.source === "backup" && setup.mode !== "daily");
		this.lastRule = rule;
		this.asked = [];
		this.spare = null;
		this.judged.clear();
		this.world.setRule(next);
		this.world.startWave(mixWave(reply.pings, this.vipsFor(wave)));
		this.resume();
	}

	private resume(): void {
		this.mode = "playing";
		this.kit.controls.set("play");
		this.kit.stage.canvas.focus();
	}

	/** The game says so when no AI was involved. Once is enough. */
	private noteSource(isBackup: boolean): void {
		if (!isBackup || this.usedBackup) return;
		this.usedBackup = true;
		this.kit.screens.say("The AI is asleep. Your bouncer is reading keywords.");
	}

	/* ---------- Buttons and keys ---------- */

	shout(): void {
		if (!this.paused) this.kit.controls.shout();
	}

	async openSlate(): Promise<void> {
		const { world, kit } = this;
		if (this.mode !== "playing" || this.paused || world.view.trapped || world.scene.phase !== "wave") return;
		this.mode = "slate";
		kit.controls.set("off");
		world.setPace(TUNING.slatePace);
		play("chalk");
		const rule = await kit.screens.slate(world.view.rule, this.start.shift.wordLimit);
		world.setPace(1);
		if (this.mode !== "slate") return;
		const changed = rule !== world.view.rule;
		world.setRule(rule);
		if (changed && this.judged.size >= ASK_AFTER) this.askAhead();
		this.resume();
	}

	/** Works everywhere except on a screen, where the world is waiting anyway. */
	togglePause(on = !this.paused): void {
		if (on === this.paused || this.mode !== "playing") return;
		this.paused = on;
		this.kit.controls.set(on ? "paused" : "play");
		holdSound(on);
	}
}
