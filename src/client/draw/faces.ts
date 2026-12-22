import type { BouncerId } from "../../shared/contract.ts";
import { type BouncerPose, drawFigure, POSES } from "./bouncer.ts";
import { box as square, FONT, INK, oval, Pen, softBox } from "./ink.ts";

/** Portraits for the screens. Both draw a whole figure standing on the bottom edge of `box`. */

export interface Box {
	x: number;
	y: number;
	w: number;
	h: number;
}
export type BouncerMood = "calm" | "reading" | "puzzled" | "refusing" | "welcoming" | "proud" | "startled";
export type AlgorithmMood = "scheming" | "reading" | "gloating" | "beaten";

/** Dot patterns belong to a context, so every context keeps its own pen. */
const pens = new WeakMap<CanvasRenderingContext2D, Pen>();
function penFor(ctx: CanvasRenderingContext2D, t: number): Pen {
	const pen = pens.get(ctx) ?? new Pen(ctx);
	pens.set(ctx, pen);
	pen.boil = Math.floor(t * 6) % 7;
	return pen;
}

/** Puts a figure of the given size in the middle of the box, feet at the bottom. */
function standIn(pen: Pen, { x, y, w, h }: Box, wide: number, tall: number, draw: () => void): void {
	const scale = Math.min(w / wide, h / tall);
	pen.at(x + w / 2, y + h - 10 * scale, draw, 0, scale);
}

const BOUNCER_POSES: Record<BouncerMood, BouncerPose> = {
	calm: { ...POSES.proud, pride: 0.3 },
	reading: { ...POSES.reading, frontX: -96, frontY: -196 },
	puzzled: POSES.puzzled,
	refusing: { ...POSES.refusing, frontX: -112 },
	welcoming: { ...POSES.welcoming, x: 0, backX: 100 },
	proud: POSES.proud,
	startled: { ...POSES.startled, rise: 10 },
};

/** `t` is in seconds. A `t` that stands still gives a still picture. */
export function drawBouncer(ctx: CanvasRenderingContext2D, box: Box, id: BouncerId, mood: BouncerMood, t: number): void {
	const pen = penFor(ctx, t);
	standIn(pen, box, 262, 316, () => drawFigure(pen, id, BOUNCER_POSES[mood], t));
}

interface Act {
	lean: number;
	bounce: number;
	/** 1 is a full grin, -1 the opposite. */
	grin: number;
	/** How far the eyelids are down. */
	lids: number;
	left: readonly [number, number];
	right: readonly [number, number];
	/** How far the false glasses have slipped. */
	slip: number;
}

const ACTS: Record<AlgorithmMood, Act> = {
	scheming: { lean: -0.05, bounce: 3, grin: 0.8, lids: 0.5, left: [-84, -52], right: [34, -66], slip: 0 },
	reading: { lean: 0.04, bounce: 1.5, grin: 0.45, lids: 0.3, left: [-84, -46], right: [40, -28], slip: 0.12 },
	gloating: { lean: 0, bounce: 8, grin: 1, lids: 0.4, left: [-96, -140], right: [96, -140], slip: 0 },
	beaten: { lean: 0.1, bounce: 0.6, grin: -0.8, lids: 0.15, left: [-74, 2], right: [78, 4], slip: 0.34 },
};

/** The Algorithm: a grinning phone on thin legs, dressed up as somebody you would let in. */
export function drawAlgorithm(ctx: CanvasRenderingContext2D, box: Box, mood: AlgorithmMood, t: number): void {
	const pen = penFor(ctx, t);
	standIn(pen, box, 236, 296, () => phone(pen, mood, ACTS[mood], t));
}

function phone(pen: Pen, mood: AlgorithmMood, act: Act, t: number): void {
	const hop = Math.abs(Math.sin(t * 4.2)) * act.bounce;
	pen.shape(oval(2, 3, 66, 8), { fill: INK.black, line: 0 });
	for (const side of [-1, 1]) {
		pen.limb([side * 24, -66 - hop, side * (32 + hop * 0.6), -36 - hop * 0.5, side * 26, -8], 6, INK.red, 3.5, side + 5);
		pen.shape(oval(side * 26 - 6, -6, 17, 8, 0, 9), { fill: INK.black, line: 3, seed: side + 7 });
	}
	pen.at(
		0,
		-64 - hop,
		() => {
			const [lx, ly] = act.left;
			hand(pen, -54, -78, lx, ly, -1);
			pen.shape(softBox(-58, -178, 116, 182, 14), { fill: INK.black, line: 5, seed: 2 });
			pen.shape(softBox(-49, -164, 98, 152, 6), { fill: INK.red, line: 0, seed: 3, shade: INK.gold, depth: 16 });
			face(pen, mood, act, t);
			scarf(pen, t);
			// Written in a hurry, spelled right for once.
			pen.at(
				-2,
				-9,
				() => {
					pen.shape(square(-37, -13, 74, 25), { fill: INK.cream, sharp: true, line: 3.5, seed: 9 });
					pen.write("MUMMY", 0, 7, { size: 20, font: FONT.chalk, weight: 700, align: "center", ink: INK.indigo, max: 66 });
				},
				-0.06,
			);
			const twirl = mood === "scheming" ? Math.sin(t * 7) * 4 : 0;
			hand(pen, 54, -78, act.right[0] + twirl, act.right[1] - Math.abs(twirl), 1);
		},
		act.lean + (mood === "gloating" ? Math.sin(t * 4.2) * 0.05 : 0),
	);
}

