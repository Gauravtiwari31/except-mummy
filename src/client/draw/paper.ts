import type { Ping } from "../../shared/contract.ts";
import { matchedWords, wordsIn } from "../world/words.ts";
import { box, clamp, FONT, INK, type Pen, pop, softBox, star } from "./ink.ts";
import { inkEmoji } from "./ink-emoji.ts";
import { KIND_INK } from "./ping.ts";
import { STREET } from "./places.ts";
import { fit, widthOf } from "./text.ts";

/** Inks that need light text on top. */
const DARK = new Set<string>([INK.black, INK.teal, INK.indigo, INK.red]);
const textOn = (fill: string): string => (DARK.has(fill) ? INK.cream : INK.black);

interface Lines {
	lines: string[];
	size: number;
	x: number;
	/** Baseline of the first line. */
	y: number;
	step: number;
	weight: number;
	font?: string;
	ink?: string;
	align?: "left" | "center";
}

/** Draws text and puts a red line under every word on the list. */
function writeMarked(pen: Pen, block: Lines, marked: readonly string[], strength: number): void {
	const { lines, size, x, y, step, weight, font = FONT.body, ink = INK.black, align = "left" } = block;
	const wanted = new Set(marked.map((word) => word.toLowerCase()));
	const hit = (word: string): boolean =>
		wordsIn(word).some((part) => {
			const key = part.toLowerCase();
			return wanted.has(key) || wanted.has(`${key}s`) || (key.endsWith("s") && wanted.has(key.slice(0, -1)));
		});
	lines.forEach((line, row) => {
		const top = y + row * step;
		const left = align === "center" ? x - widthOf(line, size, weight, font) / 2 : x;
		pen.write(line, left, top, { size, weight, font, ink });
		if (wanted.size === 0 || strength <= 0) return;
		let before = "";
		for (const word of line.split(" ")) {
			if (hit(word)) {
				const from = left + widthOf(before, size, weight, font);
				const to = from + widthOf(word, size, weight, font) * clamp(strength);
				pen.stroke([from, top + size * 0.2, (from + to) / 2, top + size * 0.26, to, top + size * 0.18], 4, INK.red, row + 3);
			}
			before += `${word} `;
		}
	});
}

export interface BigCard {
	ping: Ping;
	matched: string[];
	/** 0 to 1 as it comes up out of the visitor's hand. */
	shown: number;
	/** 0 to 1: how much of the underlining is done. */
	marked: number;
	/** The stamp, and how long ago it came down. */
	stamp: boolean | null;
	stampAge: number;
	/** The player shouted, and the stamp turns over. */
	flipped: boolean;
	/** Small print under the stamp: how sure he was. */
	sure: string;
	/** He can't decide: both stamps hover over the card. Seconds so far, or null. */
	torn: number | null;
	/** Larger letters for small screens. */
	boost: number;
	/** The visitor's hand, where the card comes from. */
	hand: readonly [number, number];
}

/** The card of whoever is being judged, big enough to read from across the room. */
export function drawBigCard(pen: Pen, card: BigCard): void {
	const { ping, shown, boost, hand } = card;
	if (shown <= 0.02) return;
	const { right, bottom, w } = STREET.card;
	const inside = w - 34;
	const from = fit(ping.from, { width: inside, lines: 1, size: 31, smallest: 20, weight: 700 });
	const text = fit(ping.text, { width: inside, lines: 3, size: 24, smallest: 20, weight: 500 });
	const step = text.size * 1.08;
	const height = 40 + 40 + text.lines.length * step + 16;
	const grow = pop(shown, 1.3);

	pen.at(
		hand[0] + (right - hand[0]) * Math.min(1, shown * 1.4),
		hand[1] + (bottom - hand[1]) * Math.min(1, shown * 1.4),
		() => {
			const [left, top] = [-w, -height];
			// A tail, so that it is clear who is talking.
			const tipX = (hand[0] - right) / (boost * Math.max(grow, 0.2));
			pen.shape([tipX - 34, -8, tipX + 2, 34, tipX + 6, -8], { fill: INK.cream, sharp: true, line: 4.5, seed: 4, wobble: 0.6 });
			pen.shape(box(left, top, w, height), { fill: INK.cream, sharp: true, line: 4.5, seed: 7, slip: 0 });
			const fill = KIND_INK[ping.kind] === INK.cream ? INK.gold : KIND_INK[ping.kind];
			pen.shape(box(left, top, w, 38), { fill, sharp: true, line: 4, seed: 9, slip: 0.6 });
			if (pen.shadow) {
				bars(pen, left, top, text.lines, inside);
				return;
			}
			pen.ctx.drawImage(inkEmoji(ping.icon, 128, 6), left + 10, top + 3, 32, 32);
			pen.write(ping.app, left + 48, top + 27, { size: 24, weight: 700, ink: textOn(fill), max: w - 96 });
			for (const dot of [0, 9, 18]) {
				pen.ctx.fillStyle = textOn(fill);
				pen.ctx.fillRect(-32 + dot, top + 17, 4.5, 4.5);
			}
			const under = { x: left + 17, weight: 700 };
			writeMarked(pen, { ...under, lines: from.lines, size: from.size, y: top + 69, step: 0 }, card.matched, card.marked * 2);
			writeMarked(
				pen,
				{ ...under, weight: 500, lines: text.lines, size: text.size, y: top + 72 + step * 0.95, step },
				card.matched,
				card.marked * 2 - 0.7,
			);
			// Over the app's name, never over the joke.
			if (card.torn !== null) hesitate(pen, -58, top + 9, card.torn);
			if (card.stamp === null) return;
			if (card.flipped) turnOver(pen, card.stamp, -58, top + 9, card.stampAge);
			else drawStamp(pen, card.stamp, -58, top + 9, card.stampAge);
			drawSure(pen, card.sure, -58, top + 57, card.stampAge);
		},
		(1 - shown) * -0.5 - 0.014,
		grow * boost,
	);
}

