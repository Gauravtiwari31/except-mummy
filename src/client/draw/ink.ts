/**
 * The printing press. Everything in the game is drawn like an old matchbox label:
 * a few flat inks, a thick wobbly black line, colours printed slightly off that
 * line, and dots for shade.
 */

export const INK = {
	black: "#1C1714",
	cream: "#F4E6C3",
	red: "#D8392B",
	gold: "#F2A81D",
	teal: "#0E6B62",
	indigo: "#20304A",
	mint: "#7FB5A8",
	skin: "#C27A44",
} as const;

/** Each ink is its own printing plate, and no plate lines up perfectly. */
const PLATE: Record<string, readonly [number, number]> = {
	[INK.red]: [3.4, 2.2],
	[INK.gold]: [-2.8, 2.8],
	[INK.teal]: [2.8, -2.4],
	[INK.mint]: [3, 2.6],
	[INK.indigo]: [-3, 2],
	[INK.skin]: [2.6, 2.6],
};
const LINED_UP = [0, 0] as const;

/** How characters look while you focus: shapes you can follow, nothing you can read. */
const SHADOW = { fill: "#1A2436", line: "#5B7F86" };

const NOISE = Float32Array.from({ length: 512 }, (_, i) => {
	const wave = Math.sin(i * 127.1 + 311.7) * 43758.5453;
	return (wave - Math.floor(wave)) * 2 - 1;
});

export interface Look {
	fill?: string;
	/** Outline width. 0 for none. */
	line?: number;
	lineInk?: string;
	/** Dots of this ink down the right-hand side. */
	shade?: string;
	/** How far in the shade reaches. */
	depth?: number;
	/** Picks the wobble, so that two shapes don't shake alike. */
	seed?: number;
	wobble?: number;
	/** Straight, hand-cut edges instead of soft curves. */
	sharp?: boolean;
	open?: boolean;
	/** 0 prints the colour exactly inside the line. */
	slip?: number;
}

export interface Words {
	size: number;
	font?: string;
	weight?: number;
	ink?: string;
	align?: CanvasTextAlign;
	base?: CanvasTextBaseline;
	/** Squeezes the text if it is wider than this. */
	max?: number;
	outline?: number;
}

export const FONT = {
	title: '"Rozha One", "Kalam", serif',
	body: '"Khand", "Nirmala UI", sans-serif',
	chalk: '"Kalam", "Nirmala UI", cursive',
} as const;

const DOT_TILE = 32;
const dotTiles = new Map<string, HTMLCanvasElement>();

/** A tile of dots set at 45 degrees, painted large so that it stays sharp. */
function dotTile(ink: string, radius: number): HTMLCanvasElement {
	const key = `${ink} ${radius}`;
	let tile = dotTiles.get(key);
	if (!tile) {
		tile = document.createElement("canvas");
		tile.width = tile.height = DOT_TILE;
		const ctx = tile.getContext("2d");
		if (ctx) {
			ctx.fillStyle = ink;
			ctx.beginPath();
			const half = DOT_TILE / 2;
			const quarter = DOT_TILE / 4;
			for (const [x, y] of [
				[quarter, quarter],
				[quarter + half, quarter + half],
			] as const) {
				ctx.moveTo(x + radius, y);
				ctx.arc(x, y, radius, 0, Math.PI * 2);
			}
			ctx.fill();
		}
		dotTiles.set(key, tile);
	}
	return tile;
}

export class Pen {
	ctx: CanvasRenderingContext2D;
	/** Changes about six times a second, which makes every line shiver. */
	boil = 0;
	/** Draws dark shapes with pale edges, and no words. */
	shadow = false;
	/** The edge of those dark shapes. Brighter for whoever is worth a look. */
	rim: string = SHADOW.line;
	/** For scenery in the dark: only the lines, no dots, rays or pictures. */
	outline = false;
	private patterns = new Map<string, CanvasPattern | null>();

	constructor(ctx: CanvasRenderingContext2D) {
		this.ctx = ctx;
	}

