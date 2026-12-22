import { inkEmoji } from "../draw/ink-emoji.ts";
import { box, INK, Pen, star } from "../draw/ink.ts";
import { h } from "./dom.ts";

/**
 * Prints panels and buttons with the same press that draws the game. The text on top stays
 * ordinary text on the page, so it can be read aloud, zoomed and selected.
 */

/** Draws one panel. (0, 0) is its top left corner. */
export type Print = (pen: Pen, width: number, height: number) => void;

/** Room around a panel for ink that misses the line. */
const BLEED = 16;
const prints = new WeakMap<Element, { canvas: HTMLCanvasElement; draw: Print }>();

const watcher = new ResizeObserver((entries) => {
	for (const { target } of entries) {
		if (target.isConnected) reprint(target as HTMLElement);
		else watcher.unobserve(target);
	}
});

/** Puts a printed panel behind an element and keeps it the right size. */
export function print<E extends HTMLElement>(element: E, draw: Print): E {
	const known = prints.get(element);
	const canvas = known?.canvas ?? h("canvas", { class: "print", "aria-hidden": "true" });
	prints.set(element, { canvas, draw });
	if (known) reprint(element);
	else {
		element.classList.add("printed");
		element.prepend(canvas);
		watcher.observe(element);
	}
	return element;
}

export function reprint(element: HTMLElement): void {
	const print = prints.get(element);
	const width = element.offsetWidth;
	const height = element.offsetHeight;
	if (!print || width === 0) return;
	const { canvas, draw } = print;
	const pen = penOn(canvas, width + BLEED * 2, height + BLEED * 2);
	pen?.at(BLEED, BLEED, () => draw(pen, width, height));
}

/** A clean pen on a canvas of this size in page pixels. */
export function penOn(canvas: HTMLCanvasElement, width: number, height: number): Pen | null {
	const ctx = canvas.getContext("2d");
	if (!ctx) return null;
	const sharp = Math.min(2, devicePixelRatio || 1);
	const w = Math.round(width * sharp);
	const t = Math.round(height * sharp);
	if (canvas.width !== w || canvas.height !== t) {
		canvas.width = w;
		canvas.height = t;
	}
	ctx.setTransform(sharp, 0, 0, sharp, 0, 0);
	ctx.clearRect(0, 0, width, height);
	return new Pen(ctx);
}

const seedOf = (width: number, height: number): number => Math.round(width * 3 + height) % 60;

/** A sheet of paper, with a second colour that missed the line. */
export const paper =
	(ink: string = INK.cream, under: string = INK.gold, dots: string = INK.mint): Print =>
	(pen, w, t) => {
		const seed = seedOf(w, t);
		pen.shape(box(7, 7, w - 2, t - 2), { fill: under, line: 0, sharp: true, seed });
		pen.shape(box(0, 0, w, t), {
			fill: ink,
			line: 5,
			sharp: true,
			seed,
			shade: dots,
			depth: 13,
			slip: 0,
		});
	};

/** A solid block of ink: buttons, labels, banners. */
export const block =
	(ink: string = INK.red, line = 4.5, dots: string = INK.black): Print =>
	(pen, w, t) =>
		pen.shape(box(0, 0, w, t), {
			fill: ink,
			line,
			sharp: true,
			seed: seedOf(w, t),
			shade: dots,
			depth: Math.min(9, t * 0.18),
			slip: 1.2,
			wobble: 1.2,
		});

/** The one button that moves the player on. */
export const mainButton = block(INK.gold, 5, INK.red);

/** A strip of paper torn off a pad. */
export const strip =
	(ink: string = INK.cream): Print =>
	(pen, w, t) =>
		pen.shape(box(0, 0, w, t), {
			fill: ink,
			line: 3,
			sharp: true,
			seed: seedOf(w, t),
			slip: 0.8,
			wobble: 1.3,
		});

/** The slate that hangs beside the door in the game. */
export const chalkboard: Print = (pen, w, t) => {
	const edge = Math.min(17, w * 0.045);
	pen.shape(box(0, 0, w, t), {
		fill: INK.skin,
		line: 5,
		sharp: true,
		shade: INK.black,
		depth: 8,
		seed: 11,
	});
	pen.shape(box(edge, edge, w - edge * 2, t - edge * 2), {
		fill: INK.black,
		line: 3,
		sharp: true,
		seed: 12,
	});
	// Where the last rule was wiped off.
	const smear = "#2E2824";
	pen.stroke(
		[edge + 24, t - edge - 26, edge + 80, t - edge - 33, edge + 150, t - edge - 24],
		8,
		smear,
		3,
	);
	pen.stroke(
		[w - edge - 130, edge + 26, w - edge - 78, edge + 19, w - edge - 30, edge + 27],
		8,
		smear,
		5,
	);
	pen.stroke([w * 0.3, edge + 18, w * 0.42, edge + 14], 6, smear, 8);
};

export const starburst =
	(ink: string, points = 14): Print =>
	(pen, w, t) =>
		pen.shape(star(w / 2, t / 2, w * 0.62, w * 0.49, points, 0.1, t / w), {
			fill: ink,
			line: 4,
			sharp: true,
			seed: points,
		});

/** An emoji reprinted in our inks. */
export function icon(emoji: string, size: number): HTMLCanvasElement {
	const canvas = h("canvas", {
		class: "icon",
		"aria-hidden": "true",
		width: size * 2,
		height: size * 2,
	});
	canvas.style.width = canvas.style.height = `${size}px`;
	canvas.getContext("2d")?.drawImage(inkEmoji(emoji, 128, 6), 0, 0, size * 2, size * 2);
	return canvas;
}

/** A small stage for a character. `draw` gets a pen standing at (0, 0) in the middle of the floor. */
export function portrait(
	label: string,
	width: number,
	height: number,
	draw: (pen: Pen, time: number) => void,
	className = "portrait",
): HTMLCanvasElement {
	const canvas = h("canvas", { class: className, role: "img", "aria-label": label });
	canvas.style.aspectRatio = `${width} / ${height}`;
	animate(canvas, (time, boil) => {
		const shown = canvas.clientWidth;
		if (shown === 0) return;
		const scale = shown / width;
		const pen = penOn(canvas, shown, height * scale);
		if (!pen) return;
		pen.boil = boil;
		pen.at(shown / 2, (height - 14) * scale, () => draw(pen, time), 0, scale);
	});
	return canvas;
}

/** Calls `draw` about thirty times a second for as long as the element is on the page. */
export function animate(element: Element, draw: (time: number, boil: number) => void): void {
	const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
	const started = performance.now();
	let last = -100;
	let seen = false;
	const frame = (now: number): void => {
		if (element.isConnected) seen = true;
		else if (seen) return;
		if (seen && now - last > 30) {
			last = now;
			const time = still ? 0.6 : (now - started) / 1000;
			draw(time, still ? 0 : Math.floor(time * 6) % 3);
		}
		// Without motion one drawing now and then is enough to follow a resize.
		if (still) setTimeout(() => requestAnimationFrame(frame), 400);
		else requestAnimationFrame(frame);
	};
	requestAnimationFrame(frame);
}
