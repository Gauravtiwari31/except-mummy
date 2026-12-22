// A test player with real hands. One kind can only press keys, the other can only
// touch the glass, so each finds what the other would never notice.

import type { Locator, Page } from "playwright";
import { layOut } from "../../src/client/draw/layout.ts";
import { ROOM } from "../../src/client/draw/places.ts";
import type { ShiftId } from "../../src/shared/contract.ts";
import type { Habits } from "./habits.ts";
import {
	look,
	type Look,
	type Report,
	type ScreenName,
	type Spot,
	tabTo,
	type Visit,
	wait,
} from "./lib.ts";

export interface Hands {
	/** Presses a button. */
	use(target: Locator): Promise<void>;
	/** Replaces what is in a text box. */
	write(box: Locator, text: string): Promise<void>;
	work(on: boolean): Promise<void>;
	throwOut(who: Spot): Promise<void>;
	overrule(): Promise<void>;
	openSlate(): Promise<void>;
	/** Holds or lets go of "Put it down" inside The Scroll. */
	grip(on: boolean, button: Spot): Promise<void>;
}

/** Keyboard only. A held key repeats, as it does on a real keyboard. */
export function keys({ page }: Visit): Hands {
	let held = false;
	let repeat: ReturnType<typeof setInterval> | undefined;
	const hold = async (on: boolean): Promise<void> => {
		if (on === held) return;
		held = on;
		clearInterval(repeat);
		if (!on) {
			await page.keyboard.up("Space");
			return;
		}
		await page.keyboard.down("Space");
		const since = Date.now();
		repeat = setInterval(() => {
			if (held && Date.now() - since > 450)
				page.keyboard.down("Space").catch(() => clearInterval(repeat));
		}, 40);
	};
	/** Another key ends the repeat of the first, but the first is still down. */
	const tap = async (key: string): Promise<void> => {
		clearInterval(repeat);
		await page.keyboard.press(key);
	};
	return {
		async use(target) {
			await tabTo(page, target);
			await tap("Enter");
		},
		async write(box, text) {
			await tabTo(page, box);
			await tap("Control+A");
			if (text) await page.keyboard.type(text, { delay: 5 });
			else await tap("Delete");
		},
		work: hold,
		throwOut: () => tap("f"),
		overrule: () => tap("e"),
		openSlate: () => tap("r"),
		grip: (on) => hold(on),
	};
}

/** Two thumbs on glass. The first one works, the second one does everything else. */
export function thumbs({ page, cdp }: Visit): Hands {
	const down = new Map<1 | 2, Spot>();
	const send = async (
		type: "touchStart" | "touchMove" | "touchEnd",
		thumbsSent: Iterable<[number, Spot]>,
	): Promise<void> => {
		const touchPoints = [...thumbsSent].map(([id, { x, y }]) => ({
			x,
			y,
			id,
			radiusX: 12,
			radiusY: 12,
			force: 1,
		}));
		await cdp.send("Input.dispatchTouchEvent", { type, touchPoints });
	};
	const press = async (thumb: 1 | 2, at: Spot): Promise<void> => {
		down.set(thumb, at);
		await send("touchStart", down);
	};
	/** Edge wants to be told which finger leaves the glass. */
	const lift = async (thumb: 1 | 2): Promise<void> => {
		const at = down.get(thumb);
		if (!at) return;
		down.delete(thumb);
		await send("touchEnd", [[thumb, at]]);
	};
	const tap = async (target: Locator): Promise<void> => {
		await target.scrollIntoViewIfNeeded();
		const box = await target.boundingBox();
		if (!box) throw new Error("tried to tap something with no size");
		const middle = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
		const cover = await target.evaluate((element, at) => {
			const top = document.elementFromPoint(at.x, at.y);
			return top && (element.contains(top) || top.contains(element))
				? ""
				: (top?.outerHTML.slice(0, 80) ?? "nothing");
		}, middle);
		if (cover) throw new Error(`"${await target.innerText()}" is covered by ${cover}`);
		await press(2, middle);
		await wait(40);
		await lift(2);
	};
	return {
		use: tap,
		async write(box, text) {
			await tap(box);
			await box.evaluate((element) => (element as HTMLTextAreaElement).select());
			// A phone keyboard inserts text without telling the page which key it was.
			if (text) await page.keyboard.insertText(text);
			else await page.keyboard.press("Backspace");
		},
		async work(on) {
			if (on === down.has(1)) return;
			if (on) await press(1, await workSpot(page));
			else await lift(1);
		},
		async throwOut(who) {
			await press(2, who);
			for (const step of [1, 2, 3]) {
				down.set(2, { x: who.x - step * 22, y: who.y - step * 10 });
				await send("touchMove", down);
			}
			await lift(2);
		},
		overrule: () => tap(barButton(page, /oye|overrule/i)),
		openSlate: () => tap(barButton(page, /rule|slate/i)),
		async grip(on, button) {
			if (on === down.has(1)) return;
			if (on) await press(1, button);
			else await lift(1);
		},
	};
}

