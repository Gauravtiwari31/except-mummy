import { drawLamp } from "../desk.ts";
import { box, FONT, INK, oval, type Pen, softBox, star } from "../ink.ts";
import { ROOM, STREET } from "../places.ts";
import { drawChair } from "../you.ts";
import { icon, type Moment, type Place, roomDoor, roomFloor, streetDoor } from "./place.ts";

const STICKERS = [INK.red, INK.gold, INK.mint, INK.cream, INK.teal];
const PANEL = { x: 262, y: 38, w: 212, h: 50 };
/** Where the two sleepers breathe out. */
const ASLEEP = { hall: [466, 366], room: [132, 384] } as const;

/** The last hour. 412 people, eleven slices of pizza, one clock. */
export const hackathon: Place = {
	outside(pen) {
		const { spare, width, height } = STREET;
		pen.area(INK.indigo, -spare, -spare, width + spare, height + spare);
		pen.rays(368, 66, 1500, 20, 0.08, INK.teal, 40);
		roof(pen);
		banner(pen);
		backRow(pen);
		frontRow(pen);
		hallFloor(pen);
		entrance(pen);
	},
	inside(pen) {
		const { spare, width, floor } = ROOM;
		pen.area(INK.red, 0, -spare, width + spare, floor + spare);
		pen.area(pen.dots(INK.black, 8, 0.26), 0, 380, width + spare, floor - 380);
		pen.shape(box(-10, 370, width + spare + 20, 11), { fill: INK.cream, sharp: true, line: 3, seed: 18 });
		flags(pen, 0, 830, 52);
		teamSign(pen);
		board(pen);
		for (const [i, x] of [62, 86, 110, 482, 505].entries()) can(pen, x, 370, [INK.mint, INK.gold, INK.cream][i % 3] ?? INK.mint);
		roomFloor(pen, INK.indigo, INK.gold);
		pen.at(-28, 0, () => lastSlice(pen));
		beanBag(pen);
		roomDoor(pen, INK.gold, INK.teal);
	},
	moves(pen, moment) {
		countdown(pen, moment);
		snore(pen, ASLEEP.hall, moment.time, 0.8);
	},
	movesInside: (pen, { time }) => snore(pen, ASLEEP.room, time + 1.3, 1.1),
	seat: (pen) => drawChair(pen, INK.teal),
	table: trestle,
	light: (pen, on) => drawLamp(pen, on, INK.teal),
};

function roof(pen: Pen): void {
	for (const y of [-74, -30]) pen.limb([-320, y, 560, y], 5, INK.mint, 3, 4);
	for (let x = -300; x < 540; x += 44) pen.stroke([x, -30, x + 22, -74, x + 44, -30], 4, INK.mint, x & 31, true);
	// Two stage lights, both pointing at the clock.
	for (const [x, lean] of [
		[60, -0.5],
		[196, -0.8],
	] as const) {
		pen.at(x, -18, () => {
			pen.shape([-14, -10, 14, -10, 20, 26, -20, 26], { fill: INK.black, sharp: true, lineInk: INK.mint, line: 3 });
			pen.shape(oval(0, 27, 20, 6), { fill: INK.gold, line: 3 });
		}, lean);
	}
}

function flags(pen: Pen, from: number, to: number, y: number): void {
	const sag = (x: number): number => y + Math.sin(((x - from) % 210) / 210 * Math.PI) * 22;
	for (let x = from, i = 0; x < to; x += 30, i++) {
		pen.shape([x + 2, sag(x + 2), x + 27, sag(x + 27), x + 14, sag(x + 14) + 30], { fill: STICKERS[(i + 1) % 5] ?? INK.gold, sharp: true, line: 3, seed: i });
	}
}

/** The clock everybody is pretending not to look at. */
function banner(pen: Pen): void {
	pen.shape([150, -34, 552, -38, 548, 26, 536, 20, 516, 29, 496, 21, 166, 27, 154, 20], { fill: INK.red, sharp: true, shade: INK.black, depth: 8, seed: 6 });
	pen.write("HACKATHON", 350, 13, { size: 54, font: FONT.title, weight: 400, ink: INK.cream, align: "center", max: 370, outline: 6 });
	flags(pen, -300, 130, -10);
	const { x, y, w, h } = PANEL;
	for (const side of [x + 22, x + w - 22]) pen.limb([side, 20, side, y], 4, INK.mint, 3);
	pen.shape(box(x - 8, y - 7, w + 16, h + 14), { fill: INK.gold, sharp: true, seed: 7 });
	pen.shape(box(x, y, w, h), { fill: INK.black, sharp: true, line: 3, seed: 8 });
}

