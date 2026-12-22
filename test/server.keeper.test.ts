import { DatabaseSync } from "node:sqlite";
import { describe, expect, it } from "vite-plus/test";
import { Ledger, type Request, type Sql } from "../src/server/ledger.ts";
import { readLimits } from "../src/server/limits.ts";

/** The real SQL on a real SQLite, with a clock we can turn. */
function setUp(start: string, config?: object) {
	const clock = { now: Date.parse(start) };
	const db = new DatabaseSync(":memory:");
	const sql: Sql = (query, ...values) =>
		db.prepare(query).all(...values) as Record<string, unknown>[];
	return { clock, sql, ledger: new Ledger(sql, readLimits(config), () => clock.now) };
}

let count = 0;
const request = (change: Partial<Request> = {}): Request => ({
	key: `question ${count++}`,
	versions: 1,
	player: "asha",
	address: "hostel",
	neurons: 5,
	...change,
});
const minutes = (n: number) => n * 60_000;
const hours = (n: number) => minutes(n * 60);

describe("Gemini", () => {
	it("allows 8 calls in any minute", () => {
		const { ledger, clock } = setUp("2026-12-22T10:00:00Z");
		const first = Array.from({ length: 10 }, () => ledger.takeGemini("hostel"));
		expect(first.filter(Boolean)).toHaveLength(8);
		clock.now += 59_000;
		expect(ledger.takeGemini("hostel")).toBe(false);
		clock.now += 1000;
		expect(ledger.takeGemini("hostel")).toBe(true);
	});

	it("doesn't let 16 through around the turn of a minute", () => {
		const { ledger, clock } = setUp("2026-12-22T10:00:58Z");
		for (let i = 0; i < 8; i++) ledger.takeGemini("hostel");
		clock.now += 4000;
		expect(ledger.takeGemini("hostel")).toBe(false);
	});

	it("allows 200 a day and starts again at midnight in California", () => {
		const { ledger, clock } = setUp("2026-12-22T09:00:00Z");
		let calls = 0;
		for (let i = 0; i < 230; i++) {
			if (ledger.takeGemini(`home ${i % 4}`)) calls++;
			clock.now += minutes(0.2);
		}
		expect(calls).toBe(200);
		// A new UTC day has begun, but California is still on the 22nd.
		clock.now = Date.parse("2026-12-23T07:59:00Z");
		expect(ledger.takeGemini("hostel")).toBe(false);
		clock.now = Date.parse("2026-12-23T08:00:00Z");
		expect(ledger.takeGemini("hostel")).toBe(true);
	});

	it("rests for 60 seconds after Google says no", () => {
		const { ledger, clock } = setUp("2026-12-22T10:00:00Z");
		ledger.pauseGemini();
		expect(ledger.takeGemini("hostel")).toBe(false);
		clock.now += 59_999;
		expect(ledger.takeGemini("hostel")).toBe(false);
		clock.now += 1;
		expect(ledger.takeGemini("hostel")).toBe(true);
	});

	it("follows the config", () => {
		const { ledger } = setUp("2026-12-22T10:00:00Z", { geminiPerMinute: 2 });
		expect([
			ledger.takeGemini("hostel"),
			ledger.takeGemini("hostel"),
			ledger.takeGemini("hostel"),
		]).toEqual([true, true, false]);
	});
});

describe("the Cloudflare allowance", () => {
	it("stops before 9,000 neurons and starts again at midnight UTC", () => {
		const { ledger, clock } = setUp("2026-12-22T10:00:00Z", {
			playerPerDay: 1e6,
			addressPerDay: 1e6,
			playerNeurons: 1e6,
			addressNeurons: 1e6,
		});
		let open = 0;
		for (let i = 0; i < 400; i++) if (ledger.open(request({ neurons: 26 })).cloudflare) open++;
		expect(open).toBe(Math.floor(9000 / 26));
		expect(ledger.today().neurons).toBeLessThanOrEqual(9000);
		// A small question still fits where a big one doesn't.
		expect(ledger.open(request({ neurons: 4 })).cloudflare).toBe(true);
		clock.now = Date.parse("2026-12-23T00:00:00Z");
		expect(ledger.open(request({ neurons: 26 })).cloudflare).toBe(true);
		expect(ledger.today().neurons).toBe(26);
	});

	it("replaces the estimate with the real cost", () => {
		const { ledger } = setUp("2026-12-22T10:00:00Z");
		ledger.open(request({ neurons: 26 }));
		ledger.settle(18.5 - 26);
		expect(ledger.today().neurons).toBe(19);
	});
});

