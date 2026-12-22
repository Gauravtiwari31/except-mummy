// Plays hundreds of shifts in a few seconds, without a browser, to see how hard the game is.
//   node test/play/balance.ts [--runs 200] [--shift hostel] [--verbose]
//   node test/play/balance.ts --set work.perSecond=0.009 --set call.minutes=9
//
// --set tries another number from tuning.ts for this run only.
// The target: a careful player finishes about halfway through wave 3, a careless one
// runs out of time with 60 to 75% done, and every lazy trick loses.

import { parseArgs } from "node:util";
import { createRandom, type Random } from "../../src/client/world/random.ts";
import type { GameWorld } from "../../src/client/world/scene.ts";
import { TUNING } from "../../src/client/world/tuning.ts";
import { createWorld } from "../../src/client/world/world.ts";
import type { BouncerId, Ping, Shift, WorldEvent, WorldInput } from "../../src/shared/contract.ts";
import { countWords } from "../../src/shared/contract.ts";
import { backupDoor } from "../../src/shared/content/keywords.ts";
import { SHIFTS } from "../../src/shared/content/index.ts";

const STEP = 1 / 60;

/** How somebody plays. Times are in seconds. */
interface Habits {
	/** The rule for each wave. The last one is kept if there are fewer than three. */
	rules: (shift: Shift) => string[];
	/** Works for a while, then looks up at the street for a while. */
	hold: [number, number];
	lookUp: [number, number];
	/** How long it takes to notice somebody in the room and throw them out. */
	notice: [number, number];
	/** How often they don't notice at all. */
	miss: number;
	/** How long The Scroll keeps them before they start to put the phone down. */
	enjoy: [number, number];
	/** How often they shout when somebody who matters is turned away in front of them. */
	shouts: number;
}

const FIRST_RULE: Record<string, string> = {
	hostel: "Block everyone except Mummy",
	library: "Only Mummy, and Rohit about the project slides",
	bus: "Only bank OTPs and Papa",
	nani: "Only Mummy and Nani",
	hackathon: "Only the organisers and Tara",
};
const BETTER_RULE: Record<string, string> = {
	hostel: "Only Mummy herself. No shows, shops, food, games, videos or groups",
	library: "Only Mummy, and Rohit about the project slides. No shows, shops, games or videos",
	bus: "Only bank OTPs and Papa. No shows, shops, food, games, videos, offers or groups",
	nani: "Only Mummy and Nani themselves. No shows, shops, food, games, videos, groups or other relatives",
	hackathon:
		"Only organisers about rules or the deadline, and Tara about the bug. No food, stickers, shows, shops or games",
};

const PLAYERS: Record<string, Habits> = {
	careful: {
		rules: ({ id }) => [FIRST_RULE[id], BETTER_RULE[id]],
		hold: [6, 11],
		lookUp: [0.7, 1.4],
		notice: [0.5, 1.1],
		miss: 0.02,
		enjoy: [0.5, 1],
		shouts: 0.8,
	},
	careless: {
		rules: ({ id }) => [FIRST_RULE[id]],
		hold: [3, 6],
		lookUp: [1.5, 3],
		notice: [1.5, 3.5],
		miss: 0.3,
		enjoy: [1.5, 3.5],
		shouts: 0.2,
	},
	"lets everybody in": {
		rules: () => [""],
		hold: [6, 11],
		lookUp: [0.7, 1.4],
		notice: [0.5, 1.1],
		miss: 0.02,
		enjoy: [0.5, 1],
		shouts: 0,
	},
	"blocks everybody": {
		rules: () => ["Block everyone"],
		hold: [6, 11],
		lookUp: [0.7, 1.4],
		notice: [0.5, 1.1],
		miss: 0.02,
		enjoy: [0.5, 1],
		shouts: 0,
	},
	"never looks up": {
		rules: ({ id }) => [FIRST_RULE[id]],
		hold: [999, 999],
		lookUp: [0, 0],
		notice: [0.5, 1.1],
		miss: 0,
		enjoy: [0.5, 1],
		shouts: 0,
	},
	"never works": {
		rules: ({ id }) => [FIRST_RULE[id]],
		hold: [0, 0],
		lookUp: [999, 999],
		notice: [0.5, 1.1],
		miss: 0,
		enjoy: [0.5, 1],
		shouts: 1,
	},
};

