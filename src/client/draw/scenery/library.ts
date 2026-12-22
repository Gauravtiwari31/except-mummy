import { drawDesk } from "../desk.ts";
import { box, clamp, FONT, INK, oval, type Pen } from "../ink.ts";
import { ROOM, STREET } from "../places.ts";
import { drawChair } from "../you.ts";
import { books, type Place, roomDoor, roomFloor, streetDoor } from "./place.ts";

const LOUD = [INK.red, INK.teal, INK.gold, INK.cream, INK.mint, INK.indigo];
/** Behind the card and the queue the books keep their voices down too. */
const HUSHED = [INK.teal, INK.indigo, INK.teal, INK.mint, INK.indigo];

/** Seven in the evening in the reading hall. Even the shelves whisper. */
export const library: Place = {
	fan: true,
	outside(pen) {
		pen.area(INK.indigo, -STREET.spare, -STREET.spare, STREET.width + STREET.spare, STREET.height + STREET.spare);
		shelves(pen);
		ladder(pen);
		readers(pen);
		tiles(pen);
		sign(pen, 368, 40, 176, 44);
		entrance(pen);
	},
	inside(pen) {
		const { spare, width, floor } = ROOM;
		pen.area(INK.indigo, 0, -spare, width + spare, floor + spare);
		pen.area(pen.dots(INK.mint, 9, 0.12), 0, -spare, width + spare, floor + spare);
		// Wood up to the elbow.
		pen.shape(box(-10, 380, width + spare + 20, floor - 380), { fill: INK.skin, sharp: true, seed: 17 });
		for (let x = 60; x < width + spare; x += 92) {
			pen.shape(box(x, 398, 74, 92), { sharp: true, line: 2.6, seed: x & 31 });
		}
		pen.shape(box(-10, 370, width + spare + 20, 12), { fill: INK.gold, sharp: true, line: 3, seed: 18 });
		archedWindow(pen);
		bookcase(pen);
		sign(pen, 262, 214, 118, 42);
		roomFloor(pen, INK.teal, INK.cream);
		tower(pen, 98, 514, 7);
		roomDoor(pen, INK.skin, INK.teal);
	},
	seat: (pen) => drawChair(pen, INK.skin),
	table(pen) {
		tower(pen, 338, 577, 5);
		tower(pen, 524, 577, 9);
		drawDesk(pen);
	},
	light: greenLamp,
};

function shelves(pen: Pen): void {
	for (let x = -300, bay = 0; x < 540; x += 168, bay++) {
		pen.shape(box(x, -92, 162, 506), { fill: INK.skin, sharp: true, line: 3.5, seed: bay + 3 });
		for (let row = 0; row < 5; row++) {
			const y = -82 + row * 98;
			pen.shape(box(x + 9, y, 144, 88), { fill: INK.black, sharp: true, line: 3, seed: row });
			books(pen, x + 13, y + 87, 136, 76, x > 150 ? HUSHED : LOUD, bay * 5 + row);
		}
	}
}

function ladder(pen: Pen): void {
	for (let i = 0; i < 9; i++) pen.limb([116 + i * 5, 380 - i * 54, 162 + i * 5, 380 - i * 54], 5, INK.gold, 3, i);
	pen.limb([110, 420, 156, -74], 7, INK.gold, 3.5, 3);
	pen.limb([158, 420, 204, -74], 7, INK.gold, 3.5, 4);
}

