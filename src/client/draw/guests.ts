import type { ShiftId } from "../../shared/contract.ts";
import { box, INK, oval, type Pen, softBox, star } from "./ink.ts";
import { drawMummy, drawShade } from "./ping.ts";

export interface Visit {
	time: number;
	walked: number;
	moving: boolean;
	/** Still holding what they came to bring. */
	carries: boolean;
}

/** One body for everybody who must get through. Clothes, hair and one thing in the hand do the rest. */
interface Guest {
	top: string;
	sleeves: string;
	legs: string;
	shoes: string;
	/** A sari instead of trousers, with this border. */
	sari?: string;
	/** On the chest. The origin is on the ground between the feet, as for `behind`. */
	wears(pen: Pen): void;
	/** The origin is the middle of the face. */
	head(pen: Pen): void;
	/** The origin is the front hand. */
	brings(pen: Pen, time: number): void;
	/** Something they never put down, in the other hand. */
	keeps?(pen: Pen): void;
}

/** Whoever the player asked for. Unknown names get Mummy, because somebody has to come. */
export function drawGuest(pen: Pen, shift: ShiftId, id: string | undefined, visit: Visit): void {
	const guest = GUESTS[id ?? ""];
	if (guest) drawBody(pen, guest, visit);
	else drawMummy(pen, { ...visit, brings: shift === "nani" ? blueFile : undefined });
}

function drawBody(pen: Pen, guest: Guest, { time, walked, moving, carries }: Visit): void {
	const step = moving ? Math.sin((walked / 40) * Math.PI * 2) : 0;
	drawShade(pen, 36);
	for (const side of [-1, 1]) {
		const [x, y] = [side * 11 + step * side * 8, -5 - Math.max(0, step * side) * 6];
		if (!guest.sari) pen.limb([side * 8, -72, side * 10 + step * side * 3, -40, x - 1, y - 5], 15, guest.legs, 3.5, side + 5);
		pen.shape(oval(x + 3, y, 13, 6.5), { fill: guest.shoes, line: 3, seed: side + 4 });
	}
	pen.at(0, -Math.abs(step) * 4, () => {
		const swing = step * 3;
		if (guest.sari) {
			pen.shape([-34 + swing, -6, -27, -44, -20, -78, 0, -84, 20, -78, 27, -44, 33 + swing, -6, 0, -2], { fill: guest.legs, shade: INK.mint, depth: 10 });
			pen.stroke([-32 + swing, -13, 0, -8, 31 + swing, -13], 7, guest.sari);
		}
		pen.limb([-19, -106, -33, -88, -27 - swing, -72], 11, guest.sleeves, 3.5, 7);
		pen.shape(oval(-27 - swing, -68, 6.5, 6.5, 0, 8), { fill: INK.skin, line: 3 });
		if (guest.keeps) pen.at(-27 - swing, -68, () => guest.keeps?.(pen));
		pen.shape([-23, -68, -27, -102, -16, -119, 0, -122, 16, -119, 27, -102, 23, -68, 0, -64], { fill: guest.top, shade: INK.black, depth: 7, seed: 5 });
		guest.wears(pen);
		pen.at(2, -139 + Math.sin(time * 5) * 1.2, () => guest.head(pen));
		const lift = carries ? 0 : 10;
		pen.limb([19, -106, 35, -90 + lift, 46, -92 + lift], 11, guest.sleeves, 3.5, 4);
		if (carries) pen.at(50, -96, () => guest.brings(pen, time));
		pen.shape(oval(49, -92 + lift, 6.5, 6.5, 0, 8), { fill: INK.skin, line: 3 });
	}, step * 0.03);
}

function face(pen: Pen, brow = 0): void {
	pen.shape(oval(0, 0, 21, 24), { fill: INK.skin, shade: INK.red, depth: 8 });
	for (const x of [-2, 13]) {
		pen.shape(oval(x, -2, 2.8, 3.4), { fill: INK.black, line: 0, wobble: 0.2 });
		pen.stroke([x - 5, -10 + brow, x + 5, -11 - brow], 3, INK.black, x + 6);
	}
}

