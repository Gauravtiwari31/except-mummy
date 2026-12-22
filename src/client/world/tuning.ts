import type { ShiftId } from "../../shared/contract.ts";

/** Every number that decides how hard the game is. Seconds unless it says otherwise. */
export const TUNING = {
	step: 1 / 60,
	waves: 3,
	oyes: 2,
	clock: { minutesPerSecond: 0.62 },
	work: { perSecond: 0.0085 },
	/** A glance costs little. Looking up for longer than that costs a lot. */
	flow: { max: 2.2, rise: 5, fall: 2, glance: 0.8, glanceFall: 0.2 },
	verdict: { letIn: 0.5, unsureFrom: 0.35, unsureTo: 0.65 },
	/** Walk up 0.7, read 1.0, stamp 1.2, kick or door 0.5: 3.4 seconds a head. */
	door: {
		read: 1,
		unsure: 1.1,
		stamp: 1.2,
		stampAgain: 0.8,
		act: 0.5,
		lands: 0.22,
		patience: 4,
		impatience: 1,
	},
	/** Distances are in the units of the street panel, 760 wide. */
	street: { floor: 562, spawnX: -70, doorX: 424, exitX: 744, gap: 92, arriveEvery: 2.3 },
	speed: { queue: 170, stepUp: 132, hurry: 250, goIn: 320, vip: 165 },
	/** Distances are in the units of the room panel, 520 wide. */
	room: { floor: 572, enterX: 24, deskX: 132, gap: 40 },
	/** Junk that gets inside takes two minutes from you on the spot. */
	intruder: { walk: 2.5, tug: 2.6, minutes: 2 },
	vip: { stay: 0.9, chaiSeconds: 8, work: 0.08, minutes: 5 },
	call: { after: 10, lasts: 3, minutes: 13 },
	scroll: { minutesPerSecond: 2.2, hold: 1.2, dodgeAt: 0.4, dodges: [1, 2, 3], peace: 1.5 },
	/** Seconds of quiet before the Algorithm steps in. */
	waveRest: 0.9,
	/** How fast time runs while the slate is open. */
	slatePace: 0.12,
} as const;

/**
 * How fast the work goes on each evening, next to work.perSecond. Some evenings send more junk
 * or kinder visitors, so each needs its own number to be equally fair. Set with test/play/balance.ts.
 */
export const WORK_PACE: Record<ShiftId, number> = {
	hostel: 0.83,
	library: 0.82,
	bus: 0.62,
	nani: 0.77,
	hackathon: 0.57,
};
