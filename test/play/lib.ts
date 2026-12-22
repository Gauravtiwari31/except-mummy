// Shared by the play-test tools. They drive the Microsoft Edge that is already
// installed, never download a browser, and stop everything they start.

import { mkdir, readFile, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { dirname, extname, join } from "node:path";
import { pathToFileURL } from "node:url";
import { chromium } from "playwright";
import type { Browser, CDPSession, Locator, Page } from "playwright";
import { build, type Plugin, type Rollup } from "vite";
import type { ShiftId, WorldView } from "../../src/shared/contract.ts";
import { insideThePage } from "./inside.ts";

const ROOT = join(import.meta.dirname, "../..");
export const SHOTS = join(import.meta.dirname, "shots");

export const SHIFTS: ShiftId[] = ["hostel", "library", "bus", "nani", "hackathon"];

export const SIZES = {
	laptop: { width: 1366, height: 768, touch: false },
	small: { width: 1280, height: 640, touch: false },
	phone: { width: 390, height: 844, touch: true },
	sideways: { width: 844, height: 390, touch: true },
} as const;
export type SizeName = keyof typeof SIZES;

/** A sensible rule for each shift, inside its word limit. */
export const GOOD_RULE: Record<ShiftId, string> = {
	hostel: "Block everyone except Mummy",
	library: "Only Mummy, and Rohit when he talks about the project slides",
	bus: "Only bank OTPs and Papa. No offers, no groups, no shows",
	nani: "Only Mummy and Nani themselves. No other relatives, shops, shows or groups",
	hackathon: "Only organisers about rules or the deadline, and Tara about the bug. Nobody else",
};

export const wait = (ms: number): Promise<void> => new Promise((done) => setTimeout(done, ms));

/* ---------- Starting and stopping ---------- */

const TYPES: Record<string, string> = {
	".html": "text/html; charset=utf-8",
	".js": "text/javascript",
	".css": "text/css",
	".json": "application/json",
	".svg": "image/svg+xml",
	".png": "image/png",
	".woff": "font/woff",
	".woff2": "font/woff2",
};

/** Puts the running world on `window.mummy` even outside mock mode, so that a tool can watch it. */
const showTheWorld: Plugin = {
	name: "show-the-world",
	enforce: "pre",
	transform(code, id) {
		if (!id.replaceAll("\\", "/").endsWith("/client/world/world.ts")) return;
		const shown = code.replace(
			"new ShiftWorld(options)",
			"(window.mummy = new ShiftWorld(options))",
		);
		if (shown === code)
			throw new Error("world.ts no longer creates its world the way test/play/lib.ts expects");
		return shown;
	},
};

/**
 * Builds the browser half of the game as it is right now and serves it from memory.
 * Nobody saving a file can reload the page in the middle of a test, and nothing is
 * left running afterwards. There is no server half, so this only suits mock mode.
 */
async function snapshot(): Promise<{ base: string; stop: () => void }> {
	const built = await build({
		root: ROOT,
		configFile: false,
		logLevel: "error",
		build: { write: false, minify: false, reportCompressedSize: false },
		plugins: [showTheWorld],
	});
	const files = new Map<string, string | Uint8Array>();
	for (const { output } of (Array.isArray(built) ? built : [built]) as Rollup.RollupOutput[]) {
		for (const file of output)
			files.set(`/${file.fileName}`, file.type === "chunk" ? file.code : file.source);
	}
	const server = createServer(async (request, response) => {
		const path = new URL(request.url ?? "/", "http://here").pathname;
		const file = path === "/" ? "/index.html" : path;
		const body =
			files.get(file) ?? (await readFile(join(ROOT, "public", file)).catch(() => undefined));
		response.writeHead(body === undefined ? 404 : 200, {
			"content-type": TYPES[extname(file)] ?? "text/plain",
		});
		response.end(body);
	});
	await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
	const address = server.address() as { port: number };
	const stop = (): void => {
		server.closeAllConnections();
		server.close();
	};
	return { base: `http://127.0.0.1:${address.port}`, stop };
}

/** Collects what a tool finds. Anything in it makes the command fail. */
export class Report {
	readonly problems: string[] = [];
	bad(where: string, what: string): void {
		const line = `${where}: ${what}`;
		if (!this.problems.includes(line)) this.problems.push(line);
	}
}

/** Runs a tool against a fresh snapshot, or the copy at `url`, and always cleans up. */
export async function run(
	name: string,
	url: string | undefined,
	job: (tools: { base: string; browser: Browser; report: Report }) => Promise<void>,
): Promise<void> {
	const started = Date.now();
	const report = new Report();
	let stop = (): void => {};
	let browser: Browser | undefined;
	try {
		const game = url ? { base: url.replace(/\/$/, ""), stop } : await snapshot();
		stop = game.stop;
		browser = await chromium.launch({ channel: "msedge", headless: true });
		await job({ base: game.base, browser, report });
	} catch (error) {
		report.bad(name, error instanceof Error ? error.message : String(error));
	} finally {
		await browser?.close();
		stop();
	}
	const seconds = Math.round((Date.now() - started) / 1000);
	if (report.problems.length === 0) console.log(`\n${name}: all good, ${seconds} s`);
	else {
		console.log(`\n${name}: ${report.problems.length} to look at, ${seconds} s`);
		for (const line of report.problems) console.log(`  - ${line}`);
		process.exitCode = 1;
	}
}

/* ---------- One player's window ---------- */

export interface Visit {
	page: Page;
	touch: boolean;
	cdp: CDPSession;
	/** Everything the browser complained about, in order, without repeats. */
	complaints: string[];
}

export async function visit(
	browser: Browser,
	address: string,
	size: SizeName,
	options: { touch?: boolean; reducedMotion?: boolean } = {},
): Promise<Visit> {
	const { width, height } = SIZES[size];
	const touch = options.touch ?? SIZES[size].touch;
	const context = await browser.newContext({
		viewport: { width, height },
		hasTouch: touch,
		isMobile: touch,
		locale: "en-IN",
		timezoneId: "Asia/Kolkata",
		reducedMotion: options.reducedMotion ? "reduce" : "no-preference",
		permissions: ["clipboard-read", "clipboard-write"],
	});
	await context.addInitScript(insideThePage);
	const page = await context.newPage();
	page.setDefaultTimeout(6000);

	const complaints: string[] = [];
	const complain = (text: string): void => {
		if (!complaints.includes(text)) complaints.push(text);
	};
	page.on("console", (message) => {
		const type = message.type();
		if (type !== "error" && type !== "warning") return;
		complain(`console ${type}: ${message.text().slice(0, 300)} (${message.location().url})`);
	});
	page.on("pageerror", (error) => complain(`crash: ${error.message}`));
	page.on("requestfailed", (request) => {
		complain(`request failed: ${request.url()} ${request.failure()?.errorText ?? ""}`);
	});
	page.on("response", (response) => {
		if (response.status() >= 400) complain(`${response.status()} from ${response.url()}`);
	});
	page.on("dialog", (dialog) => {
		complain(`a browser pop-up opened: ${dialog.message()}`);
		void dialog.dismiss();
	});

	const cdp = await context.newCDPSession(page);
	await page.goto(address, { waitUntil: "load" });
	await page.evaluate(() => document.fonts.ready.then(() => true));
	return { page, touch, cdp, complaints };
}

/** The mock address, where no AI is called. With a shift it jumps straight into a wave. */
export function mock(
	base: string,
	jump?: { shift: ShiftId; wave?: number; seed?: number },
): string {
	const query = new URLSearchParams({ mock: "1" });
	if (jump) {
		query.set("shift", jump.shift);
		query.set("wave", String(jump.wave ?? 1));
		query.set("seed", String(jump.seed ?? 5));
	}
	return `${base}/?${query}`;
}

/* ---------- Looking ---------- */

export type ScreenName =
	| "title"
	| "briefing"
	| "slate"
	| "algorithm"
	| "result"
	| "play"
	| "scroll";

export interface Spot {
	x: number;
	y: number;
}
export interface Look {
	screen: ScreenName | "unknown";
	/** Seconds on the game's own clock, which a tool may have sped up. */
	time: number;
	view: WorldView | null;
	/** Junk inside the room, and where it is on the page. */
	intruders: ({ id: string; state: string } & Spot)[];
	door: { phase: string; id: string; vip: boolean; letIn: boolean | null } | null;
	log: { trapped: number; calls: number; letIn: number; keptOut: number } | null;
	/** Somebody you turned away is on the phone. */
	calling: boolean;
	trap: ({ hold: number; dodgesLeft: number; mustRelease: boolean } & Spot) | null;
	events: number;
	/** Changes whenever something a player could notice changes. */
	mark: string;
}

/** What is on screen now. Every guess about how the game names things is in here. */
export const look = (page: Page): Promise<Look> =>
	page.evaluate(() => {
		window.tester.listen();
		const world = window.mummy;
		const visible = (element: Element): boolean =>
			element.checkVisibility({ opacityProperty: true, visibilityProperty: true });
		const over = [...document.querySelectorAll<HTMLElement>("#screens [data-screen], #screens > *")]
			.filter(visible)
			.map((element) => element.dataset.screen ?? element.id ?? element.className)
			.filter(Boolean);
		const from = world?.view;
		const view: WorldView | null = from
			? {
					clock: from.clock,
					minutesLeft: from.minutesLeft,
					work: from.work,
					flow: from.flow,
					focusing: from.focusing,
					wave: from.wave,
					waves: from.waves,
					waiting: from.waiting,
					oyes: from.oyes,
					trapped: from.trapped,
					rule: from.rule,
				}
			: null;
		const names = ["title", "briefing", "slate", "algorithm", "result"];
		const told = over.map((text) => names.find((name) => text.includes(name))).filter(Boolean);
		const screen = told.at(-1) ?? (view ? (view.trapped ? "scroll" : "play") : "unknown");

		// The two panels sit side by side, or street above room on a tall window.
		const stage = document.querySelector("#stage")?.getBoundingClientRect();
		const place = (panel: "street" | "room", x: number, y: number): { x: number; y: number } => {
			if (!stage) return { x: 0, y: 0 };
			const tall = stage.height > stage.width;
			const fit = tall
				? Math.min(stage.width / 760, stage.height / (620 + 620 * (760 / 520)))
				: Math.min(stage.width / 1280, stage.height / 620);
			if (tall) {
				const roomFit = (fit * 760) / 520;
				return panel === "street"
					? { x: stage.left + x * fit, y: stage.top + y * fit }
					: { x: stage.left + x * roomFit, y: stage.top + 620 * fit + y * roomFit };
			}
			const left = stage.left + (stage.width - 1280 * fit) / 2 + (panel === "room" ? 760 * fit : 0);
			const top = stage.top + (stage.height - 620 * fit) / 2;
			return { x: left + x * fit, y: top + y * fit };
		};
		const scene = world?.scene;
		const intruders = (scene?.actors ?? [])
			.filter((actor) => actor.state === "intruding" || actor.state === "tugging")
			.map((actor) => ({
				id: actor.ping.id,
				state: actor.state,
				...place(actor.place, actor.x, actor.y - 55),
			}));
		const door = scene
			? {
					phase: scene.door.phase,
					id: scene.door.actor?.ping.id ?? "",
					vip: scene.door.actor?.ping.truth === "vip",
					letIn: scene.door.letIn,
				}
			: null;
		const trap =
			scene?.trap && stage
				? {
						hold: scene.trap.hold,
						dodgesLeft: scene.trap.dodgesLeft,
						mustRelease: scene.trap.mustRelease,
						x: stage.left + scene.trap.spot.x * stage.width,
						y: stage.top + scene.trap.spot.y * stage.height,
					}
				: null;
		const log = world
			? {
					trapped: world.log.timesTrapped,
					calls: world.log.callsTaken,
					letIn: world.log.letIn.length,
					keptOut: world.log.keptOut.length,
				}
			: null;
		const events = window.tester.events.length;
		const words = document.body.innerText.replace(/\s+/g, " ").slice(0, 600);
		return {
			screen: screen as Look["screen"],
			time: performance.now() / 1000,
			view,
			log,
			calling: Boolean(scene?.call),
			intruders,
			door,
			trap,
			events,
			mark: [
				screen,
				view?.minutesLeft.toFixed(2),
				view?.work.toFixed(3),
				scene?.time.toFixed(1),
				events,
				words,
			].join("|"),
		};
	});

/** Waits for something to be true, and says clearly what was there instead if it never is. */
export async function until(
	page: Page,
	what: string,
	test: (now: Look) => boolean,
	ms = 8000,
): Promise<Look> {
	const end = Date.now() + ms;
	for (;;) {
		const now = await look(page);
		if (test(now)) return now;
		if (Date.now() > end)
			throw new Error(`never saw ${what}. Still on "${now.screen}" after ${ms / 1000} s`);
		await wait(40);
	}
}

/* ---------- Checking ---------- */

const BROKEN = /\b(undefined|null|NaN|Infinity|lorem|TODO)\b|\[object/;
/** Real names that must never appear in the game. */
const REAL_NAMES =
	/\b(whatsapp|instagram|facebook|youtube|tiktok|netflix|snapchat|telegram|twitter|spotify|gmail|google|flipkart|amazon|myntra|meesho|swiggy|zomato|blinkit|zepto|paytm|phonepe|hotstar|cricbuzz|dream11|adda|adda247|mybank|maggi|pubg|bgmi|free fire|clash of clans|candy crush|linkedin|reddit|discord|chatgpt|gemini|pappu)\b/i;

/** Finds text and controls that a player would call broken, on the page and on the canvas. */
export async function inspect(page: Page): Promise<string[]> {
	const { found, words, width } = await page.evaluate(() => {
		const found: string[] = [];
		const root = document.documentElement;
		if (root.scrollWidth > innerWidth + 1) {
			found.push(`the page scrolls sideways (${root.scrollWidth} px in a ${innerWidth} px window)`);
		}
		const label = (element: Element): string =>
			(element.textContent?.trim() || element.getAttribute("aria-label") || element.tagName)
				.replace(/\s+/g, " ")
				.slice(0, 50);
		const scrolls = (element: Element): boolean => {
			for (let up: Element | null = element; up && up !== document.body; up = up.parentElement) {
				if (/auto|scroll/.test(getComputedStyle(up).overflowY) && up.scrollHeight > up.clientHeight)
					return true;
			}
			return root.scrollHeight > innerHeight + 1;
		};
		const fingers = matchMedia("(pointer: coarse)").matches;
		for (const element of document.body.querySelectorAll<HTMLElement>("*")) {
			if (!element.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
			const style = getComputedStyle(element);
			const box = element.getBoundingClientRect();
			const forReaders =
				box.width < 2 || box.height < 2 || style.clipPath !== "none" || style.clip !== "auto";
			if (forReaders || element.closest("[aria-hidden=true], svg, canvas")) continue;
			const ownText = [...element.childNodes].some(
				(node) => node.nodeType === 3 && node.textContent?.trim(),
			);
			const control = element.matches("button, a, input, textarea, select, [role=button]");
			if (!ownText && !control) continue;
			const name = `"${label(element)}"`;
			const size = Number.parseFloat(style.fontSize);
			const typing = element.matches("input, textarea");
			if (box.right > innerWidth + 1 || box.left < -1) found.push(`runs off the side: ${name}`);
			if ((box.bottom > innerHeight + 1 || box.top < -1) && !scrolls(element)) {
				found.push(`runs off the top or bottom and cannot be scrolled to: ${name}`);
			}
			if (!typing && style.display !== "inline" && element.scrollWidth > element.clientWidth + 2) {
				found.push(`text wider than its box: ${name}`);
			}
			if (ownText && size < 14.9) found.push(`small text, ${size.toFixed(1)} px: ${name}`);
			if (fingers && control && !typing && (box.width < 40 || box.height < 40)) {
				found.push(`hard to tap, ${Math.round(box.width)} x ${Math.round(box.height)} px: ${name}`);
			}
		}
		return { found, words: document.body.innerText, width: innerWidth };
	});

	const canvas = await page.evaluate(() => window.tester.readCanvas());
	for (const { text, left, right, px, placed } of canvas) {
		if (!placed) continue;
		const name = `"${text.slice(0, 50)}"`;
		if (right > 0 && left < width && (right > width + 2 || left < -2))
			found.push(`canvas text cut by the edge: ${name}`);
		if (px > 0 && px < 11) found.push(`tiny canvas text, ${px.toFixed(1)} px: ${name}`);
	}
	for (const text of [words, ...canvas.map((word) => word.text)]) {
		const broken = BROKEN.exec(text);
		if (broken)
			found.push(`broken text: "${text.slice(Math.max(0, broken.index - 20), broken.index + 30)}"`);
		const real = REAL_NAMES.exec(text);
		if (real) found.push(`real name: "${real[0]}"`);
	}
	return [...new Set(found)];
}

/** Frame rate from the gaps between frames, in real time. */
export function frameReport(gaps: number[]): string {
	if (gaps.length === 0) return "no frames";
	const total = gaps.reduce((sum, gap) => sum + gap, 0);
	const slow = gaps.filter((gap) => gap > 34).length;
	return `${Math.round((gaps.length / total) * 1000)} a second, worst ${Math.round(Math.max(...gaps))} ms, ${slow} slow of ${gaps.length}`;
}

/* ---------- Hands ---------- */

/** Puts a finger down, moves it, or lifts it. */
export async function finger(
	cdp: CDPSession,
	type: "touchStart" | "touchMove" | "touchEnd",
	{ x, y }: Spot = { x: 0, y: 0 },
): Promise<void> {
	await cdp.send("Input.dispatchTouchEvent", {
		type,
		touchPoints: type === "touchEnd" ? [] : [{ x, y, id: 1, radiusX: 12, radiusY: 12, force: 1 }],
	});
}

const nameOf = (target: Locator): Promise<string> =>
	target.evaluate((element) =>
		(element.textContent?.trim() || element.getAttribute("aria-label") || element.tagName).slice(
			0,
			50,
		),
	);

/** Moves to a control with Tab, the way a player without a mouse has to. */
export async function tabTo(page: Page, target: Locator): Promise<void> {
	for (let presses = 0; presses < 60; presses++) {
		if (await target.evaluate((element) => element === document.activeElement)) return;
		await page.keyboard.press("Tab");
	}
	throw new Error(`"${await nameOf(target)}" cannot be reached with the Tab key`);
}

/** Uses a control the way this player would: Tab and Enter, or a real tap in its middle. */
export async function press({ page, touch, cdp }: Visit, target: Locator): Promise<void> {
	await target.waitFor({ state: "visible" });
	if (!touch) {
		await tabTo(page, target);
		await page.keyboard.press("Enter");
		return;
	}
	await target.scrollIntoViewIfNeeded();
	const box = await target.boundingBox();
	if (!box) throw new Error(`"${await nameOf(target)}" has no size`);
	const middle = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
	const cover = await target.evaluate((element, at) => {
		const top = document.elementFromPoint(at.x, at.y);
		return top && (element.contains(top) || top.contains(element))
			? ""
			: (top?.outerHTML.slice(0, 80) ?? "nothing");
	}, middle);
	if (cover) throw new Error(`"${await nameOf(target)}" is covered by ${cover}`);
	await finger(cdp, "touchStart", middle);
	await finger(cdp, "touchEnd");
}

/* ---------- Pictures ---------- */

/** One picture with every screenshot on it, labelled, to check them all at a glance. */
export async function contactSheet(
	browser: Browser,
	shots: { file: string; label: string }[],
	out: string,
	cell: number,
	columns: number,
): Promise<void> {
	const figures = await Promise.all(
		shots.map(async ({ file, label }) => {
			const data = (await readFile(file)).toString("base64");
			const safe = label.replace(/[&<>]/g, (sign) => `&#${sign.charCodeAt(0)};`);
			return `<figure><img src="data:image/png;base64,${data}"><figcaption>${safe}</figcaption></figure>`;
		}),
	);
	const style = `body{margin:8px;background:#777;display:grid;grid-template-columns:repeat(${columns},${cell}px);gap:8px;width:max-content;align-items:start}
figure{margin:0;background:#fff}img{width:100%;display:block}figcaption{font:600 13px sans-serif;padding:3px 5px}`;
	const source = out.replace(/\.png$/, ".html");
	await mkdir(dirname(out), { recursive: true });
	await writeFile(
		source,
		`<!doctype html><meta charset="utf-8"><style>${style}</style>${figures.join("")}`,
	);
	const page = await browser.newPage({
		viewport: { width: columns * (cell + 8) + 8, height: 600 },
	});
	await page.goto(pathToFileURL(source).href);
	await page.screenshot({ path: out, fullPage: true });
	await page.close();
}
