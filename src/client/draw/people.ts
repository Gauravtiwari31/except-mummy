import type { BouncerId } from "../../shared/contract.ts";
import type { BouncerPose } from "./bouncer.ts";
import { box, clamp, INK, oval, type Pen, star } from "./ink.ts";

/** What makes one bouncer look different from the next. The poses are the same for all three. */
export interface Person {
	/** How thick the arms and legs are. */
	limb: number;
	/** How far the shoulders and hips are from the middle. */
	shoulder: number;
	hip: number;
	neck: number;
	headY: number;
	/** From the waist down. The origin is between the feet. */
	skirt(pen: Pen, at: BouncerPose): void;
	/** The origin is the middle of the waist. */
	chest(pen: Pen): void;
	/** The origin is the middle of the face. */
	head(pen: Pen, at: BouncerPose, time: number): void;
	/** On top of the arms. */
	cloth?(pen: Pen): void;
	/** Held in the hand nearest the door. */
	holds?(pen: Pen): void;
}

/** Makes a drawing narrower or wider without touching its lines. */
const wide = (by: number, points: readonly number[]): number[] => points.map((value, i) => (i % 2 ? value : value * by));

/** Where the cloth goes when a leg goes up. */
function hem(at: BouncerPose, length: number): { swing: number; lift: number; left: number; low: number } {
	const swing = clamp((at.kickX + 32) / 100, -1.4, 1.4);
	const lift = clamp(-at.kickY / 60, 0, 1.2);
	return { swing, lift, left: -58 + swing * 26 - lift * 14, low: length - lift * 22 };
}

function badge(pen: Pen, name: string, x: number, y: number, w: number): void {
	pen.at(
		x,
		y,
		() => {
			pen.shape(box(-w / 2, -11, w, 22), { fill: INK.gold, line: 3, sharp: true, seed: 3, wobble: 0.6 });
			pen.write(name, 0, 6.5, { size: 19, weight: 700, align: "center", max: w - 6 });
		},
		-0.07,
	);
}

/** `kind` lifts the inner ends of the brows, which makes anybody look sorry. */
function eyes(pen: Pen, at: BouncerPose, time: number, { size = 1, brow = 5.5, kind = 0, ink = INK.black as string } = {}): void {
	const blink = Math.sin(time * 1.7) > 0.985;
	for (const x of [-16, 6]) {
		if (blink) pen.stroke([x - 6, -3, x + 6, -3], 3);
		else {
			const open = (5.4 + clamp(at.brow, 0, 1.4) * 2) * size;
			pen.shape(oval(x, -4, 6.6 * size, open, 0, 9), { fill: INK.cream, line: 2.8, wobble: 0.4 });
			pen.shape(oval(x + clamp(at.lookX, -2, 2) * 1.7, -4 + clamp(at.lookY, -2, 2) * 1.4, 2.7 * size, 3 * size, 0, 7), { fill: INK.black, line: 0, wobble: 0.2 });
		}
		const outer = x < -5 ? -1 : 1;
		const up = -13 - clamp(at.brow, -1, 1.4) * 5;
		const pinch = clamp(-at.brow, 0, 1) * 5 - kind;
		pen.stroke([x + outer * 8, up - 1 + kind * 0.4, x - outer * 7, up + pinch], brow, ink, x + 20);
	}
}

const openMouth = (pen: Pen, at: BouncerPose, y: number): void =>
	pen.shape(oval(-7, y, 9, 3 + at.mouth * 6, 0, 9), { fill: INK.red, line: 3, wobble: 0.6 });

/* ---------- Pintu: a broomstick in a vest, and the best moustache on the street ---------- */

const THIN = 0.68;

