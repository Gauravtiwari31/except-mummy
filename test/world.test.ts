import { describe, expect, it } from "vite-plus/test";
import type { AskDoor, Ping, PingFace, WorldEvent } from "../src/shared/contract.ts";
import type { GameWorldOptions } from "../src/client/world/scene.ts";
import { TUNING } from "../src/client/world/tuning.ts";
import { createWorld, formatClock } from "../src/client/world/world.ts";
import { SHIFTS } from "../src/shared/content/index.ts";
import { careful, idle, keywordDoor, neverLooksUp, play, settle } from "./world.bot.ts";

const RULE = "Block everyone except Mummy";
const WISER = "Only Mummy herself. No shows, shops, food, games, videos or groups";
const shift = SHIFTS.hostel;
const mummy = shift.openers.find((ping) => ping.truth === "vip") as Ping;
const junk = shift.openers.find((ping) => ping.truth === "junk") as Ping;

const make = (more: Partial<GameWorldOptions> = {}) =>
	createWorld({ shift, bouncer: "pintu", seed: 7, rule: RULE, ask: keywordDoor, ...more });

/** Runs until something happens, or gives up. */
const until = (
	world: ReturnType<typeof make>,
	type: WorldEvent["type"],
	input = idle,
	limit = 60,
): WorldEvent[] => {
	const events: WorldEvent[] = [];
	for (let t = 0; t < limit; t += 1 / 60) {
		world.update(1 / 60, input);
		events.push(...world.takeEvents());
		if (events.some((event) => event.type === type)) break;
	}
	return events;
};
const types = (events: WorldEvent[]): string[] => events.map((event) => event.type);

const always =
	(p: number): AskDoor =>
	(_, faces) =>
		Promise.resolve(faces.map(({ id }) => ({ id, p })));

