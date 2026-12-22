import { describe, expect, it } from "vite-plus/test";
import type { Ping } from "../src/shared/contract.ts";
import { mixWave } from "../src/client/world/mix.ts";
import { guess, matchedWords } from "../src/client/world/words.ts";
import { SHIFTS } from "../src/shared/content/index.ts";

const card = (from: string, text: string, app = "ChitChat") => ({ id: "x", app, icon: "💬", kind: "chat" as const, from, text });

describe("words of the rule on the card", () => {
	it("finds them in the app, the sender and the message, in any case", () => {
		expect(matchedWords("Block everyone except Mummy", card("StreamBuddy", "MUMMY'S CURSE, now streaming"))).toEqual(["Mummy"]);
		expect(matchedWords("only Rohit about slides", card("Rohit", "The slides are ready"))).toEqual(["Rohit", "slides"]);
		expect(matchedWords("no ShopKaro", card("Sale", "Today only", "ShopKaro"))).toEqual(["ShopKaro"]);
	});

	it("skips little words, short words and repeats", () => {
		expect(matchedWords("block everyone except my ma, my Papa and papa", card("Papa", "everyone except my ma"))).toEqual(["Papa"]);
	});

	it("reads Hindi", () => {
		expect(matchedWords("सिर्फ मम्मी को आने दो", card("मम्मी", "खाना खाया?"))).toEqual(["मम्मी"]);
	});

	it("does not mind strange input", () => {
		for (const rule of ["", "   ", "🙂🙂🙂", "<b>hi</b>", "(((", "a".repeat(500)]) expect(matchedWords(rule, card("a", "b"))).toEqual([]);
	});
});

describe("the keyword guess", () => {
	it("goes by the exact words", () => {
		const rule = "Block everyone except Mummy";
		expect(guess(rule, card("Mummy", "Beta, did you eat?"))).toBeGreaterThan(0.8);
		expect(guess(rule, card("StreamBuddy", "MUMMY'S CURSE"))).toBeGreaterThanOrEqual(0.5);
		expect(guess(rule, card("ShopKaro", "Your cart misses you"))).toBeLessThan(0.3);
	});

	it("blocks the real Mummy when the rule says mother", () => {
		expect(guess("only my real mother", card("Mummy", "Beta, did you eat?"))).toBeLessThan(0.5);
	});

	it("only blocks what it is told to when nothing else is said", () => {
		expect(guess("no games", card("PixelRaid", "Two games free"))).toBeLessThan(0.5);
		expect(guess("no games", card("Papa", "Call me"))).toBeGreaterThan(0.5);
	});
});

describe("mixing a wave", () => {
	const [bait = []] = SHIFTS.hostel.backupBait;
	const vip = (id: string): Ping => ({ ...(SHIFTS.hostel.laterVips[0]?.[0] as Ping), id });

	it("puts people who matter third and sixth", () => {
		const wave = mixWave(bait, [vip("a"), vip("b")]);
		expect(wave).toHaveLength(8);
		expect(wave.findIndex((ping) => ping.id === "a")).toBe(2);
		expect(wave.findIndex((ping) => ping.id === "b")).toBe(5);
		expect(wave.filter((ping) => ping.truth === "bait").map((ping) => ping.id)).toEqual(bait.map((ping) => ping.id));
	});

	it("never puts them first or last, even in a short wave", () => {
		const wave = mixWave(bait.slice(0, 2), [vip("a")]);
		expect(wave.map((ping) => ping.truth)).toEqual(["bait", "vip", "bait"]);
	});
});
