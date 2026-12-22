// Checks that controls never leak or stick: a letter typed into the rule must not kick
// somebody out, a held Space must not press a button, and a long press must not open a menu.
//   node test/play/controls.ts [--only space]

import { parseArgs } from "node:util";
import type { Page } from "playwright";
import { look, mock, run, until, visit, type Visit, wait } from "./lib.ts";
import { barButton, mainButton, ruleBox, thumbs } from "./player.ts";

const { values } = parseArgs({ options: { url: { type: "string" }, only: { type: "string" } } });

/** Typing this presses every game key there is. */
const EVERY_KEY = "refer a peer from my form, mum";

type Check = (visitor: Visit, expect: (truth: boolean, what: string) => void) => Promise<void>;

const canvasText = async (page: Page): Promise<string> =>
	(await page.evaluate(() => window.tester.readCanvas())).map(({ text }) => text).join(" | ");
const isPaused = async (page: Page): Promise<boolean> => /paused/i.test(await canvasText(page));
const muteLabel = (page: Page): Promise<string> =>
	barButton(page, /mute|sound/i).evaluate(
		(button) =>
			`${button.getAttribute("aria-pressed")}${button.getAttribute("aria-label")}${button.textContent}`,
	);
/** A held key sends keydown again and again. */
async function holdSpace(page: Page, repeats: number): Promise<void> {
	for (let index = 0; index < repeats; index++) {
		await page.keyboard.down("Space");
		await wait(35);
	}
}
/** The player goes to another tab and comes back. */
const leaveTab = (page: Page, hidden: boolean): Promise<void> =>
	page.evaluate((away) => {
		Object.defineProperty(document, "visibilityState", {
			configurable: true,
			get: () => (away ? "hidden" : "visible"),
		});
		Object.defineProperty(document, "hidden", { configurable: true, get: () => away });
		if (away) window.dispatchEvent(new Event("blur"));
		document.dispatchEvent(new Event("visibilitychange", { bubbles: true }));
		if (!away) window.dispatchEvent(new Event("focus"));
	}, hidden);

const atTheStreet = (page: Page) =>
	until(page, "the street", (now) => now.screen === "play" && now.door !== null);
/** Shift 1 only starts counting after the first visitor, so wait for that. */
const working = (page: Page) =>
	until(page, "work going up", (now) => now.view?.focusing === true, 9000);

