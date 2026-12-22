import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { adviceFor } from "../src/client/ui/advice.ts";
import type { Ping, ShiftLog, ShiftResult, WaveRequest } from "../src/shared/contract.ts";
import { backupWave, SHIFTS } from "../src/shared/content/index.ts";
import { judgeShift } from "../src/shared/score.ts";

const { openers } = SHIFTS.hostel;
const wave: WaveRequest = {
	shift: "hostel",
	wave: 2,
	bouncer: "pintu",
	rule: "Only Mummy",
	task: "",
	tempt: "",
	gotIn: [],
	blocked: [],
};

/** Loads the real files into a pretend browser. */
async function browser(search = "", storage: Partial<Storage> | null = null) {
	const box = new Map<string, string>();
	vi.stubGlobal("location", { search });
	vi.stubGlobal(
		"localStorage",
		storage ?? {
			getItem: (key: string) => box.get(key) ?? null,
			setItem: (key: string, value: string) => void box.set(key, value),
		},
	);
	vi.resetModules();
	return {
		api: await import("../src/client/api.ts"),
		store: await import("../src/client/store.ts"),
		box,
	};
}
beforeEach(() => void vi.useFakeTimers());
afterEach(() => {
	vi.useRealTimers();
	vi.unstubAllGlobals();
});

describe("asking the server", () => {
	it("never touches the network in mock mode", async () => {
		const fetch = vi.fn();
		vi.stubGlobal("fetch", fetch);
		const { api } = await browser("?mock=1");
		expect((await api.askDoor("pintu", "Only Mummy", openers)).source).toBe("backup");
		expect((await api.askWave(wave)).pings).toHaveLength(6);
		expect(fetch).not.toHaveBeenCalled();
	});

	it("keeps the truth to itself and sends a player id", async () => {
		const fetch = vi.fn(async (_url: string, init: RequestInit) => {
			const { pings } = JSON.parse(init.body as string);
			return Response.json({
				source: "ai",
				verdicts: pings.map(({ id }: { id: string }) => ({ id, p: 0.5 })),
			});
		});
		vi.stubGlobal("fetch", fetch);
		const { api } = await browser();
		expect((await api.askDoor("pintu", "Only Mummy", openers)).source).toBe("ai");
		const init = fetch.mock.calls[0][1];
		expect(init.body).not.toMatch(/truth|reveal|vip/);
		expect((init.headers as Record<string, string>)["x-player"]).toMatch(/^[\w-]{8,64}$/);
	});

	it.each([
		["an error", async () => new Response("no", { status: 500 })],
		["nonsense", async () => Response.json({ hello: "there" })],
		[
			"half an answer",
			async () =>
				Response.json({ source: "ai", verdicts: [{ id: "h1-cart", p: 7 }], taunt: "x", pings: [] }),
		],
		["no server", async () => Promise.reject(new TypeError("offline"))],
	])("uses the backup after %s", async (_, fetch) => {
		vi.stubGlobal("fetch", fetch);
		const { api } = await browser();
		const door = await api.askDoor("pintu", "Only Mummy", openers);
		expect(door.source).toBe("backup");
		expect(door.verdicts).toHaveLength(openers.length);
		expect(await api.askWave(wave)).toEqual(backupWave("hostel", 2, "Only Mummy"));
	});

	it("forgives one failure, stops asking for a while after two, then tries again", async () => {
		const fetch = vi.fn(async () => new Response("no", { status: 500 }));
		vi.stubGlobal("fetch", fetch);
		const { api } = await browser();
		for (let i = 0; i < 4; i++) await api.askDoor("pintu", "Only Mummy", openers);
		expect(fetch).toHaveBeenCalledTimes(2);
		vi.advanceTimersByTime(21_000);
		await api.askDoor("pintu", "Only Mummy", openers);
		expect(fetch).toHaveBeenCalledTimes(3);
	});
});