	/** Runs `draw` somewhere else, then puts everything back. */
	at(x: number, y: number, draw: () => void, angle = 0, scaleX = 1, scaleY = scaleX): void {
		const { ctx } = this;
		ctx.save();
		ctx.translate(x, y);
		if (angle) ctx.rotate(angle);
		if (scaleX !== 1 || scaleY !== 1) ctx.scale(scaleX, scaleY);
		draw();
		ctx.restore();
	}

	/** A repeatable number from -1 to 1 that changes with the boil. */
	noise(seed: number, index: number): number {
		return NOISE[(seed * 37 + index * 7 + this.boil * 97) & 511] ?? 0;
	}

	/** Dots of an ink. `size` is the distance between them, `weight` 0 to 1 how fat they are. */
	dots(ink: string, size = 7, weight = 0.5): CanvasPattern | string {
		if (this.outline) return "transparent";
		const key = `${ink} ${size} ${weight}`;
		let pattern = this.patterns.get(key);
		if (pattern === undefined) {
			pattern = this.ctx.createPattern(dotTile(ink, Math.round(3 + weight * 9)), "repeat");
			pattern?.setTransform(new DOMMatrix().scale(size / (DOT_TILE / 1.414)));
			this.patterns.set(key, pattern);
		}
		return pattern ?? "transparent";
	}

	/** One printed shape: flat colour, a little off, then the black line on top. */
	shape(points: readonly number[], look: Look): void {
		const { ctx } = this;
		const { line = 4, seed = 1, wobble = 1, sharp = false, open = false, slip = 1 } = look;
		if (look.fill) {
			const [dx, dy] = this.shadow || line === 0 ? LINED_UP : (PLATE[look.fill] ?? LINED_UP);
			this.trace(points, sharp, false, seed, wobble, dx * slip, dy * slip);
			ctx.fillStyle = this.shadow ? SHADOW.fill : look.fill;
			ctx.fill();
			if (look.shade && !this.shadow) this.shadeSide(points, look.shade, look.depth ?? 12, sharp, seed, wobble);
		}
		if (line > 0) {
			this.trace(points, sharp, open, seed, wobble, 0, 0);
			ctx.lineWidth = this.shadow ? Math.min(line, 3.4) : line;
			ctx.lineJoin = "round";
			ctx.lineCap = "round";
			ctx.strokeStyle = this.shadow ? this.rim : (look.lineInk ?? INK.black);
			ctx.stroke();
		}
	}

	/** Dots on the part of the shape that its own copy, moved up and left, doesn't cover. */
	private shadeSide(points: readonly number[], ink: string, depth: number, sharp: boolean, seed: number, wobble: number): void {
		const { ctx } = this;
		ctx.save();
		this.trace(points, sharp, false, seed, wobble, 0, 0);
		ctx.clip();
		this.trace(points, sharp, false, seed, wobble, -depth, -depth * 0.55);
		ctx.rect(-3000, -3000, 6000, 6000);
		ctx.fillStyle = this.dots(ink, 6.5, 0.45);
		ctx.fill("evenodd");
		ctx.restore();
	}

	/** Lays down a path through the points. Soft shapes use them as handles, sharp ones as corners. */
	private trace(points: readonly number[], sharp: boolean, open: boolean, seed: number, wobble: number, dx: number, dy: number): void {
		const { ctx } = this;
		const count = points.length >> 1;
		ctx.beginPath();
		if (count < 2) return;
		const x = (i: number): number => (points[(i % count) * 2] ?? 0) + dx + this.noise(seed, (i % count) * 2) * wobble;
		const y = (i: number): number => (points[(i % count) * 2 + 1] ?? 0) + dy + this.noise(seed, (i % count) * 2 + 1) * wobble;
		if (sharp) {
			ctx.moveTo(x(0), y(0));
			const last = open ? count - 1 : count;
			for (let i = 0; i < last; i++) this.edge(x(i), y(i), x(i + 1), y(i + 1), seed + i * 5, wobble);
			if (!open) ctx.closePath();
			return;
		}
		if (open) {
			ctx.moveTo(x(0), y(0));
			for (let i = 1; i < count - 1; i++) {
				const end = i === count - 2;
				const toX = end ? x(i + 1) : (x(i) + x(i + 1)) / 2;
				const toY = end ? y(i + 1) : (y(i) + y(i + 1)) / 2;
				ctx.quadraticCurveTo(x(i), y(i), toX, toY);
			}
			if (count === 2) ctx.lineTo(x(1), y(1));
			return;
		}
		ctx.moveTo((x(0) + x(1)) / 2, (y(0) + y(1)) / 2);
		for (let i = 1; i <= count; i++) {
			ctx.quadraticCurveTo(x(i), y(i), (x(i) + x(i + 1)) / 2, (y(i) + y(i + 1)) / 2);
		}
		ctx.closePath();
	}

