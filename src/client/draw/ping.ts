import type { AppKind } from "../../shared/contract.ts";
import { bend, box, clamp, INK, mix, oval, type Pen, ring, softBox } from "./ink.ts";
import { inkEmoji } from "./ink-emoji.ts";

interface Walk {
	/** Distance covered in two steps. */
	stride: number;
	lift: number;
	bounce: number;
	lean: number;
	sway: number;
	/** Both feet at once. */
	hops?: boolean;
	/** Moves in jerks, like an old game. */
	jerky?: boolean;
}

/** You should be able to tell what is coming from the way it walks. */
const WALKS: Record<AppKind, Walk> = {
	chat: { stride: 50, lift: 13, bounce: 5, lean: 0.04, sway: 0.05 },
	group: { stride: 34, lift: 10, bounce: 3, lean: 0, sway: 0.09 },
	mail: { stride: 58, lift: 5, bounce: 1, lean: 0, sway: 0 },
	bank: { stride: 38, lift: 6, bounce: 2, lean: -0.05, sway: 0.02 },
	video: { stride: 72, lift: 17, bounce: 6, lean: -0.15, sway: 0.1 },
	sport: { stride: 80, lift: 23, bounce: 9, lean: 0.2, sway: 0.03 },
	shop: { stride: 64, lift: 22, bounce: 21, lean: 0.02, sway: 0.04, hops: true },
	game: { stride: 48, lift: 15, bounce: 8, lean: 0, sway: 0, jerky: true },
	food: { stride: 42, lift: 8, bounce: 4, lean: 0, sway: 0.17 },
	news: { stride: 36, lift: 10, bounce: 3, lean: 0.2, sway: 0.02 },
	work: { stride: 60, lift: 4, bounce: 3, lean: 0.13, sway: 0.03 },
};

export const KIND_INK: Record<AppKind, string> = {
	chat: INK.teal,
	group: INK.mint,
	mail: INK.cream,
	bank: INK.indigo,
	video: INK.red,
	sport: INK.gold,
	shop: INK.gold,
	game: INK.indigo,
	food: INK.red,
	news: INK.cream,
	work: INK.mint,
};

export type Mood = "calm" | "nervous" | "sneaky" | "flying";

export interface Figure {
	kind: AppKind;
	quirk: number;
	walked: number;
	moving: boolean;
	time: number;
	mood: Mood;
}

/** How the body moves this instant: shared by the ping and by whatever hides inside it. */
export interface Gait {
	feet: [number, number, number, number];
	rise: number;
	tilt: number;
	stretch: number;
}

export function gaitOf({ kind, quirk, walked, moving, time, mood }: Figure): Gait {
	const walk = WALKS[kind];
	if (mood === "flying") {
		const kick = Math.sin(time * 30);
		return { feet: [-12, 4 - kick * 10, 12, 4 + kick * 10], rise: 0, tilt: 0, stretch: 1 };
	}
	if (!moving) {
		const tap = Math.max(0, Math.sin(time * 7 + quirk * 9)) * (Math.sin(time * 0.9 + quirk * 20) > 0.2 ? 5 : 0);
		const breath = Math.sin(time * 3.2 + quirk * 7) * 0.018;
		const shiver = mood === "nervous" ? Math.sin(time * 55) * 0.012 : 0;
		return { feet: [-11, 0, 11, -tap], rise: 0, tilt: shiver, stretch: 1 + breath };
	}
	let phase = (walked / walk.stride) * Math.PI * 2;
	if (walk.jerky) phase = Math.round(phase / (Math.PI / 3)) * (Math.PI / 3);
	const reach = walk.stride / 3.4;
	const foot = (at: number): [number, number] => [Math.cos(at) * reach, -Math.max(0, Math.sin(at)) * walk.lift];
	const [ax, ay] = foot(phase);
	const [bx, by] = foot(walk.hops ? phase + 0.35 : phase + Math.PI);
	const beat = walk.hops ? Math.max(0, Math.sin(phase)) : Math.abs(Math.sin(phase));
	return {
		feet: walk.hops ? [ax * 0.5 - 9, ay, bx * 0.5 + 9, by] : [ax, ay, bx, by],
		rise: beat * walk.bounce,
		tilt: walk.lean + Math.sin(phase) * walk.sway,
		stretch: walk.hops ? 0.94 + beat * 0.12 : 1,
	};
}