/** One long table, and people who came here to be left alone. */
function readers(pen: Pen): void {
	for (const [x, shirt, hair] of [
		[-214, INK.gold, INK.black],
		[-40, INK.red, INK.black],
		[92, INK.mint, INK.cream],
		[290, INK.mint, INK.black],
		[452, INK.gold, INK.black],
	] as const) {
		pen.shape([x - 34, 412, x - 28, 382, x - 8, 370, x + 12, 370, x + 30, 384, x + 36, 412], { fill: shirt, line: 3.5, seed: x & 31 });
		pen.shape(oval(x + 2, 358, 16, 18), { fill: INK.skin, line: 3.5, seed: 4 });
		pen.shape([x - 17, 360, x - 16, 342, x, 334, x + 18, 342, x + 20, 356, x + 4, 352], { fill: hair, line: 3, seed: 5 });
		pen.shape([x - 24, 396, x + 1, 402, x + 26, 396, x + 29, 412, x + 1, 415, x - 27, 412], { fill: INK.cream, sharp: true, line: 3, seed: 6 });
		pen.stroke([x + 1, 402, x + 1, 413], 2.4);
	}
	for (const x of [-126, 26, 212, 371, 520]) {
		if (!pen.outline) {
			const { ctx } = pen;
			ctx.beginPath();
			ctx.moveTo(x - 24, 366);
			ctx.lineTo(x + 24, 366);
			ctx.lineTo(x + 52, 412);
			ctx.lineTo(x - 52, 412);
			ctx.fillStyle = pen.dots(INK.gold, 6, 0.55);
			ctx.fill();
		}
		pen.limb([x, 410, x, 362], 4, INK.gold, 3, 2);
		pen.shape([x - 28, 368, x - 22, 352, x - 8, 345, x + 8, 345, x + 22, 352, x + 28, 368], { fill: INK.teal, line: 3.5, seed: 7 });
		pen.stroke([x - 14, 354, x - 2, 351], 3, INK.mint, 3);
	}
	const across = STREET.house + STREET.spare;
	pen.shape(box(-STREET.spare - 10, 424, across + 10, 92), { fill: INK.skin, sharp: true, seed: 9 });
	pen.area(pen.dots(INK.black, 8, 0.3), -STREET.spare, 480, across, 36);
	for (let x = -286; x < 540; x += 118) pen.shape(box(x, 438, 100, 62), { sharp: true, line: 2.4, seed: x & 31 });
	pen.shape(box(-STREET.spare - 10, 410, across + 10, 15), { fill: INK.gold, sharp: true, seed: 12 });
}

function tiles(pen: Pen): void {
	const { spare, width, pavement, kerb } = STREET;
	pen.shape(box(-spare - 10, pavement, width + spare + 20, kerb - pavement), { fill: INK.cream, sharp: true, seed: 21 });
	const half = (kerb - pavement) / 2;
	for (let row = 0; row < 2; row++) {
		for (let x = -spare - 60 + row * 76; x < width; x += 152) {
			const [top, slant] = [pavement + row * half, 16];
			pen.shape([x + slant, top, x + 76 + slant, top, x + 76, top + half, x, top + half], { fill: INK.mint, sharp: true, line: 2.4, seed: x & 31 });
		}
	}
	pen.shape(box(-spare - 10, kerb, width + spare + 20, 14), { fill: INK.gold, sharp: true, line: 3.5, seed: 22 });
	pen.area(INK.black, -spare, kerb + 16, width + spare, 40);
}

/** `x` is the middle, `y` the top. */
function sign(pen: Pen, x: number, y: number, w: number, h: number): void {
	for (const side of [-0.36, 0.36]) pen.stroke([x + w * side, y - 300, x + w * side, y], 3, INK.black, 3);
	pen.shape(box(x - w / 2, y, w, h), { fill: INK.cream, sharp: true, line: 4.5, seed: 8 });
	pen.shape(box(x - w / 2 + 6, y + 6, w - 12, h - 12), { sharp: true, line: 2.6, lineInk: INK.red, seed: 9 });
	pen.write("SILENCE", x, y + h * 0.72, { size: h * 0.66, font: FONT.title, weight: 400, ink: INK.red, align: "center", max: w - 24 });
}

function entrance(pen: Pen): void {
	const { house: left, width, pavement } = STREET;
	pen.shape(box(left, -STREET.spare, width - left + 20, pavement + 6 + STREET.spare), { fill: INK.mint, sharp: true, seed: 14 });
	pen.area(pen.dots(INK.teal, 7, 0.4), left + 2, -STREET.spare, 16, pavement + STREET.spare);
	for (const [y, h] of [
		[214, 84],
		[314, 172],
	] as const) {
		pen.shape(box(left + 20, y, 84, h), { sharp: true, line: 2.8, lineInk: INK.teal, seed: h & 31 });
	}
	pen.shape(box(left - 4, pavement - 18, width - left + 30, 24), { fill: INK.skin, sharp: true, seed: 3 });
	pen.shape(box(left + 6, -62, 190, 46), { fill: INK.gold, sharp: true, seed: 4 });
	pen.write("READING ROOM", left + 101, -29, { size: 30, weight: 700, align: "center", max: 174 });
	streetDoor(pen, INK.skin, INK.gold, INK.cream);
	pen.shape(box(698, 270, 60, 30), { fill: INK.cream, sharp: true, line: 3.5, seed: 5 });
	pen.write("SHH!", 728, 293, { size: 25, font: FONT.title, weight: 400, ink: INK.red, align: "center" });
}