const pintu: Person = {
	limb: 0.68,
	shoulder: 37,
	hip: 19,
	neck: 20,
	headY: -154,
	skirt(pen, at) {
		const { swing, lift, left, low } = hem(at, -34);
		pen.shape(wide(THIN, [-54, -100, 0, -96, 56, -100, 60, -66, 58, -34, 20, -28, left * 0.4, low + 4, left, low, -60 + swing * 10, -64]), {
			fill: INK.teal,
			shade: INK.black,
			depth: 12,
			seed: 15,
		});
		if (pen.shadow) return;
		for (const y of [-78, -58]) pen.stroke(wide(THIN, [-56 + swing * 6, y, 0, y + 5, 57, y]), 3, INK.mint, 0 - y);
		for (const x of [-24, 0, 24]) pen.stroke([x * 0.9, -94, x + swing * 5, -36 - (x < 0 ? lift * 18 : 0)], 3, INK.mint, x + 40);
		// The knot that holds everything together.
		pen.shape([-18, -98, -5, -104, 7, -97, 2, -86, 5, -72, -6, -74, -9, -86, -17, -88], { fill: INK.teal, line: 3.5, seed: 6 });
	},
	chest(pen) {
		pen.shape(wide(THIN, [-50, 2, -58, -34, -62, -78, -52, -112, -18, -124, 18, -124, 52, -112, 62, -78, 56, -34, 50, 2, 0, 10]), {
			fill: INK.skin,
			shade: INK.red,
			depth: 11,
			seed: 2,
		});
		// A vest from three sizes ago.
		pen.shape(wide(THIN, [-52, -4, -60, -36, -58, -72, -44, -92, -38, -121, -24, -122, -22, -98, -4, -86, 16, -98, 20, -122, 34, -121, 42, -92, 58, -72, 58, -36, 52, -4, 0, 5]), {
			fill: INK.cream,
			shade: INK.mint,
			depth: 10,
			seed: 5,
		});
		if (pen.shadow) return;
		// Ribs, for anyone who doubts how hard he works.
		for (const y of [-38, -27]) pen.stroke([14, y, 24, y + 3, 33, y - 1], 2.4, INK.black, 0 - y);
		for (const [x, y] of [
			[-9, -100],
			[-2, -96],
			[5, -101],
		] as const) {
			pen.stroke([x - 3, y - 3, x, y + 2, x + 3, y - 3], 2.4, INK.black, x & 7);
		}
		badge(pen, "PINTU", -13, -56, 46);
	},
	head(pen, at, time) {
		pen.shape(oval(22, 3, 7, 10, 0, 9), { fill: INK.skin, line: 3.5 });
		pen.shape([-21, -22, -24, 4, -20, 26, -4, 37, 14, 28, 23, 4, 21, -22, 0, -33], { fill: INK.skin, shade: INK.red, depth: 8, seed: 4 });
		pen.shape([-24, -6, -26, -26, -12, -43, 14, -41, 28, -20, 26, 2, 20, 2, 17, -14, -2, -20, -17, -14], { fill: INK.black, line: 3, seed: 7 });
		if (!pen.shadow) {
			pen.stroke([-6, -34, 6, -37, 16, -31], 2.6, INK.cream, 9);
			eyes(pen, at, time);
			if (at.mouth > 0.15) openMouth(pen, at, 27);
		}
		pen.at(-8, 14, () => moustache(pen, at.pride, time), 0, 1.24);
		if (!pen.shadow) pen.shape(oval(-10, 9, 8, 9, 0, 9), { fill: INK.skin, line: 3.5, seed: 12 });
	},
	/** The shoulder cloth that every important man wears. */
	cloth(pen) {
		pen.shape(wide(0.72, [24, -121, 44, -122, 60, -104, 60, -58, 44, -52, 40, -92]), { fill: INK.red, line: 3.5, seed: 21 });
		if (pen.shadow) return;
		pen.stroke([24, -116, 36, -100, 36, -56], 2.8, INK.cream, 5);
		for (const y of [-78, -66]) pen.stroke([31, y, 42, y - 2], 2.8, INK.cream, 0 - y);
	},
};

/** It has its own mood. */
function moustache(pen: Pen, pride: number, time: number): void {
	const twitch = Math.sin(time * 5.3) > 0.97 ? 2 : 0;
	const tip = -1 - pride * 13 - twitch;
	pen.shape([-1, -3, -14, -2, -26, 4, -36, tip - 2, -39, tip + 2, -32, 11, -16, 13, -2, 7, 14, 13, 30, 11, 39, tip + 2, 36, tip - 2, 25, 4, 12, -2], {
		fill: INK.black,
		line: 2.5,
		seed: 10,
		wobble: 0.7,
	});
	if (pen.shadow) return;
	pen.stroke([-7, 3, -18, 7, -28, 4], 2.2, INK.cream, 3);
	pen.stroke([5, 3, 16, 7, 27, 4], 2.2, INK.cream, 4);
}

/* ---------- Shanti Tai: grey bun, round glasses, steel torch ---------- */

