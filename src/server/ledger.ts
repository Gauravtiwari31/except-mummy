import type { Limits } from "./limits.ts";

/** Runs one SQL statement. A Durable Object and the tests both provide one. */
export type Sql = (query: string, ...values: (string | number)[]) => Record<string, unknown>[];

export interface Request {
	/** Identical questions have the same key. */
	key: string;
	/** How many different answers to collect before we stop asking the AI. */
	versions: number;
	player: string;
	address: string;
	/** What this will cost on Cloudflare, roughly. */
	neurons: number;
}

export interface Permit {
	/** One saved answer, picked at random. */
	saved: string | null;
	/** True when there are enough saved answers and the AI need not be asked. */
	enough: boolean;
	/** False when this player or address has used up its day. */
	allowed: boolean;
	/** True when the cost fits into today's Cloudflare allowance. It is already counted. */
	cloudflare: boolean;
}

const DAY = 86_400_000;
const dayIn = (timeZone: string) =>
	new Intl.DateTimeFormat("en-CA", { timeZone, dateStyle: "short" });
const utcDay = dayIn("UTC");
/** Google's daily limits start again at midnight in California. */
const pacificDay = dayIn("America/Los_Angeles");

/**
 * Counts every AI call before it is made, so the keys can't run dry, and keeps answers worth reusing.
 * There is only one of these in the world, so its numbers are exact.
 */
export class Ledger {
	readonly #sql: Sql;
	readonly #limits: Limits;
	readonly #now: () => number;

	constructor(sql: Sql, limits: Limits, now: () => number = Date.now) {
		this.#sql = sql;
		this.#limits = limits;
		this.#now = now;
		sql(
			"CREATE TABLE IF NOT EXISTS spent (name TEXT, day TEXT, amount REAL NOT NULL, PRIMARY KEY (name, day))",
		);
		sql("CREATE TABLE IF NOT EXISTS gemini_calls (at INTEGER NOT NULL)");
		sql("CREATE TABLE IF NOT EXISTS pauses (name TEXT PRIMARY KEY, until INTEGER NOT NULL)");
		sql("CREATE TABLE IF NOT EXISTS answers (key TEXT, body TEXT NOT NULL, at INTEGER NOT NULL)");
		sql("CREATE INDEX IF NOT EXISTS answers_by_key ON answers (key)");
	}

	/** First stop for every request: a saved answer, or permission to ask the AI. */
	open({ key, versions, player, address, neurons }: Request): Permit {
		const oldest = this.#now() - this.#limits.savedDays * DAY;
		const answers = this.#sql(
			"SELECT body FROM answers WHERE key = ? AND at > ? ORDER BY random()",
			key,
			oldest,
		);
		const saved = answers.length > 0 ? String(answers[0].body) : null;
		if (answers.length >= versions)
			return { saved, enough: true, allowed: true, cloudflare: false };

		const day = utcDay.format(this.#now());
		const limits = this.#limits;
		// Requests and neurons have their own counts, so that nobody can use up everybody's day.
		const used = (name: string) => this.#spent(name, day);
		const allowed =
			used(`player:${player}`) < limits.playerPerDay &&
			used(`address:${address}`) < limits.addressPerDay;
		if (!allowed) return { saved, enough: false, allowed, cloudflare: false };

		if (used("neurons") === 0) this.#tidy(oldest);
		this.#add(`player:${player}`, day, 1);
		this.#add(`address:${address}`, day, 1);
		const purses: [name: string, limit: number][] = [
			["neurons", limits.neuronsPerDay],
			[`player-neurons:${player}`, limits.playerNeurons],
			[`address-neurons:${address}`, limits.addressNeurons],
		];
		const cloudflare = purses.every(([name, limit]) => used(name) + neurons <= limit);
		if (cloudflare) for (const [name] of purses) this.#add(name, day, neurons);
		return { saved, enough: false, allowed, cloudflare };
	}

	/** Corrects an estimate once Cloudflare has told us the real size. May be negative. */
	settle(difference: number): void {
		this.#add("neurons", utcDay.format(this.#now()), difference);
	}

	/** May we call Gemini once, now, for this address? A yes is counted at once. */
	takeGemini(address: string): boolean {
		const now = this.#now();
		const day = pacificDay.format(now);
		const pause = this.#sql("SELECT until FROM pauses WHERE name = 'gemini'")[0];
		if (pause && Number(pause.until) > now) return false;
		if (this.#spent("gemini", day) >= this.#limits.geminiPerDay) return false;
		if (this.#spent(`gemini:${address}`, day) >= this.#limits.addressGemini) return false;
		this.#sql("DELETE FROM gemini_calls WHERE at <= ?", now - 60_000);
		const [{ calls }] = this.#sql("SELECT count(*) AS calls FROM gemini_calls");
		if (Number(calls) >= this.#limits.geminiPerMinute) return false;
		this.#sql("INSERT INTO gemini_calls (at) VALUES (?)", now);
		this.#add("gemini", day, 1);
		this.#add(`gemini:${address}`, day, 1);
		return true;
	}

	/** Google said "too many requests": leave it alone for a while. */
	pauseGemini(): void {
		const until = this.#now() + this.#limits.geminiPauseSeconds * 1000;
		this.#sql("INSERT OR REPLACE INTO pauses (name, until) VALUES ('gemini', ?)", until);
	}

	/** Keeps an answer, unless somebody else has just filled the last place. */
	save(key: string, versions: number, body: string): void {
		this.#sql(
			"INSERT INTO answers (key, body, at) SELECT ?, ?, ? WHERE (SELECT count(*) FROM answers WHERE key = ?) < ?",
			key,
			body,
			this.#now(),
			key,
			versions,
		);
	}

	/** Today's numbers, for the health check. */
	today(): { neurons: number; gemini: number } {
		const now = this.#now();
		return {
			neurons: Math.round(this.#spent("neurons", utcDay.format(now))),
			gemini: this.#spent("gemini", pacificDay.format(now)),
		};
	}

	#spent(name: string, day: string): number {
		return Number(
			this.#sql("SELECT amount FROM spent WHERE name = ? AND day = ?", name, day)[0]?.amount ?? 0,
		);
	}

	#add(name: string, day: string, amount: number): void {
		this.#sql(
			"INSERT INTO spent (name, day, amount) VALUES (?, ?, ?) ON CONFLICT (name, day) DO UPDATE SET amount = amount + excluded.amount",
			name,
			day,
			amount,
		);
	}

	/** Once a day: throws out old counts and answers. */
	#tidy(oldest: number): void {
		this.#sql("DELETE FROM spent WHERE day < ?", utcDay.format(this.#now() - 2 * DAY));
		this.#sql("DELETE FROM answers WHERE at <= ?", oldest);
	}
}