describe("the door", () => {
	it("never tells the bouncer what a ping really is", async () => {
		let seen: PingFace[] = [];
		const world = make({
			ask: (rule, faces) => {
				seen = faces;
				return keywordDoor(rule, faces);
			},
		});
		world.startWave(shift.openers);
		expect(seen).toHaveLength(shift.openers.length);
		for (const face of seen)
			expect(Object.keys(face).sort()).toEqual(["app", "from", "icon", "id", "kind", "text"]);
	});

	it("handles one ping in about 3.4 seconds", async () => {
		const world = make({ ask: always(0.1) });
		world.startWave([junk, { ...junk, id: "second" }, { ...junk, id: "third" }]);
		await settle();
		const times: number[] = [];
		for (let t = 0; t < 14; t += 1 / 60) {
			world.update(1 / 60, idle);
			if (types(world.takeEvents()).includes("at-door")) times.push(t);
		}
		expect((times[2] ?? 0) - (times[1] ?? 0)).toBeCloseTo(3.4, 1);
	});

	it("says which words of the rule it found", async () => {
		const world = make();
		world.startWave([mummy]);
		await settle();
		const decided = until(world, "decided").find((event) => event.type === "decided");
		expect(decided).toMatchObject({ letIn: true, matched: ["Mummy"], flipped: false });
	});

	it("waits for a slow answer with the clock stopped", async () => {
		let answer = (): void => {};
		const world = make({
			ask: (rule, faces) => new Promise((done) => (answer = () => done(keywordDoor(rule, faces)))),
			shift: { ...shift, id: "library" },
		});
		world.startWave([junk]);
		until(world, "at-door");
		const { elapsed } = world.scene;
		until(world, "decided", idle, 3);
		expect(world.scene.door.phase).toBe("waiting");
		expect(world.scene.elapsed).toBe(elapsed);
		answer();
		await settle();
		expect(types(until(world, "decided", idle, 4))).toContain("decided");
	});

	it("guesses when the answer never comes or the request fails", async () => {
		const silent = make({ ask: () => new Promise(() => {}) });
		silent.startWave([junk]);
		expect(types(until(silent, "decided"))).toContain("decided");

		const broken = make({ ask: () => Promise.reject(new Error("offline")) });
		broken.startWave([mummy]);
		await settle();
		const decided = until(broken, "decided").find((event) => event.type === "decided");
		expect(decided).toMatchObject({ letIn: true });
	});

	it("makes the player wait only once when the answer never comes", async () => {
		const world = make({ ask: () => new Promise(() => {}), shift: { ...shift, id: "library" } });
		world.startWave([junk, { ...junk, id: "second" }, { ...junk, id: "third" }]);
		let waited = 0;
		for (let t = 0; t < 20; t += 1 / 60) {
			world.update(1 / 60, idle);
			if (world.scene.door.phase === "waiting") waited += 1 / 60;
		}
		expect(world.log.keptOut).toHaveLength(3);
		expect(waited).toBeLessThan(TUNING.door.patience + 0.2);
	});

	it("remembers every decision for the result screen", async () => {
		const world = make();
		world.startWave([junk, mummy]);
		await settle();
		until(world, "wave-over");
		expect(world.log.decisions).toMatchObject([
			{ ping: junk, letIn: false, flipped: false },
			{ ping: mummy, letIn: true, flipped: false },
		]);
	});

	it("survives nonsense from the server", async () => {
		const world = make({
			ask: () =>
				Promise.resolve([
					{ id: junk.id, p: Number.NaN },
					{ id: "who?", p: 4 },
				]),
		});
		world.startWave([junk, mummy]);
		await settle();
		until(world, "deadline", idle, 12);
		expect(Number.isFinite(world.view.work)).toBe(true);
		expect(world.log.letIn).toContainEqual(mummy);
	});

	it("lets everybody in without asking when there is no rule", async () => {
		let asked = 0;
		const world = make({
			rule: "   ",
			ask: (rule, faces) => {
				asked++;
				return keywordDoor(rule, faces);
			},
		});
		world.startWave([junk]);
		const decided = until(world, "decided").find((event) => event.type === "decided");
		expect(asked).toBe(0);
		expect(decided).toMatchObject({ letIn: true });
	});

	it("says how sure he is, whichever way he decides, and never invents a number", async () => {
		const sure = async (ask: AskDoor): Promise<unknown> => {
			const world = make({ ask });
			world.startWave([junk]);
			await settle();
			until(world, "decided");
			return world.scene.door.sure;
		};
		expect(await sure(always(0.1))).toBeCloseTo(0.9);
		expect(await sure(always(0.8))).toBeCloseTo(0.8);
		expect(await sure(() => Promise.reject(new Error("offline")))).toBeNull();
		expect(
			await sure((_, faces) =>
				Promise.resolve(faces.map(({ id }) => ({ id, p: 0.1, guess: true }))),
			),
		).toBeNull();
	});

	it("lets you work from the first second, while the clock waits for the first visitor", async () => {
		const world = make({ ask: always(0.1) });
		world.startWave(shift.openers);
		await settle();
		world.update(1 / 60, { ...idle, focus: true });
		expect(world.view.focusing).toBe(true);
		for (let t = 0; t < 2; t += 1 / 60) world.update(1 / 60, { ...idle, focus: true });
		expect(world.view.work).toBeGreaterThan(0.01);
		expect(world.view.minutesLeft).toBe(shift.minutes);
		until(world, "decided");
		for (let t = 0; t < 6; t += 1 / 60) world.update(1 / 60, idle);
		expect(world.view.minutesLeft).toBeLessThan(shift.minutes);
	});

	it("hesitates when he is not sure", async () => {
		const world = make({ ask: always(0.55) });
		world.startWave([junk]);
		await settle();
		until(world, "at-door");
		const phases = new Set<string>();
		for (let t = 0; t < 2.5; t += 1 / 60) {
			world.update(1 / 60, idle);
			phases.add(world.scene.door.phase);
		}
		expect(phases).toContain("unsure");
	});
});

describe("changing the rule", () => {
	it("judges everyone still outside again, in one request", async () => {
		const asked: { rule: string; ids: string[] }[] = [];
		const world = make({
			ask: (rule, faces) => {
				asked.push({ rule, ids: faces.map(({ id }) => id) });
				return keywordDoor(rule, faces);
			},
		});
		world.startWave(shift.openers);
		await settle();
		until(world, "decided");
		world.setRule("Block everyone except ShopKaro");
		const left = shift.openers.slice(1).map(({ id }) => id);
		expect(asked).toHaveLength(2);
		expect(asked[1]).toEqual({ rule: "Block everyone except ShopKaro", ids: left });
		await settle();
		until(world, "wave-over");
		expect(world.log.keptOut).toContainEqual(mummy);
	});

	it("ignores a late answer about the old rule", async () => {
		const answers: (() => void)[] = [];
		const world = make({
			ask: (_, faces) => {
				const p = answers.length === 0 ? 0.9 : 0.1;
				return new Promise((done) => answers.push(() => done(faces.map(({ id }) => ({ id, p })))));
			},
		});
		world.startWave([junk]);
		world.setRule("Nobody");
		answers[1]?.();
		await settle();
		answers[0]?.();
		await settle();
		const decided = until(world, "decided").find((event) => event.type === "decided");
		expect(decided).toMatchObject({ letIn: false, p: 0.1 });
	});

	it("asks once when the rule changes just before a wave", async () => {
		let asked = 0;
		const world = make({
			ask: (rule, faces) => {
				asked++;
				return keywordDoor(rule, faces);
			},
		});
		world.setRule("Only my mother");
		world.startWave(shift.openers);
		expect(asked).toBe(1);
	});
});

