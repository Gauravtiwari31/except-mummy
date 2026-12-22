// Asks the real bouncers about every visitor once and keeps the answers in verdicts.json, so that
// balance.ts can play the game people really get without paying for AI again.
//   node test/play/record.ts [--url http://localhost:5300]    about 170 neurons for all five evenings

import { readFileSync, writeFileSync } from "node:fs";
import { parseArgs } from "node:util";
import type { DoorReply, PingFace } from "../../src/shared/contract.ts";
import { SHIFTS } from "../../src/shared/content/index.ts";
import { FIRST_RULE, GREAT_RULE } from "./habits.ts";
import { cardKey, laterWave } from "./simulate.ts";

const { values } = parseArgs({
	options: { url: { type: "string", default: "http://localhost:5300" } },
});
const file = new URL("./verdicts.json", import.meta.url);
const known = JSON.parse(readFileSync(file, "utf8")) as Record<string, number>;
let spent = 0;

for (const shift of Object.values(SHIFTS)) {
	const bouncer = shift.bouncer === "choose" ? "pintu" : shift.bouncer;
	const first = FIRST_RULE[shift.id];
	const great = GREAT_RULE[shift.id];
	// Both hand-picked waves, where there are two.
	const second = [...laterWave(shift, 2, first, 0), ...laterWave(shift, 2, first, 1)].filter(
		({ id }, i, all) => all.findIndex((other) => other.id === id) === i,
	);
	const meets: [rule: string, pings: PingFace[]][] = [
		[first, [...shift.openers, ...second, ...laterWave(shift, 3, first)]],
		[great, [...second, ...laterWave(shift, 3, great)]],
	];
	for (const [rule, pings] of meets) {
		const open = pings.filter((ping) => known[cardKey(bouncer, rule, ping)] === undefined);
		for (let from = 0; from < open.length; from += 12) {
			const some = open.slice(from, from + 12);
			const response = await fetch(`${values.url}/api/door`, {
				method: "POST",
				headers: { "content-type": "application/json" },
				body: JSON.stringify({ bouncer, rule, pings: some }),
			});
			const reply = (await response.json()) as DoorReply;
			if (!response.ok || reply.source === "backup") {
				console.log(`${shift.id}: no AI answer (${response.status}), left out`);
				continue;
			}
			some.forEach((ping, i) => {
				known[cardKey(bouncer, rule, ping)] = reply.verdicts[i]?.p ?? 0;
			});
			spent += 1;
		}
	}
	writeFileSync(file, `${JSON.stringify(known, null, "\t")}\n`);
}
console.log(`${spent} questions asked, ${Object.keys(known).length} verdicts kept`);