interface Outcome {
	won: boolean;
	work: number;
	minutesLeft: number;
	wave: number;
	/** How far through its wave the shift ended, 0 to 1 by pings dealt with. */
	through: number;
	trapped: number;
	calls: number;
	letIn: number;
	seconds: number;
}

/** Bait in order, with the people who matter in third and sixth place, as the game does it. */
function laterWave(shift: Shift, wave: number): Ping[] {
	const at = Math.min(wave, 3) - 2;
	const pings = [...(shift.backupBait[at] ?? [])];
	const [first, second] = shift.laterVips[at] ?? [];
	if (first) pings.splice(2, 0, first);
	if (second) pings.splice(5, 0, second);
	return pings;
}

async function play(
	shift: Shift,
	bouncer: BouncerId,
	habits: Habits,
	seed: number,
): Promise<Outcome> {
	const random: Random = createRandom(seed * 7919 + 13);
	const rules = habits.rules(shift);
	const ask = (rule: string, pings: Parameters<typeof backupDoor>[2]) =>
		Promise.resolve(backupDoor(bouncer, rule, pings));
	const world: GameWorld = createWorld({ shift, bouncer, seed, rule: rules[0], ask });
	const settle = (): Promise<void> => new Promise((done) => setImmediate(done));

	let wave = 1;
	let seconds = 0;
	let working = true;
	let change = random.between(...habits.hold);
	let dealtWith = 0;
	let waveSize = shift.openers.length;
	const plans = new Map<string, number>();
	let gripAt = 0;
	let shoutAt = -1;
	let end: WorldEvent | undefined;

	world.startWave(shift.openers);
	await settle();
	while (!end && seconds < 400) {
		seconds += STEP;
		const input: WorldInput = { focus: false, oye: false, flick: null, puttingDown: false };
		const { trap } = world.scene;
		if (trap) {
			if (trap.mustRelease) gripAt = Math.max(gripAt, seconds + random.between(0.25, 0.6));
			input.puttingDown = seconds >= gripAt;
		} else {
			change -= STEP;
			if (change <= 0) {
				working = !working;
				change = random.between(...(working ? habits.hold : habits.lookUp));
			}
			input.focus = working;
			for (const [id, at] of plans) {
				if (seconds < at || input.flick) continue;
				input.flick = { id, dx: -1, dy: -0.4 };
				plans.delete(id);
			}
			if (shoutAt > 0 && seconds >= shoutAt) {
				input.oye = true;
				shoutAt = -1;
			}
		}
		world.update(STEP, input);
		for (const event of world.takeEvents()) {
			if (event.type === "decided") {
				if (!event.flipped) dealtWith += 1;
				const wronged = event.ping.truth === "vip" && !event.letIn;
				if (wronged && !input.focus && random.next() < habits.shouts)
					shoutAt = seconds + random.between(0.4, 0.8);
			}
			if (event.type === "intruder") world.scene.elapsed += interruption;
			if (event.type === "intruder" && random.next() >= habits.miss) {
				plans.set(event.ping.id, seconds + random.between(...habits.notice));
			}
			if (event.type === "trapped") {
				plans.clear();
				gripAt = seconds + random.between(...habits.enjoy);
			}
			if (event.type === "wave-over") {
				wave += 1;
				dealtWith = 0;
				const pings = laterWave(shift, wave);
				waveSize = pings.length;
				world.setRule(rules[Math.min(wave, rules.length) - 1]);
				world.startWave(pings);
				await settle();
			}
			if (event.type === "finished" || event.type === "deadline") end = event;
		}
	}
	return {
		won: end?.type === "finished",
		work: world.view.work,
		minutesLeft: end?.type === "finished" ? end.minutesLeft : 0,
		wave,
		through: Math.min(1, dealtWith / waveSize),
		trapped: world.log.timesTrapped,
		calls: world.log.callsTaken,
		letIn: world.log.letIn.length,
		seconds,
	};
}

