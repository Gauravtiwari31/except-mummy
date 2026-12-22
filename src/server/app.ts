import type { DoorReply } from "../shared/contract.ts";
import { type Answer, answer, type Caller, fingerprint, type Kit } from "./answer.ts";
import { BadRequest, readDoor, readJson, readWave } from "./check.ts";
import { doorJob } from "./door.ts";
import type { Ledger } from "./ledger.ts";
import { waveJob } from "./wave.ts";

export interface AppKit extends Kit {
	/** False when this address is asking too fast. */
	inLimit(address: string): Promise<boolean>;
	today(): Promise<ReturnType<Ledger["today"]>>;
}

const json = (body: unknown, status = 200, headers: Record<string, string> = {}): Response =>
	Response.json(body, {
		status,
		headers: { "cache-control": "no-store", "x-content-type-options": "nosniff", ...headers },
	});

/** Nothing about a player is stored, only fingerprints that change every day. */
async function whoIs(request: Request): Promise<Caller> {
	const ip = request.headers.get("cf-connecting-ip") ?? "local";
	// One household gets a whole block of IPv6 addresses, so only the first half counts.
	const home = ip.includes(":") ? ip.split(":").slice(0, 4).join(":") : ip;
	const day = new Date().toISOString().slice(0, 10);
	const id = request.headers.get("x-player") ?? "";
	return {
		address: await fingerprint(day, home),
		player: await fingerprint(day, /^[\w-]{8,64}$/.test(id) ? id : home),
	};
}

/** An empty rule stops nobody. That needs no AI, and it isn't the backup either. */
const everyoneIn = (ids: string[]): Answer<DoorReply> => ({
	reply: { source: "saved", verdicts: ids.map((id) => ({ id, p: 1 })) },
	by: "nobody, the slate is empty",
	neurons: 0,
});

async function route(request: Request, kit: AppKit): Promise<Response> {
	const { pathname, searchParams } = new URL(request.url);
	const caller = await whoIs(request);
	if (!(await kit.inLimit(caller.address)))
		throw new BadRequest("too many requests, wait a minute", 429);

	if (pathname === "/api/health") {
		if (request.method !== "GET") throw new BadRequest("use GET", 405);
		const today = await kit.today().catch(() => null);
		return json({ ok: true, keeper: today !== null, today, gemini: kit.geminiKey !== "" });
	}
	if (pathname !== "/api/door" && pathname !== "/api/wave") throw new BadRequest("not found", 404);
	if (request.method !== "POST") throw new BadRequest("use POST", 405);
	// Browsers say where a request comes from. Other websites may not use our AI.
	if (/^(?:cross-site|same-site)$/.test(request.headers.get("sec-fetch-site") ?? "")) {
		throw new BadRequest("not from here", 403);
	}

	const started = Date.now();
	const body = await readJson(request);
	const door = pathname === "/api/door";
	const job = door ? doorJob(readDoor(body)) : waveJob(readWave(body));
	let result: Answer<unknown>;
	if (door && !String(body.rule).trim())
		result = everyoneIn(readDoor(body).pings.map(({ id }) => id));
	// For tests: answers like a server without any AI.
	else if (searchParams.has("mock")) result = { reply: job.backup(), by: "backup", neurons: 0 };
	else result = await answer(job as Parameters<typeof answer>[0], caller, kit);

	const { reply, by, neurons } = result;
	kit.log({
		event: "answered",
		job: job.name,
		by,
		neurons: Math.round(neurons * 10) / 10,
		ms: Date.now() - started,
	});
	return json(reply, 200, { "x-answered-by": by, "x-neurons": neurons.toFixed(1) });
}

export async function handle(request: Request, kit: AppKit): Promise<Response> {
	try {
		return await route(request, kit);
	} catch (error) {
		if (error instanceof BadRequest) return json({ error: error.message }, error.status);
		kit.log({ event: "crashed", why: error instanceof Error ? error.message : "unknown" });
		return json({ error: "something broke on our side" }, 500);
	}
}