const CHECKS: Record<string, { at?: "phone"; wave?: number; job: Check }> = {
	"typing the rule in the briefing": {
		wave: 0,
		async job({ page }, expect) {
			await until(page, "the title", (now) => now.screen === "title");
			await (await mainButton(page))?.click();
			await until(page, "the briefing", (now) => now.screen === "briefing");
			const box = ruleBox(page);
			await box.focus();
			await page.keyboard.press("Control+A");
			await page.keyboard.type(EVERY_KEY, { delay: 12 });
			expect(
				(await box.inputValue()) === EVERY_KEY,
				`typed "${EVERY_KEY}", the slate shows "${await box.inputValue()}"`,
			);
			expect((await look(page)).screen === "briefing", "a letter in the rule left the briefing");
		},
	},
	"typing the rule in the middle of a wave": {
		async job({ page }, expect) {
			const before = await atTheStreet(page);
			const sound = await muteLabel(page);
			await page.keyboard.press("r");
			await until(page, "the slate", (now) => now.screen === "slate");
			const box = ruleBox(page);
			const first = await box.inputValue();
			expect(
				first === before.view?.rule,
				`R opened the slate with "${first}" instead of the rule "${before.view?.rule}"`,
			);
			expect(
				await box.evaluate((element) => element === document.activeElement),
				"the slate opened but you can't type straight away",
			);
			await page.keyboard.press("Control+A");
			await page.keyboard.type(EVERY_KEY, { delay: 12 });
			expect(
				(await box.inputValue()) === EVERY_KEY,
				`typed "${EVERY_KEY}", the slate shows "${await box.inputValue()}"`,
			);
			const after = await look(page);
			expect(after.screen === "slate", "a letter in the rule closed the slate");
			expect(after.view?.oyes === before.view?.oyes, "typing an e used up an Oye");
			expect((await muteLabel(page)) === sound, "typing an m switched the sound");
			expect(!(await isPaused(page)), "typing a p paused the game");
			await page.keyboard.press("Enter");
			const back = await atTheStreet(page);
			expect(
				back.view?.rule === EVERY_KEY,
				`Enter in the slate should use the new rule, the game has "${back.view?.rule}"`,
			);
		},
	},
	"Escape in the slate keeps the old rule": {
		async job({ page }, expect) {
			const before = await atTheStreet(page);
			await page.keyboard.press("r");
			await until(page, "the slate", (now) => now.screen === "slate");
			await page.keyboard.press("Control+A");
			await page.keyboard.type("something else");
			await page.keyboard.press("Escape");
			const after = await atTheStreet(page);
			expect(
				after.view?.rule === before.view?.rule,
				`Escape changed the rule to "${after.view?.rule}"`,
			);
			await wait(200);
			expect(!(await isPaused(page)), "the Escape that closed the slate also paused the game");
		},
	},
	"holding Space while the slate opens": {
		async job({ page }, expect) {
			await atTheStreet(page);
			const before = (await look(page)).view?.rule;
			await holdSpace(page, 6);
			await working(page);
			await page.keyboard.press("r");
			await until(page, "the slate", (now) => now.screen === "slate");
			await holdSpace(page, 12);
			const now = await look(page);
			expect(now.screen === "slate", "a held Space closed the slate");
			expect(
				(await ruleBox(page).inputValue()) === before,
				`a held Space typed into the rule: "${await ruleBox(page).inputValue()}"`,
			);
			expect(now.view?.focusing === false, "still working while the slate is open");
			await page.keyboard.up("Space");
			await page.keyboard.press("Escape");
			await atTheStreet(page);
			await wait(400);
			expect(
				(await look(page)).view?.focusing === false,
				"working by itself after the slate closed, with no key held",
			);
			await holdSpace(page, 4);
			await wait(200);
			expect(
				(await look(page)).view?.focusing === true,
				"Space no longer works after the slate was open",
			);
			await page.keyboard.up("Space");
		},
	},
	"holding Space while the wave ends": {
		async job({ page }, expect) {
			await atTheStreet(page);
			await page.evaluate(() => window.tester.setSpeed(8));
			await page.keyboard.down("Space");
			await until(page, "the Algorithm", (now) => now.screen === "algorithm", 15_000);
			await page.evaluate(() => window.tester.setSpeed(1));
			await holdSpace(page, 30);
			await page.keyboard.up("Space");
			await wait(700);
			expect(
				(await look(page)).screen === "algorithm",
				"a held Space skipped the Algorithm's whole screen",
			);
			const box = ruleBox(page);
			if ((await box.count()) > 0)
				expect(!/\s{2,}|\s$/.test(await box.inputValue()), "a held Space typed into the rule");
		},
	},
	"leaving the tab with Space held": {
		async job({ page }, expect) {
			await atTheStreet(page);
			await holdSpace(page, 6);
			await working(page);
			await leaveTab(page, true);
			await wait(300);
			const away = await look(page);
			await wait(1200);
			const later = await look(page);
			expect(later.view?.work === away.view?.work, "work went on while the tab was hidden");
			expect(
				later.view?.minutesLeft === away.view?.minutesLeft,
				"the clock ran while the tab was hidden",
			);
			await page.keyboard.up("Space");
			await leaveTab(page, false);
			await wait(400);
			const back = await look(page);
			expect(back.view?.work === away.view?.work, "still working after coming back, with no key held");
			expect(
				await isPaused(page),
				"coming back drops you straight into the game instead of a paused one",
			);
		},
	},
	"Space after a click on the bar": {
		async job({ page }, expect) {
			await atTheStreet(page);
			await until(
				page,
				"the first visitor to be dealt with",
				(now) => (now.log?.keptOut ?? 0) + (now.log?.letIn ?? 0) > 0,
				9000,
			);
			const mute = barButton(page, /mute|sound/i);
			await mute.click();
			const after = await muteLabel(page);
			await holdSpace(page, 6);
			await wait(300);
			expect(
				(await look(page)).view?.focusing === true,
				"Space doesn't work after a click on the sound button",
			);
			await page.keyboard.up("Space");
			await wait(100);
			expect((await muteLabel(page)) === after, "Space pressed the sound button again");
		},
	},
	"one long E uses one Oye": {
		async job({ page }, expect) {
			await until(page, "a stamp", (now) => now.door?.phase === "stamped", 9000);
			for (let index = 0; index < 25; index++) {
				await page.keyboard.down("e");
				await wait(35);
			}
			await page.keyboard.up("e");
			expect(
				(await look(page)).view?.oyes === 1,
				`holding E left ${(await look(page)).view?.oyes} Oyes, it should use one of two`,
			);
		},
	},
	"P pauses and P goes on": {
		async job({ page }, expect) {
			await atTheStreet(page);
			await page.keyboard.press("p");
			await wait(250);
			expect(await isPaused(page), "P doesn't show that the game is paused");
			const before = (await look(page)).mark;
			await wait(900);
			expect((await look(page)).mark === before, "something still moves while paused");
			await page.keyboard.press("p");
			await wait(300);
			expect(!(await isPaused(page)), "a second P doesn't go on");
			await page.keyboard.press("Escape");
			await wait(250);
			expect(await isPaused(page), "Escape doesn't pause");
			await page.keyboard.press("Escape");
			await wait(250);
			expect(!(await isPaused(page)), "a second Escape doesn't go on");
		},
	},
	"keys inside The Scroll": {
		async job({ page }, expect) {
			await atTheStreet(page);
			await page.evaluate(() => window.mummy?.setRule(""));
			await page.evaluate(() => window.tester.setSpeed(3));
			await until(
				page,
				"somebody at the desk",
				(now) => now.intruders.some(({ state }) => state === "tugging"),
				12_000,
			);
			await page.keyboard.down("Space");
			await until(page, "The Scroll", (now) => now.screen === "scroll", 6000);
			await page.evaluate(() => window.tester.setSpeed(1));
			await holdSpace(page, 20);
			const held = await look(page);
			expect(
				(held.trap?.hold ?? 0) < 0.05,
				"a Space already down when The Scroll opened counts as putting it down",
			);
			await page.keyboard.up("Space");
			const before = await look(page);
			for (const key of ["r", "e", "f"]) await page.keyboard.press(key);
			await wait(200);
			const after = await look(page);
			expect(
				after.screen === "scroll",
				`R, E or F opened "${after.screen}" from inside The Scroll`,
			);
			expect(after.view?.oyes === before.view?.oyes, "E used an Oye inside The Scroll");
			for (let grabs = 0; grabs < 6 && (await look(page)).screen === "scroll"; grabs++) {
				await holdSpace(page, 40);
				await page.keyboard.up("Space");
				await wait(120);
			}
			expect(
				(await look(page)).screen !== "scroll",
				"six long holds of Space don't get you out of The Scroll",
			);
		},
	},
	"a long press on a phone": {
		at: "phone",
		async job(visitor, expect) {
			const { page } = visitor;
			await atTheStreet(page);
			await page.evaluate(() => {
				document.addEventListener("contextmenu", (event) => {
					setTimeout(
						() => event.defaultPrevented || document.body.setAttribute("data-menu-opened", ""),
					);
				});
			});
			const hands = thumbs(visitor);
			await until(
				page,
				"the first visitor to be dealt with",
				(now) => (now.log?.keptOut ?? 0) + (now.log?.letIn ?? 0) > 0,
				9000,
			);
			await hands.work(true);
			await wait(1600);
			const held = await look(page);
			expect(held.view?.focusing === true, "a long press on the room doesn't work");
			const strange = await page.evaluate(() => ({
				menu: document.body.hasAttribute("data-menu-opened"),
				selected: String(getSelection()),
				scrolled: scrollX + scrollY + (visualViewport?.offsetTop ?? 0),
				zoom: visualViewport?.scale ?? 1,
			}));
			expect(!strange.menu, "a long press opens the browser's menu");
			expect(strange.selected === "", `a long press selects text: "${strange.selected}"`);
			expect(strange.scrolled === 0, "a long press scrolls the page");
			expect(strange.zoom === 1, `the page is zoomed to ${strange.zoom}`);
			await hands.work(false);
			await wait(300);
			expect(
				(await look(page)).view?.focusing === false,
				"still working after the thumb was lifted",
			);
		},
	},
	"turning the phone in the middle of a wave": {
		at: "phone",
		wave: 2,
		async job({ page }, expect) {
			const before = await atTheStreet(page);
			await wait(1500);
			await page.setViewportSize({ width: 844, height: 390 });
			await wait(500);
			const after = await look(page);
			expect(after.screen === "play", `turning the phone went to "${after.screen}"`);
			expect(
				after.view?.wave === before.view?.wave && after.view?.rule === before.view?.rule,
				"turning the phone started something new",
			);
			const fits = await page.evaluate(() => {
				const box = document.querySelector("#stage")?.getBoundingClientRect();
				return Boolean(
					box &&
					box.right <= innerWidth + 1 &&
					box.bottom <= innerHeight + 1 &&
					box.width > innerWidth * 0.6,
				);
			});
			expect(fits, "the stage doesn't fit the turned phone");
			await page.setViewportSize({ width: 390, height: 844 });
			await wait(300);
			expect((await look(page)).screen === "play", "turning it back left the game");
		},
	},
};

await run("controls", values.url, async ({ base, browser, report }) => {
	const jobs = Object.entries(CHECKS).filter(
		([name]) => !values.only || name.toLowerCase().includes(values.only.toLowerCase()),
	);
	if (jobs.length === 0)
		throw new Error(`--only matches none of: ${Object.keys(CHECKS).join(", ")}`);
	const workers = Array.from({ length: 4 }, async () => {
		for (let next = jobs.shift(); next; next = jobs.shift()) {
			const [name, { at, wave = 1, job }] = next;
			const address = wave === 0 ? mock(base) : mock(base, { shift: "hostel", wave });
			const visitor = await visit(browser, address, at ?? "laptop");
			const before = report.problems.length;
			try {
				await job(visitor, (truth, what) => {
					if (!truth) report.bad(name, what);
				});
			} catch (error) {
				report.bad(
					name,
					`could not finish: ${error instanceof Error ? error.message.split("\n")[0] : error}`,
				);
			}
			for (const line of visitor.complaints) report.bad(name, line);
			console.log(`${report.problems.length === before ? "ok  " : "BAD "} ${name}`);
			await visitor.page.context().close();
		}
	});
	await Promise.all(workers);
});