function countdown(pen: Pen, { left }: Moment): void {
	if (pen.shadow) return;
	const seconds = Math.floor(left * 60);
	const two = (value: number): string => String(value).padStart(2, "0");
	const { x, y, w, h } = PANEL;
	const ink = left < 12 ? INK.red : INK.gold;
	pen.write(`${two(Math.floor(seconds / 60))}:${two(seconds % 60)}`, x + 12, y + h - 9, { size: 46, font: FONT.title, weight: 400, ink, max: 118 });
	pen.write("LEFT TO", x + w - 12, y + 22, { size: 17, weight: 700, ink: INK.cream, align: "right" });
	pen.write("SUBMIT", x + w - 12, y + 41, { size: 20, weight: 700, ink: INK.cream, align: "right" });
}

function snore(pen: Pen, [x, y]: readonly [number, number], time: number, size: number): void {
	if (pen.shadow) return;
	for (let i = 0; i < 3; i++) {
		const t = (time * 0.35 + i / 3) % 1;
		const wide = (7 + t * 9) * size;
		pen.at(x + 8 + t * 26 + Math.sin(t * 9) * 4, y - t * 46 * size, () => {
			const z = [-wide / 2, -wide / 2, wide / 2, -wide / 2, -wide / 2, wide / 2, wide / 2, wide / 2];
			pen.stroke(z, 6.5, INK.black, 3, true);
			pen.stroke(z, 3, INK.cream, 3, true);
		});
	}
}

/** The far side of the hall: heads, screens and no talking. */
function backRow(pen: Pen): void {
	for (let x = -286, i = 0; x < 550; x += 62, i++) {
		pen.shape(oval(x + 18, 316, 11, 13), { fill: INK.skin, line: 3, seed: i });
		pen.shape([x + 6, 316, x + 7, 303, x + 18, 298, x + 30, 304, x + 31, 316, x + 18, 310], { fill: i % 4 === 2 ? INK.cream : INK.black, line: 2.4, seed: i + 3 });
		pen.shape(box(x, 326, 38, 25), { fill: i % 3 ? INK.mint : INK.cream, sharp: true, line: 3, seed: i });
	}
	pen.shape(box(-310, 350, 870, 11), { fill: INK.gold, sharp: true, line: 3, seed: 2 });
	pen.shape(box(-310, 361, 870, 70), { fill: INK.indigo, sharp: true, line: 3, seed: 5 });
	pen.area(pen.dots(INK.black, 7, 0.4), -300, 363, 850, 66);
}

function lid(pen: Pen, x: number, i: number): void {
	pen.shape([x - 34, 424, x - 31, 382, x + 31, 382, x + 34, 424], { fill: INK.black, sharp: true, lineInk: INK.black, line: 4, seed: i });
	for (const [dx, dy, spin] of [
		[-18, 396, 0],
		[4, 404, 1],
		[21, 393, 2],
	] as const) {
		const fill = STICKERS[(i + spin) % 5] ?? INK.gold;
		pen.shape(spin === 1 ? star(x + dx, dy, 10, 5, 5, i) : oval(x + dx, dy, 7, 6), { fill, line: 2, seed: i + spin, wobble: 0.5 });
	}
}

function can(pen: Pen, x: number, bottom: number, ink: string, size = 1): void {
	pen.at(x, bottom, () => {
		pen.shape([-8, 0, -10, -5, -10, -29, -7, -34, 7, -34, 10, -29, 10, -5, 8, 0], { fill: ink, sharp: true, line: 3, wobble: 0.5, seed: 3 });
		if (!pen.outline) pen.shape([3, -29, -6, -15, 0, -15, -3, -5, 6, -19, 0, -19], { fill: ink === INK.gold ? INK.red : INK.gold, sharp: true, line: 1.8, wobble: 0.3 });
	}, 0, size);
}

