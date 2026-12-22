import { box, clamp, FONT, INK, oval, type Pen, softBox } from "./ink.ts";
import { ROOM } from "./places.ts";
import { fit } from "./text.ts";

/** The ceiling fan, seen from below by somebody who should be working. */
export function drawFan(pen: Pen, time: number): void {
	const [x, y] = [330, 22];
	pen.limb([x, -300, x, y - 8], 5, INK.cream, 3, 2);
	for (let i = 0; i < 3; i++) {
		const a = time * 5.2 + (i * Math.PI * 2) / 3;
		const [dx, dy] = [Math.cos(a), Math.sin(a)];
		pen.shape(
			[x + dx * 14 - dy * 5, y + dy * 3 + 2, x + dx * 96 - dy * 15, y + dy * 15 + dx * 2, x + dx * 100 + dy * 13, y + dy * 16 - dx * 2, x + dx * 14 + dy * 5, y + dy * 3 - 2],
			{ fill: INK.cream, line: 3, seed: i + 3 },
		);
	}
	pen.shape(oval(x, y, 17, 9), { fill: INK.gold, line: 3.5 });
}

/** The minutes you have left are the red slice. */
export function drawClock(pen: Pen, startsAt: number, elapsed: number, minutes: number, stopped: boolean, shake: number): void {
	const { x, y, r } = ROOM.clock;
	const { ctx } = pen;
	const now = startsAt + elapsed;
	const angleOf = (minute: number): number => ((minute % 60) / 60) * Math.PI * 2 - Math.PI / 2;
	pen.at(
		x,
		y,
		() => {
			pen.shape(oval(0, 0, r, r, 0, 16), { fill: INK.cream, line: 6, seed: 3 });
			const left = Math.max(0, minutes - elapsed);
			if (left > 0) {
				const from = angleOf(now);
				ctx.beginPath();
				ctx.moveTo(0, 0);
				ctx.arc(0, 0, r - 7, from, from + Math.min(1, left / 60) * Math.PI * 2 - 0.0001);
				ctx.closePath();
				ctx.fillStyle = left < 12 ? INK.red : INK.gold;
				ctx.fill();
				ctx.fillStyle = pen.dots(INK.red, 6, 0.3);
				ctx.fill();
			}
			for (let hour = 0; hour < 12; hour++) {
				const a = (hour / 12) * Math.PI * 2;
				const inner = hour % 3 ? r - 11 : r - 15;
				pen.stroke([Math.cos(a) * inner, Math.sin(a) * inner, Math.cos(a) * (r - 6), Math.sin(a) * (r - 6)], hour % 3 ? 2.6 : 4, INK.black, hour);
			}
			const hourAngle = ((now / 60 / 12) % 1) * Math.PI * 2 - Math.PI / 2;
			const minuteAngle = angleOf(now);
			pen.stroke([0, 0, Math.cos(hourAngle) * r * 0.46, Math.sin(hourAngle) * r * 0.46], 7, INK.black, 2);
			pen.stroke([0, 0, Math.cos(minuteAngle) * r * 0.74, Math.sin(minuteAngle) * r * 0.74], 4.5, INK.black, 3);
			pen.shape(oval(0, 0, 5, 5, 0, 8), { fill: stopped ? INK.gold : INK.red, line: 2.5, wobble: 0.3 });
		},
		shake,
	);
}

export function drawDesk(pen: Pen): void {
	const { x, y, w } = ROOM.desk;
	for (const [leg, seed] of [
		[x + 16, 2],
		[x + w - 18, 3],
	] as const) {
		pen.shape(box(leg - 8, y + 10, 16, 134), { fill: INK.skin, sharp: true, shade: INK.black, depth: 6, seed });
	}
	pen.shape(box(x + 118, y + 12, 96, 40), { fill: INK.skin, sharp: true, shade: INK.black, depth: 8, seed: 6 });
	pen.shape(oval(x + 166, y + 32, 6, 5, 0, 8), { fill: INK.gold, line: 3 });
	pen.shape(box(x - 6, y, w + 200, 17), { fill: INK.skin, sharp: true, seed: 4 });
	pen.stroke([x + 14, y + 8, x + 90, y + 7], 2.2, INK.black, 7);
	pen.stroke([x + 120, y + 10, x + 216, y + 9], 2.2, INK.black, 8);
}

/** Where the finished pages go: on the floor in front of the desk, where everybody can see them. */
export const PILE = { x: 432, floor: 582, sheet: 8.5 } as const;

