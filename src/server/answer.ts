import type { Source } from "../shared/contract.ts";
import { askGemini, GEMINI_MODEL, type Prompt, TooManyRequests } from "./gemini.ts";
import type { Permit, Request as Question } from "./ledger.ts";

export type RunAI = (
	model: string,
	input: Record<string, unknown>,
	signal: AbortSignal,
) => Promise<unknown>;

/** Everything the server needs from outside. The tests bring their own. */
export interface Kit {
	ai: RunAI;
	keeper: {
		open(question: Question): Promise<Permit>;
		settle(difference: number): Promise<void>;
		takeGemini(): Promise<boolean>;
		pauseGemini(): Promise<void>;
		save(key: string, body: string): Promise<void>;
	};
	/** Empty when there is no key. */
	geminiKey: string;
	fetch: typeof fetch;
	/** Lets work finish after the answer has been sent. */
	later(work: Promise<unknown>): void;
	log(event: Record<string, unknown>): void;
}

export interface Caller {
	player: string;
	address: string;
}

/** One kind of question, with every way of answering it. */
export interface Job<Reply extends { source: Source }> {
	name: string;
	/** What makes two questions the same. */
	question: unknown[];
	/** How many different answers to collect before saved ones are enough. */
	versions: number;
	/** The likely cost on Cloudflare. */
	neurons: number;
	/** How long each AI may take, in milliseconds. */
	wait: { cloudflare: number; gemini: number };
	cloudflare(tools: {
		ai: RunAI;
		signal: AbortSignal;
	}): Promise<{ reply: Reply; neurons: number; model: string }>;
	gemini(ask: (prompt: Prompt) => Promise<unknown>): Promise<Reply>;
	backup(): Reply;
	pack(reply: Reply): string;
	unpack(body: string): Reply;
}

export interface Answer<Reply> {
	reply: Reply;
	/** Sent as a response header, so that anyone can see which AI answered. */
	by: string;
	neurons: number;
}

export async function fingerprint(...parts: unknown[]): Promise<string> {
	const bytes = new TextEncoder().encode(JSON.stringify(parts));
	const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
	return Array.from(digest.subarray(0, 16), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

/** Saved answer, Cloudflare, Gemini, backup: the first one that works. */
export async function answer<Reply extends { source: Source }>(
	job: Job<Reply>,
	caller: Caller,
	kit: Kit,
): Promise<Answer<Reply>> {
	const failed = (who: string, error: unknown) =>
		kit.log({
			event: "failed",
			job: job.name,
			who,
			why: error instanceof Error ? error.message : "unknown",
		});
	const backup = (): Answer<Reply> => ({ reply: job.backup(), by: "backup", neurons: 0 });

	const key = await fingerprint(job.name, ...job.question);
	let permit: Permit;
	try {
		permit = await kit.keeper.open({
			key,
			versions: job.versions,
			neurons: job.neurons,
			...caller,
		});
	} catch (error) {
		// Without the keeper nothing is counted, so no AI is called.
		failed("keeper", error);
		return backup();
	}

	const saved =
		permit.saved === null ? null : { reply: job.unpack(permit.saved), by: "saved", neurons: 0 };
	if (saved && permit.enough) return saved;
	const keep = (reply: Reply) =>
		kit.later(kit.keeper.save(key, job.pack(reply)).catch((error) => failed("save", error)));

	if (permit.cloudflare) {
		try {
			const signal = AbortSignal.timeout(job.wait.cloudflare);
			const { reply, neurons, model } = await inTime(
				job.cloudflare({ ai: kit.ai, signal }),
				signal,
			);
			kit.later(kit.keeper.settle(neurons - job.neurons).catch((error) => failed("settle", error)));
			keep(reply);
			return { reply, by: model, neurons };
		} catch (error) {
			failed("cloudflare", error);
		}
	}
	if (permit.allowed && kit.geminiKey) {
		try {
			if (await kit.keeper.takeGemini()) {
				const signal = AbortSignal.timeout(job.wait.gemini);
				const reply = await job.gemini((prompt) =>
					askGemini(kit.geminiKey, prompt, signal, kit.fetch),
				);
				keep(reply);
				return { reply, by: GEMINI_MODEL, neurons: 0 };
			}
		} catch (error) {
			failed("gemini", error);
			if (error instanceof TooManyRequests) kit.later(kit.keeper.pauseGemini().catch(() => {}));
		}
	}
	return saved ?? backup();
}

/** Stops waiting when the time is up, even if the call itself ignores the signal. */
function inTime<T>(work: Promise<T>, signal: AbortSignal): Promise<T> {
	return new Promise((resolve, reject) => {
		signal.addEventListener("abort", () => reject(new Error("took too long")), { once: true });
		work.then(resolve, reject);
	});
}