/** What the card looks like when you are busy: something, from someone. */
function bars(pen: Pen, left: number, top: number, lines: string[], inside: number): void {
	const { ctx } = pen;
	ctx.fillStyle = INK.black;
	ctx.fillRect(left + 17, top + 52, inside * 0.55, 18);
	lines.forEach((line, row) => ctx.fillRect(left + 17, top + 84 + row * 25, Math.min(inside, line.length * 9), 14));
}

/** Comes down hard. */
function drawStamp(pen: Pen, letIn: boolean, x: number, y: number, age: number): void {
	const press = clamp(age / 0.13);
	const size = 2.3 - 1.3 * press ** 2 + (age > 0.13 ? Math.sin((age - 0.13) * 40) * Math.exp(-(age - 0.13) * 14) * 0.12 : 0);
	const ink = letIn ? INK.teal : INK.red;
	const word = letIn ? "IN" : "OUT";
	const half = letIn ? 42 : 58;
	pen.at(
		x,
		y,
		() => {
			pen.ctx.globalAlpha *= 0.35 + press * 0.65;
			pen.shape(softBox(-half, -29, half * 2, 58, 7), { fill: INK.cream, line: 0, wobble: 0.5 });
			pen.shape(softBox(-half, -29, half * 2, 58, 7), { line: 6, lineInk: ink, seed: 3 });
			pen.shape(softBox(-half + 8, -21, half * 2 - 16, 42, 4), { line: 2.4, lineInk: ink, seed: 4 });
			pen.write(word, 0, 16, { size: 47, font: FONT.title, weight: 400, ink, align: "center" });
		},
		letIn ? -0.13 : 0.15,
		size,
	);
}

/** IN? OUT? IN? The stamp comes down, thinks better of it, and goes up again. */
function hesitate(pen: Pen, x: number, y: number, t: number): void {
	const swing = Math.sin(t * 11);
	const letIn = swing > 0;
	pen.ctx.globalAlpha = 0.45 + Math.abs(swing) * 0.4;
	pen.at(x, y - 26 * (1 - Math.abs(swing)), () => drawStamp(pen, letIn, 0, 0, 9), swing * 0.12, 1.12);
	pen.ctx.globalAlpha = 1;
}

/** "Oye!" The old stamp turns over like a coin, and the new one is on its back. */
function turnOver(pen: Pen, letIn: boolean, x: number, y: number, age: number): void {
	const turn = clamp(age / 0.34);
	const width = Math.max(0.04, Math.abs(Math.cos(turn * Math.PI)));
	const lift = Math.sin(turn * Math.PI) * 40;
	pen.at(x, y - lift, () => drawStamp(pen, turn < 0.5 ? !letIn : letIn, 0, 0, turn < 1 ? 9 : age - 0.21), 0, turn < 1 ? width * 1.25 : 1, 1 + lift / 130);
}

