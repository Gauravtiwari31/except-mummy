import { box, clamp, INK, oval, type Pen, softBox } from "../ink.ts";
import { ROOM, STREET } from "../places.ts";
import { type Moment, type Place, roomDoor, roomFloor, streetDoor } from "./place.ts";

/** x and width of every window. */
const AISLE = { panes: [[-292, 150], [-126, 150], [40, 150], [206, 150], [372, 150]], y: 104, h: 204 } as const;
const BESIDE_YOU = { panes: [[60, 142], [324, 330]], y: 92, h: 196 } as const;
type Windows = typeof AISLE | typeof BESIDE_YOU;

/** Night Bus 22. The road goes past, and somebody is eating an egg. */
export const bus: Place = {
	outside(pen) {
		const { spare, width, height } = STREET;
		pen.area(INK.gold, -spare, -spare, width + spare, height + spare);
		pen.area(INK.cream, -spare, -spare, width + spare, spare + 8);
		for (let x = -290; x < 540; x += 166) pen.shape(softBox(x + 20, -58, 110, 20, 8), { fill: INK.mint, line: 3, seed: x & 15 });
		rack(pen, -310, 560, 64);
		night(pen, AISLE);
		straps(pen);
		pen.shape(box(-spare - 10, 326, STREET.house + spare + 10, 12), { fill: INK.red, sharp: true, line: 3, seed: 4 });
		seats(pen);
		floor(pen);
		partition(pen);
	},
	inside(pen) {
		const { spare, width, floor: low } = ROOM;
		pen.area(INK.mint, 0, -spare, width + spare, low + spare);
		pen.area(INK.teal, 0, 366, width + spare, low - 366);
		pen.area(pen.dots(INK.black, 8, 0.3), 0, 440, width + spare, low - 440);
		pen.shape(box(-10, 356, width + spare + 20, 14), { fill: INK.cream, sharp: true, line: 3, seed: 18 });
		pen.shape(box(-10, 338, width + spare + 20, 8), { fill: INK.red, sharp: true, line: 3, seed: 19 });
		rack(pen, -10, 830, 52);
		night(pen, BESIDE_YOU);
		curtain(pen, 192, 1);
		curtain(pen, 334, -1);
		pen.shape(box(222, 206, 82, 40), { fill: INK.gold, sharp: true, line: 3.5, seed: 6 });
		pen.write("SEAT", 263, 222, { size: 15, weight: 700, align: "center" });
		pen.write("13", 263, 242, { size: 23, weight: 700, ink: INK.red, align: "center" });
		roomFloor(pen, INK.indigo, INK.gold);
		for (const y of [548, 572, 596]) pen.stroke([0, y, width + spare, y], 2.6, INK.mint, y & 15);
		roomDoor(pen, INK.red, INK.teal);
	},
	moves: (pen, moment) => lights(pen, AISLE, moment),
	movesInside: (pen, moment) => lights(pen, BESIDE_YOU, moment),
	seat: yourSeat,
	table: tray,
	light: readingLight,
};

/** Bags that are older than their owners. */
function rack(pen: Pen, from: number, to: number, y: number): void {
	for (let x = from + 14, i = 0; x < to - 70; x += 96 + (i % 3) * 14, i++) {
		const fill = [INK.red, INK.teal, INK.indigo, INK.skin][i % 4] ?? INK.red;
		const tall = 38 + ((i * 7) % 3) * 9;
		pen.shape(i % 2 ? softBox(x, y - tall, 84, tall, 12) : box(x, y - tall, 74, tall), { fill, shade: INK.black, depth: 8, seed: i });
		if (i % 2) pen.stroke([x + 26, y - tall, x + 32, y - tall - 12, x + 52, y - tall - 12, x + 58, y - tall], 4.5, INK.black, i);
		else for (const dx of [18, 56]) pen.stroke([x + dx, y - tall + 2, x + dx, y - 2], 3.4, INK.cream, i);
	}
	pen.limb([from, y + 3, to, y + 3], 6, INK.mint, 3.5, 3);
	for (let x = from + 60; x < to; x += 166) pen.limb([x, y + 3, x, y + 24], 5, INK.mint, 3, 4);
}

function night(pen: Pen, { panes, y, h }: Windows): void {
	for (const [i, [x, w]] of panes.entries()) {
		pen.shape(softBox(x - 7, y - 7, w + 14, h + 14, 18), { fill: INK.cream, seed: i + 3 });
		pen.shape(softBox(x, y, w, h, 13), { fill: INK.indigo, line: 3.5, seed: i + 4, slip: 0 });
		const low = y + h - 3;
		const hill = [x + 3, low, x + 3, low - 34 - (i % 2) * 14, x + w * 0.3, low - 58, x + w * 0.55, low - 36, x + w * 0.8, low - 52, x + w - 3, low - 30, x + w - 3, low];
		pen.shape(hill, { fill: INK.black, line: 0, wobble: 0.5 });
		if (i === 1) pen.shape(oval(x + w * 0.74, y + 42, 17, 17), { fill: INK.cream, line: 0 });
	}
}

