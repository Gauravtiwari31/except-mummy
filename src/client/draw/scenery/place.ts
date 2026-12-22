import { box, INK, type Pen } from "../ink.ts";
import { inkEmoji } from "../ink-emoji.ts";
import { ROOM, STREET } from "../places.ts";

export interface Moment {
	/** Seconds, for things that move. Always 0 for people who asked for less motion. */
	time: number;
	/** Minutes until the deadline. */
	left: number;
}

/** Where an evening happens. The door, the desk, the queue and the clock never move. */
export interface Place {
	/** The queue's side of the door. Painted once lit and once as blue lines, then reused. */
	outside(pen: Pen): void;
	/** Your side of the door. Painted once, then reused. */
	inside(pen: Pen): void;
	/** The few things out there that move, drawn every frame. */
	moves?(pen: Pen, moment: Moment): void;
	movesInside?(pen: Pen, moment: Moment): void;
	fan?: boolean;
	/** Instead of the red plastic chair, the desk and the red lamp. */
	seat?(pen: Pen): void;
	table?(pen: Pen): void;
	light?(pen: Pen, on: number, time: number): void;
}

/** A row of books between two boards. */
export function books(pen: Pen, x: number, bottom: number, w: number, tall: number, inks: readonly string[], seed: number): void {
	for (let at = x, i = 0; at < x + w - 6; i++) {
		const pick = (pen.noise(seed, i) + 1) / 2;
		const wide = Math.min(10 + pick * 8, x + w - at);
		const high = tall * (0.82 + pen.noise(seed + 9, i) * 0.17);
		// In the dark a few backs are enough.
		if (!pen.outline || i % 3 === 0) {
			const fill = inks[Math.floor(pick * inks.length * 0.999)] ?? INK.teal;
			pen.shape(box(at, bottom - high, wide, high), { fill, sharp: true, line: 2.4, seed: i, wobble: 0.6 });
			if (i % 4 === 1 && !pen.outline) pen.stroke([at + 3, bottom - high + 9, at + wide - 3, bottom - high + 9], 2);
		}
		at += wide + 1;
	}
}

export function icon(pen: Pen, emoji: string, x: number, y: number, size: number): void {
	if (!pen.outline) pen.ctx.drawImage(inkEmoji(emoji, 128, 4), x - size / 2, y - size / 2, size, size);
}

/** The door of your attention, from outside. */
export function streetDoor(pen: Pen, frame: string, within: string, glow: string): void {
	const { ctx } = pen;
	const { x, y, w, h } = STREET.door;
	pen.shape(box(x - 18, y - 18, w + 60, h + 18), { fill: frame, sharp: true, shade: INK.black, depth: 5, seed: 6 });
	pen.shape(box(x, y, w + 40, h), { fill: within, sharp: true, seed: 8 });
	ctx.save();
	ctx.beginPath();
	ctx.rect(x + 2, y + 2, w + 40, h - 4);
	ctx.clip();
	pen.rays(x + w + 10, y + h * 0.62, 260, 14, 0.2, glow, 20);
	ctx.restore();
	pen.shape(box(x - 24, y + h - 2, w + 80, 12), { fill: frame, sharp: true, seed: 2 });
}

/** The same door from inside. */
export function roomDoor(pen: Pen, frame: string, beyond: string): void {
	const { x, y, w, h } = ROOM.door;
	pen.shape(box(x - 20, y - 16, w + 36, h + 16), { fill: frame, sharp: true, shade: INK.black, depth: 5 });
	pen.shape(box(x - 20, y, w + 20, h), { fill: beyond, sharp: true, seed: 5 });
	pen.area(pen.dots(INK.black, 9, 0.16), x, y + 2, w - 2, h - 4);
}

export function roomFloor(pen: Pen, ink: string, board: string): void {
	const { spare, width, height, floor } = ROOM;
	pen.shape(box(-10, floor, width + spare + 20, height - floor + 60), { fill: ink, sharp: true, seed: 31 });
	pen.area(pen.dots(INK.black, 8, 0.24), 0, floor + 2, width + spare, 13);
	pen.shape(box(-10, floor - 11, width + spare + 20, 12), { fill: board, sharp: true, line: 3.5, seed: 32 });
}
