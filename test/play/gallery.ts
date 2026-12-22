// Photographs every screen and every shift at four window sizes, and checks each one for
// text that is cut, tiny, broken or off the edge.
//   node test/play/gallery.ts                 all sizes, all shifts
//   node test/play/gallery.ts --size phone --shift bus
//   node test/play/gallery.ts --copy ../team/shots
//
// Pictures go to test/play/shots/<size>/, and shots/sheet-<size>.png shows them all at once.
// A screen that cannot be reached is a failure, never a gap in the sheet.

import { copyFile, mkdir, rm } from "node:fs/promises";
import { join } from "node:path";
import { parseArgs } from "node:util";
import type { Browser, Page } from "playwright";
import type { ShiftId } from "../../src/shared/contract.ts";
import {
	contactSheet,
	inspect,
	look,
	type Look,
	mock,
	type Report,
	run,
	SHIFTS,
	SHOTS,
	SIZES,
	type SizeName,
	until,
	visit,
	type Visit,
	wait,
} from "./lib.ts";
import { PLAYERS } from "./habits.ts";
import { type Hands, keys, mainButton, playToTheEnd, thumbs } from "./player.ts";

const { values } = parseArgs({
	options: {
		url: { type: "string" },
		size: { type: "string" },
		shift: { type: "string" },
		copy: { type: "string" },
	},
});
const sizes = (Object.keys(SIZES) as SizeName[]).filter(
	(size) => !values.size || size === values.size,
);
const shifts = SHIFTS.filter((shift) => !values.shift || shift === values.shift);
if (sizes.length === 0) throw new Error(`--size is one of: ${Object.keys(SIZES).join(", ")}`);
if (shifts.length === 0) throw new Error(`--shift is one of: ${SHIFTS.join(", ")}`);

const DAYS: Record<ShiftId, RegExp> = {
	hostel: /mon/i,
	library: /tue/i,
	bus: /wed/i,
	nani: /thu/i,
	hackathon: /fri/i,
};

interface Shot {
	file: string;
	label: string;
}

/** Everything for one window size: takes pictures, and writes down what is missing or ugly. */
class Album {
	readonly shots: Shot[] = [];
	/** Windows open right now. A failed stop must not leave one behind. */
	readonly windows = new Set<Visit>();
	private readonly folder: string;
	private readonly size: SizeName;
	private readonly report: Report;

	constructor(size: SizeName, report: Report) {
		this.size = size;
		this.report = report;
		this.folder = join(SHOTS, size);
	}

	async take(page: Page, label: string): Promise<void> {
		// Time almost stops for the picture. Not quite, or every timer would fire at once.
		await page.evaluate(() => window.tester.setSpeed(0.02));
		const file = join(this.folder, `${label.replaceAll(/[^a-z0-9]+/gi, "-").toLowerCase()}.png`);
		await page.screenshot({ path: file, animations: "disabled" });
		this.shots.push({ file, label });
		for (const what of await inspect(page)) this.report.bad(`${this.size}, ${label}`, what);
		await page.evaluate(() => window.tester.setSpeed(1));
	}

	/** Runs one stop of the tour. If it goes wrong the rest still happens, but the tool fails. */
	async stop(label: string, job: () => Promise<void>): Promise<void> {
		try {
			await job();
		} catch (error) {
			const why = error instanceof Error ? error.message.split("\n")[0] : String(error);
			console.log(`  ${this.size}, ${label}: ${why}`);
			this.report.bad(`${this.size}, ${label}`, `could not get there: ${why}`);
		} finally {
			for (const { page } of this.windows) await page.context().close();
			this.windows.clear();
		}
	}
}

/** Lets the game run fast until something is true. */
async function hurry(
	page: Page,
	what: string,
	test: (now: Look) => boolean,
	speed: number,
	ms: number,
): Promise<Look> {
	await page.evaluate((to) => window.tester.setSpeed(to), speed);
	try {
		return await until(page, what, test, ms);
	} finally {
		await page.evaluate(() => window.tester.setSpeed(1));
	}
}

const handsOf = (visitor: Visit): Hands => (visitor.touch ? thumbs(visitor) : keys(visitor));
const setRule = (page: Page, rule: string): Promise<void> =>
	page.evaluate((next) => window.mummy?.setRule(next), rule);

