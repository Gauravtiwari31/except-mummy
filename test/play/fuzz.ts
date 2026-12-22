// Plays the simulation like a cat on the keyboard: random keys, rule changes at bad
// moments, stutters, and a door that answers late, wrongly or never. No browser needed.
//   node test/play/fuzz.ts [--runs 300] [--seed 17]
//
// Prints the seed of anything that breaks, so that it can be played again.

import { parseArgs } from "node:util";
import { mixWave } from "../../src/client/world/mix.ts";
import { createRandom } from "../../src/client/world/random.ts";
import { createWorld } from "../../src/client/world/world.ts";
import type { Ping, Verdict, WorldEvent } from "../../src/shared/contract.ts";
import { backupDoor, SHIFTS } from "../../src/shared/content/index.ts";

const { values } = parseArgs({
	options: { runs: { type: "string", default: "300" }, seed: { type: "string" } },
});

type DoorMood = "normal" | "late" | "never" | "fails" | "nonsense" | "half";
const MOODS: DoorMood[] = ["normal", "normal", "late", "never", "fails", "nonsense", "half"];
const RULES = [
	"",
	" ",
	"Block everyone",
	"Let everyone in",
	"Block everyone except Mummy",
	"मम्मी",
	"😀",
	"x".repeat(160),
];

