import { describe, expect, it } from "vite-plus/test";
import {
	APP_NAMES,
	APPS,
	backupDoor,
	backupWave,
	BOUNCER_IDS,
	bouncerSays,
	REELS,
	SHIFT_IDS,
	SHIFTS,
} from "../src/shared/content/index.ts";
import { LINES } from "../src/shared/content/bouncers.ts";
import { countWords, type Moment, type Ping } from "../src/shared/contract.ts";

const pingsOf = (id: (typeof SHIFT_IDS)[number]): Ping[] => {
	const { openers, laterVips, backupBait } = SHIFTS[id];
	return [...openers, ...laterVips.flat(), ...backupBait.flat()];
};
const everyPing = SHIFT_IDS.flatMap(pingsOf);
const letIn = (rule: string, who: (typeof BOUNCER_IDS)[number], pings: Ping[]): string[] =>
	backupDoor(who, rule, pings)
		.filter(({ p }) => p >= 0.5)
		.map(({ id }) => id);

describe("the shifts", () => {
	it.each(SHIFT_IDS)("%s has three full waves", (id) => {
		const shift = SHIFTS[id];
		expect(shift.openers).toHaveLength(7);
		expect(shift.laterVips.map((wave) => wave.length)).toEqual([2, 2]);
		expect(shift.backupBait.map((wave) => wave.length)).toEqual([6, 6]);
		const vips = shift.vips.map((vip) => vip.id);
		for (const ping of pingsOf(id)) {
			if (ping.truth === "vip") expect(vips).toContain(ping.vip);
			else expect(ping.vip).toBeUndefined();
			if (ping.truth === "bait") expect(countWords(ping.trick ?? "")).toBeGreaterThan(1);
		}
		// Everybody who matters shows up in every wave they can.
		for (const vip of vips)
			expect(shift.laterVips.flat().some((ping) => ping.vip === vip)).toBe(true);
	});

	it("opens Monday in the order that makes the joke", () => {
		expect(SHIFTS.hostel.openers.map(({ from }) => from)).toEqual([
			"ShopKaro",
			"Hostel Boys (214)",
			"Mummy",
			"CricPing",
			"MUMMY'S CURSE",
			"Papa's Dhaba",
			"PixelRaid",
		]);
	});

	it("gives every ping its own id, a made-up app, one emoji and a readable length", () => {
		expect(new Set(everyPing.map(({ id }) => id)).size).toBe(everyPing.length);
		const apps = new Set(APP_NAMES.map((name) => APPS[name].app));
		for (const ping of everyPing) {
			expect(apps.has(ping.app as never), ping.app).toBe(true);
			expect([...new Intl.Segmenter().segment(ping.revealIcon)], ping.id).toHaveLength(1);
			expect(ping.revealIcon, ping.id).toMatch(/\p{Extended_Pictographic}/u);
			expect(ping.from.length, ping.from).toBeLessThanOrEqual(24);
			expect(ping.text.length, ping.text).toBeLessThanOrEqual(76);
			expect(ping.reveal.length, ping.reveal).toBeLessThanOrEqual(56);
		}
	});

	it("never names a real brand", () => {
		const real =
			/whatsapp|instagram|youtube|netflix|amazon|flipkart|zomato|swiggy|maggi|google|facebook|spotify|discord|telegram|paytm/i;
		const text = [
			...everyPing.map((ping) => JSON.stringify(ping)),
			...REELS.map((reel) => JSON.stringify(reel)),
		].join("\n");
		expect(text).not.toMatch(real);
	});
});