function cans(pen: Pen, x: number, bottom: number, size = 1): void {
	const step = 21 * size;
	for (const [dx, up, ink] of [
		[-1, 0, INK.mint],
		[0, 0, INK.cream],
		[1, 0, INK.mint],
		[-0.5, 1, INK.gold],
		[0.5, 1, INK.mint],
		[0, 2, INK.cream],
	] as const) {
		can(pen, x + dx * step, bottom - up * 33 * size, ink, size);
	}
}

function frontRow(pen: Pen): void {
	for (const [x, hair, shirt] of [
		[-262, INK.black, INK.gold],
		[-150, INK.black, INK.mint],
		[-38, INK.cream, INK.red],
		[120, INK.black, INK.mint],
		[232, INK.black, INK.gold],
		[390, INK.black, INK.cream],
	] as const) {
		pen.shape([x - 40, 424, x - 34, 392, x - 14, 380, x + 14, 380, x + 34, 392, x + 40, 424], { fill: shirt, line: 3.5, seed: x & 15 });
		pen.shape(oval(x, 364, 16, 18), { fill: INK.skin, line: 3.5, seed: 4 });
		pen.shape([x - 19, 366, x - 18, 346, x, 338, x + 19, 346, x + 19, 366, x + 8, 354, x - 10, 354], { fill: hair, line: 3, seed: x & 7 });
		// Everybody's eyes are down here, on the screen.
		pen.stroke([x - 9, 366, x - 3, 367], 3);
		pen.stroke([x + 3, 367, x + 9, 366], 3);
		lid(pen, x, x & 31);
	}
	// He said five minutes. That was at noon.
	pen.shape([412, 426, 420, 398, 446, 392, 500, 400, 520, 426], { fill: INK.red, shade: INK.black, depth: 8, seed: 6 });
	pen.shape(oval(456, 402, 23, 18), { fill: INK.skin, line: 3.5, seed: 5 });
	pen.shape([432, 402, 434, 382, 456, 374, 480, 386, 480, 402, 460, 392], { fill: INK.black, line: 3, seed: 8 });
	pen.stroke([444, 406, 449, 409, 454, 406], 3);
	pen.stroke([462, 406, 467, 409, 472, 406], 3);

	cans(pen, 312, 424, 0.86);
	cans(pen, 42, 424, 1);
	for (const y of [414, 404, 394]) pen.shape(box(-104 + (y % 3) * 2, y, 44, 10), { fill: INK.cream, sharp: true, line: 3, seed: y & 31 });

	const across = STREET.house + STREET.spare;
	pen.shape(box(-STREET.spare - 10, 434, across + 10, 84), { fill: INK.mint, sharp: true, seed: 9 });
	pen.area(pen.dots(INK.teal, 8, 0.34), -STREET.spare, 478, across, 38);
	for (const [x, text] of [
		[-212, "TABLE 4"],
		[-60, "TABLE 5"],
		[92, "TABLE 6"],
		[262, "TABLE 7"],
		[438, "TABLE 9: DONE"],
	] as const) {
		pen.shape(box(x - 48, 444, 96, 24), { fill: INK.cream, sharp: true, line: 3, seed: x & 31 });
		pen.write(text, x, 463, { size: 19, weight: 700, align: "center", max: 88 });
	}
	// Every cable goes to the same plug.
	for (const [x, sag] of [
		[-190, 34],
		[-20, 44],
		[150, 30],
		[318, 40],
	] as const) {
		pen.stroke([x, 436, x + 24, 470 + sag * 0.4, x + 74, 474 + sag * 0.6, x + 118, 436], 4, INK.black, x & 15);
	}
	pen.shape(box(-STREET.spare - 10, 422, across + 10, 14), { fill: INK.gold, sharp: true, seed: 12 });
}

