import type {
	BouncerId,
	DoorReply,
	Ping,
	PingFace,
	WaveReply,
	WaveRequest,
} from "../shared/contract.ts";
import { backupDoor, backupWave, savedWave, WAVE_SIZE } from "../shared/content/index.ts";
import { saved } from "./store.ts";

/** Talks to our server. Neither function ever fails: without an answer the browser uses the same backup as the server. */

const WAIT = { door: 4000, wave: 19_000 };
/** After two silent answers in a row we don't make the player wait for the next one too. One can be bad luck. */
const REST = 20_000;

const mock = (): boolean => new URLSearchParams(location.search).get("mock") === "1";
let restUntil = 0;
let silent = 0;

async function ask(path: "door" | "wave", body: unknown): Promise<unknown> {
	if (mock() || (path === "door" && Date.now() < restUntil)) throw new Error("not asking");
	try {
		const response = await fetch(`/api/${path}`, {
			method: "POST",
			headers: { "content-type": "application/json", "x-player": saved().player },
			body: JSON.stringify(body),
			signal: AbortSignal.timeout(WAIT[path]),
		});
		if (!response.ok) throw new Error(`the server said ${response.status}`);
		const reply: unknown = await response.json();
		if (path === "door") silent = 0;
		return reply;
	} catch (error) {
		// A wave is asked for in the background. Only a silent door should stop us from asking the door.
		if (path === "door" && ++silent >= 2) restUntil = Date.now() + REST;
		throw error;
	}
}

const isText = (value: unknown): value is string => typeof value === "string" && value !== "";
const isChance = (value: unknown): value is number =>
	typeof value === "number" && value >= 0 && value <= 1;

export async function askDoor(
	bouncer: BouncerId,
	rule: string,
	pings: PingFace[],
): Promise<DoorReply> {
	// Only the face of a ping is sent. The truth stays here.
	const faces = pings.map(({ id, app, icon, kind, from, text }) => ({
		id,
		app,
		icon,
		kind,
		from,
		text,
	}));
	try {
		const { source, verdicts } = (await ask("door", { bouncer, rule, pings: faces })) as DoorReply;
		const known = new Map(verdicts.map(({ id, p }) => [id, p]));
		if (!isText(source) || !faces.every(({ id }) => isChance(known.get(id))))
			throw new Error("a strange answer");
		return { source, verdicts };
	} catch {
		return { source: "backup", verdicts: backupDoor(bouncer, rule, faces) };
	}
}

/** Tries up to three rules on the same visitors at once. Null when no AI answers. */
export async function tryRules(
	bouncer: BouncerId,
	rules: string[],
	pings: PingFace[],
): Promise<number[][] | null> {
	const faces = pings.map(({ id, app, icon, kind, from, text }) => ({
		id,
		app,
		icon,
		kind,
		from,
		text,
	}));
	try {
		const [rule, ...others] = rules;
		const reply = (await ask("door", { bouncer, rule, others, pings: faces })) as DoorReply;
		const known = new Map(reply.verdicts.map(({ id, p }) => [id, p]));
		const chances = rules.map((_, r) =>
			faces.map(({ id }) => known.get(r === 0 ? id : `${id}#${r}`)),
		);
		if (reply.source === "backup" || !chances.flat().every(isChance)) return null;
		return chances as number[][];
	} catch {
		return null;
	}
}

const isPing = (ping: Ping): boolean =>
	[
		ping.id,
		ping.app,
		ping.icon,
		ping.kind,
		ping.from,
		ping.text,
		ping.reveal,
		ping.revealIcon,
	].every(isText) && ping.truth === "bait";

/** Somebody who plays the same evening again gets the other hand-picked wave. */
let turn = Math.floor(Math.random() * 2);

export async function askWave(request: WaveRequest): Promise<WaveReply> {
	const picked = savedWave(request, turn);
	if (picked) {
		if (request.wave === 2) turn += 1;
		return picked;
	}
	const short = (lines: string[]) => lines.slice(-8).map((line) => line.slice(0, 200));
	try {
		const reply = (await ask("wave", {
			...request,
			gotIn: short(request.gotIn),
			blocked: short(request.blocked),
		})) as WaveReply;
		const fine = isText(reply.source) && isText(reply.taunt) && typeof reply.exploit === "string";
		if (!fine || reply.pings.length !== WAVE_SIZE || !reply.pings.every(isPing))
			throw new Error("a strange answer");
		return reply;
	} catch {
		return backupWave(request.shift, request.wave, request.rule);
	}
}