/** How sure he is, on a little strip that slides out from under the stamp. */
function drawSure(pen: Pen, text: string, x: number, y: number, age: number): void {
	const out = clamp((age - 0.16) / 0.14);
	if (out <= 0 || !text) return;
	const w = widthOf(text, 21, 700) + 20;
	pen.at(
		Math.min(x, 16 - w / 2),
		y - 12 * (1 - out),
		() => {
			pen.shape(box(-w / 2, -14, w, 27), { fill: INK.gold, sharp: true, line: 3.5, seed: 6, slip: 0 });
			pen.write(text, 0, 7, { size: 21, weight: 700, align: "center" });
		},
		-0.03,
	);
}

/** Your rule in chalk, with the words he has spotted underlined. */
export function drawSlate(pen: Pen, rule: string, ping: Ping | null, marked: number, boost: number): void {
	const { x, y, w, h } = STREET.slate;
	pen.at(
		x + w / 2,
		y,
		() => {
			const left = -w / 2;
			pen.stroke([left + 30, 6, 0, -22, -left - 30, 6], 3.5, INK.cream, 2, true);
			pen.shape(oval0(0, -23), { fill: INK.gold, line: 3 });
			pen.shape(box(left, 0, w, h), { fill: INK.skin, sharp: true, line: 4.5, shade: INK.black, depth: 7, seed: 11 });
			pen.shape(box(left + 11, 11, w - 22, h - 22), { fill: INK.black, sharp: true, line: 3, seed: 12 });
			if (pen.shadow) return;
			// Where the last rule was wiped off.
			pen.stroke([left + 26, h - 30, left + 60, h - 34, left + 92, h - 28], 5, "#2E2824", 3);
			pen.stroke([-left - 74, 26, -left - 46, 22, -left - 24, 27], 5, "#2E2824", 5);
			const words = rule.trim();
			const block = fit(words || "Everyone is welcome", {
				width: w - 42,
				lines: words.length > 60 ? 6 : 5,
				size: 27,
				smallest: 16,
				weight: 700,
				font: FONT.chalk,
			});
			const step = block.size * 1.12;
			const top = h / 2 - (block.lines.length * step) / 2 + step * 0.74;
			writeMarked(
				pen,
				{ lines: block.lines, size: block.size, x: 0, y: top, step, weight: 700, font: FONT.chalk, ink: words ? INK.cream : INK.mint, align: "center" },
				ping ? matchedWords(rule, ping) : [],
				marked * 1.6,
			);
		},
		Math.sin(pen.boil) * 0.002,
		boost,
	);
}

const oval0 = (x: number, y: number): number[] => star(x, y, 6, 5.4, 6);

/** Somebody says something. The tail points at `toX`, `toY`. */
export function drawBubble(
	pen: Pen,
	bubble: { text: string; x: number; bottom: number; toX: number; toY: number; width: number; size: number; shown: number; lines?: number; name?: string; loud?: boolean },
): void {
	const { text, x, bottom, toX, toY, width, size, shown, name } = bubble;
	if (shown <= 0.02 || !text || pen.shadow) return;
	const block = fit(text, { width: width - 32, lines: bubble.lines ?? 2, size, smallest: 19, weight: 600 });
	const step = block.size * 1.05;
	const nameSpace = name ? 25 : 0;
	const widest = Math.max(...block.lines.map((line) => widthOf(line, block.size, 600)), name ? widthOf(name, 19, 700) : 0);
	const w = Math.max(70, widest + 34);
	const h = block.lines.length * step + 20 + nameSpace;
	// It never starts from nothing: a tiny bubble with tiny words looks like a mistake.
	const grow = 0.7 + 0.3 * pop(shown, 2.2);
	pen.at(
		toX,
		toY,
		() => {
			const left = x - toX - w / 2;
			const low = bottom - toY;
			const at = clamp(0, left + 24, left + w - 24);
			pen.shape([at - 13, low - 8, 0, 0, at + 13, low - 8], { fill: INK.cream, sharp: true, line: 4, seed: 2, wobble: 0.5 });
			if (bubble.loud) pen.shape(star(left + w / 2, low - h / 2, w * 0.66, w * 0.55, 13, 0.1, (h / w) * 1.35), { fill: INK.gold, sharp: true, seed: 8 });
			pen.shape(softBox(left, low - h, w, h, 13), { fill: INK.cream, line: 4, seed: 5, slip: 0 });
			// Hide the line where the tail joins.
			pen.shape([at - 10, low - 6, at + 10, low - 6, at + 5, low + 3, at - 6, low + 3], { fill: INK.cream, sharp: true, line: 0, wobble: 0 });
			if (name) pen.write(name, left + w / 2, low - h + 25, { size: 19, weight: 700, ink: INK.red, align: "center" });
			block.lines.forEach((line, row) =>
				pen.write(line, left + w / 2, low - h + nameSpace + 10 + step * (row + 0.77), { size: block.size, align: "center" }),
			);
		},
		0,
		grow,
	);
}