function archedWindow(pen: Pen): void {
	const [x, y] = [128, 292];
	const arch = (r: number, low: number): number[] => [x - r, low, x - r, y - 116, x - r * 0.7, y - 160, x, y - 116 - r, x + r * 0.7, y - 160, x + r, y - 116, x + r, low];
	pen.shape(arch(66, y + 10), { fill: INK.skin, sharp: true, seed: 3 });
	pen.shape(arch(54, y), { fill: INK.teal, sharp: true, seed: 4 });
	pen.shape(oval(x + 20, y - 112, 17, 17), { fill: INK.cream, line: 0 });
	pen.shape(oval(x + 27, y - 117, 15, 15), { fill: INK.teal, line: 0, slip: 0 });
	pen.shape([x - 52, y - 2, x - 52, y - 40, x - 30, y - 56, x - 8, y - 38, x + 10, y - 48, x + 52, y - 26, x + 52, y - 2], { fill: INK.black, line: 0 });
	pen.limb([x, y - 164, x, y], 4, INK.skin, 3);
	for (const bar of [-116, -58]) pen.limb([x - 52, y + bar, x + 52, y + bar], 4, INK.skin, 3, 5);
	pen.shape(box(x - 78, y + 6, 156, 13), { fill: INK.cream, sharp: true, line: 3.5, seed: 6 });
}

function bookcase(pen: Pen): void {
	pen.shape(box(328, -120, 330, 500), { fill: INK.skin, sharp: true, seed: 5 });
	for (let row = 0; row < 6; row++) {
		const y = -112 + row * 80;
		pen.shape(box(338, y, 310, 70), { fill: INK.black, sharp: true, line: 3, seed: row + 2 });
		books(pen, 342, y + 69, 300, 60, LOUD, row + 40);
	}
}

/** Books lying down, because the shelf is full. `x` is the middle, `bottom` the floor. */
function tower(pen: Pen, x: number, bottom: number, count: number): void {
	for (let i = 0; i < count; i++) {
		const aside = ((i * 5) % 4) * 4 - 6;
		const half = 30 + ((i * 7) % 3) * 4;
		const y = bottom - (i + 1) * 14;
		pen.shape(box(x + aside - half, y, half * 2, 14), { fill: LOUD[(i * 5 + count) % LOUD.length] ?? INK.red, sharp: true, line: 3, seed: i + count, wobble: 0.8 });
		pen.stroke([x + aside + half - 12, y + 3, x + aside + half - 12, y + 11], 2.4, INK.black, i);
	}
}

/** Brass, with a green glass hat. There is one in every library in every film. */
function greenLamp(pen: Pen, on: number): void {
	const { x, y } = ROOM.lamp;
	pen.shape(oval(x, y - 3, 25, 8), { fill: INK.gold, seed: 4 });
	pen.limb([x, y - 6, x + 8, y - 70, x - 2, y - 140, x - 18, y - 158], 5, INK.gold, 3.5, 3);
	pen.at(x - 24, y - 158, () => {
		if (on > 0.4) pen.shape(oval(0, 13, 40, 9), { fill: INK.gold, line: 3.5, seed: 6 });
		pen.shape([-48, 14, -42, -8, -22, -20, 22, -20, 42, -8, 48, 14], { fill: INK.teal, shade: INK.black, depth: 9, seed: 5 });
		pen.stroke([-32, -4, -18, -11, 4, -12], 4, INK.mint, 7);
		pen.shape(oval(0, -22, 5, 5, 0, 8), { fill: INK.gold, line: 3 });
	}, 0.06, 1 + clamp(on) * 0.03);
}
