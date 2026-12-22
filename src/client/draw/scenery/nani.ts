import { box, clamp, INK, oval, type Pen, softBox, star } from "../ink.ts";
import { ROOM, STREET } from "../places.ts";
import { type Moment, type Place, roomDoor, roomFloor, streetDoor } from "./place.ts";

/** Nani's courtyard after dinner. Nobody is in a hurry except you. */
export const nani: Place = {
	fan: true,
	outside(pen) {
		const { spare, width, height } = STREET;
		pen.area(INK.indigo, -spare, -spare, width + spare, height + spare);
		pen.area(pen.dots(INK.mint, 9, 0.12), -spare, -spare, width + spare, 600);
		for (const [x, y, size] of [
			[-250, 60, 9],
			[-190, -40, 7],
			[260, 118, 8],
			[330, 196, 6],
			[470, 126, 9],
			[518, 214, 6],
			[420, 240, 6],
			[-90, 170, 7],
			[226, -60, 8],
			[420, -70, 7],
		] as const) {
			pen.shape(star(x, y, size, size * 0.32, 4, 0.4), { fill: INK.cream, line: 0, sharp: true, wobble: 0.4 });
		}
		pen.shape(oval(-196, 130, 42, 42), { fill: INK.cream, shade: INK.gold, depth: 16, seed: 4 });
		courtyardWall(pen);
		tree(pen);
		tulsi(pen, 250);
		pots(pen);
		ground(pen);
		house(pen);
	},
	inside(pen) {
		const { spare, width, floor } = ROOM;
		pen.area(INK.mint, 0, -spare, width + spare, floor + spare);
		pen.area(INK.skin, 0, 392, width + spare, floor - 392);
		pen.area(pen.dots(INK.black, 8, 0.22), 0, 450, width + spare, floor - 450);
		border(pen, 0, width + spare, 392);
		garland(pen, -10, 830, 44);
		grandfather(pen);
		pickles(pen);
		roomFloor(pen, INK.red, INK.cream);
		roomDoor(pen, INK.teal, INK.indigo);
	},
	moves: swing,
	seat: platform,
	table: lowTable,
	light: brassLamp,
};

/** Rice-flour triangles, drawn by hand every morning. */
function border(pen: Pen, from: number, to: number, y: number): void {
	pen.shape(box(from - 10, y - 6, to - from + 20, 8), { fill: INK.cream, sharp: true, line: 3, seed: 17 });
	for (let x = from + 14, i = 0; x < to; x += 34, i++) {
		pen.shape([x - 13, y + 8, x + 13, y + 8, x, y + 28], { fill: INK.cream, sharp: true, line: 2.4, seed: i });
	}
}

function marigold(pen: Pen, x: number, y: number, r: number, i: number): void {
	pen.shape(oval(x, y, r, r, 0, 9), { fill: i % 3 === 1 ? INK.red : INK.gold, line: 2.6, seed: i & 31, wobble: 1.3 });
	if (!pen.outline) pen.shape(oval(x, y, r * 0.35, r * 0.35, 0, 6), { line: 1.8, seed: i & 31, wobble: 0.3 });
}

function garland(pen: Pen, from: number, to: number, y: number): void {
	for (let x = from, i = 0; x < to; x += 15, i++) {
		const sag = Math.sin((((x - from) % 165) / 165) * Math.PI) * 26;
		if (i % 11 === 0) for (let down = 1; down < 5; down++) marigold(pen, x, y + down * 14, 7.5, i + down);
		marigold(pen, x, y + sag, 8, i);
	}
}

/** A little shelf cut into the wall, with a lamp in it. */
function niche(pen: Pen, x: number, y: number): void {
	pen.shape([x - 20, y, x - 20, y - 34, x, y - 56, x + 20, y - 34, x + 20, y], { fill: INK.black, sharp: true, line: 4, seed: x & 15 });
	flame(pen, x, y - 11, 1);
	pen.shape([x - 13, y - 11, x + 13, y - 11, x + 7, y - 2, x - 7, y - 2], { fill: INK.gold, line: 2.8, seed: 3 });
}

