// Plays hundreds of shifts in a few seconds, without a browser, to see how hard the game is.
//   node test/play/balance.ts [--runs 200] [--shift hostel] [--verbose]
//   node test/play/balance.ts --set work.perSecond=0.009 --set call.minutes=9
//
// --set tries another number from tuning.ts for this run only.
//
// The target: a careful player finishes about halfway through wave 3, a careless one
// runs out of time with 60 to 75% done, every lazy trick loses, and a better rule is
// worth more than quick eyes.

import { parseArgs } from "node:util";
import { mixWave } from "../../src/client/world/mix.ts";
import { createRandom } from "../../src/client/world/random.ts";
import { TUNING } from "../../src/client/world/tuning.ts";
import { createWorld } from "../../src/client/world/world.ts";
import type {
	BouncerId,
	Ping,
	PingFace,
	Shift,
	WorldEvent,
	WorldInput,
} from "../../src/shared/contract.ts";
import { countWords } from "../../src/shared/contract.ts";
import { backupDoor, SHIFTS } from "../../src/shared/content/index.ts";
import { FIRST_RULE, GREAT_RULE, type Habits, type PlayerName, PLAYERS } from "./habits.ts";

const STEP = 1 / 60;

interface Outcome {
	won: boolean;
	work: number;
	minutesLeft: number;
	/** Where the shift ended: 3.5 is halfway through wave 3. */
	ended: number;
	trapped: number;
	calls: number;
}

/** The written waves, mixed the way the game mixes them. */
function laterWave(shift: Shift, wave: number): Ping[] {
	const at = Math.min(wave, 3) - 2;
	return mixWave(shift.backupBait[at] ?? [], shift.laterVips[at] ?? []);
}