/** Plays one shift and returns everything that should never happen. */
async function shift(seed: number): Promise<string[]> {
	const random = createRandom(seed);
	const pick = <T>(list: readonly T[]): T => list[random.whole(0, list.length - 1)];
	const evening = pick(Object.values(SHIFTS));
	const mood = pick(MOODS);
	const wrong = new Set<string>();
	/** Answers on their way, and the game time at which they arrive. */
	let post: { at: number; deliver: () => void }[] = [];
	let time = 0;
	const ask = (rule: string, pings: Parameters<typeof backupDoor>[2]): Promise<Verdict[]> =>
		new Promise((done, fail) => {
			const right = backupDoor("pintu", rule, pings);
			if (pings.length > 12)
				wrong.add(`asked about ${pings.length} pings at once, the limit is 12`);
			if (new Set(pings.map(({ id }) => id)).size !== pings.length)
				wrong.add("asked about the same ping twice");
			if (pings.some((ping) => "truth" in ping || "reveal" in ping))
				wrong.add("told the bouncer the truth");
			if (mood === "never") return;
			const at = time + (mood === "late" ? random.between(1, 12) : random.between(0, 0.6));
			const deliver = (): void => {
				if (mood === "fails") fail(new Error("no answer"));
				else if (mood === "half") done(right.filter(() => random.next() < 0.5));
				else if (mood === "nonsense") {
					done(
						right.map(({ id }) => ({
							id,
							p: pick([
								Number.NaN,
								-3,
								7,
								"0.9" as unknown as number,
								undefined as unknown as number,
							]),
						})),
					);
				} else done(right);
			};
			post.push({ at, deliver });
		});

	const world = createWorld({ shift: evening, bouncer: "pintu", seed, rule: pick(RULES), ask });
	const calls = new Map<string, number>();
	const wavesOver: number[] = [];
	const settled = new Set<string>();
	let wave = 1;
	let end: WorldEvent | undefined;
	let trappedNow = false;
	let focus = false;
	let holding = false;
	let quietSince = 0;
	let before = "";
	let waited = 0;
	const begin = (): void => {
		const at = Math.min(wave, 3) - 2;
		const pings: Ping[] =
			wave === 1 ? evening.openers : mixWave(evening.backupBait[at], evening.laterVips[at]);
		world.startWave(pings);
	};
	begin();
	while (time < 600) {
		const dt = pick([1 / 60, 1 / 60, 1 / 60, 1 / 144, 1 / 30, 0.2, 0]);
		time += dt;
		for (const letter of post.filter(({ at }) => at <= time)) letter.deliver();
		post = post.filter(({ at }) => at > time);
		await Promise.resolve();
		await Promise.resolve();
		if (random.next() < 0.02) focus = !focus;
		if (random.next() < 0.04) holding = !holding;
		if (random.next() < 0.002) world.setRule(pick(RULES));
		if (random.next() < 0.002) world.setPace(pick([0.12, 1, 1]));
		if (random.next() < 0.004) world.setPace(1);
		const someone = pick([...world.scene.actors, undefined]);
		world.update(dt, {
			focus,
			oye: random.next() < 0.02,
			flick:
				random.next() < 0.03
					? {
							id: someone?.ping.id ?? "nobody",
							dx: random.between(-2, 2),
							dy: random.between(-2, 2),
						}
					: null,
			puttingDown: holding,
		});

		const { view, scene, log } = world;
		for (const [name, value, low, high] of [
			["work", view.work, 0, 1],
			["flow", view.flow, 1, 2.2 + 1e-9],
			["minutesLeft", view.minutesLeft, 0, 90],
			["waiting", view.waiting, 0, 12],
			["oyes", view.oyes, 0, 2],
			["elapsed", scene.elapsed, 0, scene.minutes + 1e-6],
		] as const) {
			if (!(value >= low && value <= high)) wrong.add(`${name} is ${value}`);
		}
		for (const actor of scene.actors) {
			if (![actor.x, actor.y, actor.angle, actor.t].every(Number.isFinite))
				wrong.add(`${actor.state} actor has no place`);
			if (!end && actor.state !== "queue" && actor.t > 20)
				wrong.add(`somebody has been "${actor.state}" for 20 seconds`);
		}
		if (scene.actors.length > 14) wrong.add(`${scene.actors.length} actors at once`);
		for (const event of world.takeEvents()) {
			if (end) wrong.add(`"${event.type}" after the shift had ended`);
			if (event.type === "trapped") {
				if (trappedNow) wrong.add("trapped while already trapped");
				trappedNow = true;
			}
			if (event.type === "escaped") {
				if (!trappedNow) wrong.add("escaped without being trapped");
				trappedNow = false;
				if (!Number.isInteger(event.minutesLost) || event.minutesLost < 1)
					wrong.add(`escaped after ${event.minutesLost} minutes`);
			}
			if (event.type === "call") {
				const key = `${wave}-${event.vip.id}`;
				calls.set(key, (calls.get(key) ?? 0) + 1);
				if ((calls.get(key) ?? 0) > 1) wrong.add(`${event.vip.name} called twice in wave ${wave}`);
			}
			if (event.type === "wave-over") {
				wavesOver.push(event.wave);
				if (event.wave !== wave) wrong.add(`wave ${event.wave} ended during wave ${wave}`);
				if (event.wave >= 3) wrong.add("the last wave ended");
				wave += 1;
				begin();
			}
			if (event.type === "finished" || event.type === "deadline") {
				end = event;
				if (event.type === "finished" && view.work < 1) wrong.add("finished with work left");
				if (event.type === "deadline" && view.minutesLeft > 0)
					wrong.add(`the deadline came with ${view.minutesLeft} minutes left`);
			}
		}
		if (
			new Set(log.letIn.concat(log.keptOut).map(({ id }) => id)).size !==
			log.letIn.length + log.keptOut.length
		) {
			wrong.add("somebody is in the log twice");
		}
		for (const { id } of log.letIn.concat(log.keptOut)) settled.add(id);
		if (log.missedVips.length > 6) wrong.add("more people missed than there are");

		// Something has to change all the time, or a player would think it has frozen.
		const now = `${scene.elapsed.toFixed(3)}|${scene.door.phase}|${scene.actors.map((actor) => `${actor.state}${actor.x.toFixed(0)}`).join()}`;
		if (now !== before) quietSince = time;
		before = now;
		if (!end && scene.door.phase === "waiting" && scene.clockStopped) waited += dt;
		if (!end && time - quietSince > 9)
			wrong.add(
				`nothing has moved for 9 seconds, door "${scene.door.phase}", phase "${scene.phase}"`,
			);
		if (end && time - quietSince > 3) break;
	}
	if (!end)
		wrong.add(
			`no end after ${Math.round(time)} seconds, door "${world.scene.door.phase}", phase "${world.scene.phase}", work ${world.view.work.toFixed(2)}`,
		);
	if (waited > 20) wrong.add("the player spent over 20 seconds watching him wait for an answer");
	return [...wrong].map((what) => `${what}|${mood}`);
}

const seeds = values.seed
	? [Number(values.seed)]
	: Array.from({ length: Number(values.runs) }, (_, index) => index + 1);
const found = new Map<string, { seeds: number[]; moods: Set<string> }>();
for (const seed of seeds) {
	for (const line of await shift(seed)) {
		const [what, mood] = line.split("|");
		const entry = found.get(what) ?? { seeds: [], moods: new Set() };
		entry.seeds.push(seed);
		found.set(what, { ...entry, moods: entry.moods.add(mood) });
	}
}
if (found.size === 0) console.log(`fuzz: ${seeds.length} strange shifts, all good`);
else {
	console.log(`fuzz: ${found.size} to look at in ${seeds.length} strange shifts`);
	for (const [what, { seeds: where, moods }] of found) {
		console.log(
			`  - ${what}. Seen ${where.length} times, first with --seed ${where[0]}. Door: ${[...moods].join(", ")}`,
		);
	}
	process.exitCode = 1;
}