describe("what the player can do", () => {
	it("turns the stamp round with Oye, twice per shift", async () => {
		const world = make({ ask: always(0.1) });
		world.startWave(shift.openers);
		await settle();
		until(world, "decided");
		const events = until(world, "decided", { ...idle, oye: true }, 0.1);
		expect(events[0]).toMatchObject({ type: "decided", letIn: true, flipped: true });
		expect(world.view.oyes).toBe(1);
		until(world, "at-door");
		until(world, "decided", { ...idle, oye: true });
		until(world, "at-door");
		until(world, "decided", { ...idle, oye: true });
		until(world, "at-door", { ...idle, oye: true });
		expect(world.view.oyes).toBe(0);
	});

	it("does not waste an Oye while he is still reading", async () => {
		const world = make();
		world.startWave(shift.openers);
		await settle();
		until(world, "at-door");
		world.update(1 / 60, { ...idle, oye: true });
		expect(world.view.oyes).toBe(2);
	});

	it("works faster the longer the focus lasts, and intruders break it", async () => {
		const world = make({ shift: { ...shift, id: "library" }, ask: always(0.9) });
		world.startWave([junk]);
		await settle();
		const focus = { ...idle, focus: true };
		until(world, "decided", focus);
		expect(world.view.flow).toBeGreaterThan(1.7);
		until(world, "intruder", focus);
		world.update(1 / 60, focus);
		expect(world.view.flow).toBe(1);
	});

	it("loses two minutes for every piece of junk that gets in, and little for a glance", async () => {
		const world = make({ shift: { ...shift, id: "library" }, ask: always(0.9) });
		world.startWave([junk]);
		await settle();
		const focus = { ...idle, focus: true };
		until(world, "decided", focus);
		const { flow } = world.view;
		for (let t = 0; t < 0.6; t += 1 / 60) world.update(1 / 60, idle);
		expect(world.view.flow).toBeGreaterThan(flow - 0.1);
		for (let t = 0; t < 0.6; t += 1 / 60) world.update(1 / 60, focus);
		expect(world.log.looksUp).toBe(1);
		const before = world.scene.elapsed;
		until(world, "intruder", focus, 2);
		expect(world.scene.elapsed - before).toBeGreaterThan(TUNING.intruder.minutes);
		expect(world.log.interruptionMinutes).toBe(TUNING.intruder.minutes);
	});

	it("is saved by a VIP and punished for turning one away", async () => {
		const kind = make({ ask: always(0.9) });
		kind.startWave([mummy]);
		await settle();
		expect(types(until(kind, "vip-in"))).toContain("vip-in");
		kind.update(1 / 60, idle);
		expect(kind.view.flow).toBeCloseTo(TUNING.flow.max);
		expect(kind.scene.chai).toBeCloseTo(TUNING.vip.chaiSeconds, 0);

		const cruel = make({ ask: always(0.1) });
		cruel.startWave([mummy]);
		await settle();
		const events = until(cruel, "wave-over");
		expect(types(events)).toEqual(expect.arrayContaining(["vip-missed", "call", "wave-over"]));
		expect(cruel.scene.elapsed).toBeGreaterThan(TUNING.call.minutes);
		expect(cruel.log.callsTaken).toBe(1);
	});

	it("gets one call per person per wave, however often they were turned away", async () => {
		const world = make({ ask: always(0.1), shift: { ...shift, id: "library" } });
		world.startWave([mummy, { ...mummy, id: "again" }, junk, junk, { ...mummy, id: "third" }]);
		await settle();
		const calls = until(world, "wave-over").filter((event) => event.type === "call");
		expect(calls).toHaveLength(1);
	});

	it("falls into The Scroll, and has to let go before putting it down", async () => {
		const world = make({ ask: always(0.9) });
		world.startWave([junk]);
		await settle();
		until(world, "trapped");
		expect(world.view.trapped).toBe(true);
		const hold = { ...idle, puttingDown: true };
		until(world, "escaped", hold, 1.5);
		expect(world.scene.trap?.hold).toBe(0);
		world.update(1 / 60, idle);
		// The first time, the button dodges once.
		until(world, "escaped", hold, 1.5);
		expect(world.scene.trap?.dodgesLeft).toBe(0);
		world.update(1 / 60, idle);
		const [escaped] = until(world, "escaped", hold, 1.5);
		expect(escaped).toMatchObject({ type: "escaped" });
		expect(world.view.trapped).toBe(false);
	});

	it("slows down while the slate is open", async () => {
		const world = make({ shift: { ...shift, id: "library" } });
		world.startWave(shift.openers);
		world.setPace(TUNING.slatePace);
		for (let i = 0; i < 60; i++) world.update(1 / 60, idle);
		expect(world.scene.time).toBeCloseTo(TUNING.slatePace, 5);
	});
});

