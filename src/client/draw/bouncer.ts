import { bend, box, clamp, easeIn, easeOut, INK, mix, oval, type Pen } from "./ink.ts";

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

/** Pintu: a barrel on two small feet, with the best moustache on the street. */
export function drawPintu(pen: Pen, at: BouncerPose, time: number): void {
	const breath = Math.sin(time * 2.1) * 0.008;
	const flying = at.kickY < -8;
	if (!pen.shadow) pen.shape(oval(at.x + 4, 3, 74, 9), { fill: INK.black, line: 0 });
	pen.at(at.x, -at.rise, () => {
		// The standing leg comes first, then the lungi, then the leg that kicks.
		leg(pen, 28, 32, at.rise > 0 && !flying ? -6 : 0, 11);
		if (!flying) leg(pen, -26, at.kickX, at.kickY, 4);
		lungi(pen, at);
		if (flying) leg(pen, -26, at.kickX, at.kickY, 4);
		pen.at(
			0,
			HIP,
			() => torso(pen, at, time),
			at.lean,
			2 - at.squash - breath,
			at.squash + breath,
		);
	});
}

function leg(pen: Pen, hip: number, x: number, y: number, seed: number): void {
	const [kneeX, kneeY] = bend(hip, -64, x, y - 12, 46, 46, 1);
	pen.limb([hip, -64, kneeX, kneeY, x, y - 12], 23, INK.skin, 4, seed);
	const angle = y < -8 ? -1.1 : 0;
	pen.at(
		x,
		y,
		() => {
			// Rubber slippers, the national footwear of people in charge.
			pen.shape([-32, -9, -18, -15, 8, -14, 13, -5, 8, 2, -30, 2], { fill: INK.skin, seed });
			pen.shape([-34, -2, 14, -3, 14, 5, -34, 5], { fill: INK.red, line: 3.5, seed });
			pen.stroke([-20, -2, -12, -13, -2, -2], 4.5, INK.red, seed);
		},
		angle,
	);
}

function lungi(pen: Pen, at: BouncerPose): void {
	const swing = clamp((at.kickX + 32) / 100, -1.4, 1.4);
	const lift = clamp(-at.kickY / 60, 0, 1.2);
	const left = -58 + swing * 26 - lift * 14;
	const hem = -34 - lift * 22;
	pen.shape([-54, -100, 0, -96, 56, -100, 60, -66, 58, -34, 20, -28, left * 0.4, hem + 4, left, hem, -60 + swing * 10, -64], {
		fill: INK.teal,
		shade: INK.black,
		depth: 14,
		seed: 15,
	});
	if (pen.shadow) return;
	for (const y of [-78, -58]) pen.stroke([-56 + swing * 6, y, 0, y + 5, 57, y], 3, INK.mint, 0 - y);
	for (const x of [-34, -8, 20, 42]) pen.stroke([x * 0.92, -94, x + swing * 5, -36 - (x < 0 ? lift * 18 : 0)], 3, INK.mint, x + 40);
	// The knot that holds everything together.
	pen.shape([-22, -98, -6, -104, 8, -97, 2, -86, 6, -72, -6, -74, -10, -86, -20, -88], { fill: INK.teal, line: 3.5, seed: 6 });
}

/** Everything above the hips. The origin is the middle of the waist. */
function torso(pen: Pen, at: BouncerPose, time: number): void {
	const front: [number, number] = [at.frontX, at.frontY - HIP];
	const back: [number, number] = [at.backX, at.backY - HIP];
	const crossed = at.frontX > 10 && at.backX < 0;
	if (!crossed) arm(pen, 50, -100, back, 0, 9);
	neckAndChest(pen);
	head(pen, at, time);
	if (crossed) arm(pen, 52, -100, back, 0, 9);
	arm(pen, -52, -100, front, at.finger, 13);
	// The shoulder cloth that every important man wears.
	pen.shape([24, -121, 44, -122, 60, -104, 60, -58, 44, -52, 40, -92], { fill: INK.red, line: 3.5, seed: 21 });
	if (pen.shadow) return;
	pen.stroke([32, -116, 50, -100, 50, -56], 2.8, INK.cream, 5);
	pen.stroke([42, -78, 59, -80], 2.8, INK.cream, 6);
	pen.stroke([42, -66, 59, -68], 2.8, INK.cream, 7);
}

function neckAndChest(pen: Pen): void {
	pen.shape([-54, 2, -70, -34, -68, -78, -52, -112, -18, -124, 18, -124, 52, -112, 66, -78, 66, -34, 54, 2, 0, 12], {
		fill: INK.skin,
		shade: INK.red,
		depth: 14,
		seed: 2,
	});
	// A vest from three sizes ago.
	pen.shape(
		[-60, -6, -71, -36, -62, -72, -44, -92, -38, -121, -24, -122, -22, -98, -4, -86, 16, -98, 20, -122, 34, -121, 42, -92, 60, -72, 67, -36, 58, -6, 0, 4],
		{ fill: INK.cream, shade: INK.mint, depth: 12, seed: 5 },
	);
	if (pen.shadow) return;
	for (const [x, y] of [
		[-12, -100],
		[-3, -96],
		[6, -101],
		[-4, -106],
	] as const) {
		pen.stroke([x - 3, y - 3, x, y + 2, x + 3, y - 3], 2.4, INK.black, x & 7);
	}
	pen.stroke([-58, -30, -40, -26, -28, -28], 2.6, INK.black, 3);
	pen.stroke([34, -24, 48, -22, 58, -27], 2.6, INK.black, 4);
	pen.stroke([-20, -8, 0, -4, 18, -8], 2.6, INK.black, 8);
	// The badge he had printed himself.
	pen.at(
		-30,
		-52,
		() => {
			pen.shape(box(-25, -11, 50, 22), { fill: INK.gold, line: 3, sharp: true, seed: 3, wobble: 0.6 });
			pen.write("PINTU", 0, 6.5, { size: 19, weight: 700, align: "center", max: 44 });
		},
		-0.07,
	);
}

