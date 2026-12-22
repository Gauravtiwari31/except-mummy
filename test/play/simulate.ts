// One evening played by a made-up person, without a browser and much faster than real time.

import { mixWave } from "../../src/client/world/mix.ts";
import { createRandom } from "../../src/client/world/random.ts";
import { createWorld } from "../../src/client/world/world.ts";
import type {
	BouncerId,
	Ping,
	PingFace,
	Shift,
	Verdict,
	WorldEvent,
	WorldInput,
} from "../../src/shared/contract.ts";
import { backupDoor, backupWave, savedWave, SHIFTS } from "../../src/shared/content/index.ts";
import type { Habits } from "./habits.ts";

const STEP = 1 / 60;

export interface Outcome {
	won: boolean;
	work: number;
	minutesLeft: number;
	/** Where the shift ended: 3.5 is halfway through wave 3. */
	ended: number;
	intruders: number;
	trapped: number;
	calls: number;
}

export type Judge = (
	bouncer: BouncerId,
	rule: string,
	pings: PingFace[],
	seed: number,
) => Verdict[];

/** The people who matter say the same every evening. */
const VIP_LINES = new Set(
	Object.values(SHIFTS)
		.flatMap(({ openers, laterVips }) => [...openers, ...laterVips.flat()])
		.filter(({ truth }) => truth === "vip")
		.map(({ text }) => text),
);

/**
 * The real bouncers, as recorded by record.ts, with keywords for whatever was never asked.
 * The real Algorithm writes new bait every evening, so every game moves its answers a little.
 */
export function recordedDoor(known: Record<string, number>): Judge {
	return (bouncer, rule, pings, seed) => {
		const random = createRandom(seed * 104729 + rule.length);
		return backupDoor(bouncer, rule, pings).map(({ id, p }, i) => {
			const heard = known[cardKey(bouncer, rule, pings[i])];
			if (heard === undefined) return { id, p };
			const wobble = VIP_LINES.has(pings[i].text) ? 0.05 : 0.2;
			return { id, p: Math.min(1, Math.max(0, heard + random.between(-wobble, wobble))) };
		});
	};
}

/** One visitor as one bouncer sees them under one rule. */
export const cardKey = (bouncer: BouncerId, rule: string, { app, from, text }: PingFace): string =>
	[bouncer, rule, app, from, text].join(" | ");

/** The wave the game sends without AI. Like the real one, it was written for the rule before the last change. */
export function laterWave(shift: Shift, wave: number, rule: string, seed = 0): Ping[] {
	const { laterVips } = shift;
	const reply =
		savedWave({ shift: shift.id, wave, rule, task: "", tempt: "" }, seed) ??
		backupWave(shift.id, wave, rule);
	return mixWave(reply.pings, laterVips[(wave - 2) % laterVips.length] ?? []);
}

export async function play(
	shift: Shift,
	bouncer: BouncerId,
	habits: Habits,
	seed: number,
	judge: Judge = backupDoor,
): Promise<Outcome> {
	const random = createRandom(seed * 7919 + 13);
	// No two people are equally quick: some hold on for ages, others keep looking up.
	const slow = habits.differ ? random.between(1 - habits.differ, 1 + habits.differ) : 1;
	const rules = habits.rules(shift.id);
	const ask = (rule: string, pings: PingFace[]) =>
		Promise.resolve(judge(bouncer, rule, pings, seed));
	const world = createWorld({ shift, bouncer, seed, rule: rules[0], ask });
	const answers = (): Promise<void> => new Promise((done) => setImmediate(done));

	let wave = 1;
	let seconds = 0;
	let working = true;
	let change = random.between(...habits.hold);
	let glanceUntil = 0;
	let dealtWith = 0;
	let waveSize = shift.openers.length;
	let gripAt = 0;
	let shoutAt = -1;
	let end: WorldEvent | undefined;
	const throwAt = new Map<string, number>();

	world.startWave(shift.openers);
	await answers();
	while (!end && seconds < 400) {
		seconds += STEP;
		const input: WorldInput = { focus: false, oye: false, flick: null, puttingDown: false };
		const { trap } = world.scene;
		if (trap) {
			if (trap.mustRelease) gripAt = Math.max(gripAt, seconds + random.between(0.25, 0.6));
			input.puttingDown = seconds >= gripAt;
		} else {
			change -= STEP;
			if (change <= 0) {
				working = !working;
				change = working
					? random.between(...habits.hold) / slow
					: random.between(...habits.lookUp) * slow;
			}
			input.focus = working && seconds >= glanceUntil;
			for (const [id, at] of throwAt) {
				if (seconds < at || input.flick) continue;
				input.flick = { id, dx: -1, dy: -0.4 };
				throwAt.delete(id);
			}
			if (shoutAt > 0 && seconds >= shoutAt) {
				input.oye = true;
				shoutAt = -1;
			}
		}
		world.update(STEP, input);
		for (const event of world.takeEvents()) {
			if (event.type === "decided" && !event.flipped) {
				dealtWith += 1;
				const isChat = event.ping.kind === "chat" || event.ping.kind === "group";
				if (habits.glance && isChat) glanceUntil = seconds + random.between(...habits.glance);
				const wrong = event.letIn !== (event.ping.truth === "vip");
				const sees = !input.focus || seconds < glanceUntil;
				if (wrong && sees && random.next() < habits.shouts)
					shoutAt = seconds + random.between(0.35, 0.7);
			}
			if (event.type === "intruder" && random.next() >= habits.miss) {
				throwAt.set(event.ping.id, seconds + random.between(...habits.notice) * slow);
			}
			if (event.type === "trapped") {
				throwAt.clear();
				gripAt = seconds + random.between(...habits.enjoy) * slow;
			}
			if (event.type === "wave-over") {
				wave += 1;
				dealtWith = 0;
				const pings = laterWave(shift, wave, world.view.rule, seed);
				waveSize = pings.length;
				world.setRule(rules[Math.min(wave, rules.length) - 1]);
				world.startWave(pings);
				await answers();
			}
			if (event.type === "finished" || event.type === "deadline") end = event;
		}
	}
	return {
		won: end?.type === "finished",
		work: world.view.work,
		minutesLeft: end?.type === "finished" ? end.minutesLeft : 0,
		ended: wave + Math.min(1, dealtWith / waveSize),
		intruders: world.log.letIn.filter(({ truth }) => truth !== "vip").length,
		trapped: world.log.timesTrapped,
		calls: world.log.callsTaken,
	};
}