describe("a whole shift", () => {
	it("is the same every time for the same seed", async () => {
		const [one, two, other] = await Promise.all([
			play(shift, 11, RULE, careful),
			play(shift, 11, RULE, careful),
			play(shift, 12, RULE, careful),
		]);
		expect(one.events).toEqual(two.events);
		expect(one.seconds).toBe(two.seconds);
		expect(one.world.scene.actors).toEqual(two.world.scene.actors);
		expect(other.world.scene.actors).not.toEqual(one.world.scene.actors);
	});

	it("never produces a NaN, whatever happens", async () => {
		for (let seed = 0; seed < 40; seed++) {
			const wild: AskDoor = (_, faces) =>
				Promise.resolve(faces.map(({ id }, i) => ({ id, p: ((seed * 7 + i * 13) % 10) / 9 })));
			const { world, events } = await play(
				shift,
				seed,
				"??",
				{ ...careful, peeks: (seed % 5) / 5, putsDownAfter: seed % 4 },
				wild,
			);
			const numbers = [
				...Object.values(world.view),
				...world.scene.actors.flatMap((actor) => Object.values(actor)),
			];
			for (const each of numbers)
				if (typeof each === "number") expect(Number.isFinite(each)).toBe(true);
			expect(
				types(events).filter((type) => type === "finished" || type === "deadline"),
			).toHaveLength(1);
		}
	});

	it("can make every event happen", async () => {
		const seen = new Set<string>();
		for (let seed = 0; seed < 12; seed++) {
			const soft = await play(shift, seed, "Let everyone in", {
				...careful,
				flicksAfter: seed % 2 ? 0.5 : Infinity,
			});
			const strict = await play(shift, seed, "Block everyone", {
				...careful,
				focuses: seed % 3 > 0,
			});
			const usual = await play(shift, seed, WISER, careful);
			for (const { events } of [soft, strict, usual]) for (const { type } of events) seen.add(type);
		}
		const all =
			"at-door decided vip-in vip-missed call intruder flicked trapped escaped wave-over finished deadline";
		expect([...seen].sort()).toEqual(all.split(" ").sort());
	});

	it("announces waves 1 and 2, then ends at the deadline", async () => {
		const { events, world } = await play(shift, 3, RULE, { ...careful, focuses: false });
		expect(events.filter((event) => event.type === "wave-over").map((event) => event.wave)).toEqual(
			[1, 2],
		);
		expect(events.at(-1)).toMatchObject({ type: "deadline" });
		expect(world.view.clock).toBe("11:00 PM");
	});

	it("keeps the last wave going with reminders, without asking again", async () => {
		let asked = 0;
		const world = make({
			firstWave: 3,
			ask: (rule, faces) => {
				asked++;
				return keywordDoor(rule, faces);
			},
		});
		world.startWave([junk, mummy]);
		await settle();
		const events = until(world, "deadline", idle, 60);
		const reminders = events.filter(
			(event) => event.type === "decided" && event.ping.text.startsWith("Reminder: "),
		);
		expect(reminders.length).toBeGreaterThan(5);
		for (const event of reminders)
			expect(event).toMatchObject({ letIn: false, ping: { from: junk.from } });
		expect(asked).toBe(1);
		expect(world.log.keptOut).toEqual([junk]);
	});

	it("is won in wave 3 by someone who plays decently", async () => {
		const wiser = { ...careful, betterRule: WISER };
		const runs = await Promise.all(
			Array.from({ length: 30 }, (_, seed) => play(shift, seed, RULE, wiser)),
		);
		const won = runs.filter((run) => run.won);
		expect(won.length).toBeGreaterThanOrEqual(27);
		for (const run of won) expect(run.wave).toBe(3);
	});

	it("is mostly lost by someone who never looks up", async () => {
		const runs = await Promise.all(
			Array.from({ length: 30 }, (_, seed) => play(shift, seed, RULE, neverLooksUp)),
		);
		expect(runs.filter((run) => run.won).length).toBeLessThan(15);
	});
});

describe("the clock", () => {
	it("reads like a clock", () => {
		expect(formatClock(22 * 60)).toBe("10:00 PM");
		expect(formatClock(23 * 60 + 5.7)).toBe("11:05 PM");
		expect(formatClock(24 * 60)).toBe("12:00 AM");
		expect(formatClock(12 * 60 + 1)).toBe("12:01 PM");
	});
});
