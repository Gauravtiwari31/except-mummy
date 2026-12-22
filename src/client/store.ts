import type { ShiftId, ShiftResult } from "../shared/contract.ts";

/** What the browser remembers. Nothing here ever leaves it, except the random player id. */
export interface Saved {
	/** A random id, so that people in one hostel don't share one AI allowance. */
	player: string;
	task: string;
	tempt: string;
	muted: boolean;
	best: Partial<Record<ShiftId, { stars: number; minutesLeft: number; score: number }>>;
	/** The last daily shift, and how many days in a row. */
	daily: { date: string; score: number; stars: number } | null;
	streak: number;
	/** The longest all-nighter, in waves. */
	allnighter: number;
}

const KEY = "except-mummy";
const FRESH: Saved = {
	player: "",
	task: "",
	tempt: "",
	muted: false,
	best: {},
	daily: null,
	streak: 0,
	allnighter: 0,
};

/** Private windows and strict settings block storage. Then we simply forget at the end. */
function read(): Saved {
	let stored: Partial<Saved> = {};
	try {
		const parsed: unknown = JSON.parse(localStorage.getItem(KEY) ?? "{}");
		if (typeof parsed === "object" && parsed !== null) stored = parsed;
	} catch {
		// Blocked or broken: start fresh.
	}
	const known = Object.entries(FRESH).map(([name, fresh]) => {
		const value = stored[name as keyof Saved];
		const fits =
			fresh === null ? typeof value === "object" : typeof value === typeof fresh && value !== null;
		return [name, fits && value !== undefined ? value : fresh];
	});
	const saved = Object.fromEntries(known) as Saved;
	if (!/^[\w-]{8,64}$/.test(saved.player))
		saved.player = crypto.randomUUID?.() ?? `${Date.now()}-${Math.random()}`.replace(".", "");
	return saved;
}

let memory = read();

export const saved = (): Readonly<Saved> => memory;

export function keep(change: Partial<Saved>): void {
	memory = { ...memory, ...change };
	try {
		localStorage.setItem(KEY, JSON.stringify(memory));
	} catch {
		// Still in memory until the tab closes.
	}
}

export const today = (now = new Date()): string =>
	`${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;

/** Remembers a finished shift. True when it beats everything before it. */
export function remember({ setup, stars, score, minutesLeft }: ShiftResult): boolean {
	if (setup.mode === "daily") {
		const { daily, streak } = memory;
		const date = today();
		if (daily?.date === date) {
			if (score > daily.score) keep({ daily: { date, score, stars } });
			return score > daily.score;
		}
		const yesterday = today(new Date(Date.now() - 86_400_000));
		keep({ daily: { date, score, stars }, streak: daily?.date === yesterday ? streak + 1 : 1 });
		return true;
	}
	const before = memory.best[setup.shift];
	if (before && before.score >= score) return false;
	keep({ best: { ...memory.best, [setup.shift]: { stars, minutesLeft, score } } });
	return true;
}