/** Two thin legs and a pair of shoes. */
export function drawLegs(pen: Pen, { feet, rise }: Gait, hip = 44, shoe: string = INK.black): void {
	const [ax, ay, bx, by] = feet;
	const leg = (hipX: number, x: number, y: number, seed: number): void => {
		const [kneeX, kneeY] = bend(hipX, -hip - rise, x, y - 5, 24, 26, -1);
		pen.stroke([hipX, -hip - rise, kneeX, kneeY, x, y - 5], 5, INK.black, seed);
		pen.shape(oval(x + 4, y - 4, 10.5, 5.5), { fill: shoe, line: 3, seed, wobble: 0.6 });
	};
	leg(-9, ax, ay, 2);
	leg(9, bx, by, 6);
}

export function drawShade(pen: Pen, width = 30): void {
	if (pen.shadow) return;
	pen.shape(oval(2, 2, width, 7), { fill: INK.black, line: 0, wobble: 0.5 });
}

/** A visitor: an app for a head, thin legs, and a card with its message. */
export function drawPing(pen: Pen, figure: Figure & { icon: string; card: boolean; count: string }): void {
	const { kind, time, quirk, mood, icon } = figure;
	const gait = gaitOf(figure);
	if (mood !== "flying") drawShade(pen);
	if (kind === "group") {
		// A group arrives on four legs.
		const more: Gait = { ...gait, feet: [gait.feet[2] - 16, gait.feet[3], gait.feet[0] + 16, gait.feet[1]] };
		drawLegs(pen, more);
	}
	drawLegs(pen, gait, 44, kind === "sport" ? INK.cream : INK.black);
	pen.at(
		0,
		-46 - gait.rise,
		() => {
			const swing = figure.moving ? Math.sin((figure.walked / WALKS[kind].stride) * Math.PI * 2) * 12 : 0;
			arm(pen, -26, -20, -38 - swing * 0.5, 4 + Math.abs(swing) * 0.3);
			head(pen, kind, INK.black);
			face(pen, kind, icon);
			eyes(pen, kind, time, quirk, mood);
			badge(pen, kind, figure.count);
			if (mood === "nervous") sweat(pen, time);
			if (figure.card) littleCard(pen, time + quirk * 5);
			else arm(pen, 26, -20, 40 + swing * 0.5, 2);
		},
		gait.tilt,
		2 - gait.stretch,
		gait.stretch,
	);
}

function arm(pen: Pen, x: number, y: number, handX: number, handY: number): void {
	const [elbowX, elbowY] = bend(x, y, handX, handY, 18, 18, x < 0 ? 1 : -1);
	pen.stroke([x, y, elbowX, elbowY, handX, handY], 4.5, INK.black, x & 7);
	pen.shape(oval(handX, handY, 6, 6, 0, 8), { fill: INK.cream, line: 3, wobble: 0.6 });
}