function hallFloor(pen: Pen): void {
	const { spare, width, pavement, kerb } = STREET;
	pen.shape(box(-spare - 10, pavement, width + spare + 20, kerb - pavement), { fill: INK.cream, sharp: true, seed: 21 });
	pen.area(pen.dots(INK.skin, 8, 0.26), -spare, pavement + 2, width + spare, 14);
	for (let x = -spare; x < width; x += 150) pen.stroke([x + 26, pavement + 3, x, kerb - 2], 2.2, INK.black, x & 31);
	pen.area(INK.black, -spare, kerb, width + spare, 60);
	pen.stroke([-spare, kerb, width, kerb], 4);
	for (const [y, ink, seed] of [
		[598, INK.red, 1],
		[604, INK.mint, 2],
		[610, INK.gold, 3],
	] as const) {
		const wave: number[] = [];
		for (let x = -spare; x <= width; x += 40) wave.push(x, y + pen.noise(seed, x + 400) * 6);
		pen.stroke(wave, 4.5, ink, seed);
	}
	pen.shape(softBox(410, 590, 104, 24, 6), { fill: INK.cream, line: 3.5, seed: 4 });
	for (let x = 426; x < 510; x += 24) for (const dx of [-4, 4]) pen.shape(oval(x + dx, 602, 2.4, 2.8), { fill: INK.black, line: 0, wobble: 0.2 });
}

function entrance(pen: Pen): void {
	const { house: left, width, pavement, spare } = STREET;
	pen.shape(box(left, -spare, width - left + 20, pavement + 6 + spare), { fill: INK.teal, sharp: true, seed: 14 });
	pen.area(pen.dots(INK.black, 7, 0.3), left + 2, -spare, 16, pavement + spare);
	pen.area(pen.dots(INK.mint, 9, 0.14), left + 18, -spare, width - left, pavement + spare);
	pen.shape(box(left + 14, -27, 176, 34), { fill: INK.cream, sharp: true, seed: 4 });
	pen.write("untitled folder 2", left + 101, -2, { size: 24, weight: 700, align: "center", max: 164 });
	for (const [emoji, x, y, size] of [
		["🐞", 584, 236, 40],
		["☕", 662, 244, 38],
		["🔥", 580, 352, 38],
		["🍕", 660, 344, 36],
		["💾", 578, 460, 34],
	] as const) {
		icon(pen, emoji, x, y, size);
	}
	pen.shape(box(left - 4, pavement - 18, width - left + 30, 24), { fill: INK.gold, sharp: true, seed: 3 });
	streetDoor(pen, INK.red, INK.gold, INK.cream);
	pen.shape(box(696, 268, 62, 32), { fill: INK.gold, sharp: true, line: 3.5, seed: 5 });
	pen.write("BUSY", 727, 292, { size: 25, font: FONT.title, weight: 400, align: "center" });
}

function teamSign(pen: Pen): void {
	pen.at(124, 150, () => {
		pen.shape(box(-70, -40, 140, 84), { fill: INK.cream, sharp: true, seed: 4 });
		pen.shape(box(-70, -40, 140, 26), { fill: INK.teal, sharp: true, seed: 5 });
		pen.write("TEAM NAME", 0, -20, { size: 19, weight: 700, ink: INK.cream, align: "center" });
		pen.write("untitled", 0, 8, { size: 25, weight: 700, align: "center" });
		pen.write("folder 2", 0, 32, { size: 25, weight: 700, align: "center" });
	}, -0.05);
	pen.at(120, 268, () => {
		pen.shape(box(-52, -44, 104, 88), { fill: INK.gold, sharp: true, seed: 6 });
		icon(pen, "😴", 0, -10, 46);
		pen.write("SLEEP IS A", 0, 24, { size: 15, weight: 700, align: "center" });
		pen.write("FEATURE", 0, 39, { size: 17, weight: 700, ink: INK.red, align: "center" });
	}, 0.06);
}

