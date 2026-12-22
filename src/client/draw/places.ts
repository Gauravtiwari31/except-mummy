/**
 * Where things stand. Each panel has its own units: the street is 760 wide with
 * the door on its right, the room is 520 wide with the door on its left.
 */
export const STREET = {
	width: 760,
	height: 620,
	/** Painted this far outside, for wide and tall windows. */
	spare: 300,
	pavement: 516,
	kerb: 592,
	house: 556,
	door: { x: 690, y: 322, w: 70, h: 240 },
	bouncer: { x: 604, y: 566 },
	card: { right: 524, bottom: 292, w: 312 },
	slate: { x: 548, y: 26, w: 202, h: 178 },
	bubble: { x: 630, y: 273 },
	moon: { x: 96, y: 118, r: 50 },
} as const;

export const ROOM = {
	width: 520,
	height: 620,
	spare: 300,
	floor: 516,
	door: { x: 0, y: 322, w: 40, h: 240 },
	clock: { x: 262, y: 138, r: 46 },
	desk: { x: 268, y: 432, w: 238 },
	screen: { x: 300, y: 292, w: 190, h: 128 },
	lamp: { x: 492, y: 432 },
	/** Where you sit. */
	seat: { x: 206, y: 470 },
	/** The sleeve that everybody pulls. */
	sleeve: { x: 184, y: 420 },
	/** On the front of the desk, clear of the screen and of everything that bursts above it. */
	ribbon: { x: 330, y: 492 },
} as const;