/** Every kind of app has its own outline, so that it can be recognised as a shadow. */
function head(pen: Pen, kind: AppKind, shade: string): void {
	const fill = KIND_INK[kind];
	const look = { fill, shade, depth: 9, seed: kind.length };
	switch (kind) {
		case "chat":
			pen.shape([-22, -12, -28, 12, -2, -4, 16, -4, 34, -4, 34, -20, 34, -46, 34, -62, 16, -62, -16, -62, -34, -62, -34, -46, -34, -22, -34, -6], look);
			break;
		case "group":
			pen.shape(oval(-27, -44, 17, 18), { ...look, fill: INK.gold });
			pen.shape(oval(27, -46, 17, 18), { ...look, fill: INK.red });
			pen.shape(oval(0, -32, 31, 31), look);
			break;
		case "mail":
			pen.shape(box(-40, -58, 80, 54), { ...look, sharp: true });
			pen.stroke([-38, -57, 0, -26, 38, -57], 3.5, INK.black, 2, true);
			break;
		case "bank":
			pen.shape([-36, -8, -36, -42, 0, -68, 36, -42, 36, -8], { ...look, sharp: true });
			pen.stroke([-34, -42, 34, -42], 3.5);
			break;
		case "video":
			pen.stroke([-6, -58, -22, -80], 4);
			pen.stroke([6, -58, 24, -78], 4);
			pen.shape(oval(-23, -81, 4, 4, 0, 8), { fill: INK.gold, line: 3 });
			pen.shape(oval(25, -79, 4, 4, 0, 8), { fill: INK.gold, line: 3 });
			pen.shape(softBox(-42, -60, 84, 58, 9), look);
			break;
		case "sport":
			pen.shape(oval(0, -32, 34, 33), look);
			break;
		case "shop":
			pen.stroke([-14, -52, -15, -78, 0, -84, 15, -78, 14, -52], 5);
			pen.shape([-28, -58, 28, -58, 36, -2, -36, -2], { ...look, sharp: true });
			break;
		case "game":
			pen.shape(
				[-20, -64, -20, -54, 20, -54, 20, -64, 30, -64, 30, -48, 40, -48, 40, -16, 30, -16, 30, -4, 14, -4, 14, -12, -14, -12, -14, -4, -30, -4, -30, -16, -40, -16, -40, -48, -30, -48, -30, -64],
				{ ...look, sharp: true, wobble: 0.6 },
			);
			break;
		case "food":
			pen.stroke([-22, -62, -20, -78, 0, -82, 20, -78, 22, -62], 5);
			pen.shape(softBox(-30, -66, 60, 24, 6), { ...look, seed: 3 });
			pen.shape(softBox(-34, -46, 68, 44, 7), look);
			break;
		case "news":
			pen.shape([-32, -60, -20, -68, -8, -60, 4, -68, 16, -60, 32, -68, 32, -2, -32, -2], { ...look, sharp: true });
			break;
		case "work":
			pen.shape(box(-32, -62, 64, 60), { ...look, sharp: true });
			pen.shape(softBox(-14, -72, 28, 16, 4), { fill: INK.gold, line: 3.5 });
			break;
	}
}

function face(pen: Pen, kind: AppKind, icon: string): void {
	if (pen.shadow) return;
	const low = kind === "food" || kind === "shop" || kind === "bank" ? -23 : -28;
	pen.ctx.drawImage(inkEmoji(icon, 128, 5), -23, low - 21, 46, 46);
}

/** Two eyes on top, always looking at the person who will decide. */
function eyes(pen: Pen, kind: AppKind, time: number, quirk: number, mood: Mood): void {
	const top = kind === "food" ? -64 : kind === "group" ? -58 : kind === "bank" ? -52 : -59;
	if (pen.shadow) return;
	const blink = Math.sin(time * 1.3 + quirk * 30) > 0.985;
	const [lookX, lookY] = mood === "nervous" ? [2.4, -1.8] : mood === "sneaky" ? [2.6, 0.8] : [Math.sin(time * 0.8 + quirk * 12) * 2.4, 0.4];
	for (const x of [-9, 9]) {
		pen.shape(oval(x, top, 8, 9, 0, 9), { fill: INK.cream, line: 3, seed: x + 10, wobble: 0.5 });
		if (mood === "flying") {
			pen.stroke([x - 3, top - 3, x + 3, top + 3], 2.6);
			pen.stroke([x + 3, top - 3, x - 3, top + 3], 2.6);
		} else if (blink) pen.stroke([x - 5, top, x + 5, top], 3);
		else pen.shape(oval(x + lookX, top + lookY, 3.1, 3.6, 0, 7), { fill: INK.black, line: 0, wobble: 0.2 });
	}
	if (mood === "sneaky") {
		pen.stroke([-17, top - 11, -4, top - 6], 3.5);
		pen.stroke([17, top - 11, 4, top - 6], 3.5);
	}
}