/** The middle of the laptop, where nobody ever stands. */
async function workSpot(page: Page): Promise<Spot> {
	const box = await page.locator("#stage").boundingBox();
	if (!box) throw new Error("there is no stage to work on");
	const { room } = layOut(box.width, box.height);
	const { x, y, w, h } = ROOM.screen;
	return {
		x: box.x + room.x + (x + w / 2 - room.left) * room.scale,
		y: box.y + room.y + (y + h / 2 - room.top) * room.scale,
	};
}

export const barButton = (page: Page, name: RegExp): Locator =>
	page.locator("#game").getByRole("button", { name }).first();

/** The one button that moves the player on: the marked one, or else the biggest. */
export async function mainButton(page: Page): Promise<Locator | null> {
	const found = await page.evaluate(() => {
		for (const old of document.querySelectorAll("[data-tester-main]"))
			old.removeAttribute("data-tester-main");
		const buttons = [...document.querySelectorAll<HTMLButtonElement>("#screens button")].filter(
			(button) => button.checkVisibility({ opacityProperty: true, visibilityProperty: true }),
		);
		const size = (button: Element): number =>
			button.getBoundingClientRect().width * button.getBoundingClientRect().height;
		const best =
			buttons.find((button) => button.matches("[data-main]")) ??
			buttons.toSorted((a, b) => size(b) - size(a))[0];
		best?.setAttribute("data-tester-main", "");
		return Boolean(best);
	});
	return found ? page.locator("[data-tester-main]") : null;
}

export const ruleBox = (page: Page): Locator => page.locator("#screens textarea:visible").first();

/* ---------- Playing ---------- */

export interface Story {
	ended: "won" | "lost" | "never";
	work: number;
	minutesLeft: number;
	wave: number;
	trapped: number;
	calls: number;
	thrownOut: number;
	/** Game seconds from the first look to the end. */
	seconds: number;
	screens: ScreenName[];
}

const between = ([low, high]: readonly [number, number]): number =>
	low + Math.random() * (high - low);

/**
 * Plays from wherever the game is now to the result screen, handling every screen on the way.
 * Anything that stands still for five seconds is reported.
 */