const shanti: Person = {
	limb: 0.74,
	shoulder: 40,
	hip: 20,
	neck: 22,
	headY: -143,
	skirt(pen, at) {
		const { swing, lift, left, low } = hem(at, -8);
		const front = left * 0.86;
		pen.shape([-42, -100, 0, -96, 44, -100, 52, -58, 56, -10, 20, -5, front * 0.4, low + 4, front, low, -50 + swing * 10, -60], {
			fill: INK.red,
			shade: INK.black,
			depth: 12,
			seed: 15,
		});
		if (pen.shadow) return;
		for (const x of [-20, -6, 8]) pen.stroke([x * 0.6, -92, x + swing * 6, -20 - (x < 0 ? lift * 20 : 0)], 2.6, INK.black, x + 40);
		pen.stroke([front + 1, low - 7, front * 0.4, low - 3, 20, -12, 55, -17], 6, INK.gold, 9);
	},
	chest(pen) {
		pen.shape([-41, 4, -44, -34, -46, -78, -40, -110, -14, -120, 16, -120, 41, -110, 47, -78, 45, -34, 43, 4, 0, 10], {
			fill: INK.teal,
			shade: INK.black,
			depth: 11,
			seed: 2,
		});
		// The end of the sari goes over the shoulder and stays there out of respect.
		pen.shape([-43, 6, -46, -34, -20, -80, 6, -121, 36, -116, 46, -96, 34, -50, 44, 6, 0, 11], { fill: INK.red, shade: INK.black, depth: 10, seed: 6 });
		if (pen.shadow) return;
		pen.stroke([-44, -34, -20, -78, 5, -119], 6, INK.gold, 7);
		badge(pen, "TAI", 16, -62, 38);
		// Keys to every room in the building.
		pen.stroke([-34, 2, -38, 14], 3);
		for (const [x, y] of [
			[-43, 20],
			[-33, 21],
		] as const) {
			pen.shape(oval(x, y, 4, 7, x * 0.01, 8), { fill: INK.gold, line: 2.6, wobble: 0.4 });
		}
	},
	head(pen, at, time) {
		pen.shape(oval(29, -23, 15, 14, 0, 10), { fill: INK.cream, shade: INK.black, depth: 6, seed: 11 });
		pen.shape(oval(21, 4, 6, 9, 0, 9), { fill: INK.skin, line: 3.5 });
		pen.shape([-20, -18, -23, 4, -19, 21, -4, 30, 14, 23, 22, 4, 20, -18, 0, -30], { fill: INK.skin, shade: INK.red, depth: 8, seed: 4 });
		pen.shape([-24, -2, -27, -22, -12, -37, 12, -37, 28, -20, 26, 5, 20, 2, 17, -13, -6, -27, -18, -13], { fill: INK.cream, line: 3.5, seed: 7 });
		if (pen.shadow) return;
		pen.stroke([-6, -33, 8, -30, 22, -14], 2.4, INK.black, 9);
		pen.stroke([4, -35, 18, -28, 25, -17], 2.4, INK.black, 10);
		pen.shape(star(38, -34, 9, 4, 6, 0.3), { fill: INK.gold, line: 2.6, seed: 5, wobble: 0.5 });
		pen.shape(oval(22, 16, 3.4, 4.4, 0, 8), { fill: INK.gold, line: 2.4, wobble: 0.3 });
		// Never surprised for longer than she has to be.
		eyes(pen, { ...at, brow: at.brow * 0.6 - 0.45 }, time, { size: 0.86, brow: 4 });
		for (const x of [-16, 6]) pen.shape(oval(x, -3, 10.5, 10, 0, 12), { line: 3.2, wobble: 0.4, seed: x + 30 });
		pen.stroke([-6, -5, -4, -5], 3);
		pen.stroke([16, -5, 24, -7], 3);
		pen.shape(oval(-5, -19, 3.6, 3.6, 0, 8), { fill: INK.red, line: 0, wobble: 0.2 });
		pen.stroke([-9, 3, -14, 11, -7, 12], 3.2, INK.black, 6);
		if (at.mouth > 0.15) openMouth(pen, at, 21);
		else {
			const smile = clamp(at.pride) * 5;
			pen.stroke([-16, 22 - smile, -7, 18 + smile * 0.4, 4, 22 - smile], 3.4, INK.black, 8);
		}
		pen.stroke([11, 12, 14, 18, 11, 23], 2.2, INK.black, 4);
	},
	/** Steel, two batteries, older than the building. */
	holds(pen) {
		pen.limb([4, -14, 4, 20], 9, INK.mint, 3.5, 4);
		pen.shape([-6, -14, 14, -14, 18, -30, -10, -30], { fill: INK.mint, sharp: true, line: 3.5, seed: 5, wobble: 0.5 });
		pen.shape(oval(4, -30, 14, 4, 0, 9), { fill: INK.gold, line: 3, wobble: 0.4 });
	},
};

