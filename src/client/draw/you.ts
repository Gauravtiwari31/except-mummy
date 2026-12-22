import { bend, box, clamp, INK, mix, oval, type Pen, softBox, star } from "./ink.ts";
import { ROOM } from "./places.ts";

/** You, at the desk. Measured from where you sit. */
export interface YouPose {
	lean: number;
	rise: number;
	squash: number;
	headX: number;
	headY: number;
	/** -1 looks at the door, 1 at the work. */
	turn: number;
	tilt: number;
	nearX: number;
	nearY: number;
	farX: number;
	farY: number;
	brow: number;
	/** -1 is a wobbly line, 0 is flat, 1 is a smile. */
	smile: number;
	/** The tip of the tongue, for serious work. */
	tongue: number;
	lids: number;
}

const WORKING: YouPose = {
	lean: 0.13,
	rise: 0,
	squash: 1,
	headX: 16,
	headY: -134,
	turn: 0.85,
	tilt: 0.06,
	nearX: 112,
	nearY: -50,
	farX: 138,
	farY: -48,
	brow: -0.6,
	smile: 0,
	tongue: 1,
	lids: 0.35,
};
const pose = (changes: Partial<YouPose>): YouPose => ({ ...WORKING, ...changes });

export const YOU = {
	working: WORKING,
	/** Chin in hand, looking at the door. This is where the evening goes. */
	drifting: pose({ lean: -0.03, squash: 0.95, headX: 8, headY: -122, turn: -0.7, tilt: -0.12, nearX: 30, nearY: -92, farX: 96, farY: -46, brow: 0.4, tongue: 0, lids: 0.55 }),
	alarmed: pose({ lean: -0.1, headX: 4, headY: -136, turn: -1, tilt: -0.08, nearX: 84, nearY: -84, farX: 116, farY: -92, brow: 1.2, smile: -1, tongue: 0, lids: 0 }),
	onThePhone: pose({ lean: -0.02, headX: 8, headY: -130, turn: 0.2, tilt: 0.12, nearX: 40, nearY: -128, farX: 92, farY: -88, brow: 1, smile: -1, tongue: 0, lids: 0.1 }),
	pleased: pose({ lean: 0.02, headX: 12, headY: -136, turn: -0.5, nearX: 70, nearY: -70, brow: 0.5, smile: 1, tongue: 0, lids: 0.1 }),
	done: pose({ lean: -0.06, rise: 10, squash: 1.05, headX: 6, headY: -140, turn: -0.2, nearX: 70, nearY: -190, farX: -58, farY: -188, brow: 0.9, smile: 1, tongue: 0, lids: 0 }),
	beaten: pose({ lean: 0.42, squash: 0.93, headX: 40, headY: -112, turn: 0.5, tilt: 0.7, nearX: 120, nearY: -50, farX: 140, farY: -48, brow: 0.8, smile: -1, tongue: 0, lids: 1 }),
} as const;

/** A red plastic chair. There has never been another kind. */
export function drawChair(pen: Pen, ink: string = INK.red): void {
	const { x, y } = ROOM.seat;
	pen.at(x, y, () => {
		pen.limb([-34, 12, -44, 98], 7, ink, 3.5, 2);
		pen.limb([34, 12, 44, 98], 7, ink, 3.5, 3);
		pen.shape([-58, -96, -44, -104, -20, -100, -16, -84, -22, 6, -50, 8, -60, -30], { fill: ink, shade: INK.black, depth: 8, seed: 4 });
		for (const slot of [-78, -56, -34]) pen.stroke([-46, slot, -30, slot + 2], 5, INK.black, 0 - slot);
		pen.shape(softBox(-54, 0, 104, 18, 8), { fill: ink, seed: 5 });
	});
}

export function drawLap(pen: Pen): void {
	const { x, y } = ROOM.seat;
	pen.at(x, y, () => {
		for (const [knee, foot, seed] of [
			[88, 78, 6],
			[74, 58, 7],
		] as const) {
			pen.limb([8, -6, knee, 0, foot, 84], 26, INK.indigo, 4, seed);
			pen.shape([foot - 14, 86, foot + 16, 86, foot + 26, 98, foot + 24, 104, foot - 14, 104], { fill: INK.cream, line: 3.5, seed });
			pen.stroke([foot - 12, 97, foot + 24, 98], 2.6, INK.red, seed);
		}
	});
}