	/** A long straight line gets a few kinks, as if cut by hand. */
	private edge(x0: number, y0: number, x1: number, y1: number, seed: number, wobble: number): void {
		const length = Math.hypot(x1 - x0, y1 - y0);
		const pieces = Math.min(7, Math.floor(length / 34));
		for (let i = 1; i < pieces; i++) {
			const along = i / pieces;
			const push = this.noise(seed, i * 11) * wobble * 0.7;
			this.ctx.lineTo(
				x0 + (x1 - x0) * along - ((y1 - y0) / length) * push,
				y0 + (y1 - y0) * along + ((x1 - x0) / length) * push,
			);
		}
		this.ctx.lineTo(x1, y1);
	}

	/** An arm, a leg or a pole: a thick line with a black edge. */
	limb(points: readonly number[], width: number, fill: string, line = 4, seed = 3): void {
		const { ctx } = this;
		ctx.lineJoin = "round";
		ctx.lineCap = "round";
		this.trace(points, false, true, seed, 0.7, 0, 0);
		ctx.lineWidth = width + line * 2;
		ctx.strokeStyle = this.shadow ? this.rim : INK.black;
		ctx.stroke();
		if (width <= 0) return;
		const [dx, dy] = this.shadow ? LINED_UP : (PLATE[fill] ?? LINED_UP);
		this.trace(points, false, true, seed, 0.7, dx * 0.35, dy * 0.35);
		ctx.lineWidth = this.shadow ? width + line * 2 - 5 : width;
		ctx.strokeStyle = this.shadow ? SHADOW.fill : fill;
		ctx.stroke();
	}

	/** A plain black line. */
	stroke(points: readonly number[], width = 3.5, ink: string = INK.black, seed = 5, sharp = false): void {
		const { ctx } = this;
		this.trace(points, sharp, true, seed, 0.8, 0, 0);
		ctx.lineJoin = "round";
		ctx.lineCap = "round";
		ctx.lineWidth = width;
		ctx.strokeStyle = this.shadow ? this.rim : ink;
		ctx.stroke();
	}

	/** Rays behind something important. */
	rays(x: number, y: number, radius: number, count: number, angle: number, fill: string | CanvasPattern, inner = 0): void {
		if (this.outline) return;
		const { ctx } = this;
		const half = (Math.PI / count) * 0.5;
		ctx.beginPath();
		for (let i = 0; i < count; i++) {
			const a = angle + (i / count) * Math.PI * 2;
			ctx.moveTo(x + Math.cos(a) * inner, y + Math.sin(a) * inner);
			ctx.lineTo(x + Math.cos(a - half) * radius, y + Math.sin(a - half) * radius);
			ctx.lineTo(x + Math.cos(a + half) * radius, y + Math.sin(a + half) * radius);
			ctx.closePath();
		}
		ctx.fillStyle = fill;
		ctx.fill();
	}

	/** A flat area without an edge. */
	area(fill: string | CanvasPattern, x: number, y: number, w: number, h: number): void {
		this.ctx.fillStyle = this.outline && fill !== "transparent" ? SHADOW.fill : fill;
		this.ctx.fillRect(x, y, w, h);
	}