function flame(pen: Pen, x: number, y: number, size: number): void {
	pen.shape([x - 6 * size, y - 3 * size, x - 5 * size, y - 13 * size, x + 1 * size, y - 25 * size, x + 6 * size, y - 12 * size, x + 6 * size, y - 3 * size, x, y], { fill: INK.gold, line: 2.8, seed: 4, wobble: 0.6 });
	pen.shape(oval(x, y - 7 * size, 2.6 * size, 4.4 * size, 0, 7), { fill: INK.red, line: 0, wobble: 0.2 });
}

function courtyardWall(pen: Pen): void {
	const across = STREET.house + STREET.spare;
	pen.shape(box(-STREET.spare - 10, 326, across + 10, 192), { fill: INK.skin, sharp: true, seed: 9 });
	pen.area(pen.dots(INK.red, 8, 0.3), -STREET.spare, 452, across, 64);
	border(pen, -STREET.spare, STREET.house - 6, 346);
	for (const x of [-236, -96, 150, 494]) niche(pen, x, 448);
	// Clay tiles, one or two of them missing.
	for (let row = 0; row < 2; row++) {
		for (let x = -STREET.spare - 20 + row * 14, i = 0; x < 548; x += 28, i++) {
			if (i % 13 === 7 && row) continue;
			const y = 290 + row * 20;
			pen.shape([x, y, x + 28, y, x + 27, y + 18, x + 14, y + 28, x + 1, y + 18], { fill: INK.red, line: 3, seed: i & 31 });
		}
	}
	pen.shape(box(-STREET.spare - 10, 280, across + 10, 13), { fill: INK.gold, sharp: true, line: 3.5, seed: 12 });
}

/** The mango tree, which is older than the house. */
function tree(pen: Pen): void {
	pen.limb([46, 520, 60, 380, 44, 240, 70, 100], 40, INK.skin, 4, 3);
	pen.limb([62, 190, 130, 90, 260, 54, 400, 56, 552, 40], 13, INK.skin, 4, 5);
	for (const [x, y, w, h] of [
		[-40, 20, 96, 62],
		[80, -40, 120, 76],
		[150, 50, 74, 46],
		[-10, 110, 66, 40],
	] as const) {
		const round: number[] = [];
		for (let i = 0; i < 14; i++) {
			const a = (i / 14) * Math.PI * 2;
			const reach = i % 2 ? 1 : 0.82;
			round.push(x + Math.cos(a) * w * reach, y + Math.sin(a) * h * reach);
		}
		pen.shape(round, { fill: INK.teal, shade: INK.black, depth: 16, seed: w & 31 });
	}
	for (let x = 236, i = 0; x < 548; x += 24, i++) {
		const y = 54 + (i % 2) * 7;
		pen.shape([x, y, x + 7, y + 13, x + 2, y + 29, x - 6, y + 13], { fill: INK.teal, line: 2.8, seed: i });
	}
	for (const [x, y] of [
		[-70, 70],
		[24, 92],
		[116, 26],
		[178, 92],
		[60, 10],
	] as const) {
		pen.stroke([x + 2, y - 24, x, y - 10], 3);
		pen.shape([x - 10, y - 4, x, y - 13, x + 11, y - 3, x + 8, y + 12, x - 2, y + 15], { fill: INK.gold, shade: INK.red, depth: 5, line: 3, seed: x & 15 });
	}
}

