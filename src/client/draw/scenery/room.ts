import { box, INK, oval, type Pen } from "../ink.ts";
import { inkEmoji } from "../ink-emoji.ts";
import { ROOM } from "../places.ts";

const { spare, width, height, floor } = ROOM;

/** A hostel room at 10 PM: painted walls, a red floor, a calendar and yesterday's towel. */
export function paintRoom(pen: Pen): void {
	walls(pen);
	windowAndMoon(pen);
	shelf(pen);
	washing(pen);
	calendar(pen);
	ground(pen);
	doorway(pen);
}

function walls(pen: Pen): void {
	const { ctx } = pen;
	ctx.fillStyle = INK.teal;
	ctx.fillRect(0, -spare, width + spare, floor + spare);
	// Two-tone walls, with a stencilled border where the colours meet.
	const line = 372;
	ctx.fillStyle = pen.dots(INK.black, 8, 0.34);
	ctx.fillRect(0, line, width + spare, floor - line);
	pen.shape(box(-10, line - 9, width + spare + 20, 9), { fill: INK.cream, line: 3, sharp: true, seed: 17 });
	for (let x = 14; x < width + spare; x += 34) {
		pen.shape([x - 9, line - 16, x, line - 28, x + 9, line - 16, x, line - 12], { fill: INK.mint, line: 0, seed: x & 15 });
	}
	ctx.fillStyle = pen.dots(INK.black, 8, 0.2);
	ctx.fillRect(0, -spare, width + spare, spare + 26);
	pen.stroke([-10, 26, 260, 27, width + spare, 26], 4, INK.black, 6);
	// A crack nobody will ever fix.
	pen.stroke([470, 26, 462, 58, 474, 80, 464, 112], 2.4, INK.black, 5, true);
}

function windowAndMoon(pen: Pen): void {
	const [x, y, w, h] = [86, 96, 104, 132];
	pen.shape(box(x - 10, y - 10, w + 20, h + 20), { fill: INK.skin, sharp: true, shade: INK.black, depth: 5 });
	pen.shape(box(x, y, w, h), { fill: INK.indigo, sharp: true, seed: 3 });
	pen.shape(oval(x + 72, y + 34, 15, 15), { fill: INK.cream, line: 0 });
	const roofs = [2, h - 2, 2, 96, 26, 96, 26, 82, 58, 82, 58, 104, w - 2, 104, w - 2, h - 2];
	pen.at(x, y, () => {
		pen.shape(roofs, { fill: INK.black, line: 0, sharp: true });
		pen.shape(box(36, 92, 8, 9), { fill: INK.gold, line: 0, sharp: true });
		for (const bar of [26, 52, 78]) pen.limb([bar, 2, bar, h - 2], 2.4, INK.mint, 2);
		pen.limb([2, h / 2, w - 2, h / 2], 2.4, INK.mint, 2);
		pen.shape(box(-16, h + 8, w + 32, 11), { fill: INK.cream, sharp: true, line: 3.5 });
	});
}

function shelf(pen: Pen): void {
	const books = [
		[0, 15, 48, INK.red],
		[17, 12, 42, INK.gold],
		[31, 17, 52, INK.cream],
		[50, 11, 44, INK.mint],
		[63, 14, 50, INK.indigo],
	] as const;
	pen.at(372, 176, () => {
		for (const [x, w, h, fill] of books) {
			pen.shape(box(x, -h, w, h), { fill, sharp: true, line: 3, seed: x });
			pen.stroke([x + 4, 12 - h, x + w - 4, 12 - h], 2);
		}
		pen.shape([80, 0, 94, -42, 106, -38, 95, 0], { fill: INK.mint, sharp: true, line: 3 });
		pen.ctx.drawImage(inkEmoji("🏆", 128, 4), 104, -41, 42, 42);
		pen.shape(box(-14, 0, 166, 10), { fill: INK.skin, sharp: true, line: 3.5 });
		pen.stroke([4, 11, 4, 26, 20, 11], 3, INK.black, 2, true);
		pen.stroke([134, 11, 134, 26, 118, 11], 3, INK.black, 2, true);
	});
}

function washing(pen: Pen): void {
	pen.stroke([0, 262, 60, 282, 128, 276, 206, 256], 3);
	pen.shape([40, 278, 92, 281, 89, 342, 80, 338, 70, 344, 58, 339, 43, 343], { fill: INK.red, sharp: true, line: 3.5, seed: 8 });
	for (const y of [294, 304, 326]) pen.stroke([42, y, 90, y + 2], 2.6, INK.cream, y);
	pen.shape([130, 274, 150, 272, 152, 300, 168, 308, 162, 322, 132, 316], { fill: INK.cream, line: 3.5 });
	pen.stroke([134, 284, 149, 283], 3, INK.red);
}

function calendar(pen: Pen): void {
	pen.at(222, 214, () => {
		pen.shape(box(0, 0, 82, 92), { fill: INK.cream, sharp: true, seed: 11 });
		pen.shape(box(0, 0, 82, 26), { fill: INK.red, sharp: true, seed: 12 });
		pen.write("DECEMBER", 41, 20, { size: 18, weight: 700, ink: INK.cream, align: "center", max: 72 });
		for (let row = 0; row < 4; row++) {
			for (let column = 0; column < 5; column++) {
				const [x, y] = [13 + column * 14, 39 + row * 13];
				if (row === 2 && column === 1) pen.shape(oval(x, y, 7, 6), { line: 2.6, lineInk: INK.red, seed: 4 });
				pen.shape(oval(x, y, 2.6, 2.6), { fill: INK.black, line: 0, wobble: 0.2 });
			}
		}
		pen.stroke([34, 0, 41, -9, 48, 0], 2.6, INK.black, 1, true);
	});
}

function ground(pen: Pen): void {
	const { ctx } = pen;
	pen.shape(box(-10, floor, width + spare + 20, height - floor + 60), { fill: INK.red, sharp: true, seed: 31 });
	ctx.fillStyle = pen.dots(INK.black, 8, 0.24);
	ctx.fillRect(0, floor + 2, width + spare, 13);
	pen.shape(box(-10, floor - 11, width + spare + 20, 12), { fill: INK.skin, sharp: true, line: 3.5, seed: 32 });
	// Notes that missed the bin.
	for (const [x, y] of [
		[60, 602],
		[236, 606],
		[420, 602],
	] as const) {
		pen.shape([x - 9, y, x - 5, y - 9, x + 4, y - 10, x + 10, y - 3, x + 7, y + 6, x - 4, y + 7], {
			fill: INK.cream,
			line: 3,
			sharp: true,
			seed: x & 31,
		});
	}
}

function doorway(pen: Pen): void {
	const { x, y, w, h } = ROOM.door;
	pen.shape(box(x - 20, y - 16, w + 36, h + 16), { fill: INK.skin, sharp: true, shade: INK.black, depth: 5 });
	pen.shape(box(x - 20, y, w + 20, h), { fill: INK.indigo, sharp: true, seed: 5 });
	pen.ctx.fillStyle = pen.dots(INK.mint, 9, 0.14);
	pen.ctx.fillRect(x, y + 2, w - 2, h - 4);
}
