// Plays hundreds of evenings in a few seconds, without a browser, to see how hard the game is.
//   node test/play/balance.ts [--runs 200] [--shift hostel] [--verbose]
//   node test/play/balance.ts --keywords                 the bouncers without AI, as with ?mock=1
//   node test/play/balance.ts --set pace.bus=0.7 --set call.minutes=9
//
// --set tries another number from tuning.ts for this run only. The bouncers answer as the real AI
// did when record.ts asked it, about the written bait. Run record.ts again after changing a prompt
// or a visitor.
//
// The target: somebody who never fixes the ready-made rule loses by a little and wins one time in
// four, one good fix wins two times in three or more, a careful player always wins with 5 to 15
// minutes to spare, and every lazy trick loses. Monday is the kindest evening, Friday the hardest.

import { readFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { TUNING, WORK_PACE } from "../../src/client/world/tuning.ts";
import { countWords } from "../../src/shared/contract.ts";
import { SHIFTS } from "../../src/shared/content/index.ts";
import { FIRST_RULE, GREAT_RULE, type Habits, type PlayerName, PLAYERS } from "./habits.ts";
import { type Outcome, play, recordedDoor } from "./simulate.ts";

const { values } = parseArgs({
	options: {
		runs: { type: "string", default: "200" },
		shift: { type: "string" },
		verbose: { type: "boolean", default: false },
		set: { type: "string", multiple: true, default: [] },
		keywords: { type: "boolean", default: false },
	},
});
for (const change of values.set) {
	const [path, value] = change.split("=");
	const steps = path.split(".");
	const last = steps.pop() ?? "";
	let place = { ...TUNING, pace: WORK_PACE } as unknown as Record<string, unknown>;
	for (const step of steps) place = (place[step] ?? {}) as Record<string, unknown>;
	if (typeof place[last] !== "number" || !Number.isFinite(Number(value))) {
		throw new Error(`there is no number called "${path}" in tuning.ts`);
	}
	place[last] = Number(value);
}

const verdicts = readFileSync(new URL("./verdicts.json", import.meta.url), "utf8");
const door = values.keywords
	? undefined
	: recordedDoor(JSON.parse(verdicts) as Record<string, number>);
const runs = Number(values.runs);
const middle = (list: number[]): number =>
	list.toSorted((a, b) => a - b)[Math.floor(list.length / 2)] ?? 0;
const average = (list: number[]): number =>
	list.reduce((sum, each) => sum + each, 0) / Math.max(1, list.length);
const percent = (share: number): string => `${Math.round(share * 100)}%`;

const problems: string[] = [];
const summary: string[] = [];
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
		"  player                  wins  work done  minutes left  ends in wave  junk in  trapped  calls",
	);
	/** Average minutes left, counting a lost shift as none. */
	const left = {} as Record<PlayerName, number>;
	const wonBy = {} as Record<PlayerName, number>;
	for (const [name, habits] of Object.entries(PLAYERS) as [PlayerName, Habits][]) {
		const all: Outcome[] = [];
		for (let seed = 1; seed <= runs; seed++)
			all.push(await play(shift, bouncer, habits, seed, door));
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
				average(all.map(({ intruders }) => intruders))
					.toFixed(1)
					.padStart(7),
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

		wonBy[name] = wins;
		const off = (low: number, high: number) => wins < low || wins > high;
		if (name === "never fixes the rule") {
			if (off(0.15, 0.35)) bad(`never fixing the rule should win about 25% (now ${percent(wins)})`);
			if (work < 0.8 || work > 0.92)
				bad(`never fixing the rule should be a near miss (now ${percent(work)} done)`);
		}
		if (name === "fixes it once" && off(0.65, 0.84))
			bad(`fixing the rule once should win 65 to 80% (now ${percent(wins)})`);
		if (name === "careful" && wins < 0.9)
			bad(`a careful player should nearly always win (now ${percent(wins)})`);
		if (name === "careful" && (left[name] < 5 || left[name] > 16))
			bad(`a careful player should have 5 to 15 minutes left (now ${left[name].toFixed(1)})`);
		const lazy =
			name === "lets everybody in" || name === "blocks everybody" || name === "never works";
		if (lazy && wins >= 0.05) bad(`somebody who ${name} still wins ${percent(wins)} of the time`);
	}
	summary.push(
		`${shift.id.padEnd(10)} ${Object.entries(wonBy)
			.slice(0, 3)
			.map(([name, wins]) => `${name} ${percent(wins)}`)
			.join(", ")}`,
	);
}
console.log(`\n${summary.join("\n")}`);
console.log(
	problems.length === 0 ? "\nbalance: all good" : `\nbalance: ${problems.length} to look at`,
);
for (const line of problems) console.log(`  - ${line}`);
if (problems.length > 0) process.exitCode = 1;