/** The plan. Most of it is still on the left. */
function board(pen: Pen): void {
	const [x, y, w, h] = [320, 88, 214, 186];
	pen.shape(box(x, y, w, h), { fill: INK.cream, sharp: true, line: 5, seed: 3 });
	for (const [i, title] of ["TO DO", "DOING", "DONE"].entries()) {
		pen.write(title, x + 36 + i * 71, y + 22, { size: 19, weight: 700, ink: INK.red, align: "center" });
		if (i) pen.stroke([x + i * 71, y + 6, x + i * 71, y + h - 6], 3, INK.black, i);
	}
	for (const [i, [column, row]] of (
		[
			[0, 0],
			[0, 1],
			[0, 2],
			[0, 3],
			[1, 0],
			[1, 1],
			[2, 0],
		] as const
	).entries()) {
		const [nx, ny] = [x + 10 + column * 71 + (i % 2) * 4, y + 32 + row * 37];
		pen.shape(box(nx, ny, 47, 31), { fill: [INK.gold, INK.mint, INK.red][(i + column) % 3] ?? INK.gold, sharp: true, line: 2.8, seed: i });
		pen.stroke([nx + 7, ny + 11, nx + 38, ny + 11], 2.4, INK.black, i);
		pen.stroke([nx + 7, ny + 20, nx + 27, ny + 20], 2.4, INK.black, i + 4);
	}
}

/** Eleven slices, 412 people, and this one has a name on it. */
function lastSlice(pen: Pen): void {
	pen.shape([196, 578, 262, 578, 274, 602, 186, 602], { fill: INK.cream, sharp: true, seed: 4 });
	pen.shape([198, 578, 204, 548, 256, 548, 261, 578], { fill: INK.cream, sharp: true, shade: INK.skin, depth: 7, seed: 5 });
	pen.write("PIZZA", 230, 570, { size: 19, weight: 700, ink: INK.red, align: "center" });
	pen.shape([214, 586, 246, 583, 238, 599], { fill: INK.gold, sharp: true, line: 3, seed: 6 });
	pen.shape(oval(232, 588, 3.4, 2.6), { fill: INK.red, line: 0, wobble: 0.2 });
}

/** The other half of the team. */
function beanBag(pen: Pen): void {
	pen.shape([50, 516, 46, 484, 62, 446, 96, 430, 138, 440, 168, 476, 176, 516, 110, 524], { fill: INK.teal, shade: INK.black, depth: 13, seed: 4 });
	pen.limb([120, 484, 150, 494, 172, 520, 190, 530], 20, INK.indigo, 4, 6);
	pen.shape([66, 490, 72, 452, 96, 440, 124, 452, 134, 492, 100, 504], { fill: INK.gold, shade: INK.red, depth: 9, seed: 5 });
	pen.shape(oval(104, 424, 22, 23), { fill: INK.skin, shade: INK.red, depth: 6, seed: 6 });
	pen.shape([80, 424, 80, 404, 100, 394, 124, 402, 128, 416, 112, 410, 94, 414], { fill: INK.black, line: 3, seed: 7 });
	pen.stroke([94, 424, 99, 428, 104, 424], 3);
	pen.stroke([111, 424, 116, 428, 121, 424], 3);
	pen.shape(oval(110, 436, 5, 4), { fill: INK.red, line: 2.6 });
	pen.limb([74, 464, 88, 484, 110, 480], 10, INK.skin, 3.5, 8);
	can(pen, 116, 486, INK.mint, 0.9);
}

function trestle(pen: Pen): void {
	const { x, y, w } = ROOM.desk;
	for (const leg of [x + 22, x + w - 6]) {
		pen.limb([leg, y + 12, leg - 18, 576], 7, INK.mint, 3.5, 2);
		pen.limb([leg, y + 12, leg + 18, 576], 7, INK.mint, 3.5, 3);
	}
	// Two chargers, one phone and a fairy light, all in one plug.
	pen.stroke([330, y + 12, 334, 520, 322, 556, 344, 588], 4.5, INK.gold, 4);
	pen.stroke([352, y + 12, 346, 500, 366, 540, 360, 588], 4.5, INK.mint, 5);
	pen.stroke([374, y + 12, 382, 510, 358, 560, 376, 588], 4.5, INK.red, 6);
	pen.shape(softBox(326, 584, 66, 18, 5), { fill: INK.cream, line: 3.5, seed: 7 });
	can(pen, 288, 600, INK.gold, 0.9);
	pen.shape(box(x - 6, y, w + 200, 17), { fill: INK.cream, sharp: true, seed: 4 });
	for (let i = 0; i < 7; i++) pen.shape(box(x + 6 + i * 34, y + 17, 26, 9), { fill: i % 2 ? INK.gold : INK.black, sharp: true, line: 2, seed: i });
	cans(pen, 534, y, 0.9);
}
