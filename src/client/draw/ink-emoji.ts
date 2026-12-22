import { INK } from "./ink.ts";

const FAMILY = '"Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", sans-serif';
const inks = Object.values(INK).map((hex) => {
	const value = Number.parseInt(hex.slice(1), 16);
	return [value >> 16, (value >> 8) & 255, value & 255] as const;
});

/** The ink that looks closest, going by eye rather than by numbers: green counts most. */
function nearestInk(r: number, g: number, b: number): readonly [number, number, number] {
	let best = inks[0] ?? [0, 0, 0];
	let least = Number.POSITIVE_INFINITY;
	for (const ink of inks) {
		const middle = (r + ink[0]) / 2;
		const dr = r - ink[0];
		const dg = g - ink[1];
		const db = b - ink[2];
		const far = (2 + middle / 256) * dr * dr + 4 * dg * dg + (2 + (255 - middle) / 256) * db * db;
		if (far < least) {
			least = far;
			best = ink;
		}
	}
	return best;
}

const cache = new Map<string, HTMLCanvasElement>();

/**
 * Any emoji, reprinted in our few inks with a black edge, so that whatever icon
 * the AI picks still looks like it came off the same press.
 */
export function inkEmoji(emoji: string, pixels = 128, edge = 5): HTMLCanvasElement {
	const key = `${emoji} ${pixels} ${edge}`;
	const known = cache.get(key);
	if (known) return known;

	const flat = document.createElement("canvas");
	flat.width = flat.height = pixels;
	const pen = flat.getContext("2d", { willReadFrequently: true });
	const print = document.createElement("canvas");
	print.width = print.height = pixels;
	const out = print.getContext("2d");
	cache.set(key, print);
	if (!pen || !out) return print;

	pen.font = `${Math.round(pixels * 0.7)}px ${FAMILY}`;
	pen.textAlign = "center";
	pen.textBaseline = "alphabetic";
	const size = pen.measureText(emoji);
	// Centre the picture itself, because every emoji font has its own idea of a baseline.
	const x = pixels / 2 + (size.actualBoundingBoxLeft - size.actualBoundingBoxRight) / 2;
	const y = pixels / 2 + (size.actualBoundingBoxAscent - size.actualBoundingBoxDescent) / 2;
	pen.fillStyle = INK.black;
	pen.fillText(emoji, x, y);

	const image = pen.getImageData(0, 0, pixels, pixels);
	const { data } = image;
	for (let i = 0; i < data.length; i += 4) {
		const solid = (data[i + 3] ?? 0) > 110;
		data[i + 3] = solid ? 255 : 0;
		if (!solid) continue;
		const [r, g, b] = nearestInk(data[i] ?? 0, data[i + 1] ?? 0, data[i + 2] ?? 0);
		data[i] = r;
		data[i + 1] = g;
		data[i + 2] = b;
	}
	pen.putImageData(image, 0, 0);

	// The edge: a black copy, stamped all the way round.
	const black = document.createElement("canvas");
	black.width = black.height = pixels;
	const dark = black.getContext("2d");
	if (dark) {
		dark.drawImage(flat, 0, 0);
		dark.globalCompositeOperation = "source-in";
		dark.fillStyle = INK.black;
		dark.fillRect(0, 0, pixels, pixels);
		for (let i = 0; i < 16; i++) {
			const a = (i / 16) * Math.PI * 2;
			out.drawImage(black, Math.cos(a) * edge, Math.sin(a) * edge);
		}
	}
	out.drawImage(flat, 0, 0);
	return print;
}
