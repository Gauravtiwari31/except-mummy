// Plays against a server that is slow, silent, broken or talking nonsense. The game must
// stay playable every time, never wait more than a few seconds, and be honest on screen
// when no AI is reading the rule. The server is faked in the browser, so no AI is used.
//   node test/play/outage.ts [--only slow]

import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import { parseArgs } from "node:util";
import type { Route } from "playwright";
import type { DoorReply, DoorRequest, Ping, WaveReply } from "../../src/shared/contract.ts";
import { contactSheet, inspect, look, run, SHOTS, until, visit, wait } from "./lib.ts";
import { keys, mainButton } from "./player.ts";

const { values } = parseArgs({ options: { url: { type: "string" }, only: { type: "string" } } });

type Answer = (route: Route, job: "door" | "wave") => Promise<void>;
const later =
	(ms: number, then: Answer): Answer =>
	async (route, job) => {
		await wait(ms);
		await then(route, job);
	};
const say = (route: Route, body: unknown, status = 200): Promise<void> =>
	route.fulfill({ status, json: body });

/** A well-behaved server: lets Mummy in and nobody else. */
const good: Answer = async (route, job) => {
	if (job === "door") {
		const { pings } = route.request().postDataJSON() as DoorRequest;
		const verdicts = pings.map(({ id, from }) => ({ id, p: from === "Mummy" ? 0.95 : 0.05 }));
		return say(route, { source: "ai", verdicts } satisfies DoorReply);
	}
	return say(route, {
		source: "ai",
		taunt: "You wrote Mummy. So did I.",
		exploit: "Mummy",
		pings: wave(),
	} satisfies WaveReply);
};
const wave = (change: Partial<Ping> = {}): Ping[] =>
	Array.from({ length: 6 }, (_, index) => ({
		id: `fake-${index}`,
		app: "ShopKaro",
		icon: "🛒",
		kind: "shop",
		from: `Shop ${index}`,
		text: "Two for one, only tonight.",
		truth: "bait",
		reveal: "a shop",
		revealIcon: "🛍️",
		trick: "A second shop",
		...change,
	}));
const nasty = `<img src=x onerror="window.somethingRan=1">`;

interface Outage {
	answer: Answer;
	/** True when no AI is answering, so the game has to say so. */
	asleep: boolean;
}
const OUTAGES: Record<string, Outage> = {
	"a server that works": { answer: good, asleep: false },
	"no connection at all": { answer: (route) => route.abort("internetdisconnected"), asleep: true },
	"a server that never answers": { answer: () => new Promise(() => {}), asleep: true },
	"a slow server, 3 seconds": { answer: later(3000, good), asleep: false },
	"a very slow server, 12 seconds": { answer: later(12_000, good), asleep: true },
	"error 500": { answer: (route) => say(route, { error: "oops" }, 500), asleep: true },
	"too many requests": { answer: (route) => say(route, { error: "slow_down" }, 429), asleep: true },
	"a web page instead of an answer": {
		answer: (route) =>
			route.fulfill({
				status: 200,
				contentType: "text/html",
				body: "<h1>Welcome to the hotel wifi</h1>",
			}),
		asleep: true,
	},
	"empty answers": {
		answer: (route, job) =>
			say(
				route,
				job === "door"
					? { source: "ai", verdicts: [] }
					: { source: "ai", taunt: "", exploit: "", pings: [] },
			),
		asleep: false,
	},
	"nonsense numbers": {
		answer: (route, job) =>
			job === "wave"
				? good(route, job)
				: say(route, {
						source: "ai",
						verdicts: [{ id: "who", p: 9 }, { id: "h1-reel", p: "yes" }, { p: null }],
					}),
		asleep: false,
	},
	"visitors with tags and endless names": {
		answer: (route, job) =>
			job === "door"
				? good(route, job)
				: say(route, {
						source: "ai",
						taunt: `${nasty} ${"You wrote a rule. ".repeat(20)}`,
						exploit: nasty,
						pings: wave({
							from: `${nasty}${"Mummy".repeat(30)}`,
							text: `${nasty} ${"word ".repeat(100)}`,
							reveal: "a ".repeat(100),
						}),
					}),
		asleep: false,
	},
	"the backup admitted by the server": {
		answer: (route, job) =>
			job === "door"
				? say(route, {
						source: "backup",
						verdicts: (route.request().postDataJSON() as DoorRequest).pings.map(({ id }) => ({
							id,
							p: 0.1,
						})),
					})
				: say(route, { source: "backup", taunt: "Nice rule.", exploit: "", pings: wave() }),
		asleep: true,
	},
};