/** The town goes by in stripes. The only thing here that is drawn again for every frame. */
function lights(pen: Pen, { panes, y, h }: Windows, { time }: Moment): void {
	const { ctx } = pen;
	ctx.save();
	ctx.beginPath();
	for (const [x, w] of panes) ctx.rect(x + 3, y + 24, w - 6, h - 28);
	ctx.clip();
	for (let i = 0; i < 9; i++) {
		const near = i % 3;
		const speed = 240 + near * 210;
		const x = 760 - ((time * speed + i * 397) % 1240);
		const at = y + 34 + ((i * 53) % (h - 62));
		ctx.fillStyle = pen.shadow ? pen.rim : ([INK.gold, INK.cream, INK.red][near] ?? INK.gold);
		ctx.fillRect(x, at, 44 + near * 52, pen.shadow ? 2.5 : 4 + near * 2.5);
	}
	ctx.restore();
}

function straps(pen: Pen): void {
	for (const x of [-210, -44, 122, 196]) {
		pen.limb([x, 67, x, 96], 4, INK.red, 3, 2);
		pen.shape([x - 11, 122, x, 96, x + 11, 122], { sharp: true, line: 5, lineInk: INK.black, seed: 3 });
	}
}

function seats(pen: Pen): void {
	// Seat 14 is not sorry.
	for (const [x, hair, awake] of [
		[-186, INK.black, false],
		[34, INK.cream, false],
		[254, INK.black, false],
		[364, INK.black, true],
	] as const) {
		const lean = awake ? 0 : 9;
		pen.shape([x - 28, 372, x - 20, 350, x + 20, 350, x + 28, 372], { fill: INK.red, line: 3.5, seed: 3 });
		pen.shape(oval(x + lean, 336, 17, 19), { fill: INK.skin, line: 3.5, seed: 4 });
		pen.shape([x + lean - 20, 338, x + lean - 18, 320, x + lean, 311, x + lean + 19, 320, x + lean + 19, 336, x + lean, 325], { fill: hair, line: 3, seed: 5 });
		for (const eye of [-7, 7]) {
			if (awake) pen.shape(oval(x + eye, 336, 2.6, 3), { fill: INK.black, line: 0, wobble: 0.2 });
			else pen.stroke([x + lean + eye - 4, 337, x + lean + eye, 340, x + lean + eye + 4, 337], 2.8);
		}
		if (awake) {
			pen.limb([x + 24, 366, x + 34, 352, x + 26, 345], 8, INK.skin, 3, 6);
			pen.shape(oval(x + 25, 341, 8, 10), { fill: INK.cream, line: 3, seed: 7 });
		}
	}
	for (let x = -296, number = 8; x < 500; x += 110, number++) {
		pen.shape(softBox(x, 356, 100, 176, 20), { fill: INK.teal, shade: INK.black, depth: 11, seed: number });
		pen.shape([x + 12, 353, x + 88, 353, x + 85, 390, x + 15, 390], { fill: INK.cream, sharp: true, line: 3, seed: number + 2 });
		pen.write(String(number), x + 50, 382, { size: 26, weight: 700, ink: INK.red, align: "center" });
		pen.stroke([x + 16, 420, x + 84, 420], 2.6, INK.mint, number);
	}
}

function floor(pen: Pen): void {
	const { spare, width, pavement, kerb } = STREET;
	pen.shape(box(-spare - 10, pavement, width + spare + 20, kerb - pavement), { fill: INK.mint, sharp: true, seed: 21 });
	for (const y of [528, 543, 560, 577]) pen.stroke([-spare, y, width, y], 2.2, INK.teal, y & 15);
	for (let x = -spare, i = 0; x < width; x += 58, i++) {
		pen.shape([x + 12, kerb, x + 70, kerb, x + 58, kerb + 16, x, kerb + 16], { fill: i % 2 ? INK.cream : INK.red, line: 3, sharp: true, seed: i, wobble: 0.7 });
	}
	pen.area(INK.black, -spare, kerb + 17, width + spare, 40);
}