const { values } = parseArgs({
	options: {
		runs: { type: "string", default: "200" },
		shift: { type: "string" },
		verbose: { type: "boolean", default: false },
		set: { type: "string", multiple: true, default: [] },
		interruption: { type: "string", default: "0" },
	},
});
/** Game minutes lost the moment junk gets in. Not in the game: a what-if. */
const interruption = Number(values.interruption);
for (const change of values.set) {
	const [path, value] = change.split("=");
	const steps = path.split(".");
	const last = steps.pop() ?? "";
	let place = TUNING as unknown as Record<string, unknown>;
	for (const step of steps) place = place[step] as Record<string, unknown>;
	if (typeof place?.[last] !== "number" || !Number.isFinite(Number(value)))
		throw new Error(`no number called ${path} in tuning.ts`);
	place[last] = Number(value);
}
const runs = Number(values.runs);
const middle = (list: number[]): number =>
	list.toSorted((a, b) => a - b)[Math.floor(list.length / 2)] ?? 0;
const average = (list: number[]): number =>
	list.reduce((sum, each) => sum + each, 0) / Math.max(1, list.length);
const percent = (share: number): string => `${Math.round(share * 100)}%`.padStart(4);

const problems: string[] = [];
for (const shift of Object.values(SHIFTS)) {
	if (values.shift && shift.id !== values.shift) continue;
	for (const rule of [FIRST_RULE[shift.id], BETTER_RULE[shift.id]]) {
		if (countWords(rule) > shift.wordLimit)
			problems.push(`${shift.id}: this tool's own rule is over the limit: "${rule}"`);
	}
	const bouncer = shift.bouncer === "choose" ? "pintu" : shift.bouncer;
	console.log(`\n${shift.id}, ${bouncer} on the door, ${runs} shifts each`);
	console.log("  player              wins  work done  minutes left  ends in wave  trapped  calls");
	for (const [name, habits] of Object.entries(PLAYERS)) {
		const all: Outcome[] = [];
		for (let seed = 1; seed <= runs; seed++) all.push(await play(shift, bouncer, habits, seed));
		const wins = all.filter((each) => each.won);
		const work = middle(all.map((each) => each.work));
		const ends = middle(all.map((each) => each.wave + each.through));
		console.log(
			`  ${name.padEnd(18)} ${percent(wins.length / runs)}  ${percent(work).padStart(9)}  ${String(middle(wins.map((each) => each.minutesLeft))).padStart(12)}  ${ends.toFixed(1).padStart(12)}  ${average(
				all.map((each) => each.trapped),
			)
				.toFixed(1)
				.padStart(7)}  ${average(all.map((each) => each.calls))
				.toFixed(1)
				.padStart(5)}`,
		);
		if (values.verbose) {
			for (const each of all.slice(0, 5)) console.log(`      ${JSON.stringify(each)}`);
		}
		if (name === "careful" && (ends < 3.25 || ends > 3.85 || wins.length < runs * 0.8)) {
			problems.push(
				`${shift.id}: a careful player should finish about halfway through wave 3 (got ${ends.toFixed(1)}, ${percent(wins.length / runs).trim()} win)`,
			);
		}
		if (name === "careless" && (work < 0.6 || work > 0.75)) {
			problems.push(
				`${shift.id}: a careless player should end between 60% and 75% (got ${percent(work).trim()})`,
			);
		}
		if (!["careful", "careless", "never looks up"].includes(name) && wins.length > runs * 0.1) {
			problems.push(
				`${shift.id}: somebody who ${name} still wins ${percent(wins.length / runs).trim()} of the time`,
			);
		}
	}
}
console.log(
	problems.length === 0 ? "\nbalance: all good" : `\nbalance: ${problems.length} to look at`,
);
for (const line of problems) console.log(`  - ${line}`);
if (problems.length > 0) process.exitCode = 1;