export async function playToTheEnd(
	visitor: Visit,
	hands: Hands,
	habits: Habits,
	shift: ShiftId,
	report: Report,
	name: string,
	/** Gives up after this many real milliseconds. */
	patience = 240_000,
	onScreen: (screen: ScreenName, now: Look) => Promise<void> = async () => {},
): Promise<Story> {
	const { page } = visitor;
	const rules = habits.rules(shift);
	const screens: ScreenName[] = [];
	const throwAt = new Map<string, number>();
	const seen = new Set<string>();
	let mark = "";
	let markedAt = 0;
	let started = 0;
	let working = true;
	let change = 0;
	let gripAt = 0;
	let judged = "";
	let shoutAt = 0;
	let thrownOut = 0;
	let handledAt = 0;
	let handled = "";

	const story = (now: Look, ended: Story["ended"]): Story => ({
		ended,
		work: now.view?.work ?? 0,
		minutesLeft: now.view?.minutesLeft ?? 0,
		wave: now.view?.wave ?? 0,
		trapped: now.log?.trapped ?? 0,
		calls: now.log?.calls ?? 0,
		thrownOut,
		seconds: now.time - started,
		screens,
	});

	const realStart = Date.now();
	for (;;) {
		const now = await look(page);
		started ||= now.time;
		if (now.mark !== mark) {
			mark = now.mark;
			markedAt = now.time;
		} else if (now.time - markedAt > 5) {
			report.bad(
				name,
				`nothing moved for 5 seconds on "${now.screen}"${now.door ? `, door "${now.door.phase}"` : ""}`,
			);
			markedAt = now.time;
		}
		if (now.time - started > 260 || Date.now() - realStart > patience) {
			report.bad(name, `the shift never ended. Last seen on "${now.screen}"`);
			return story(now, "never");
		}
		if (screens.at(-1) !== now.screen && now.screen !== "unknown") {
			screens.push(now.screen);
			await onScreen(now.screen, now);
		}

		if (now.screen === "unknown") {
			if (now.time - started > 8 && screens.length === 0) {
				report.bad(name, "no screen of the game ever appeared");
				return story(now, "never");
			}
		} else if (now.screen === "result") {
			await hands.work(false);
			return story(now, now.view && now.view.work >= 1 ? "won" : "lost");
		} else if (now.screen === "play") {
			for (const who of now.intruders) {
				if (seen.has(who.id)) continue;
				seen.add(who.id);
				if (Math.random() >= habits.miss) throwAt.set(who.id, now.time + between(habits.notice));
			}
			for (const who of now.intruders) {
				if (now.time < (throwAt.get(who.id) ?? Infinity)) continue;
				await hands.throwOut(who);
				throwAt.set(who.id, now.time + 0.6);
				thrownOut += 1;
			}
			if (now.door?.phase === "stamped" && now.door.id !== judged) {
				judged = now.door.id;
				const wrong = now.door.letIn !== now.door.vip;
				const sees = !now.view?.focusing;
				if (wrong && sees && Math.random() < habits.shouts) shoutAt = now.time + 0.4;
			}
			if (shoutAt && now.time >= shoutAt) {
				shoutAt = 0;
				await hands.overrule();
			}
			if (now.time >= change) {
				if (change) working = !working;
				change = now.time + between(working ? habits.hold : habits.lookUp);
			}
			await hands.work(working);
			gripAt = 0;
		} else if (now.screen === "scroll" && now.trap) {
			throwAt.clear();
			if (!gripAt) {
				await hands.work(false);
				gripAt = now.time + between(habits.enjoy);
			}
			if (now.trap.mustRelease) {
				await hands.grip(false, now.trap);
				gripAt = Math.max(gripAt, now.time + 0.3);
			} else if (now.time >= gripAt) await hands.grip(true, now.trap);
		} else {
			// A page screen: write what is asked, then press the main button.
			await hands.work(false);
			const key = `${now.screen}-${screens.length}`;
			if (handled !== key) {
				handled = key;
				handledAt = now.time;
				await wait(120);
				const wave = now.view?.wave ?? 0;
				const box = ruleBox(page);
				if (now.screen !== "title" && (await box.count()) > 0) {
					await hands.write(box, rules[Math.min(wave, rules.length - 1)]);
				}
			}
			const button = await mainButton(page);
			if (button && (await button.isEnabled())) await hands.use(button);
			else if (now.time - handledAt > 6) {
				report.bad(name, `no way forward on "${now.screen}" for 6 seconds`);
				handledAt = now.time;
			}
			await wait(60);
		}
		await wait(35);
	}
}