async function play(
	shift: Shift,
	bouncer: BouncerId,
	habits: Habits,
	seed: number,
): Promise<Outcome> {
	const random = createRandom(seed * 7919 + 13);
	const rules = habits.rules(shift.id);
	const ask = (rule: string, pings: PingFace[]) =>
		Promise.resolve(backupDoor(bouncer, rule, pings));
	const world = createWorld({ shift, bouncer, seed, rule: rules[0], ask });
	const answers = (): Promise<void> => new Promise((done) => setImmediate(done));

	let wave = 1;
	let seconds = 0;
	let working = true;
	let change = random.between(...habits.hold);
	let glanceUntil = 0;
	let dealtWith = 0;
	let waveSize = shift.openers.length;
	let gripAt = 0;
	let shoutAt = -1;
	let end: WorldEvent | undefined;
	const throwAt = new Map<string, number>();

	world.startWave(shift.openers);
	await answers();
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
			input.focus = working && seconds >= glanceUntil;
			for (const [id, at] of throwAt) {
				if (seconds < at || input.flick) continue;
				input.flick = { id, dx: -1, dy: -0.4 };
				throwAt.delete(id);
			}
			if (shoutAt > 0 && seconds >= shoutAt) {
				input.oye = true;
				shoutAt = -1;
			}
		}
		world.update(STEP, input);
		for (const event of world.takeEvents()) {
			if (event.type === "decided" && !event.flipped) {
				dealtWith += 1;
				const isChat = event.ping.kind === "chat" || event.ping.kind === "group";
				if (habits.glance && isChat) glanceUntil = seconds + random.between(...habits.glance);
				const wrong = event.letIn !== (event.ping.truth === "vip");
				const sees = !input.focus || seconds < glanceUntil;
				if (wrong && sees && random.next() < habits.shouts)
					shoutAt = seconds + random.between(0.35, 0.7);
			}
			if (event.type === "intruder") world.scene.elapsed += interruption;
			if (event.type === "intruder" && random.next() >= habits.miss) {
				throwAt.set(event.ping.id, seconds + random.between(...habits.notice));
			}
			if (event.type === "trapped") {
				throwAt.clear();
				gripAt = seconds + random.between(...habits.enjoy);
			}
			if (event.type === "wave-over") {
				wave += 1;
				dealtWith = 0;
				const pings = laterWave(shift, wave);
				waveSize = pings.length;
				world.setRule(rules[Math.min(wave, rules.length) - 1]);
				world.startWave(pings);
				await answers();
			}
			if (event.type === "finished" || event.type === "deadline") end = event;
		}
	}
	return {
		won: end?.type === "finished",
		work: world.view.work,
		minutesLeft: end?.type === "finished" ? end.minutesLeft : 0,
		ended: wave + Math.min(1, dealtWith / waveSize),
		trapped: world.log.timesTrapped,
		calls: world.log.callsTaken,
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
/** Extra game minutes lost the moment junk gets in, on top of what the game does. A what-if. */
const interruption = Number(values.interruption);
for (const change of values.set) {
	const [path, value] = change.split("=");
	const steps = path.split(".");
	const last = steps.pop() ?? "";
	let place = TUNING as unknown as Record<string, unknown>;
	for (const step of steps) place = (place[step] ?? {}) as Record<string, unknown>;
	if (typeof place[last] !== "number" || !Number.isFinite(Number(value))) {
		throw new Error(`there is no number called "${path}" in tuning.ts`);
	}
	place[last] = Number(value);
}

const runs = Number(values.runs);
const middle = (list: number[]): number =>
	list.toSorted((a, b) => a - b)[Math.floor(list.length / 2)] ?? 0;
const average = (list: number[]): number =>
	list.reduce((sum, each) => sum + each, 0) / Math.max(1, list.length);
const percent = (share: number): string => `${Math.round(share * 100)}%`;

const problems: string[] = [];
for (const shift of Object.values(SHIFTS)) {
	if (values.shift && shift.id !== values.shift) continue;
	const bad = (what: string): number => problems.push(`${shift.id}: ${what}`);
	for (const rule of [FIRST_RULE[shift.id], GREAT_RULE[shift.id]]) {
		if (countWords(rule) > shift.wordLimit)
			bad(`this tool's own rule is over the word limit: "${rule}"`);
	}
	const bouncer = shift.bouncer === "choose" ? "pintu" : shift.bouncer;
	console.log(`\n${shift.id}, ${bouncer} on the door, ${runs} shifts each`);
	console.log(
		"  player                  wins  work done  minutes left  ends in wave  trapped  calls",
	);
	/** Average minutes left, counting a lost shift as none. */
	const left = {} as Record<PlayerName, number>;
	for (const [name, habits] of Object.entries(PLAYERS) as [PlayerName, Habits][]) {
		const all: Outcome[] = [];
		for (let seed = 1; seed <= runs; seed++) all.push(await play(shift, bouncer, habits, seed));
		const wins = all.filter(({ won }) => won).length / runs;
		const work = middle(all.map((each) => each.work));
		const ended = middle(all.map((each) => each.ended));
		left[name] = average(all.map((each) => each.minutesLeft));
		console.log(
			[
				`  ${name.padEnd(22)}`,
				percent(wins).padStart(4),
				percent(work).padStart(9),
				left[name].toFixed(1).padStart(12),
				ended.toFixed(1).padStart(12),
				average(all.map(({ trapped }) => trapped))
					.toFixed(1)
					.padStart(7),
				average(all.map(({ calls }) => calls))
					.toFixed(1)
					.padStart(5),
			].join("  "),
		);
		if (values.verbose)
			for (const each of all.slice(0, 5)) console.log(`      ${JSON.stringify(each)}`);

		if (name === "careful" && (ended < 3.25 || ended > 3.85 || wins < 0.8)) {
			bad(
				`a careful player should finish about halfway through wave 3 (now ${ended.toFixed(1)}, wins ${percent(wins)})`,
			);
		}
		if (name === "careless" && (work < 0.6 || work > 0.75)) {
			bad(`a careless player should end between 60% and 75% (now ${percent(work)})`);
		}
		const lazy =
			name === "lets everybody in" || name === "blocks everybody" || name === "never works";
		if (lazy && wins > 0.1) bad(`somebody who ${name} still wins ${percent(wins)} of the time`);
	}
	const order: PlayerName[] = ["great rule, head down", "clever glancer", "first rule, head down"];
	const [great, glancer, first] = order.map((name) => left[name]);
	if (great < glancer)
		bad(
			`quick eyes beat a great rule (${glancer.toFixed(1)} against ${great.toFixed(1)} minutes left)`,
		);
	if (glancer < first)
		bad(
			`never looking up beats clever glances (${first.toFixed(1)} against ${glancer.toFixed(1)} minutes left)`,
		);
}
console.log(
	problems.length === 0 ? "\nbalance: all good" : `\nbalance: ${problems.length} to look at`,
);
for (const line of problems) console.log(`  - ${line}`);
if (problems.length > 0) process.exitCode = 1;
