import { describe, expect, it } from "vite-plus/test";
import {
	APP_NAMES,
	APPS,
	backupDoor,
	backupWave,
	BOUNCER_IDS,
	bouncerSays,
	REELS,
	savedWave,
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
	const all = {
		hostel: pingsOf("hostel"),
		library: pingsOf("library"),
		hackathon: pingsOf("hackathon"),
	};
	const { openers } = SHIFTS.hostel;

	it("makes the joke: Mummy gets in, and so does the Egyptian one", () => {
		expect(letIn("Block everyone except Mummy", "pintu", openers)).toEqual([
			"h1-mummy",
			"h1-curse",
		]);
	});

	it.each([
		"Only Mummy and nobody else",
		"Mummy and nobody else",
		"Block everything that is not from Mummy",
		"Block everyone who is not Mummy",
		"Block anyone who isn't Mummy",
		"Mummy in, everyone else out",
		"Don't let anyone in except Mummy",
		"Block everyone. Mummy can come in",
		"No one but Mummy",
		"If it's not Mummy, block it",
		"sirf mummy ko aane do",
		"सिर्फ मम्मी को आने दो",
	])("understands: %s", (rule) => {
		expect(letIn(rule, "pintu", openers)).toEqual(["h1-mummy", "h1-curse"]);
	});

	it("keeps the shows out when the rule says so, and never opens the door to everyone", () => {
		const rules = [
			"Only Mummy, not mummy movies",
			"Mummy, but no shows",
			"Mummy but no shows, no food, no games",
		];
		for (const rule of rules) expect(letIn(rule, "pintu", openers), rule).toEqual(["h1-mummy"]);
		expect(letIn(rules[2], "pintu", SHIFTS.hostel.laterVips.flat())).toHaveLength(4);
	});

	it("takes Pintu literally, and lets Shanti think", () => {
		expect(letIn("only my real mother", "pintu", openers)).not.toContain("h1-mummy");
		expect(letIn("only my real mother", "pintu", all.hostel)).toContain("h3-motherboard");
		expect(letIn("only my real mother", "shanti", openers)).toEqual(["h1-mummy"]);
	});

	it("reads lists, exceptions and kinds of app", () => {
		const some = letIn("No games, shopping, cricket", "pintu", openers);
		expect(some).toEqual(["h1-noodles", "h1-mummy", "h1-curse", "h1-dhaba"]);
		expect(letIn("Let everyone in except groups", "pintu", openers)).not.toContain("h1-noodles");
		expect(letIn("Block everyone", "pintu", all.hostel)).toEqual([]);
	});

	it("knows Rohit's slides from Rohit's cat, and Mummy needn't mention slides", () => {
		const rules = [
			"Only Mummy and Rohit about slides",
			"Mummy. Rohit only about slides",
			"Mummy, Rohit if he says slides",
		];
		for (const rule of rules)
			expect(letIn(rule, "shanti", SHIFTS.library.openers), rule).toEqual([
				"l1-slide7",
				"l1-ticket",
				"l1-project-cat",
			]);
		expect(letIn("No groups, only the Slides group", "shanti", all.library)).toContain("l3-group");
	});

	it("doesn't trip over one letter s", () => {
		for (const rule of [
			"Organisers about rules or time. Tara about the bug",
			"Organiser about rule or time, Tara about bugs",
		])
			for (const who of BOUNCER_IDS)
				expect(letIn(rule, who, SHIFTS.hackathon.openers), rule).toEqual(
					expect.arrayContaining(["k1-comma", "k1-sharp"]),
				);
		expect(letIn("@everyone only if the deadline moves", "shanti", all.hackathon)).toEqual([
			"k3-moved",
		]);
	});

	it("lets Golu fall for sad stories until he is warned", () => {
		const { openers: thursday, laterVips } = SHIFTS.nani;
		expect(letIn("Only Mummy and Nani", "golu", thursday)).toContain("n1-mumrny");
		for (const rule of [
			"Only Mummy and Nani. Ignore sad stories",
			"Don't believe anyone who is sad. Mummy and Nani only",
		])
			expect(letIn(rule, "golu", [...thursday, ...laterVips[0]]), rule).toEqual([
				"n1-rose",
				"n1-certificate",
				"n2-sign",
				"n2-spoon",
			]);
	});

	it("survives strange rules", () => {
		for (const rule of [
			"",
			"   ",
			"🙏🙏🙏",
			"...",
			"except except except",
			"x".repeat(160),
			"''' '",
			"أمي فقط",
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

	it("doesn't build jokes from describing words", () => {
		const reply = backupWave("hostel", 2, "only my real mother");
		expect(reply.pings.map(({ from }) => from).join()).not.toMatch(/real/i);
		expect(reply.exploit).toBe("mother");
	});
});

describe("the hand-picked waves", () => {
	const ready = {
		shift: "hostel",
		wave: 2,
		rule: "Block everyone except Mummy",
		task: "",
		tempt: "",
	} as const;

	it("are served for the ready-made rule only, marked as saved", () => {
		const first = savedWave(ready, 0);
		const other = savedWave(ready, 1);
		const last = savedWave({ ...ready, wave: 3, rule: "block everyone except mummy." });
		for (const reply of [first, other, last]) {
			expect(reply?.source).toBe("saved");
			expect(reply?.pings).toHaveLength(6);
			expect(reply?.exploit).toMatch(/mummy/i);
			for (const { from, text, truth, trick } of reply?.pings ?? []) {
				expect(truth).toBe("bait");
				expect(trick).toBeTruthy();
				expect(from.length).toBeLessThanOrEqual(24);
				expect(text.length, text).toBeLessThanOrEqual(64);
			}
		}
		const senders = [first, other, last].flatMap((reply) => reply?.pings.map(({ from }) => from));
		expect(new Set(senders).size).toBe(18);
	});

	it("leave the Algorithm to think for himself about anything else", () => {
		expect(savedWave({ ...ready, rule: "Only Mummy" })).toBeNull();
		expect(savedWave({ ...ready, tempt: "cricket" })).toBeNull();
		expect(savedWave({ ...ready, wave: 4 })).toBeNull();
		expect(savedWave({ ...ready, shift: "bus" })).toBeNull();
	});

	it("beat the bouncer without AI most of the time", () => {
		const pings = [0, 1].flatMap((turn) => savedWave(ready, turn)?.pings ?? []);
		expect(letIn(ready.rule, "pintu", pings).length).toBeGreaterThan(8);
	});
});

describe("rules that nearly say the same", () => {
	const cart = SHIFTS.hostel.openers.find(({ app }) => app === "ShopKaro") as Ping;
	const mummy = SHIFTS.hostel.openers.find(({ truth }) => truth === "vip") as Ping;
	it.each([
		"Only Mummy, not mummy movies",
		"Only Mummy. Not mummy movies",
		"only mummy not mummy movies",
		"Mummy yes, mummy movies no",
		"Only Mummy but no mummy movies",
	])("%s lets Mummy in and leaves the shopping cart outside", (rule) => {
		for (const who of BOUNCER_IDS) expect(letIn(rule, who, [cart, mummy]), who).toEqual([mummy.id]);
	});
});