function hand(pen: Pen, fromX: number, fromY: number, x: number, y: number, side: 1 | -1): void {
	const elbow = side * Math.max(74, Math.abs(x) * 0.9);
	pen.stroke([fromX, fromY, elbow, (fromY + y) / 2 + 18, x, y], 6.5, INK.black, side + 4);
	pen.shape(oval(x, y, 11, 10, 0, 9), { fill: INK.cream, line: 3.5, seed: side + 9 });
	pen.stroke([x - 4, y - 6, x - 4, y + 1], 2.2);
	pen.stroke([x + 2, y - 6, x + 2, y + 1], 2.2);
}

function face(pen: Pen, mood: AlgorithmMood, act: Act, t: number): void {
	const look = mood === "reading" ? Math.sin(t * 2.6) * 5 : mood === "scheming" ? -4 : 0;
	const down = mood === "reading" || mood === "beaten" ? 3 : 0;
	const { grin, lids } = act;
	// The grin first: everything false sits on top of it.
	if (grin > 0) {
		const up = 14 * grin;
		const deep = 12 + 16 * grin;
		pen.shape([-42, -62 - up, -20, -56, 0, -54, 20, -56, 42, -62 - up, 34, -50 + deep * 0.5, 0, -46 + deep, -34, -50 + deep * 0.5], { fill: INK.cream, line: 4, seed: 4 });
		for (const x of [-24, -12, 0, 12, 24]) pen.stroke([x, -56, x * 0.9, -50 + deep * (1 - Math.abs(x) / 60)], 2.6, INK.black, x + 30);
	} else {
		pen.stroke([-32, -36, -16, -50, 0, -46, 16, -52, 32, -36], 5, INK.black, 4);
	}
	for (const x of [-20, 20]) {
		pen.shape(oval(x, -108, 15, 14, 0, 10), { fill: INK.cream, line: 3.5, seed: x + 25, wobble: 0.5 });
		pen.shape(oval(x + look, -106 + down, 5.4, 6, 0, 8), { fill: INK.black, line: 0, wobble: 0.3 });
		// Eyelids of somebody who has already read your rule.
		const low = -123 + lids * 26;
		pen.shape([x - 17, -125, x + 17, -125, x + 16, low, x - 16, low], { fill: INK.red, sharp: true, line: 0, wobble: 0, slip: 0 });
		pen.stroke([x - 15, low, x + 15, low], 3.6, INK.black, x + 22);
	}
	pen.at(
		0,
		-106 + act.slip * 40,
		() => {
			for (const x of [-20, 20]) pen.shape(oval(x, 0, 20, 19, 0, 12), { line: 5.5, seed: x + 40, wobble: 0.6 });
			pen.shape([-9, -4, -13, 16, -8, 25, 8, 25, 13, 16, 9, -4, 0, -9], { fill: INK.skin, line: 3.5, seed: 6 });
			pen.shape([0, 23, -14, 24, -27, 34, -12, 36, 0, 31, 12, 36, 27, 34, 14, 24], { fill: INK.black, line: 2, seed: 8 });
		},
		act.slip,
	);
}

/** A headscarf from the market, with the price still on it. */
function scarf(pen: Pen, t: number): void {
	const flap = Math.sin(t * 3) * 3;
	for (const side of [-1, 1]) {
		pen.shape([side * 52, -140, side * 70, -134, side * (72 + flap * 0.4), -96, side * (64 + flap), -72, side * 56, -92], { fill: INK.gold, line: 4, seed: side + 3 });
	}
	pen.shape([-70, -128, -72, -172, -44, -202, 0, -208, 44, -202, 72, -172, 70, -128, 54, -136, 50, -160, 0, -170, -50, -160, -54, -136], {
		fill: INK.gold,
		shade: INK.red,
		depth: 12,
		seed: 5,
	});
	for (const [x, y] of [
		[-56, -164],
		[-34, -186],
		[-6, -190],
		[24, -188],
		[50, -174],
	] as const) {
		pen.shape(oval(x, y, 4.6, 4.6, 0, 8), { fill: INK.red, line: 0, wobble: 0.3 });
	}
	pen.stroke([64, -178, 80, -176, 88, -166], 2.6);
	pen.at(
		90,
		-164,
		() => {
			pen.shape([-15, 6, 0, -4, 15, 6, 15, 32, -15, 32], { fill: INK.cream, sharp: true, line: 3.2, seed: 7, wobble: 0.5 });
			pen.write("₹20", 0, 26, { size: 18, weight: 700, align: "center", ink: INK.red, max: 26 });
		},
		0.12 + Math.sin(t * 3.4) * 0.12,
	);
}