await run("outage", values.url, async ({ base, browser, report }) => {
	await mkdir(join(SHOTS, "outage"), { recursive: true });
	const jobs = Object.entries(OUTAGES).filter(
		([name]) => !values.only || name.includes(values.only),
	);
	if (jobs.length === 0)
		throw new Error(`--only matches none of: ${Object.keys(OUTAGES).join(", ")}`);
	const shots: { file: string; label: string }[] = [];
	const workers = Array.from({ length: 4 }, async () => {
		for (let next = jobs.shift(); next; next = jobs.shift()) {
			const [name, { answer, asleep }] = next;
			const bad = (what: string): void => report.bad(name, what);
			const visitor = await visit(browser, "about:blank", "laptop");
			const { page } = visitor;
			const shoot = async (where: string): Promise<void> => {
				const file = join(
					SHOTS,
					"outage",
					`${name}-${where}.png`.replaceAll(/[^a-z0-9.-]+/gi, "-"),
				);
				await page.screenshot({ path: file, animations: "disabled" });
				shots.push({ file, label: `${name}: ${where}` });
				for (const what of await inspect(page)) bad(`on the ${where}, ${what}`);
				if (await page.evaluate(() => "somethingRan" in window))
					bad(`on the ${where}, text from the server ran as code`);
			};
			try {
				await page.route("**/api/door", (route) => answer(route, "door"));
				await page.route("**/api/wave", (route) => answer(route, "wave"));
				// Not mock mode: the game must really ask.
				await page.goto(`${base}/?shift=hostel&wave=1&seed=5`);
				const hands = keys(visitor);
				await until(page, "the street", (now) => now.screen === "play", 9000);
				const heard = new Set<string>();
				const listen = async (): Promise<void> => {
					const text = await page.evaluate(() => document.body.innerText);
					const canvas = (await page.evaluate(() => window.tester.readCanvas()))
						.map((word) => word.text)
						.join(" ");
					if (/asleep/i.test(`${text} ${canvas}`)) heard.add("asleep");
				};
				const first = await look(page);
				let longest = 0;
				let waitingSince = 0;
				let lastClock = first.view?.minutesLeft;
				const start = Date.now();
				// One wave takes about 27 seconds. Watch it at normal speed: waiting is what this is about.
				for (;;) {
					const now = await look(page);
					if (now.screen !== "play" && now.screen !== "scroll") break;
					if (now.door?.phase === "waiting") waitingSince ||= Date.now();
					else {
						if (waitingSince) longest = Math.max(longest, Date.now() - waitingSince);
						waitingSince = 0;
					}
					for (const who of now.intruders) await hands.throwOut(who);
					if ((Date.now() - start) % 1500 < 120) await listen();
					if (Date.now() - start > 60_000)
						throw new Error(`wave 1 was not over after a minute. Door "${now.door?.phase}"`);
					lastClock = now.view?.minutesLeft;
					await wait(60);
				}
				if (longest > 5000)
					bad(`the player watched him wait ${Math.round(longest / 1000)} seconds for one answer`);
				if (lastClock === first.view?.minutesLeft)
					bad("the clock never moved in the whole first wave");
				await until(page, "the Algorithm", (now) => now.screen === "algorithm", 3000);
				const opened = Date.now();
				await wait(600);
				await listen();
				await shoot("Algorithm");
				let button = await mainButton(page);
				while (!button || !(await button.isEnabled())) {
					if (Date.now() - opened > 7000)
						throw new Error("the Algorithm's screen never let the player go on");
					await wait(100);
					button = await mainButton(page);
				}
				if (Date.now() - opened > 5000)
					bad(
						`the Algorithm kept the player for ${Math.round((Date.now() - opened) / 1000)} seconds`,
					);
				await wait(400);
				await listen();
				await hands.use(button);
				await until(
					page,
					"wave 2",
					(now) => now.screen === "play" && now.view?.wave === 2 && now.door?.phase === "reading",
					12_000,
				);
				await listen();
				await shoot("wave 2");
				if (asleep && !heard.has("asleep")) bad("no AI is answering, but the game never says so");
				if (!asleep && heard.has("asleep")) bad("the AI answered, but the game says it is asleep");
			} catch (error) {
				bad(error instanceof Error ? error.message.split("\n")[0] : String(error));
			}
			// The browser itself logs failed requests. Only other complaints are the game's fault.
			for (const line of visitor.complaints)
				if (!/Failed to load resource|request failed|from http.*\/api\//.test(line)) bad(line);
			await page.context().close();
		}
	});
	await Promise.all(workers);
	shots.sort((a, b) => a.label.localeCompare(b.label));
	const sheet = join(SHOTS, "sheet-outage.png");
	if (shots.length > 0) await contactSheet(browser, shots, sheet, 380, 4);
	console.log(`${shots.length} pictures, ${sheet}`);
});