function badge(pen: Pen, kind: AppKind, count: string): void {
	if (pen.shadow || !count) return;
	const x = kind === "mail" || kind === "video" || kind === "game" ? 38 : 31;
	const wide = 10 + count.length * 3.2;
	pen.shape(oval(x, -56, wide, 12), { fill: kind === "video" || kind === "food" ? INK.gold : INK.red, line: 3, wobble: 0.5 });
	pen.write(count, x, -50.5, { size: 17, weight: 700, align: "center", ink: kind === "video" || kind === "food" ? INK.black : INK.cream });
}

function littleCard(pen: Pen, time: number): void {
	pen.stroke([26, -20, 38, -6, 43, -20], 4.5);
	pen.at(
		48,
		-38,
		() => {
			pen.shape(box(-13, -18, 26, 34), { fill: INK.cream, line: 3, sharp: true, seed: 8, wobble: 0.6 });
			for (const y of [-9, -2, 5]) pen.stroke([-7, y, y > 0 ? 2 : 7, y], 2);
			pen.shape(oval(-6, 15, 5.5, 5, 0, 8), { fill: INK.cream, line: 3, wobble: 0.5 });
		},
		0.1 + Math.sin(time * 2.4) * 0.05,
	);
}

function sweat(pen: Pen, time: number): void {
	for (const [side, late] of [
		[-1, 0],
		[1, 0.5],
	] as const) {
		const t = (time * 1.1 + late) % 1;
		const x = side * (38 + t * 9);
		const y = -58 + t * 34;
		pen.shape([x, y - 8, x + 4.5, y + 1, x, y + 5, x - 4.5, y + 1], { fill: INK.mint, line: 2.4, wobble: 0.3 });
	}
}

/* ---------- What was inside ---------- */

/** Once inside, the disguise is off and it walks on as what it really is. */
export function drawUnmasked(
	pen: Pen,
	figure: Figure & {
		icon: string;
		/** 0 to 1 while it pulls at your sleeve. */
		tug: number;
		/** Where the sleeve is, seen from its feet. */
		sleeve: readonly [number, number];
	},
): void {
	const gait = gaitOf(figure);
	const pull = figure.tug > 0 ? Math.sin(figure.time * 13) : 0;
	const lean = figure.tug > 0 ? -0.16 + pull * 0.07 : gait.tilt;
	drawShade(pen, 32);
	if (figure.icon === "🧟") {
		drawEgyptian(pen, figure, gait, lean);
	} else {
		drawLegs(pen, gait, 40, INK.red);
		pen.at(
			0,
			-40 - gait.rise,
			() => {
				if (pen.shadow) pen.shape(oval(0, -34, 36, 36), { fill: INK.black });
				else {
					const wide = 92 * (2 - gait.stretch);
					const tall = 92 * gait.stretch;
					pen.ctx.drawImage(inkEmoji(figure.icon, 160, 6), -wide / 2, 4 - tall, wide, tall);
				}
				if (figure.tug <= 0) {
					// Tiptoeing, hands up, very innocent.
					const wave = Math.sin(figure.time * 9) * 3;
					arm(pen, 24, -26, 44, -42 + wave);
					arm(pen, -24, -26, -40, -40 - wave);
				}
			},
			lean,
		);
	}
	if (figure.tug > 0) {
		const [x, y] = figure.sleeve;
		for (const late of [0, 7]) {
			pen.stroke([18, -66 + late, mix(18, x, 0.5), mix(-66, y, 0.5) + 10 + pull * 4, x - 3 + pull * 3, y + late], 5);
			pen.shape(oval(x - 3 + pull * 3, y + late, 6.5, 6, 0, 8), { fill: INK.cream, line: 3 });
		}
	}
}