describe("each player", () => {
	it("gets 150 AI answers a day, and a friend in the same hostel still gets theirs", () => {
		const { ledger, clock } = setUp("2026-12-22T10:00:00Z");
		for (let i = 0; i < 150; i++) expect(ledger.open(request()).allowed).toBe(true);
		expect(ledger.open(request()).allowed).toBe(false);
		expect(ledger.open(request({ player: "neel" })).allowed).toBe(true);
		clock.now += hours(14);
		expect(ledger.open(request()).allowed).toBe(true);
	});

	it("can't get more by changing their id: one address stops at 600", () => {
		const { ledger } = setUp("2026-12-22T10:00:00Z");
		let allowed = 0;
		for (let i = 0; i < 700; i++)
			if (ledger.open(request({ player: `p${i}`, neurons: 0 })).allowed) allowed++;
		expect(allowed).toBe(600);
	});

	it("can't use up everybody's day: one address stops at its share of the AI", () => {
		const { ledger } = setUp("2026-12-22T10:00:00Z");
		const wave = (player: string, address: string) =>
			ledger.open(request({ player, address, neurons: 27 })).cloudflare;
		let paid = 0;
		for (let i = 0; i < 300; i++) if (wave(`id ${i}`, "hostel")) paid++;
		expect(paid).toBe(Math.floor(3000 / 27));
		expect(wave("somebody", "another hostel")).toBe(true);
		const calls = Array.from({ length: 5 }, () => ledger.takeGemini("another hostel"));
		expect(calls.every(Boolean)).toBe(true);
	});

	it("gets at most 60 of the Gemini calls per address", () => {
		const { ledger, clock } = setUp("2026-12-22T10:00:00Z");
		let calls = 0;
		for (let i = 0; i < 100; i++) {
			if (ledger.takeGemini("hostel")) calls++;
			clock.now += minutes(1);
		}
		expect(calls).toBe(60);
		expect(ledger.takeGemini("another hostel")).toBe(true);
	});

	it("isn't charged for being refused", () => {
		const { ledger } = setUp("2026-12-22T10:00:00Z", { playerPerDay: 1 });
		ledger.open(request({ neurons: 10 }));
		ledger.open(request({ neurons: 10 }));
		expect(ledger.today().neurons).toBe(10);
	});
});

describe("saved answers", () => {
	it("are free and cost nobody their allowance", () => {
		const { ledger } = setUp("2026-12-22T10:00:00Z", { playerPerDay: 0 });
		ledger.save("door", 3, "[1]");
		expect(ledger.open(request({ key: "door" }))).toEqual({
			saved: "[1]",
			enough: true,
			allowed: true,
			cloudflare: false,
		});
		expect(ledger.today().neurons).toBe(0);
	});

	it("collects three versions of a wave, then serves them all", () => {
		const { ledger } = setUp("2026-12-22T10:00:00Z");
		const ask = () => ledger.open(request({ key: "wave", versions: 3 }));
		expect(ask()).toMatchObject({ saved: null, enough: false, cloudflare: true });
		ledger.save("wave", 3, "a");
		ledger.save("wave", 3, "b");
		expect(ask()).toMatchObject({ saved: expect.stringMatching(/a|b/), enough: false });
		ledger.save("wave", 3, "c");
		const seen = new Set(Array.from({ length: 60 }, () => ask().saved));
		expect([...seen].sort()).toEqual(["a", "b", "c"]);
		expect(ask().enough).toBe(true);
	});

	it("never keeps more versions than asked for", () => {
		const { ledger, sql } = setUp("2026-12-22T10:00:00Z");
		for (let i = 0; i < 5; i++) ledger.save("wave", 3, `${i}`);
		expect(sql("SELECT * FROM answers")).toHaveLength(3);
	});

	it("are thrown out after 14 days", () => {
		const { ledger, clock, sql } = setUp("2026-12-22T10:00:00Z");
		ledger.save("door", 3, "[1]");
		clock.now += hours(24 * 14);
		expect(ledger.open(request({ key: "door" })).saved).toBeNull();
		expect(sql("SELECT * FROM answers")).toHaveLength(0);
	});
});

describe("the config", () => {
	it("ignores nonsense", () => {
		expect(readLimits(undefined).geminiPerMinute).toBe(8);
		expect(
			readLimits({ geminiPerMinute: "lots", geminiPerDay: -1, neuronsPerDay: 100, other: 3 }),
		).toEqual({
			...readLimits(null),
			neuronsPerDay: 100,
		});
	});
});