/** The holy basil in its own little tower. */
function tulsi(pen: Pen, x: number): void {
	pen.limb([x, 396, x - 2, 340], 6, INK.skin, 3, 3);
	for (const [dx, y, r] of [
		[-24, 374, 17],
		[23, 372, 18],
		[-13, 348, 18],
		[15, 344, 17],
		[0, 322, 17],
		[0, 366, 19],
	] as const) {
		const leaf: number[] = [];
		for (let i = 0; i < 12; i++) {
			const a = (i / 12) * Math.PI * 2;
			leaf.push(x + dx + Math.cos(a) * r * (i % 2 ? 1.1 : 0.78), y + Math.sin(a) * r * (i % 2 ? 1.1 : 0.78));
		}
		pen.shape(leaf, { fill: INK.teal, line: 3, seed: r + (dx & 7) });
	}
	pen.shape(box(x - 32, 404, 64, 74), { fill: INK.red, sharp: true, shade: INK.black, depth: 8, seed: 5 });
	pen.shape([x - 40, 390, x + 40, 390, x + 34, 407, x - 34, 407], { fill: INK.cream, sharp: true, seed: 6 });
	niche(pen, x, 470);
	pen.shape(box(x - 44, 476, 88, 18), { fill: INK.gold, sharp: true, seed: 7 });
	pen.shape(box(x - 54, 494, 108, 24), { fill: INK.cream, sharp: true, seed: 8 });
}

function pots(pen: Pen): void {
	for (const [x, y, r, fill] of [
		[520, 490, 27, INK.red],
		[-160, 484, 34, INK.red],
		[-162, 430, 23, INK.gold],
	] as const) {
		pen.shape(oval(x, y, r, r * 0.92), { fill, shade: INK.black, depth: 10, seed: r });
		pen.shape([x - r * 0.5, y - r * 0.84, x - r * 0.62, y - r * 1.14, x + r * 0.62, y - r * 1.14, x + r * 0.5, y - r * 0.84], { fill, sharp: true, line: 3.5, seed: 3 });
		pen.stroke([x - r * 0.7, y - 4, x, y + 1, x + r * 0.6, y - 4], 3, INK.cream, r);
	}
}

/** The swing that has its own opinion about sitting still. */
function swing(pen: Pen, { time }: Moment): void {
	const drift = Math.sin(time * 1.3) * 6;
	const [left, right, seat] = [340, 446, 398];
	for (const x of [left, right]) {
		pen.stroke([x, 62, x + drift * 0.5, 230, x + drift, seat], 7, INK.black, 3);
		if (!pen.shadow) pen.stroke([x, 62, x + drift * 0.5, 230, x + drift, seat], 3, INK.gold, 3);
	}
	pen.shape(softBox(left - 4 + drift, seat - 16, right - left + 8, 18, 7), { fill: INK.red, line: 3.5, seed: 4 });
	pen.shape(box(left - 16 + drift, seat, right - left + 32, 13), { fill: INK.gold, sharp: true, seed: 5 });
}

function ground(pen: Pen): void {
	const { spare, width, pavement, kerb } = STREET;
	pen.shape(box(-spare - 10, pavement, width + spare + 20, kerb - pavement), { fill: INK.cream, sharp: true, seed: 21 });
	pen.area(pen.dots(INK.skin, 8, 0.26), -spare, pavement + 2, width + spare, 14);
	// Rangoli, flat on the ground, for guests who look where they walk.
	pen.at(-70, 554, () => {
		for (const [count, reach, r, ink] of [
			[12, 78, 15, INK.red],
			[8, 46, 14, INK.teal],
			[6, 20, 12, INK.gold],
		] as const) {
			for (let i = 0; i < count; i++) {
				const a = (i / count) * Math.PI * 2;
				pen.shape(oval(Math.cos(a) * reach, Math.sin(a) * reach, r, r * 0.62, a), { fill: ink, line: 3, seed: i });
			}
		}
	}, 0, 1.2, 0.36);
	pen.shape(box(-spare - 10, kerb, width + spare + 20, 60), { fill: INK.red, sharp: true, seed: 22 });
	for (let x = -spare, i = 0; x < width; x += 30, i++) pen.shape([x, kerb + 2, x + 24, kerb + 2, x + 12, kerb + 17], { fill: i % 2 ? INK.gold : INK.cream, sharp: true, line: 2.4, seed: i & 31 });
}