function arm(pen: Pen, x: number, y: number, [handX, handY]: [number, number], finger: number, seed: number): void {
	const distance = Math.hypot(handX - x, handY - y);
	// Rubber arms: he can reach anything he needs to read.
	const bone = Math.max(50, distance * 0.53);
	const [elbowX, elbowY] = bend(x, y, handX, handY, bone, bone, x < 0 ? -1 : 1);
	pen.limb([x, y, elbowX, elbowY, handX, handY], 25, INK.skin, 4, seed);
	const angle = Math.atan2(handY - elbowY, handX - elbowX);
	pen.at(
		handX,
		handY,
		() => {
			if (finger > 0.3) {
				pen.limb([4, -3, 14 + finger * 14, -4], 8, INK.skin, 3.5, 2);
			}
			pen.shape(oval(3, 0, 15, 14, 0, 10), { fill: INK.skin, seed });
			pen.stroke([8, -7, 14, -4], 2.4);
			pen.stroke([9, 0, 16, 2], 2.4);
			pen.stroke([7, 7, 13, 8], 2.4);
		},
		angle,
	);
}

function head(pen: Pen, at: BouncerPose, time: number): void {
	pen.limb([-4, -112, -6, -128], 32, INK.skin, 4, 8);
	pen.at(
		-8,
		-150,
		() => {
			pen.shape(oval(25, 3, 8, 10, 0, 9), { fill: INK.skin, line: 3.5 });
			pen.shape([-24, -20, -28, 4, -24, 24, -4, 33, 18, 26, 27, 4, 24, -20, 0, -33], { fill: INK.skin, shade: INK.red, depth: 9, seed: 4 });
			pen.shape([-27, -6, -29, -24, -12, -40, 14, -38, 31, -20, 29, 2, 23, 2, 20, -14, -2, -20, -18, -14], { fill: INK.black, line: 3, seed: 7 });
			if (pen.shadow) {
				moustache(pen, at.pride, time);
				return;
			}
			pen.stroke([-6, -32, 6, -35, 16, -30], 2.6, INK.cream, 9);
			eyesAndBrows(pen, at, time);
			if (at.mouth > 0.15) {
				pen.shape(oval(-7, 25, 9, 3 + at.mouth * 6, 0, 9), { fill: INK.red, line: 3, wobble: 0.6 });
			}
			moustache(pen, at.pride, time);
			pen.shape(oval(-10, 8, 9, 7.5, 0, 9), { fill: INK.skin, line: 3.5, seed: 12 });
		},
		at.nod,
	);
}

function eyesAndBrows(pen: Pen, at: BouncerPose, time: number): void {
	const blink = Math.sin(time * 1.7) > 0.985;
	for (const x of [-16, 6]) {
		if (blink) pen.stroke([x - 6, -3, x + 6, -3], 3);
		else {
			const open = 5.4 + clamp(at.brow, 0, 1.4) * 2;
			pen.shape(oval(x, -4, 6.6, open, 0, 9), { fill: INK.cream, line: 2.8, wobble: 0.4 });
			pen.shape(oval(x + clamp(at.lookX, -2, 2) * 1.7, -4 + clamp(at.lookY, -2, 2) * 1.4, 2.7, 3, 0, 7), { fill: INK.black, line: 0, wobble: 0.2 });
		}
		const outer = x < -5 ? -1 : 1;
		const up = -13 - clamp(at.brow, -1, 1.4) * 5;
		const pinch = clamp(-at.brow, 0, 1) * 5;
		pen.stroke([x + outer * 8, up - 1, x - outer * 7, up + pinch], 5.5, INK.black, x + 20);
	}
}

/** It has its own mood. */
function moustache(pen: Pen, pride: number, time: number): void {
	const twitch = Math.sin(time * 5.3) > 0.97 ? 2 : 0;
	const tip = 13 - pride * 13 - twitch;
	pen.shape(
		[-9, 11, -22, 12, -34, 18, -44, tip - 2, -47, tip + 2, -40, 25, -24, 27, -10, 21, 6, 27, 22, 25, 31, tip + 2, 28, tip - 2, 17, 18, 4, 12],
		{ fill: INK.black, line: 2.5, seed: 10, wobble: 0.7 },
	);
	if (pen.shadow) return;
	pen.stroke([-15, 17, -26, 21, -36, 18], 2.2, INK.cream, 3);
	pen.stroke([-3, 17, 8, 21, 19, 18], 2.2, INK.cream, 4);
}