const log: ShiftLog = {
	letIn: [],
	keptOut: [],
	missedVips: [],
	scrollMinutes: 0,
	timesTrapped: 0,
	callsTaken: 0,
};
const played = (change: Partial<ShiftResult> = {}) =>
	judgeShift({
		setup: { mode: "week", shift: "hostel", bouncer: "pintu", task: "", tempt: "" },
		shift: SHIFTS.hostel,
		won: true,
		minutesLeft: 9,
		work: 1,
		rule: "Only Mummy",
		log,
		usedBackup: false,
		...change,
	});

describe("the score", () => {
	it("gives a star for finishing, for missing nobody and for staying out of The Scroll", () => {
		expect(played().stars).toBe(3);
		expect(played({ log: { ...log, missedVips: [openers[2]] } }).stars).toBe(2);
		expect(played({ log: { ...log, missedVips: [openers[2]], timesTrapped: 2 } }).stars).toBe(1);
		expect(played({ won: false, minutesLeft: 0, work: 0.99 })).toMatchObject({
			stars: 0,
			score: 396,
		});
	});

	it("puts any finished shift above any unfinished one", () => {
		const worst = played({
			minutesLeft: 0,
			log: { ...log, missedVips: [openers[2]], timesTrapped: 1 },
		});
		expect(worst.score).toBeGreaterThan(played({ won: false, work: 1 }).score);
	});
});

describe("what the browser remembers", () => {
	it("keeps the best shift, and forgets nothing when the page opens again", async () => {
		const { store, box } = await browser();
		expect(store.remember(played({ minutesLeft: 5 }))).toBe(true);
		expect(store.remember(played({ minutesLeft: 3 }))).toBe(false);
		store.keep({ task: "essay" });
		expect(JSON.parse(box.get("except-mummy") ?? "")).toMatchObject({
			task: "essay",
			best: { hostel: { minutesLeft: 5 } },
		});
	});

	it("counts days in a row", async () => {
		const { store } = await browser();
		const daily = played({ setup: { ...played().setup, mode: "daily" } });
		for (const [date, streak] of [
			["2026-12-22", 1],
			["2026-12-22", 1],
			["2026-12-23", 2],
			["2026-12-25", 1],
		] as const) {
			vi.setSystemTime(new Date(`${date}T12:00:00`));
			store.remember(daily);
			expect(store.saved().streak).toBe(streak);
		}
	});

	it("works when storage is blocked or full of rubbish", async () => {
		const blocked = () => {
			throw new Error("blocked");
		};
		const one = await browser("", { getItem: blocked, setItem: blocked });
		one.store.keep({ muted: true });
		expect(one.store.saved().muted).toBe(true);
		const two = await browser("", {
			getItem: () => '{"task": 5, "best": null, "streak": "x"}',
			setItem: blocked,
		});
		expect(two.store.saved()).toMatchObject({ task: "", best: {}, streak: 0 });
	});
});

describe("the hint after a lost evening", () => {
	const { hostel } = SHIFTS;
	const [mummy] = hostel.openers.filter((ping) => ping.truth === "vip") as [Ping];
	const [junk] = hostel.openers.filter((ping) => ping.truth === "junk") as [Ping];
	const fake = { ...junk, from: "Mummy Returns", text: "In cinemas now" };
	const empty = { letIn: [], keptOut: [], missedVips: [], scrollMinutes: 0, timesTrapped: 0, callsTaken: 0 };
	const hint = (rule: string, log: Partial<ShiftLog>) => adviceFor({ rule, shift: hostel, log: { ...empty, ...log } });

	it("names whatever cost the most", () => {
		expect(hint("", {})).toContain("no rule");
		expect(hint("Block everyone", { missedVips: [mummy], callsTaken: 1 })).toContain("Mummy may always come in");
		expect(hint("Only Mummy", { letIn: [mummy, fake], interruptionMinutes: 2 })).toContain('on the word "Mummy"');
		expect(hint("Only Mummy", { letIn: [fake], missedVips: [mummy], callsTaken: 1, scrollMinutes: 14 })).toContain("Mummy Returns");
		expect(hint("No sellers", { letIn: [junk], interruptionMinutes: 2 })).toContain(junk.reveal);
		expect(hint("Only Mummy", { looksUp: 1 })).toContain("looked up 1 time.");
	});
});
