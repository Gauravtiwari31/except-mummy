import type { BouncerId } from "../../shared/contract.ts";
import { bend, easeIn, easeOut, INK, mix, oval, type Pen } from "./ink.ts";
import { PEOPLE, type Person } from "./people.ts";

/** Everything about how he stands. Hands and feet are measured from the spot between his feet. */
export interface BouncerPose {
	x: number;
	rise: number;
	lean: number;
	squash: number;
	/** The leg that kicks. */
	kickX: number;
	kickY: number;
	/** The hand nearest the queue. */
	frontX: number;
	frontY: number;
	/** The hand nearest the door. */
	backX: number;
	backY: number;
	/** 1 when a finger is out. */
	finger: number;
	nod: number;
	lookX: number;
	lookY: number;
	/** -1 is furious, 1 is surprised. */
	brow: number;
	mouth: number;
	/** How far the ends of the moustache go up. */
	pride: number;
}

export const STANDING: BouncerPose = {
	x: 0,
	rise: 0,
	lean: 0,
	squash: 1,
	kickX: -32,
	kickY: 0,
	frontX: 34,
	frontY: -164,
	backX: -36,
	backY: -156,
	finger: 0,
	nod: 0,
	lookX: -1,
	lookY: 0,
	brow: -0.2,
	mouth: 0,
	pride: 0,
};

const pose = (changes: Partial<BouncerPose>): BouncerPose => ({ ...STANDING, ...changes });

export const POSES = {
	standing: STANDING,
	/** "Next." */
	beckoning: pose({ frontX: -104, frontY: -190, backX: 70, backY: -112, lookX: -1.4, brow: 0.1 }),
	reading: pose({ backX: 72, backY: -110, finger: 1, nod: -0.16, lookX: -1.3, lookY: -1.6, brow: 0.35, lean: -0.05 }),
	puzzled: pose({ frontX: 72, frontY: -108, backX: 26, backY: -268, nod: 0.18, lookX: -0.6, lookY: -1.6, brow: 1, lean: 0.03, pride: -0.6 }),
	refusing: pose({ frontX: -132, frontY: -186, finger: 1, backX: 72, backY: -108, brow: -1, mouth: 1, lean: -0.08, nod: -0.05, lookX: -1.8 }),
	welcoming: pose({ x: 10, frontX: -30, frontY: -262, backX: 112, backY: -146, brow: 0.7, mouth: 0.5, pride: 1, nod: 0.1, lookX: -0.8, lean: 0.06 }),
	proud: pose({ frontX: -70, frontY: -106, backX: 72, backY: -106, pride: 1, brow: 0.2, nod: 0.05 }),
	startled: pose({ rise: 26, frontX: -104, frontY: -250, backX: 100, backY: -250, brow: 1.4, mouth: 1, pride: 1.4, squash: 1.07 }),
} as const;

/** The kick: wind up, let fly, hold it just long enough to be admired. `t` runs from 0 to 0.5 seconds. */
export function kicking(t: number, lands: number): BouncerPose {
	const windUp = easeOut(t / (lands * 0.68));
	const strike = easeIn((t - lands * 0.62) / (lands * 0.38));
	const back = easeOut((t - lands - 0.1) / 0.2);
	const out = strike * (1 - back);
	return pose({
		x: mix(mix(0, 16, windUp), -66, strike) * (1 - back * 0.9),
		rise: out * 14,
		lean: mix(mix(0, -0.2, windUp), 0.3, strike) * (1 - back),
		squash: 1 - windUp * 0.06 * (1 - strike) + out * 0.05,
		kickX: mix(mix(-32, 66, windUp), -168, strike) * (1 - back) + -32 * back,
		kickY: mix(mix(0, -34, windUp), -74, strike) * (1 - back),
		frontX: mix(-84, -112, strike) * (1 - back * 0.3),
		frontY: mix(-120, -238, strike) * (1 - back * 0.5),
		backX: mix(92, 118, strike) * (1 - back * 0.3),
		backY: mix(-140, -222, strike) * (1 - back * 0.45),
		brow: -1,
		mouth: strike,
		lookX: -1.8,
		lookY: 0.6,
		pride: out,
	});
}

const HIP = -88;