/** The other mummy. */
function drawEgyptian(pen: Pen, figure: Figure & { tug: number }, gait: Gait, lean: number): void {
	const [ax, ay, bx, by] = gait.feet;
	for (const [hip, x, y] of [
		[-10, ax * 0.8, ay],
		[10, bx * 0.8, by],
	] as const) {
		pen.limb([hip, -48, x * 0.6 + hip * 0.4, -26, x, y - 7], 13, INK.cream, 3.5, hip + 12);
		pen.stroke([x * 0.6 + hip * 0.4 - 7, -28, x * 0.6 + hip * 0.4 + 7, -22], 2.4);
		pen.shape(oval(x + 4, y - 5, 12, 6.5), { fill: INK.cream, line: 3.5 });
	}
	pen.at(
		0,
		-46 - gait.rise,
		() => {
			const flap = Math.sin(figure.time * 8) * 6;
			// A loose end, trailing behind.
			pen.limb([-18, -30, -38, -22 + flap, -56, -34 - flap], 6, INK.cream, 3);
			pen.shape([-20, 6, -24, -30, -20, -56, 0, -62, 20, -56, 24, -30, 20, 6, 0, 10], { fill: INK.cream, shade: INK.skin, depth: 9 });
			for (const [y, slope] of [
				[-46, 7],
				[-34, -6],
				[-20, 8],
				[-7, -5],
			] as const) {
				pen.stroke([-21, y, 0, y + slope * 0.6, 21, y + slope], 2.6, INK.black, y & 15);
			}
			pen.shape(oval(2, -80, 25, 26), { fill: INK.cream, shade: INK.skin, depth: 9, seed: 7 });
			pen.stroke([-22, -92, 4, -96, 26, -88], 2.6);
			pen.stroke([-22, -70, 4, -64, 25, -72], 2.6);
			pen.stroke([-18, -62, 6, -57, 20, -64], 2.6);
			if (!pen.shadow) {
				pen.shape([-16, -88, 24, -90, 25, -75, -15, -75], { fill: INK.black, line: 0, sharp: true });
				const look = Math.sin(figure.time * 2) * 2;
				pen.shape(oval(-3 + look, -82, 5.5, 6, 0, 8), { fill: INK.gold, line: 0, wobble: 0.4 });
				pen.shape(oval(14 + look, -83, 5.5, 6, 0, 8), { fill: INK.gold, line: 0, wobble: 0.4 });
				pen.shape(oval(-1 + look, -82, 2, 2.4, 0, 6), { fill: INK.black, line: 0, wobble: 0.1 });
				pen.shape(oval(16 + look, -83, 2, 2.4, 0, 6), { fill: INK.black, line: 0, wobble: 0.1 });
			}
			if (figure.tug <= 0) {
				const reach = Math.sin(figure.time * 4) * 3;
				for (const y of [-44, -34]) {
					pen.limb([14, y, 36, y - 4 + reach, 54, y - 3 - reach], 11, INK.cream, 3.5, y & 15);
					pen.stroke([34, y - 9, 38, y + 3], 2.4);
					pen.stroke([46, y - 9, 49, y + 2], 2.4);
				}
			}
		},
		lean,
	);
}

/* ---------- Mummy ---------- */

