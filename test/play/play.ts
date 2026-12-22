// Plays a whole shift in a real browser through the real controls.
//   node test/play/play.ts                      keyboard on a laptop and touch on a phone, both careful
//   node test/play/play.ts --style careless     any player from habits.ts
//   node test/play/play.ts --shift bus --wave 3 --speed 1 --hands touch --size sideways --url http://localhost:5300
//
// Reports how it ended, console errors, frame rate, and anything that stood still for five seconds.

import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { isPlayerName, PLAYERS } from "./habits.ts";
import {
	frameReport,
	inspect,
	mock,
	run,
	SHIFTS,
	SHOTS,
	SIZES,
	type SizeName,
	visit,
} from "./lib.ts";
import { keys, playToTheEnd, thumbs } from "./player.ts";

const { values } = parseArgs({
	options: {
		url: { type: "string" },
		shift: { type: "string" },
		wave: { type: "string" },
		style: { type: "string", default: "careful" },
		hands: { type: "string" },
		size: { type: "string" },
		speed: { type: "string", default: "2" },
	},
});
const { style } = values;
if (!isPlayerName(style)) throw new Error(`--style is one of: ${Object.keys(PLAYERS).join(", ")}`);
const shift = SHIFTS.find((id) => id === (values.shift ?? "hostel"));
if (!shift) throw new Error(`--shift is one of: ${SHIFTS.join(", ")}`);
const isSize = (name: string): name is SizeName => Object.hasOwn(SIZES, name);

const plans: { hands: "keys" | "touch"; size: SizeName }[] = [];
if (values.hands !== "touch") plans.push({ hands: "keys", size: "laptop" });
if (values.hands !== "keys") plans.push({ hands: "touch", size: "phone" });
if (values.size) {
	if (!isSize(values.size)) throw new Error(`--size is one of: ${Object.keys(SIZES).join(", ")}`);
	for (const plan of plans) plan.size = values.size;
}

await run("play", values.url, async ({ base, browser, report }) => {
	await mkdir(SHOTS, { recursive: true });
	await Promise.all(
		plans.map(async ({ hands, size }) => {
			const name = `${shift}, ${style}, ${hands} on a ${size}`;
			// Any shift but the first is reached with a link, so this also tests the links.
			const jump =
				values.shift || values.wave ? { shift, wave: Number(values.wave ?? 1) } : undefined;
			const visitor = await visit(browser, mock(base, jump), size, { touch: hands === "touch" });
			const { page } = visitor;
			await page.evaluate((speed) => window.tester.setSpeed(speed), Number(values.speed));
			const ugly = new Map<string, string>();
			const story = await playToTheEnd(
				visitor,
				hands === "touch" ? thumbs(visitor) : keys(visitor),
				PLAYERS[style],
				shift,
				report,
				name,
				240_000,
				async (screen) => {
					for (const what of await inspect(page)) if (!ugly.has(what)) ugly.set(what, screen);
				},
			);
			const frames = frameReport(await page.evaluate(() => window.tester.frames()));
			await page.screenshot({ path: join(SHOTS, `play-${hands}-end.png`) });
			for (const line of visitor.complaints) report.bad(name, line);
			for (const [what, screen] of ugly) report.bad(name, `on "${screen}", ${what}`);
			console.log(
				[
					"",
					name,
					`  ended    ${story.ended}, ${Math.round(story.work * 100)}% done, ${story.minutesLeft} minutes left, in wave ${story.wave}`,
					`  on the way  trapped ${story.trapped}, calls ${story.calls}, threw out ${story.thrownOut}, ${Math.round(story.seconds)} game seconds`,
					`  screens  ${story.screens.join(" > ")}`,
					`  frames   ${frames}`,
				].join("\n"),
			);
		}),
	);
});
