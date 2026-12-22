import type { AskDoor, Ping, Shift, WorldEvent, WorldInput } from "../src/shared/contract.ts";
import { mixWave } from "../src/client/world/mix.ts";
import type { GameWorld } from "../src/client/world/scene.ts";
import { createWorld } from "../src/client/world/world.ts";
import { backupDoor } from "../src/shared/content/keywords.ts";

export interface Habits {
	/** Seconds before it notices an intruder. Infinity means it never does. */
	flicksAfter: number;
	/** Seconds before it starts to put The Scroll down. */
	putsDownAfter: number;
	/** Part of the time spent looking at the street instead of working, 0 to 1. */
	peeks: number;
	focuses: boolean;
	/** Shouts when somebody who matters is about to be kicked. */
	shouts: boolean;
	/** The rule it writes once the Algorithm has used the first one. */
	betterRule?: string;
}

export const careful: Habits = { flicksAfter: 0.8, putsDownAfter: 0.9, peeks: 0.2, focuses: true, shouts: true };
export const neverLooksUp: Habits = { flicksAfter: Infinity, putsDownAfter: 2.5, peeks: 0, focuses: true, shouts: false };

/** Answers at once, in the same tick, so that a run is exactly repeatable. */
export const keywordDoor: AskDoor = (rule, faces) => Promise.resolve(backupDoor("pintu", rule, faces));

export const idle: WorldInput = { focus: false, oye: false, flick: null, puttingDown: false };

/** Lets answers from the door arrive. */
export const settle = async (): Promise<void> => {
	for (let i = 0; i < 4; i++) await Promise.resolve();
};

export const wavesOf = (shift: Shift): Ping[][] => [
	shift.openers,
	...shift.backupBait.map((bait, index) => mixWave(bait, shift.laterVips[index] ?? [])),
];

export interface Run {
	world: GameWorld;
	events: WorldEvent[];
	seconds: number;
	/** Wave it ended in. */
	wave: number;
	won: boolean;
}

/** Plays a whole shift in a few milliseconds. */
export async function play(shift: Shift, seed: number, rule: string, habits: Habits, ask = keywordDoor): Promise<Run> {
	const world = createWorld({ shift, bouncer: "pintu", seed, rule, ask });
	const waves = wavesOf(shift);
	const events: WorldEvent[] = [];
	const dt = 1 / 60;
	let next = 1;
	let seconds = 0;
	world.startWave(waves[0] ?? []);
	await settle();
	while (world.scene.phase !== "over" && seconds < 400) {
		seconds += dt;
		world.update(dt, decide(world, habits, seconds));
		const news = world.takeEvents();
		events.push(...news);
		if (news.some((event) => event.type === "wave-over")) {
			if (habits.betterRule) world.setRule(habits.betterRule);
			world.startWave(waves[next++] ?? []);
			await settle();
		}
	}
	return { world, events, seconds, wave: world.view.wave, won: world.view.work >= 1 };
}

function decide({ scene, view }: GameWorld, habits: Habits, seconds: number): WorldInput {
	const { trap, door } = scene;
	if (trap) return { ...idle, puttingDown: trap.t > habits.putsDownAfter && !trap.mustRelease };
	const intruder = scene.actors.find(({ state, t }) => state === "tugging" || (state === "intruding" && t > habits.flicksAfter));
	const noticed = intruder && habits.flicksAfter < 5;
	const wrong = door.phase === "stamped" && door.actor?.ping.truth === "vip" && door.letIn === false && door.t > 0.5;
	return {
		focus: habits.focuses && (seconds % 4) / 4 >= habits.peeks,
		oye: habits.shouts && wrong && view.oyes > 0,
		flick: noticed ? { id: intruder.ping.id, dx: -1, dy: -0.4 } : null,
		puttingDown: false,
	};
}