function house(pen: Pen): void {
	const { house: left, width, pavement, spare } = STREET;
	pen.shape(box(left, -spare, width - left + 20, pavement + 6 + spare), { fill: INK.teal, sharp: true, seed: 14 });
	pen.area(pen.dots(INK.black, 7, 0.3), left + 2, -spare, 16, pavement + spare);
	garland(pen, left + 8, 770, -34);
	// Two hands of rice paste beside the door, for luck.
	for (const [x, y] of [
		[592, 246],
		[656, 248],
	] as const) {
		pen.shape(oval(x, y, 11, 12), { fill: INK.cream, line: 2.6, seed: 3 });
		for (let i = 0; i < 4; i++) pen.limb([x - 9 + i * 6, y - 9, x - 13 + i * 8.5, y - 26], 4, INK.cream, 2.4, i);
		pen.limb([x + 9, y + 2, x + 20, y - 7], 4, INK.cream, 2.4, 6);
	}
	for (let x = left + 22, i = 0; x < 690; x += 34, i++) pen.shape([x - 12, 484, x + 12, 484, x, 466], { fill: INK.cream, sharp: true, line: 2.4, seed: i });
	pen.shape(box(left - 4, pavement - 26, width - left + 30, 32), { fill: INK.red, sharp: true, seed: 3 });
	streetDoor(pen, INK.skin, INK.gold, INK.cream);
	for (let down = 0; down < 11; down++) marigold(pen, 680, 306 + down * 14, 7.5, down);
	for (let i = 0; i < 6; i++) {
		const [x, y] = [686 + i * 15, 322 + Math.sin((i / 5) * Math.PI) * 9];
		pen.shape([x + 7, y + 2, x + 13, y + 15, x + 7, y + 30, x + 1, y + 15], { fill: INK.teal, line: 2.5, seed: i });
		marigold(pen, x, y, 8, i);
	}
}

/** Nana, who also never finished a form on time. */
function grandfather(pen: Pen): void {
	pen.at(122, 172, () => {
		pen.shape(box(-52, -66, 104, 132), { fill: INK.gold, sharp: true, shade: INK.red, depth: 7, seed: 3 });
		pen.shape(box(-40, -54, 80, 108), { fill: INK.cream, sharp: true, line: 3.5, seed: 4 });
		pen.shape([-34, 52, -30, 28, -10, 18, 12, 18, 31, 28, 35, 52], { fill: INK.indigo, line: 3.5, seed: 5 });
		pen.shape(oval(0, -4, 21, 25), { fill: INK.skin, line: 3.5, seed: 6 });
		pen.shape([-27, -12, -25, -34, 0, -44, 25, -34, 28, -12, 0, -20], { fill: INK.red, line: 3.5, seed: 7 });
		pen.stroke([-22, -20, 4, -40], 2.6);
		pen.stroke([-4, -20, 22, -34], 2.6);
		for (const x of [-8, 8]) pen.shape(oval(x, -7, 2.4, 2.8), { fill: INK.black, line: 0, wobble: 0.2 });
		pen.shape([0, 4, -12, 4, -20, 10, -8, 13, 0, 9, 8, 13, 20, 10, 12, 4], { fill: INK.cream, line: 2.8, seed: 8 });
		for (let i = 0; i <= 14; i++) {
			const t = i / 14;
			marigold(pen, -52 + t * 104, -62 + Math.sin(t * Math.PI) * 104, 7.5, i);
		}
	}, -0.02);
}