function partition(pen: Pen): void {
	const { house: left, width, pavement, spare } = STREET;
	pen.shape(box(left, -spare, width - left + 20, pavement + 6 + spare), { fill: INK.red, sharp: true, seed: 14 });
	pen.area(pen.dots(INK.black, 7, 0.3), left + 2, -spare, 16, pavement + spare);
	pen.shape(box(left + 6, -62, 190, 46), { fill: INK.gold, sharp: true, seed: 4 });
	pen.write("HORN OK PLEASE", left + 101, -29, { size: 28, weight: 700, align: "center", max: 174 });
	// Painted flowers, because it is a bus.
	for (const [x, y] of [
		[592, 246],
		[590, 470],
	] as const) {
		for (let i = 0; i < 6; i++) {
			const a = (i / 6) * Math.PI * 2;
			pen.shape(oval(x + Math.cos(a) * 17, y + Math.sin(a) * 17, 10, 8, a), { fill: i % 2 ? INK.cream : INK.gold, line: 3, seed: i });
		}
		pen.shape(oval(x, y, 9, 9), { fill: INK.teal, line: 3 });
	}
	pen.shape(box(left - 4, pavement - 18, width - left + 30, 24), { fill: INK.gold, sharp: true, seed: 3 });
	pen.limb([left + 8, 210, left + 8, pavement - 18], 8, INK.cream, 3.5, 5);
	streetDoor(pen, INK.teal, INK.cream, INK.gold);
	// A curtain, half drawn. It is all the privacy there is.
	pen.shape([684, 318, 780, 318, 780, 350, 742, 354, 726, 420, 706, 470, 688, 476], { fill: INK.indigo, shade: INK.black, depth: 8, seed: 9 });
	for (const dx of [0, 14, 28]) pen.stroke([700 + dx, 322, 698 + dx * 0.7, 440 - dx * 2], 3, INK.mint, dx);
	pen.limb([676, 316, 790, 316], 5, INK.gold, 3, 6);
}

function curtain(pen: Pen, x: number, side: 1 | -1): void {
	const at = (points: readonly number[]): number[] => points.map((value, i) => (i % 2 ? value : x + value * side));
	pen.shape(at([22, 80, -26, 80, -22, 150, 0, 214, -12, 296, 24, 298]), { fill: INK.red, shade: INK.black, depth: 7, seed: 8 });
	for (const dx of [-12, 2, 14]) pen.stroke(at([dx, 86, dx + 3, 150, 10, 208]), 2.6, INK.black, dx + 20);
	pen.shape(at([-4, 208, 24, 206, 24, 220, -4, 222]), { fill: INK.gold, sharp: true, line: 3, seed: 9 });
}

function yourSeat(pen: Pen): void {
	pen.at(ROOM.seat.x, ROOM.seat.y, () => {
		pen.shape(box(-44, 20, 82, 92), { fill: INK.indigo, sharp: true, seed: 2 });
		pen.shape([-80, -150, -66, -170, -30, -172, -14, -154, -8, -60, -14, 12, -66, 16, -76, -60], { fill: INK.red, shade: INK.black, depth: 12, seed: 4 });
		pen.shape([-78, -140, -66, -172, -28, -174, -12, -150, -14, -120, -76, -114], { fill: INK.cream, line: 3.5, seed: 6 });
		pen.shape(softBox(-66, 0, 124, 28, 11), { fill: INK.red, shade: INK.black, depth: 9, seed: 5 });
	});
}

/** It says maximum two kilos. */
function tray(pen: Pen): void {
	const { x, y } = ROOM.desk;
	pen.shape([500, 590, 508, 470, 498, 262, 516, 232, 660, 232, 660, 590], { fill: INK.red, shade: INK.black, depth: 12, seed: 3 });
	pen.shape([512, 262, 520, 238, 660, 238, 660, 290, 514, 290], { fill: INK.cream, sharp: true, line: 3.5, seed: 4 });
	pen.limb([506, 530, 392, 446], 7, INK.mint, 3.5, 4);
	pen.shape(box(x - 6, y, 252, 15), { fill: INK.cream, shade: INK.mint, depth: 5, sharp: true, seed: 5 });
	pen.shape(oval(506, y + 10, 8, 8), { fill: INK.gold, line: 3.5, seed: 6 });
}

function readingLight(pen: Pen, on: number): void {
	const { x, y } = ROOM.lamp;
	if (on > 0.4 && !pen.shadow) {
		pen.ctx.beginPath();
		pen.ctx.moveTo(x - 44, y - 160);
		pen.ctx.lineTo(x - 12, y - 150);
		pen.ctx.lineTo(x - 10, y - 4);
		pen.ctx.lineTo(x - 150, y - 4);
		pen.ctx.fillStyle = pen.dots(INK.gold, 7, 0.34 * clamp(on));
		pen.ctx.fill();
	}
	pen.limb([x + 20, y - 150, x + 18, y - 196, x - 6, y - 200, x - 18, y - 180], 5, INK.gold, 3.5, 3);
	pen.shape([x - 50, y - 158, x - 34, y - 184, x - 12, y - 184, x - 6, y - 150], { fill: INK.teal, sharp: true, seed: 5 });
	pen.shape(oval(x - 28, y - 153, 21, 7, 0.16), { fill: on > 0.4 ? INK.gold : INK.cream, line: 3.5, seed: 6 });
}