/** `keys` counts how far the typing has got, so that it can speed up without jumping. */
export function drawYou(pen: Pen, at: YouPose, time: number, typing: number, keys: number, phone: boolean): void {
	const { x, y } = ROOM.seat;
	const tap = (offset: number): number => Math.max(0, Math.sin(keys + offset)) * 6 * typing;
	pen.at(x, y - at.rise, () => {
		pen.at(
			0,
			0,
			() => {
				sleeveAndArm(pen, 24, -84, at.farX - 8, at.farY - tap(2.4), 15);
				pen.shape([-37, 6, -40, -40, -33, -82, -12, -102, 16, -102, 34, -84, 40, -40, 36, 6, 0, 12], { fill: INK.gold, shade: INK.red, depth: 12, seed: 3 });
				pen.stroke([-34, -12, -20, -8, -6, -10], 2.4, INK.black, 5);
				pen.stroke([-36, -26, -24, -23], 2.4, INK.black, 6);
				// The college crest, slightly peeled.
				pen.shape([4, -68, 24, -70, 25, -52, 15, -42, 5, -51], { fill: INK.cream, sharp: true, line: 3, seed: 4 });
				pen.shape(star(15, -58, 7, 3, 5, -0.3), { fill: INK.red, sharp: true, line: 0, wobble: 0.3 });
				pen.limb([2, -100, 6, -112], 17, INK.skin, 4, 9);
				head(pen, at, time);
				sleeveAndArm(pen, -20, -82, at.nearX, at.nearY - tap(0), 11);
				if (phone) pen.at(at.nearX - 2, at.nearY - 8, () => pen.shape(softBox(-8, -16, 16, 32, 4), { fill: INK.black, line: 2 }), -0.3);
			},
			at.lean * 0.6,
			2 - at.squash,
			at.squash,
		);
	});
}

function sleeveAndArm(pen: Pen, x: number, y: number, handX: number, handY: number, seed: number): void {
	const [elbowX, elbowY] = bend(x, y, handX, handY, 54, 58, handX < x ? -1 : 1);
	pen.limb([x, y, elbowX, elbowY, handX, handY], 15, INK.skin, 4, seed);
	const half = 0.62;
	pen.limb([x, y, mix(x, elbowX, half), mix(y, elbowY, half)], 25, INK.gold, 4, seed + 2);
	pen.shape(oval(handX + 2, handY, 10.5, 9, 0, 9), { fill: INK.skin, line: 3.5, seed });
}

function head(pen: Pen, at: YouPose, time: number): void {
	pen.at(
		at.headX,
		at.headY,
		() => {
			const turn = clamp(at.turn, -1.1, 1.1);
			pen.shape(oval(-turn * 25, 4, 7, 9, 0, 9), { fill: INK.skin, line: 3.5, seed: 2 });
			pen.shape(oval(0, 0, 30, 33), { fill: INK.skin, shade: INK.red, depth: 8, seed: 5 });
			const bob = Math.sin(time * 13.5) * 1.6 * at.tongue;
			// Hair that has not seen a comb since the syllabus came out.
			pen.shape(
				[-31, 4, -36, -14, -40, -26 - bob, -27, -29, -26, -44 - bob, -10, -38, 0, -52 - bob, 10, -39, 26, -46 - bob, 26, -30, 39, -26 - bob, 33, -12, 31, 2, 24, -12, 10 + turn * 4, -17, -8 + turn * 4, -14, -24, -10],
				{ fill: INK.black, line: 3, sharp: true, seed: 6 },
			);
			features(pen, at, turn, time);
		},
		at.tilt,
	);
}

function features(pen: Pen, at: YouPose, turn: number, time: number): void {
	const shift = turn * 11;
	const blink = Math.sin(time * 1.9 + 1) > 0.982;
	for (const side of [-1, 1]) {
		const x = shift + side * 10.5;
		const lids = blink ? 1 : clamp(at.lids);
		if (lids > 0.85) pen.stroke([x - 6, 1, x, 3, x + 6, 1], 3, INK.black, side + 4);
		else {
			pen.shape(oval(x, 0, 6.6, 7.4, 0, 9), { fill: INK.cream, line: 2.8, seed: side + 6, wobble: 0.4 });
			pen.shape(oval(x + turn * 2.6, 0.8, 2.9, 3.3, 0, 7), { fill: INK.black, line: 0, wobble: 0.2 });
			if (lids > 0.15) {
				pen.shape(box(x - 8, -9, 16, 2 + lids * 11), { fill: INK.skin, line: 0, sharp: true, slip: 0, wobble: 0.2 });
				pen.stroke([x - 7, -7 + lids * 11, x + 7, -7 + lids * 11], 2.8, INK.black, side + 8);
			}
		}
		// Bags, packed.
		pen.stroke([x - 4, 9.5, x + 4, 10], 1.8, INK.black, side + 3);
		const up = -13 - clamp(at.brow, -1, 1.3) * 4;
		const pinch = clamp(-at.brow, 0, 1) * 4;
		pen.stroke([x + side * 7, up, x - side * 5, up + pinch], 4, INK.black, side + 11);
	}
	pen.stroke([shift + turn * 5, 4, shift + turn * 10, 10, shift + turn * 3, 12], 2.8, INK.black, 4);
	const y = 20;
	const curve = at.smile * 5;
	if (at.smile < -0.4) pen.stroke([shift - 7, y, shift - 3, y - 3, shift + 1, y + 1, shift + 5, y - 2, shift + 9, y], 2.8, INK.black, 6);
	else pen.stroke([shift - 6, y - curve * 0.4, shift + 1, y + curve, shift + 9, y - curve * 0.6], 2.8, INK.black, 6);
	if (at.tongue > 0.4) pen.shape(oval(shift + 7, y + 2.5, 3.8, 4, 0, 8), { fill: INK.red, line: 2.4, wobble: 0.3 });
}