/** One finished page, with its number written large. */
export function drawPage(pen: Pen, number: number): void {
	pen.shape(box(-34, -44, 68, 88), { fill: INK.cream, sharp: true, line: 4.5, seed: number + 2 });
	pen.shape(box(-34, -44, 68, 13), { fill: INK.red, sharp: true, line: 3.5, seed: number + 4 });
	pen.write(String(number), 0, 26, { size: 52, font: FONT.title, weight: 400, align: "center" });
	pen.stroke([-22, 35, 22, 34], 3, INK.mint, number);
}

/** The evening's work, page upon page. `hit` goes from 1 to 0 after the last one landed. */
export function drawPile(pen: Pen, pages: number, hit: number): void {
	const { x, floor, sheet } = PILE;
	for (let i = 0; i < pages; i++) {
		const last = i === pages - 1;
		const aside = ((i * 7) % 5) * 3 - 6;
		const y = floor - i * sheet * (1 - hit * 0.3);
		const half = 45 + (last ? hit * 9 : 0);
		pen.shape([x + aside - half, y - 8, x + aside + half - 5, y - 10, x + aside + half, y, x + aside - half + 4, y + 2], {
			fill: i % 5 === 4 ? INK.gold : INK.cream,
			sharp: true,
			line: 3.2,
			seed: i + 2,
			slip: 0,
		});
	}
}

export function drawLamp(pen: Pen, on: number, ink: string = INK.red): void {
	const { x, y } = ROOM.lamp;
	pen.shape(oval(x, y - 3, 24, 7), { fill: ink, seed: 4 });
	pen.limb([x, y - 6, x + 16, y - 70, x + 8, y - 138, x - 14, y - 160], 5, ink, 3.5, 3);
	pen.at(
		x - 22,
		y - 164,
		() => {
			pen.shape([-30, 16, -13, -14, 12, -15, 28, 14], { fill: ink, sharp: true, shade: INK.black, depth: 8, seed: 5 });
			pen.shape(oval(-1, 15, 21, 7), { fill: on > 0.4 ? INK.gold : INK.cream, line: 3.5, seed: 6 });
		},
		0.34,
	);
}

export interface Laptop {
	task: string;
	/** 0 to 1 */
	work: number;
	focus: number;
	flow: number;
	time: number;
	/** Jumps when a lot of work is done at once. */
	bump: number;
}

/** Your task, and how much of it is really done. */
export function drawLaptop(pen: Pen, { task, work, focus, flow, time, bump }: Laptop): void {
	const { x, y, w, h } = ROOM.screen;
	pen.shape(softBox(x - 10, y - 10, w + 20, h + 20, 8), { fill: INK.black, line: 3, seed: 5 });
	pen.shape(softBox(x, y, w, h, 4), { fill: INK.cream, line: 3, seed: 6, wobble: 0.6 });

	const block = fit(task, { width: w - 22, lines: 2, size: 23, smallest: 17, weight: 700 });
	block.lines.forEach((line, i) => pen.write(line, x + 11, y + 25 + i * block.size * 0.96, { size: block.size, weight: 700 }));

	// Lines of work, appearing as you type them.
	const typed = (time * 0.9 * (0.6 + flow * 0.4)) % 1;
	const top = y + 34 + block.lines.length * block.size * 0.9;
	const rows = Math.max(0, Math.floor((y + h - 44 - top) / 9));
	for (let row = 0; row < rows; row++) {
		const long = (w - 30) * (0.94 - ((row * 37) % 40) / 100);
		const length = row === rows - 1 && focus > 0.5 ? long * typed : long;
		if (length > 6) pen.stroke([x + 12, top + row * 9, x + 12 + length, top + row * 9], 2.6, INK.mint, row + 3);
	}

	const barY = y + h - 34;
	const barW = w - 76;
	const swell = 1 + bump * 0.25;
	pen.shape(box(x + 11, barY, barW, 20), { fill: INK.cream, sharp: true, line: 3.5, seed: 8, wobble: 0.6 });
	const filled = clamp(work) * (barW - 4);
	if (filled > 2) {
		pen.shape(box(x + 13, barY + 2, filled, 16), { fill: INK.gold, sharp: true, line: 0, slip: 0, wobble: 0.4 });
		pen.ctx.fillStyle = pen.dots(INK.red, 6, 0.34);
		pen.ctx.fillRect(x + 13, barY + 10, filled, 8);
	}
	pen.at(
		x + w - 9,
		barY + 19,
		() => pen.write(`${Math.floor(clamp(work) * 100)}%`, 0, 0, { size: 27, font: FONT.title, weight: 400, align: "right" }),
		0,
		swell,
	);

	pen.shape([x - 22, y + h + 10, x + w + 22, y + h + 10, x + w + 30, y + h + 17, x - 30, y + h + 17], { fill: INK.mint, line: 3.5, sharp: true, seed: 9 });
}