/** Mango pickle, year by year. */
function pickles(pen: Pen): void {
	for (const y of [162, 254]) {
		for (let i = 0; i < 4; i++) {
			const x = 350 + i * 47 + (y > 200 ? 8 : 0);
			if (y > 200 && i === 2) {
				// The radio only knows one station.
				pen.shape(softBox(x - 16, y - 46, 78, 44, 7), { fill: INK.red, seed: 5 });
				pen.shape(oval(x + 5, y - 24, 14, 14), { fill: INK.cream, line: 3 });
				for (const dy of [-34, -26, -18]) pen.stroke([x + 27, y + dy, x + 52, y + dy], 3, INK.cream, dy + 40);
				break;
			}
			pen.shape([x - 17, y - 2, x - 20, y - 34, x - 11, y - 45, x + 11, y - 45, x + 20, y - 34, x + 17, y - 2], { fill: i % 2 ? INK.cream : INK.gold, line: 3.5, seed: i });
			pen.shape([x - 18, y - 30, x + 18, y - 30, x + 17, y - 14, x - 17, y - 14], { fill: INK.red, sharp: true, line: 2.6, seed: i + 3 });
			pen.shape(box(x - 13, y - 55, 26, 11), { fill: INK.teal, sharp: true, line: 3, seed: i + 5 });
		}
		pen.shape(box(322, y, 260, 11), { fill: INK.skin, sharp: true, seed: 7 });
	}
}

/** A wide wooden seat with a mattress, a bolster and room for the whole family. */
function platform(pen: Pen): void {
	for (const x of [128, 470]) pen.shape([x - 11, 520, x + 11, 520, x + 7, 545, x + 13, 578, x - 13, 578, x - 7, 545], { fill: INK.teal, seed: 4 });
	pen.shape(box(104, 506, 640, 20), { fill: INK.teal, sharp: true, shade: INK.black, depth: 5, seed: 3 });
	pen.shape(softBox(108, 480, 640, 28, 9), { fill: INK.cream, seed: 5 });
	for (let x = 134; x < 560; x += 44) pen.stroke([x, 484, x - 4, 504], 4, INK.red, x & 15);
	pen.shape(softBox(116, 404, 46, 80, 18), { fill: INK.red, shade: INK.black, depth: 9, seed: 6 });
	pen.stroke([124, 418, 154, 418], 4, INK.gold, 7);
	pen.stroke([124, 470, 154, 470], 4, INK.gold, 8);
}

function lowTable(pen: Pen): void {
	const { x, y, w } = ROOM.desk;
	for (const leg of [x + 14, x + w - 6]) pen.shape([leg - 9, y + 26, leg + 9, y + 26, leg + 5, y + 38, leg + 10, y + 54, leg - 10, y + 54, leg - 5, y + 38], { fill: INK.gold, line: 3.5, seed: 3 });
	pen.shape(box(x + 2, y + 14, w + 180, 14), { fill: INK.red, sharp: true, line: 3.5, seed: 6 });
	for (let i = 0; i < 9; i++) pen.shape([x + 14 + i * 28, y + 17, x + 28 + i * 28, y + 17, x + 21 + i * 28, y + 26], { fill: INK.gold, sharp: true, line: 0, seed: i, wobble: 0.4 });
	pen.shape(box(x - 6, y, w + 200, 15), { fill: INK.skin, sharp: true, seed: 4 });
}

/** Brass, polished on Sundays. It burns higher when you work. */
function brassLamp(pen: Pen, on: number, time: number): void {
	const { x, y } = ROOM.lamp;
	const top = y - 152;
	const lit = clamp(on);
	if (lit > 0.3) pen.rays(x, top - 22, 46 + Math.sin(time * 9) * 3, 12, time * 0.3, INK.gold, 27);
	pen.shape([x - 26, y, x - 18, y - 11, x + 18, y - 11, x + 26, y], { fill: INK.gold, seed: 4 });
	pen.limb([x, y - 10, x, top + 8], 7, INK.gold, 3.5, 3);
	for (const dy of [-46, -92]) pen.shape(oval(x, y + dy, 10, 6), { fill: INK.gold, line: 3.2, seed: 5 });
	flame(pen, x + Math.sin(time * 7) * 1.2, top + 1, 0.8 + lit * 0.5 + Math.sin(time * 11) * 0.05);
	pen.shape([x - 27, top - 2, x + 27, top - 2, x + 15, top + 12, x - 15, top + 12], { fill: INK.gold, shade: INK.red, depth: 7, seed: 6 });
}