const smile = (pen: Pen): void => pen.stroke([0, 11, 7, 15, 14, 10], 3);

function glasses(pen: Pen): void {
	for (const x of [-3, 13]) pen.shape(oval(x, -2, 7.5, 7.5, 0, 10), { line: 2.8, wobble: 0.3 });
	pen.stroke([-11, -3, -20, -5], 2.6);
}

/** It is in the blue file. It is always in the blue file. */
function blueFile(pen: Pen): void {
	pen.shape(box(-16, -30, 46, 56), { fill: INK.cream, sharp: true, line: 3, seed: 3 });
	pen.shape(box(-20, -26, 46, 56), { fill: INK.indigo, sharp: true, seed: 4 });
	pen.shape(box(-12, -14, 30, 16), { fill: INK.cream, sharp: true, line: 2.6, seed: 5 });
	pen.stroke([-6, -6, 12, -6], 2.4);
}

const GUESTS: Record<string, Guest> = {
	/** Rohit made slide 7 by himself. */
	rohit: {
		top: INK.red,
		sleeves: INK.red,
		legs: INK.indigo,
		shoes: INK.cream,
		wears(pen) {
			for (const x of [-13, 12]) pen.stroke([x, -114, x, -70], 2.8, INK.cream, x + 14);
			for (const y of [-102, -84]) pen.stroke([-23, y, 23, y], 2.8, INK.cream, 0 - y);
			pen.stroke([0, -120, 0, -68], 3);
		},
		head(pen) {
			face(pen, 1);
			pen.shape([-23, 4, -25, -16, -16, -30, -4, -26, 4, -36, 12, -27, 24, -28, 23, -10, 12, -16, 2, -10, -10, -14, -16, 4], { fill: INK.black, line: 3, sharp: true });
			glasses(pen);
			smile(pen);
		},
		brings(pen) {
			pen.at(6, -14, () => {
				pen.shape(box(-30, -26, 64, 48), { fill: INK.cream, sharp: true, seed: 3 });
				pen.write("SLIDE 7", 2, -11, { size: 15, weight: 700, align: "center" });
				for (const [x, tall, ink] of [
					[-20, 12, INK.teal],
					[-5, 20, INK.gold],
					[10, 26, INK.red],
				] as const) {
					pen.shape(box(x, 17 - tall, 11, tall), { fill: ink, sharp: true, line: 2.4, wobble: 0.4 });
				}
			}, 0.08);
		},
	},
	/** The code comes in person, with a cap on. */
	otp: {
		top: INK.indigo,
		sleeves: INK.indigo,
		legs: INK.indigo,
		shoes: INK.black,
		wears(pen) {
			pen.shape([-9, -121, 0, -98, 11, -121], { fill: INK.cream, sharp: true, line: 3 });
			pen.shape([-3, -114, 5, -114, 7, -94, 1, -86, -5, -94], { fill: INK.red, sharp: true, line: 2.6 });
			for (const y of [-88, -76]) pen.shape(oval(10, y, 2.8, 2.8, 0, 7), { fill: INK.gold, line: 1.8, wobble: 0.2 });
		},
		head(pen) {
			face(pen);
			pen.shape([-21, 4, -23, -10, -10, -14, -14, 4], { fill: INK.black, line: 2.4 });
			pen.shape([-25, -14, -28, -34, 0, -43, 27, -34, 24, -14], { fill: INK.indigo, seed: 4 });
			pen.shape([-24, -18, 23, -18, 35, -9, 20, -9, -23, -10], { fill: INK.black, line: 3 });
			pen.shape(oval(6, -28, 8, 8, 0, 9), { fill: INK.gold, line: 2.8 });
			pen.write("₹", 6, -23, { size: 14, weight: 700, align: "center" });
			pen.stroke([1, 12, 13, 12], 3);
		},
		brings(pen) {
			pen.limb([0, 12, 0, -30], 4, INK.skin, 3);
			pen.shape(box(-36, -66, 78, 40), { fill: INK.gold, sharp: true, seed: 5 });
			pen.write("CODE", 3, -51, { size: 14, weight: 700, ink: INK.red, align: "center" });
			pen.write("482913", 3, -32, { size: 23, weight: 700, align: "center", max: 70 });
		},
	},
	/** Forty minutes early, with a spare helmet. */
	papa: {
		top: INK.teal,
		sleeves: INK.cream,
		legs: INK.skin,
		shoes: INK.black,
		wears(pen) {
			pen.shape([-9, -121, 0, -100, 11, -121], { fill: INK.cream, sharp: true, line: 3 });
			for (const y of [-92, -80]) pen.stroke([-22, y, -11, y + 5, 0, y, 11, y + 5, 22, y], 2.8, INK.mint, 0 - y, true);
		},
		head(pen) {
			face(pen, -1);
			pen.shape([-23, 8, -26, -8, -20, -20, -13, -22, -15, 4], { fill: INK.cream, line: 3 });
			pen.stroke([-12, -22, 2, -27, 14, -21], 2.6);
			glasses(pen);
			pen.shape([7, 5, -3, 6, -11, 13, 0, 14, 7, 11, 15, 14, 24, 12, 17, 5], { fill: INK.black, line: 2.6, seed: 5 });
		},
		brings(pen) {
			pen.limb([0, 12, 0, -30], 4, INK.skin, 3);
			pen.shape(box(-34, -66, 74, 40), { fill: INK.cream, sharp: true, seed: 5 });
			pen.write("GATE 1? 2?", 3, -50, { size: 15, weight: 700, align: "center" });
			pen.write("3? 4?", 3, -33, { size: 17, weight: 700, ink: INK.red, align: "center" });
		},
		keeps(pen) {
			pen.shape([-20, 20, -21, 4, -8, -9, 9, -8, 18, 6, 17, 20], { fill: INK.red, seed: 3 });
			pen.shape([0, 5, 18, 5, 17, 15, 2, 15], { fill: INK.mint, line: 2.8, sharp: true });
		},
	},
	/** She has cooked for forty. Three are coming. */
	nani: {
		top: INK.mint,
		sleeves: INK.skin,
		legs: INK.cream,
		sari: INK.teal,
		shoes: INK.skin,
		wears(pen) {
			pen.shape([-23, -68, 2, -123, 19, -118, 24, -98, 0, -62], { fill: INK.cream, line: 3.5, seed: 6 });
			pen.stroke([-20, -76, 5, -122], 5, INK.teal);
		},
		head(pen) {
			pen.shape(oval(-21, -8, 13, 13), { fill: INK.cream, seed: 3 });
			face(pen, -2);
			pen.shape([-23, 3, -23, -17, -5, -28, 14, -25, 23, -9, 20, -5, 6, -17, -12, -9], { fill: INK.cream, line: 3 });
			pen.shape(oval(5, -10, 2.6, 2.6, 0, 7), { fill: INK.red, line: 0, wobble: 0.2 });
			glasses(pen);
			pen.stroke([-2, 10, 7, 16, 16, 9], 3);
			pen.stroke([-9, 6, -11, 11], 2.2);
		},
		brings(pen) {
			// Laddoos, stacked beyond what is safe.
			for (const [x, y] of [
				[-12, -14],
				[4, -15],
				[20, -14],
				[-4, -26],
				[12, -26],
				[4, -38],
			] as const) {
				pen.shape(oval(x, y, 9, 8.5, 0, 9), { fill: INK.gold, shade: INK.red, depth: 4, line: 2.8, seed: x + 13 });
			}
			pen.shape([-28, -8, 36, -8, 28, 6, -20, 6], { fill: INK.mint, sharp: true, line: 3.5, seed: 4 });
		},
		keeps(pen) {
			pen.limb([-10, -14, -2, -20, 3, -10, 0, 62], 5, INK.skin, 3, 4);
		},
	},
	/** Meera, and a clock. */
	organiser: {
		top: INK.black,
		sleeves: INK.skin,
		legs: INK.teal,
		shoes: INK.red,
		wears(pen) {
			for (const side of [-1, 1]) pen.stroke([side * 12, -119, 0, -92], 4, INK.gold, side + 3);
			pen.shape(box(-12, -94, 24, 24), { fill: INK.cream, sharp: true, line: 3, seed: 4 });
			pen.write("CREW", 0, -78, { size: 11, weight: 700, ink: INK.red, align: "center" });
			pen.limb([-20, -106, -27, -96], 13, INK.black, 3, 3);
		},
		head(pen) {
			pen.shape([-14, -18, -32, -24, -42, -8, -38, 12, -30, 2, -18, -4], { fill: INK.black, line: 3, seed: 6 });
			face(pen, 2);
			pen.shape([-22, 3, -22, -17, -5, -29, 14, -26, 23, -9, 18, -14, 4, -18, -14, -10], { fill: INK.black, line: 3 });
			pen.shape(oval(-20, -17, 5, 5, 0, 8), { fill: INK.red, line: 2.6 });
			// She has been on this channel since six in the morning.
			pen.shape(oval(-15, 2, 6, 8), { fill: INK.gold, line: 3 });
			pen.stroke([-14, 9, -6, 17, 3, 17], 2.8);
			pen.stroke([4, 12, 14, 11], 3);
		},
		brings(pen) {
			pen.at(4, -14, () => {
				pen.shape(oval(0, 0, 30, 30, 0, 14), { fill: INK.gold, seed: 3 });
				pen.shape(oval(0, 0, 23, 23, 0, 14), { fill: INK.cream, line: 3, seed: 4 });
				for (let i = 0; i < 12; i += 3) {
					const a = (i / 12) * Math.PI * 2;
					pen.stroke([Math.cos(a) * 16, Math.sin(a) * 16, Math.cos(a) * 20, Math.sin(a) * 20], 3, INK.black, i);
				}
				// 6:00. Not 6:01.
				pen.stroke([0, 0, 0, -17], 3.4);
				pen.stroke([0, 0, 0, 12], 4.6, INK.red);
			});
		},
	},
	/** Tara found the bug. It was a comma. */
	tara: {
		top: INK.mint,
		sleeves: INK.mint,
		legs: INK.indigo,
		shoes: INK.red,
		wears(pen) {
			pen.shape([-19, -116, 0, -104, 19, -116, 12, -124, -12, -124], { fill: INK.mint, line: 3.5, seed: 3 });
			for (const x of [-5, 6]) pen.stroke([x, -106, x, -93], 2.8, INK.cream, x + 8);
			pen.shape([-14, -70, -10, -84, 11, -84, 15, -70], { line: 3, seed: 4 });
		},
		head(pen) {
			pen.shape(star(-3, -34, 14, 9, 7, 0.4), { fill: INK.black, line: 3, seed: 6 });
			face(pen, 0);
			pen.shape([-24, 12, -25, -14, -8, -29, 14, -26, 24, -8, 24, 8, 18, -10, 4, -17, -13, -9, -15, 12], { fill: INK.black, line: 3 });
			pen.stroke([-21, -2, -23, -24, -2, -36, 20, -26, 23, -8], 6, INK.black, 5);
			pen.stroke([-21, -2, -23, -24, -2, -36, 20, -26, 23, -8], 2.6, INK.gold, 5);
			pen.shape(softBox(-26, -7, 13, 19, 5), { fill: INK.gold, line: 3 });
			pen.stroke([-1, 11, 7, 16, 16, 9], 3);
		},
		brings(pen, time) {
			pen.at(10, -26 + Math.sin(time * 4) * 2, () => {
				pen.rays(0, 4, 38, 9, time * 0.8, INK.gold, 27);
				pen.shape([-15, -8, -6, -20, 9, -20, 18, -7, 15, 12, 2, 28, -13, 34, -3, 20, -1, 10, -12, 6], { fill: INK.red, line: 4.5, seed: 4 });
			}, 0.1);
		},
	},
};