describe("what the bouncers say", () => {
	it("keeps every line under eight words", () => {
		for (const who of BOUNCER_IDS)
			for (const line of Object.values(LINES[who]).flat())
				expect(countWords(line), line).toBeLessThan(8);
	});

	it("never says the same thing twice in a row", () => {
		for (const who of BOUNCER_IDS)
			for (let bits = 0; bits < 32; bits++) {
				const moment: Moment = {
					letIn: Boolean(bits & 1),
					unsure: Boolean(bits & 2),
					flipped: Boolean(bits & 4),
					vip: Boolean(bits & 8),
					matched: bits & 16 ? ["mummy"] : [],
				};
				for (let n = 0; n < 12; n++) {
					const line = bouncerSays(who, moment, n);
					expect(line).not.toBe(bouncerSays(who, moment, n + 1));
					expect(line).not.toContain("{");
				}
			}
	});
});

describe("the bouncer without AI", () => {
	const { openers } = SHIFTS.hostel;

	it("makes the joke: Mummy gets in, and so does the Egyptian one", () => {
		expect(letIn("Block everyone except Mummy", "pintu", openers)).toEqual([
			"h1-mummy",
			"h1-curse",
		]);
	});

	it("blocks the real Mummy when you write 'mother'", () => {
		expect(letIn("only my real mother", "pintu", openers)).toEqual([]);
		expect(letIn("only my real mother", "shanti", openers)).toEqual(["h1-mummy"]);
	});

	it("reads lists, exceptions and kinds of app", () => {
		expect(letIn("No games, shopping, cricket", "pintu", openers)).not.toContain("h1-village");
		expect(letIn("No games, shopping, cricket", "pintu", openers)).toContain("h1-mummy");
		expect(letIn("Let everyone in except groups", "pintu", openers)).not.toContain("h1-noodles");
		expect(letIn("Mummy, but no shows", "pintu", openers)).toEqual(["h1-mummy"]);
	});

	it("knows Rohit's slides from Rohit's cat when the rule does", () => {
		const got = letIn("Mummy. Rohit only about slide 7", "shanti", SHIFTS.library.openers);
		expect(got).toEqual(["l1-slide7", "l1-ticket", "l1-project-cat"]);
	});

	it("lets Golu fall for a sad story", () => {
		expect(letIn("Only Mummy and Nani", "golu", SHIFTS.nani.openers)).toContain("n1-mumrny");
		expect(letIn("Only Mummy and Nani", "shanti", SHIFTS.nani.openers)).not.toContain("n1-mumrny");
	});

	it("survives strange rules", () => {
		for (const rule of [
			"",
			"   ",
			"🙏🙏🙏",
			"सिर्फ मम्मी को आने दो",
			"except except except",
			"x".repeat(160),
		])
			for (const who of BOUNCER_IDS) {
				const verdicts = backupDoor(who, rule, openers);
				expect(verdicts.map(({ id }) => id)).toEqual(openers.map(({ id }) => id));
				for (const { p } of verdicts) expect(p >= 0 && p <= 1).toBe(true);
			}
		expect(letIn("", "shanti", openers)).toHaveLength(openers.length);
	});
});

describe("the written bait", () => {
	const rules = [
		"",
		"Block everyone except Mummy",
		"no",
		"सिर्फ मम्मी",
		"🙏",
		"Only plumbers and Mummy",
		"a".repeat(160),
	];

	it("is always six different pings that quote the rule honestly", () => {
		for (const id of SHIFT_IDS)
			for (const rule of rules)
				for (let wave = 2; wave < 9; wave++) {
					const reply = backupWave(id, wave, rule);
					expect(reply.source).toBe("backup");
					expect(new Set(reply.pings.map((ping) => ping.id)).size).toBe(6);
					expect(rule).toContain(reply.exploit);
					expect(reply.taunt).not.toContain("{");
					for (const ping of reply.pings) expect(ping.truth).toBe("bait");
				}
	});

	it("answers words nobody wrote a joke for", () => {
		const reply = backupWave("hostel", 2, "Only plumbers and Mummy");
		expect(reply.pings.some(({ from, text }) => /plumbers/i.test(from + text))).toBe(true);
		expect(reply.exploit).toBe("Mummy");
	});
});