/** The real one: sari, bun with flowers, and a glass of chai she will not take back. */
export function drawMummy(
	pen: Pen,
	{ time, walked, moving, carries, brings }: { time: number; walked: number; moving: boolean; carries: boolean; brings?: ((pen: Pen) => void) | undefined },
): void {
	const step = moving ? Math.sin((walked / 40) * Math.PI * 2) : 0;
	const rise = Math.abs(step) * 4;
	drawShade(pen, 36);
	for (const side of [-1, 1]) {
		pen.shape(oval(side * 11 + step * side * 7, -4 - Math.max(0, step * side) * 5, 11, 6), { fill: INK.gold, line: 3 });
	}
	pen.at(
		0,
		-rise,
		() => {
			const swish = step * 3;
			pen.shape([-34 + swish, -6, -26, -44, -18, -78, 0, -84, 18, -78, 25, -44, 33 + swish, -6, 0, -2], { fill: INK.red, shade: INK.black, depth: 11 });
			pen.stroke([-32 + swish, -13, 0, -8, 31 + swish, -13], 6, INK.gold);
			for (const x of [-10, 2, 13]) pen.stroke([x * 0.7, -70, x + swish * 0.6, -18], 2.4, INK.black, x + 12);
			pen.shape([-21, -76, -24, -104, -14, -118, 0, -120, 15, -118, 24, -104, 21, -76, 0, -70], { fill: INK.gold, shade: INK.black, depth: 7, seed: 5 });
			// The end of the sari goes over the shoulder.
			pen.shape([-20, -74, 4, -122, 18, -118, 22, -100, -2, -68], { fill: INK.red, line: 3.5, seed: 6 });
			pen.stroke([-19, -80, 6, -121], 4, INK.gold);
			mummyHead(pen, time);
			const lift = carries ? 0 : 10;
			pen.limb([19, -104, 34, -90 + lift, 46, -92 + lift], 9, INK.skin, 3.5, 4);
			pen.stroke([38, -96 + lift, 39, -84 + lift], 4, INK.gold);
			pen.shape(oval(48, -92 + lift, 6.5, 6.5, 0, 8), { fill: INK.skin, line: 3 });
			if (carries && brings) pen.at(52, -98, () => brings(pen));
			else if (carries) drawChai(pen, 52, -98, time);
			pen.limb([-19, -104, -32, -88, -25 - step * 3, -72], 9, INK.skin, 3.5, 7);
			pen.shape(oval(-25 - step * 3, -70, 6.5, 6.5, 0, 8), { fill: INK.skin, line: 3 });
		},
		step * 0.03,
	);
}

function mummyHead(pen: Pen, time: number): void {
	const nod = Math.sin(time * 5) * 1.2;
	pen.at(2, -138 + nod, () => {
		pen.shape(oval(-20, -3, 12, 13), { fill: INK.black });
		for (const [x, y] of [
			[-27, -13],
			[-31, -5],
			[-29, 5],
			[-22, 11],
		] as const) {
			pen.shape(oval(x, y, 4, 4, 0, 7), { fill: INK.cream, line: 2.4, wobble: 0.4 });
		}
		pen.shape(oval(0, 0, 21, 24), { fill: INK.skin, shade: INK.red, depth: 8 });
		pen.shape([-22, 2, -21, -18, -4, -27, 14, -24, 22, -8, 21, -2, 6, -15, -12, -10], { fill: INK.black, line: 3 });
		pen.shape(oval(5, -9, 3, 3, 0, 7), { fill: INK.red, line: 0, wobble: 0.2 });
		pen.stroke([-6, -1, -1, -4, 4, -1], 3);
		pen.stroke([9, -1, 13, -4, 18, -1], 3);
		pen.stroke([0, 11, 7, 15, 14, 10], 3);
		pen.shape(oval(-15, 9, 2.8, 2.8, 0, 7), { fill: INK.gold, line: 2, wobble: 0.2 });
	});
}

/** A cutting glass of chai with steam. */
export function drawChai(pen: Pen, x: number, y: number, time: number, size = 1): void {
	pen.at(
		x,
		y,
		() => {
			pen.shape([-9, -20, 9, -20, 7, 4, -7, 4], { fill: INK.cream, sharp: true, line: 3, wobble: 0.5 });
			pen.shape([-8, -13, 8, -13, 6.5, 2.5, -6.5, 2.5], { fill: INK.skin, sharp: true, line: 0, wobble: 0.3 });
			for (const [dx, late] of [
				[-4, 0],
				[4, 1.6],
			] as const) {
				const drift = Math.sin(time * 3 + late) * 3;
				pen.stroke([dx, -25, dx + drift, -32, dx - drift, -40, dx + drift * 0.5, -47], 2.8, INK.cream, dx + 6);
			}
		},
		0,
		size,
	);
}

/** Squash and stretch for something that has just been hit or has just landed. */
export const jolt = (t: number): [number, number] => {
	const wobble = ring(t, 26, 7) * 0.35;
	return [clamp(1 - wobble, 0.6, 1.5), clamp(1 + wobble, 0.6, 1.5)];
};