async function tour(
	browser: Browser,
	base: string,
	size: SizeName,
	report: Report,
): Promise<Shot[]> {
	const album = new Album(size, report);
	const open = async (address: string): Promise<Visit> => {
		const visitor = await visit(browser, address, size);
		album.windows.add(visitor);
		return visitor;
	};
	const close = async (visitor: Visit, label: string): Promise<void> => {
		for (const line of visitor.complaints) report.bad(`${size}, ${label}`, line);
		album.windows.delete(visitor);
		await visitor.page.context().close();
	};

	// If neither the title nor a wave can be opened there is nothing to photograph.
	let alive = false;
	await album.stop("title", async () => {
		const visitor = await open(mock(base));
		await until(visitor.page, "the title", (now) => now.screen === "title");
		await wait(400);
		await album.take(visitor.page, "title");
		alive = true;
		await close(visitor, "title");
	});

	await album.stop("jump link", async () => {
		const visitor = await open(mock(base, { shift: shifts[0] }));
		await until(visitor.page, "the street", (now) => now.screen === "play");
		alive = true;
		await close(visitor, "jump link");
	});
	if (!alive) return album.shots;

	for (const shift of shifts) {
		await album.stop(`${shift} briefing`, async () => {
			const visitor = await open(mock(base));
			await until(visitor.page, "the title", (now) => now.screen === "title");
			const day = visitor.page
				.locator("#screens")
				.getByRole("button", { name: DAYS[shift] })
				.first();
			const radio = visitor.page
				.locator("#screens")
				.getByRole("radio", { name: DAYS[shift] })
				.first();
			if ((await day.count()) > 0) await day.click();
			else if ((await radio.count()) > 0) await radio.check({ force: true });
			else if (shift !== "hostel") throw new Error(`the title has no way to choose ${shift}`);
			if ((await look(visitor.page)).screen === "title")
				await (await mainButton(visitor.page))?.click();
			await until(visitor.page, "the briefing", (now) => now.screen === "briefing");
			await wait(400);
			await album.take(visitor.page, `${shift} briefing`);
			await close(visitor, `${shift} briefing`);
		});

		await album.stop(`${shift} street`, async () => {
			const visitor = await open(mock(base, { shift }));
			const { page } = visitor;
			const hands = handsOf(visitor);
			await hurry(page, "somebody at the door", (now) => now.door?.phase === "reading", 2, 6000);
			await wait(500);
			await album.take(page, `${shift} reading`);
			await hurry(page, "a stamp", (now) => now.door?.phase === "stamped", 2, 5000);
			await wait(350);
			await album.take(page, `${shift} stamp`);
			await hurry(
				page,
				"the second visitor",
				(now) => (now.log?.keptOut ?? 0) + (now.log?.letIn ?? 0) >= 2,
				3,
				8000,
			);
			await hands.work(true);
			await wait(1500);
			await album.take(page, `${shift} working`);
			await hands.work(false);

			await setRule(page, "");
			await hurry(page, "somebody in the room", (now) => now.intruders.length > 0, 2, 9000);
			await album.take(page, `${shift} unmasked`);
			await hurry(page, "The Scroll", (now) => now.screen === "scroll", 2, 9000);
			await wait(900);
			await album.take(page, `${shift} scroll`);
			await close(visitor, `${shift} street`);
		});

		await album.stop(`${shift} call`, async () => {
			const visitor = await open(mock(base, { shift, wave: 2 }));
			const { page } = visitor;
			await until(page, "the wave", (now) => now.screen === "play");
			await setRule(page, "Block everyone");
			await hurry(page, "a call", (now) => now.calling, 5, 14_000);
			await wait(500);
			await album.take(page, `${shift} call`);
			await close(visitor, `${shift} call`);
		});

		await album.stop(`${shift} algorithm`, async () => {
			const visitor = await open(mock(base, { shift }));
			const { page } = visitor;
			await until(page, "the wave", (now) => now.screen === "play");
			await handsOf(visitor).openSlate();
			await until(page, "the slate", (now) => now.screen === "slate");
			await wait(300);
			await album.take(page, `${shift} slate`);
			await (await mainButton(page))?.click();
			await until(page, "the street again", (now) => now.screen === "play");
			await hurry(page, "the Algorithm", (now) => now.screen === "algorithm", 8, 14_000);
			await wait(200);
			await album.take(page, `${shift} algorithm, first moment`);
			await wait(2500);
			await album.take(page, `${shift} algorithm`);
			await close(visitor, `${shift} algorithm`);
		});
	}

	const last = shifts.at(-1) ?? "hostel";
	for (const [label, player] of [
		["won", "great rule, head down"],
		["lost", "never works"],
	] as const) {
		await album.stop(`${last} ${label}`, async () => {
			const visitor = await open(mock(base, { shift: last, wave: 3 }));
			const { page } = visitor;
			await until(page, "the wave", (now) => now.screen === "play");
			await page.evaluate(() => window.tester.setSpeed(8));
			const name = `${size}, ${last} ${label}`;
			const story = await playToTheEnd(
				visitor,
				handsOf(visitor),
				PLAYERS[player],
				last,
				report,
				name,
				25_000,
			);
			if (story.ended === "never") throw new Error("the shift never reached a result");
			await page.evaluate(() => window.tester.setSpeed(1));
			await wait(900);
			await album.take(page, `${last} ${label}`);
			await close(visitor, `${last} ${label}`);
		});
	}
	return album.shots;
}

await run("gallery", values.url, async ({ base, browser, report }) => {
	for (const size of sizes) {
		await rm(join(SHOTS, size), { recursive: true, force: true });
		await mkdir(join(SHOTS, size), { recursive: true });
	}
	await Promise.all(
		sizes.map(async (size) => {
			const shots = await tour(browser, base, size, report);
			if (shots.length === 0) return;
			const sheet = join(SHOTS, `sheet-${size}.png`);
			const tall = SIZES[size].height > SIZES[size].width;
			await contactSheet(browser, shots, sheet, tall ? 190 : 380, tall ? 9 : 5);
			console.log(`${size}: ${shots.length} pictures, ${sheet}`);
			if (values.copy) await copyFile(sheet, join(values.copy, `p-sheet-${size}.png`));
		}),
	);
});