/* ---------- Golu: enormous, and sorry about it ---------- */

const golu: Person = {
	limb: 1.14,
	shoulder: 60,
	hip: 32,
	neck: 38,
	headY: -148,
	skirt(pen, at) {
		const { swing, left, low } = hem(at, -42);
		pen.shape(wide(1.22, [-56, -102, 0, -96, 58, -102, 62, -70, 56, -42, 20, -38, left * 0.4, low + 2, left * 0.95, low, -60 + swing * 10, -68]), {
			fill: INK.indigo,
			shade: INK.black,
			depth: 14,
			seed: 15,
		});
		if (!pen.shadow) pen.stroke([60, -90, 64, -46], 4.5, INK.cream, 4);
	},
	chest(pen) {
		pen.shape([-60, 4, -84, -14, -88, -48, -74, -88, -54, -114, -18, -123, 18, -123, 54, -114, 74, -88, 88, -48, 84, -14, 60, 4, 0, 14], {
			fill: INK.skin,
			shade: INK.red,
			depth: 15,
			seed: 2,
		});
		// The largest size they had. It was not enough.
		pen.shape([-84, -24, -89, -50, -74, -90, -54, -115, -20, -123, 0, -114, 20, -123, 54, -115, 74, -90, 89, -50, 84, -24, 40, -12, 0, -9, -40, -12], {
			fill: INK.gold,
			shade: INK.red,
			depth: 15,
			seed: 5,
		});
		if (pen.shadow) return;
		pen.stroke([-6, 3, -3, 6, 1, 3], 3);
		pen.shape([14, -34, -8, -56, -4, -72, 8, -72, 14, -62, 20, -72, 32, -72, 36, -56], { fill: INK.red, line: 3.5, seed: 8 });
		badge(pen, "GOLU", -42, -72, 46);
	},
	head(pen, at, time) {
		pen.shape(oval(33, 5, 8, 10, 0, 9), { fill: INK.skin, line: 3.5 });
		pen.shape([-30, -18, -38, 6, -34, 27, -5, 40, 26, 29, 35, 6, 28, -18, 0, -32], { fill: INK.skin, shade: INK.red, depth: 9, seed: 4 });
		pen.shape([-27, -12, -28, -26, -10, -38, 14, -37, 32, -20, 32, -2, 26, -6, 20, -19, 0, -24, -18, -20], { fill: INK.black, line: 3, seed: 7 });
		pen.stroke([2, -36, 4, -50, 15, -49, 13, -41], 4.5, INK.black, 8);
		if (pen.shadow) return;
		eyes(pen, at, time, { size: 1.24, brow: 4.5, kind: 6 });
		for (const x of [-26, 17]) pen.shape(oval(x, 12, 6.5, 4.5, 0, 9), { fill: INK.red, line: 0, wobble: 0.4 });
		pen.shape(oval(-8, 8, 6.5, 5.5, 0, 9), { fill: INK.skin, line: 3.2, seed: 12 });
		if (at.mouth > 0.15) openMouth(pen, at, 23);
		else {
			const sad = clamp(-at.brow - 0.3) * 8;
			pen.stroke([-18, 19 + sad, -6, 26 - sad, 7, 19 + sad], 3.6, INK.black, 8);
		}
		pen.stroke([-14, 33, -4, 36, 9, 33], 2.4, INK.black, 4);
		// Saying no hurts him more than it hurts them.
		if (at.brow < -0.6) {
			const fall = (time * 0.9) % 1;
			pen.shape(oval(-24, 6 + fall * 20, 3.6, 5.4, 0, 8), { fill: INK.mint, line: 2.4, wobble: 0.3 });
		}
	},
};

export const PEOPLE: Record<BouncerId, Person> = { pintu, shanti, golu };
