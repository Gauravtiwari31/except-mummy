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
		takeGemini(address: string): Promise<boolean>;
		pauseGemini(): Promise<void>;
		save(key: string, versions: number, body: string): Promise<void>;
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
	/** How long each AI may take, in milliseconds. After `patience` Gemini is asked as well. */
	wait: { cloudflare: number; patience: number; gemini: number };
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

/**
 * Saved answer, Cloudflare, Gemini, backup: the first one that works.
 * When Cloudflare is slow, Gemini is asked too and the faster one wins.
 */
export async function answer<Reply extends { source: Source }>(
	job: Job<Reply>,
	caller: Caller,
	kit: Kit,
): Promise<Answer<Reply>> {
	const { keeper } = kit;
	const failed = (who: string, error: unknown) =>
		kit.log({
			event: "failed",
			job: job.name,
			who,
			why: error instanceof Error ? error.message : "unknown",
		});
	const backup = (): Answer<Reply> => ({ reply: job.backup(), by: "backup", neurons: 0 });
	/** For work nobody has to wait for. */
	const quietly = (who: string, work: Promise<unknown>) =>
		kit.later(work.catch((error) => failed(who, error)));

	const key = await fingerprint(EDITION, job.name, ...job.question);
	let permit: Permit;
	try {
		permit = await keeper.open({ key, versions: job.versions, neurons: job.neurons, ...caller });
	} catch (error) {
		// Without the keeper nothing is counted, so no AI is called.
		failed("keeper", error);
		return backup();
	}
	const saved =
		permit.saved === null ? null : { reply: job.unpack(permit.saved), by: "saved", neurons: 0 };
	if (saved && permit.enough) return saved;

	const done = (reply: Reply, by: string, neurons: number): Answer<Reply> => {
		quietly("save", keeper.save(key, job.versions, job.pack(reply)));
		return { reply, by, neurons };
	};
	const askCloudflare = async () => {
		const signal = AbortSignal.timeout(job.wait.cloudflare);
		const { reply, neurons, model } = await inTime(job.cloudflare({ ai: kit.ai, signal }), signal);
		quietly("settle", keeper.settle(neurons - job.neurons));
		return done(reply, model, neurons);
	};
	const askGoogle = async () => {
		if (!(await keeper.takeGemini(caller.address))) throw new Error("Gemini is closed for now");
		const signal = AbortSignal.timeout(job.wait.gemini);
		try {
			const reply = await job.gemini((prompt) =>
				askGemini(kit.geminiKey, prompt, signal, kit.fetch),
			);
			return done(reply, GEMINI_MODEL, 0);
		} catch (error) {
			if (error instanceof TooManyRequests) quietly("pause", keeper.pauseGemini());
			throw error;
		}
	};
	/** Null instead of an error, so that the other one can still win. */
	const orNull = (who: string, work: Promise<Answer<Reply>>) =>
		work.catch((error) => {
			failed(who, error);
			return null;
		});

	const first = permit.cloudflare ? orNull("cloudflare", askCloudflare()) : Promise.resolve(null);
	const early = await Promise.race([
		first,
		new Promise<null>((resolve) => setTimeout(resolve, job.wait.patience, null)),
	]);
	if (early) return early;
	const second =
		permit.allowed && kit.geminiKey ? orNull("gemini", askGoogle()) : Promise.resolve(null);
	// The slower one may still finish and be saved for the next player.
	kit.later(Promise.all([first, second]));
	return (await firstGood([first, second])) ?? saved ?? backup();
}

/** Raise this when the prompts change, so that old saved answers are no longer used. */
const EDITION = 3;

/** The first result that isn't null, or null when all of them are. */
function firstGood<T>(tries: Promise<T | null>[]): Promise<T | null> {
	return new Promise((resolve) => {
		for (const one of tries) void one.then((result) => result && resolve(result));
		void Promise.all(tries).then(() => resolve(null));
	});
}

/** Stops waiting when the time is up, even if the call itself ignores the signal. */
function inTime<T>(work: Promise<T>, signal: AbortSignal): Promise<T> {
	return new Promise((resolve, reject) => {
		signal.addEventListener("abort", () => reject(new Error("took too long")), { once: true });
		work.then(resolve, reject);
	});
}
