import {
	type AppKind,
	type BouncerId,
	type DoorRequest,
	LIMITS,
	type PingFace,
	type ShiftId,
	type WaveRequest,
} from "../shared/contract.ts";
import { BOUNCER_IDS, SHIFT_IDS } from "../shared/content/index.ts";

/** Something is wrong with the request. The message is safe to send back. */
export class BadRequest extends Error {
	readonly status: number;
	constructor(message: string, status = 400) {
		super(message);
		this.status = status;
	}
}

const MAX_BYTES = 8 * 1024;
const KINDS: AppKind[] = [
	"chat",
	"group",
	"mail",
	"bank",
	"video",
	"sport",
	"shop",
	"game",
	"food",
	"news",
	"work",
];

/** Reads a JSON object and stops as soon as it is too big, whatever the headers claim. */
export async function readJson(request: Request): Promise<Record<string, unknown>> {
	if (!request.headers.get("content-type")?.includes("application/json"))
		throw new BadRequest("send JSON", 415);
	const chunks: Uint8Array[] = [];
	let size = 0;
	for await (const chunk of (request.body ?? []) as AsyncIterable<Uint8Array>) {
		size += chunk.byteLength;
		if (size > MAX_BYTES) throw new BadRequest("too big", 413);
		chunks.push(chunk);
	}
	const bytes = new Uint8Array(size);
	let at = 0;
	for (const chunk of chunks) {
		bytes.set(chunk, at);
		at += chunk.byteLength;
	}
	let body: unknown;
	try {
		body = JSON.parse(new TextDecoder().decode(bytes));
	} catch {
		throw new BadRequest("not valid JSON");
	}
	return object(body, "body");
}

function object(value: unknown, name: string): Record<string, unknown> {
	if (typeof value !== "object" || value === null || Array.isArray(value))
		throw new BadRequest(`${name} must be an object`);
	return value as Record<string, unknown>;
}

function text(value: unknown, name: string, max: number): string {
	if (typeof value !== "string") throw new BadRequest(`${name} must be text`);
	if (value.length > max) throw new BadRequest(`${name} is longer than ${max} letters`);
	return value;
}

function oneOf<T extends string>(value: unknown, name: string, options: readonly T[]): T {
	if (!options.includes(value as T)) throw new BadRequest(`unknown ${name}`);
	return value as T;
}

function list<T>(value: unknown, name: string, max: number, read: (item: unknown) => T): T[] {
	if (!Array.isArray(value)) throw new BadRequest(`${name} must be a list`);
	if (value.length > max) throw new BadRequest(`${name} has more than ${max} entries`);
	return value.map(read);
}

function pingFace(value: unknown): PingFace {
	const ping = object(value, "ping");
	const id = text(ping.id, "ping id", 60);
	if (!/^[\w-]+$/.test(id)) throw new BadRequest("ping id has odd characters");
	return {
		id,
		app: text(ping.app, "app", 30),
		icon: text(ping.icon, "icon", 20),
		kind: oneOf(ping.kind, "kind of app", KINDS),
		from: text(ping.from, "sender", 60),
		text: text(ping.text, "message", 200),
	};
}

export function readDoor(body: Record<string, unknown>): DoorRequest {
	const pings = list(body.pings, "pings", LIMITS.pingsPerRequest, pingFace);
	if (pings.length === 0) throw new BadRequest("nobody is at the door");
	if (new Set(pings.map(({ id }) => id)).size < pings.length)
		throw new BadRequest("two pings have the same id");
	const others = list(body.others ?? [], "others", LIMITS.otherRules, (rule) =>
		text(rule, "other rule", LIMITS.ruleChars),
	);
	return {
		bouncer: oneOf<BouncerId>(body.bouncer, "bouncer", BOUNCER_IDS),
		rule: text(body.rule, "rule", LIMITS.ruleChars),
		pings,
		...(others.length > 0 && { others }),
	};
}

export function readWave(body: Record<string, unknown>): WaveRequest {
	const { wave } = body;
	if (!Number.isInteger(wave) || Number(wave) < 2 || Number(wave) > 99)
		throw new BadRequest("wave must be 2 to 99");
	const seen = (value: unknown, name: string) =>
		list(value, name, 8, (item) => text(item, name, 200));
	return {
		shift: oneOf<ShiftId>(body.shift, "shift", SHIFT_IDS),
		wave: Number(wave),
		bouncer: oneOf<BouncerId>(body.bouncer, "bouncer", BOUNCER_IDS),
		rule: text(body.rule, "rule", LIMITS.ruleChars),
		task: text(body.task, "task", LIMITS.taskChars),
		tempt: text(body.tempt, "tempt", LIMITS.temptChars),
		gotIn: seen(body.gotIn, "gotIn"),
		blocked: seen(body.blocked, "blocked"),
		lastRule:
			body.lastRule === undefined ? undefined : text(body.lastRule, "lastRule", LIMITS.ruleChars),
		habits:
			body.habits === undefined
				? undefined
				: list(body.habits, "habits", 3, (item) => text(item, "habits", 100)),
	};
}