/** A small printed label: what something turned out to be. */
export function drawTag(pen: Pen, text: string, x: number, y: number, shown: number, fill: string = INK.cream, limits?: readonly [number, number], small = ""): void {
	if (shown <= 0.02 || pen.shadow) return;
	const block = fit(text, { width: 210, lines: 2, size: 21, smallest: 17, weight: 700 });
	const print = small ? fit(small, { width: 200, lines: 2, size: 17, smallest: 15, weight: 600 }) : null;
	const widest = [...block.lines.map((line) => widthOf(line, block.size, 700)), ...(print?.lines ?? []).map((line) => widthOf(line, print?.size ?? 17, 600))];
	const w = Math.max(...widest) + 24;
	const top = block.lines.length * block.size + 13;
	const h = top + (print ? print.lines.length * print.size + 6 : 0);
	const centre = limits ? clamp(x, limits[0] + w / 2 + 6, limits[1] - w / 2 - 6) : x;
	pen.at(
		centre,
		y,
		() => {
			pen.shape(box(-w / 2, -h, w, h), { fill, sharp: true, line: 3.5, seed: text.length, slip: 0.7 });
			block.lines.forEach((line, row) =>
				pen.write(line, 0, -h + 5 + block.size * (row + 0.8), { size: block.size, weight: 700, align: "center", ink: textOn(fill) }),
			);
			if (!print) return;
			pen.stroke([-w / 2 + 12, -h + top - 1, w / 2 - 12, -h + top - 2], 2.4, INK.red, 5);
			print.lines.forEach((line, row) =>
				pen.write(line, 0, -h + top + print.size * (row + 0.86), { size: print.size, weight: 600, align: "center", ink: INK.red }),
			);
		},
		-0.03,
		pop(shown, 2),
	);
}

/** A ribbon with one hint on it. */
export function drawRibbon(pen: Pen, text: string, x: number, y: number, shown: number, time: number, boost: number): void {
	if (shown <= 0.02 || pen.shadow) return;
	const size = 25;
	const w = widthOf(text, size, 700) + 38;
	const h = 38;
	pen.at(
		x,
		y + Math.sin(time * 4) * 3,
		() => {
			for (const side of [-1, 1]) {
				const edge = (side * w) / 2;
				pen.shape([edge - side * 12, -h / 2 + 8, edge + side * 24, -h / 2 + 8, edge + side * 13, 4, edge + side * 24, h / 2 + 8, edge - side * 12, h / 2 + 8], {
					fill: INK.red,
					sharp: true,
					line: 3.5,
					seed: side + 3,
					shade: INK.black,
					depth: 8,
				});
			}
			pen.shape(box(-w / 2, -h / 2, w, h), { fill: INK.red, sharp: true, line: 4, seed: 6 });
			pen.write(text, 0, 9, { size, weight: 700, ink: INK.cream, align: "center" });
		},
		-0.015,
		pop(shown, 1.6) * boost,
	);
}

/** A closed shutter with one word on it. Drawn in plain page pixels. */
export function drawPauseCard(pen: Pen, w: number, h: number, how: string): void {
	const { ctx } = pen;
	const size = clamp(Math.min(w, h) / 620, 0.62, 1.3);
	ctx.fillStyle = INK.indigo;
	ctx.fillRect(0, 0, w, h);
	pen.rays(w / 2, h / 2, Math.hypot(w, h), 20, 0.08, pen.dots(INK.mint, 9, 0.14), 90 * size);
	pen.at(
		w / 2,
		h / 2,
		() => {
			pen.shape(box(-190, -92, 380, 184), { fill: INK.cream, sharp: true, line: 6, seed: 4 });
			pen.shape(box(-178, -80, 356, 160), { sharp: true, line: 2.5, lineInk: INK.red, seed: 5 });
			pen.write("Paused", 0, 6, { size: 66, font: FONT.title, weight: 400, align: "center", ink: INK.red });
			pen.write(how, 0, 50, { size: 25, weight: 600, align: "center" });
		},
		-0.02,
		size,
	);
}