	write(text: string, x: number, y: number, words: Words): void {
		if (this.shadow || !text) return;
		const { ctx } = this;
		const { size, font = FONT.body, weight = 600, ink = INK.black, align = "left", base = "alphabetic", max, outline } = words;
		ctx.font = `${weight} ${size}px ${font}`;
		ctx.textAlign = align;
		ctx.textBaseline = base;
		if (outline) {
			ctx.lineJoin = "round";
			ctx.lineWidth = outline;
			ctx.strokeStyle = INK.black;
			ctx.strokeText(text, x, y, max);
		}
		ctx.fillStyle = ink;
		ctx.fillText(text, x, y, max);
	}
}

/* ---------- Points for common shapes ---------- */

export function oval(cx: number, cy: number, rx: number, ry: number, angle = 0, count = 12): number[] {
	// Soft shapes pass between their handles, so push the handles out a little.
	const out = 1 / Math.cos(Math.PI / count) ** 2;
	const cos = Math.cos(angle);
	const sin = Math.sin(angle);
	const points: number[] = [];
	for (let i = 0; i < count; i++) {
		const a = (i / count) * Math.PI * 2;
		const x = Math.cos(a) * rx * out;
		const y = Math.sin(a) * ry * out;
		points.push(cx + x * cos - y * sin, cy + x * sin + y * cos);
	}
	return points;
}

export const box = (x: number, y: number, w: number, h: number): number[] => [x, y, x + w, y, x + w, y + h, x, y + h];

/** A box with soft corners. Draw it without `sharp`. */
export function softBox(x: number, y: number, w: number, h: number, corner: number): number[] {
	const c = Math.min(corner * 2, w / 2, h / 2);
	return [
		...[x, y + h - c, x, y + c, x, y, x + c, y],
		...[x + w - c, y, x + w, y, x + w, y + c],
		...[x + w, y + h - c, x + w, y + h, x + w - c, y + h],
		...[x + c, y + h, x, y + h],
	];
}

export function star(cx: number, cy: number, outer: number, inner: number, points: number, angle = 0, squash = 1): number[] {
	const list: number[] = [];
	for (let i = 0; i < points * 2; i++) {
		const a = angle + (i / (points * 2)) * Math.PI * 2;
		// Every other spike a bit shorter, so that it looks cut out by hand.
		const reach = i % 2 ? inner : outer * (i % 4 ? 0.86 : 1);
		list.push(cx + Math.cos(a) * reach, cy + Math.sin(a) * reach * squash);
	}
	return list;
}

/** Where the elbow or knee goes, for two bones of the given lengths. */
export function bend(ax: number, ay: number, bx: number, by: number, upper: number, lower: number, side: 1 | -1): [number, number] {
	const dx = bx - ax;
	const dy = by - ay;
	const distance = Math.min(Math.max(Math.hypot(dx, dy), 0.01), (upper + lower) * 0.999);
	const along = (upper * upper - lower * lower + distance * distance) / (2 * distance);
	const out = Math.sqrt(Math.max(0, upper * upper - along * along)) * side;
	const ux = dx / Math.hypot(dx, dy || 0.01);
	const uy = dy / Math.hypot(dx || 0.01, dy || 0.01);
	return [ax + ux * along - uy * out, ay + uy * along + ux * out];
}

/* ---------- Timing curves ---------- */

export const clamp = (value: number, low = 0, high = 1): number => Math.min(high, Math.max(low, value));
export const mix = (from: number, to: number, amount: number): number => from + (to - from) * amount;
export const easeOut = (t: number): number => 1 - (1 - clamp(t)) ** 3;
export const easeIn = (t: number): number => clamp(t) ** 3;
export const easeInOut = (t: number): number => {
	const c = clamp(t);
	return c * c * (3 - 2 * c);
};
/** Shoots past the end and comes back, for things that pop. */
export const pop = (t: number, extra = 1.9): number => {
	const c = clamp(t) - 1;
	return 1 + (extra + 1) * c ** 3 + extra * c ** 2;
};
/** A wobble that dies out. */
export const ring = (t: number, speed = 22, fade = 5): number => Math.sin(t * speed) * Math.exp(-t * fade);