/** Whoever is on the door tonight. The origin is the pavement between the feet. */
export function drawFigure(pen: Pen, id: BouncerId, at: BouncerPose, time: number): void {
	const person = PEOPLE[id];
	const { hip, limb } = person;
	const breath = Math.sin(time * 2.1) * 0.008;
	const flying = at.kickY < -8;
	if (!pen.shadow) pen.shape(oval(at.x + 4, 3, 40 + person.shoulder * 0.8, 9), { fill: INK.black, line: 0 });
	pen.at(at.x, -at.rise, () => {
		// The standing leg comes first, then the clothes, then the leg that kicks.
		leg(pen, limb, hip, hip + 4, at.rise > 0 && !flying ? -6 : 0, 11);
		if (!flying) leg(pen, limb, 2 - hip, at.kickX + 32 - hip - 4, at.kickY, 4);
		person.skirt(pen, at);
		if (flying) leg(pen, limb, 2 - hip, at.kickX, at.kickY, 4);
		pen.at(0, HIP, () => torso(pen, person, at, time), at.lean, 2 - at.squash - breath, at.squash + breath);
	});
}

export const drawPintu = (pen: Pen, at: BouncerPose, time: number): void => drawFigure(pen, "pintu", at, time);

function leg(pen: Pen, thick: number, hip: number, x: number, y: number, seed: number): void {
	const [kneeX, kneeY] = bend(hip, -64, x, y - 12, 46, 46, 1);
	pen.limb([hip, -64, kneeX, kneeY, x, y - 12], 23 * thick, INK.skin, 4, seed);
	pen.at(
		x,
		y,
		() => {
			// Rubber slippers, the national footwear of people in charge.
			pen.shape([-32, -9, -18, -15, 8, -14, 13, -5, 8, 2, -30, 2], { fill: INK.skin, seed });
			pen.shape([-34, -2, 14, -3, 14, 5, -34, 5], { fill: INK.red, line: 3.5, seed });
			pen.stroke([-20, -2, -12, -13, -2, -2], 4.5, INK.red, seed);
		},
		y < -8 ? -1.1 : 0,
	);
}

/** Everything above the hips. The origin is the middle of the waist. */
function torso(pen: Pen, person: Person, at: BouncerPose, time: number): void {
	const { shoulder, limb, neck, headY } = person;
	const front: [number, number] = [at.frontX, at.frontY - HIP];
	const back: [number, number] = [at.backX, at.backY - HIP];
	const crossed = at.frontX > 10 && at.backX < 0;
	const backArm = (): void => arm(pen, limb, shoulder, back, 0, 9, person.holds);
	if (!crossed) backArm();
	person.chest(pen);
	pen.limb([-4, -112, -6, -128], neck, INK.skin, 4, 8);
	pen.at(-8, headY, () => person.head(pen, at, time), at.nod);
	if (crossed) backArm();
	arm(pen, limb, -shoulder, front, at.finger, 13);
	person.cloth?.(pen);
}

function arm(pen: Pen, thick: number, x: number, [handX, handY]: [number, number], finger: number, seed: number, holds?: (pen: Pen) => void): void {
	const y = -100;
	const distance = Math.hypot(handX - x, handY - y);
	// Rubber arms: he can reach anything he needs to read.
	const bone = Math.max(50, distance * 0.53);
	const [elbowX, elbowY] = bend(x, y, handX, handY, bone, bone, x < 0 ? -1 : 1);
	pen.limb([x, y, elbowX, elbowY, handX, handY], 25 * thick, INK.skin, 4, seed);
	if (holds) pen.at(handX, handY, () => holds(pen), 0.3);
	pen.at(
		handX,
		handY,
		() => {
			if (finger > 0.3) pen.limb([4, -3, 14 + finger * 14, -4], 8, INK.skin, 3.5, 2);
			pen.shape(oval(3, 0, 15, 14, 0, 10), { fill: INK.skin, seed });
			pen.stroke([8, -7, 14, -4], 2.4);
			pen.stroke([9, 0, 16, 2], 2.4);
			pen.stroke([7, 7, 13, 8], 2.4);
		},
		Math.atan2(handY - elbowY, handX - elbowX),
	);
}
