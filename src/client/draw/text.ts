import { FONT } from "./ink.ts";

export interface Block {
	lines: string[];
	size: number;
}

const ruler = document.createElement("canvas").getContext("2d");
const cache = new Map<string, Block>();

export const fontOf = (size: number, weight: number, font: string): string => `${weight} ${size}px ${font}`;

export function widthOf(text: string, size: number, weight = 600, font: string = FONT.body): number {
	if (!ruler) return text.length * size * 0.45;
	ruler.font = fontOf(size, weight, font);
	return ruler.measureText(text).width;
}

const segmenter = new Intl.Segmenter();
/** Letters as people see them: a vowel sign stays with its letter, a family stays together. */
const lettersOf = (text: string): string[] => Array.from(segmenter.segment(text), ({ segment }) => segment);

/** Breaks a word that is wider than a whole line. */
function chop(word: string, fits: (text: string) => boolean): string[] {
	const parts: string[] = [];
	let part = "";
	for (const letter of lettersOf(word)) {
		if (part && !fits(part + letter)) {
			parts.push(part);
			part = "";
		}
		part += letter;
	}
	return part ? [...parts, part] : parts;
}

function wrap(text: string, width: number, size: number, weight: number, font: string): string[] {
	const fits = (line: string): boolean => widthOf(line, size, weight, font) <= width;
	const lines: string[] = [];
	let line = "";
	for (const word of text.split(/\s+/).filter(Boolean)) {
		const longer = line ? `${line} ${word}` : word;
		if (fits(longer)) {
			line = longer;
			continue;
		}
		if (line) lines.push(line);
		const parts = fits(word) ? [word] : chop(word, fits);
		lines.push(...parts.slice(0, -1));
		line = parts.at(-1) ?? "";
	}
	if (line) lines.push(line);
	return lines;
}

/**
 * Fits text into a width and a number of lines: smaller letters first, down to
 * `smallest`, then an ellipsis. It never spills over.
 */
export function fit(
	text: string,
	options: { width: number; lines: number; size: number; smallest: number; weight?: number; font?: string },
): Block {
	const { width, lines: most, smallest, weight = 600, font = FONT.body } = options;
	const key = `${text}|${width}|${most}|${options.size}|${smallest}|${weight}|${font}`;
	const known = cache.get(key);
	if (known) return known;
	let { size } = options;
	let lines = wrap(text, width, size, weight, font);
	while (lines.length > most && size > smallest) {
		size = Math.max(smallest, size - 1);
		lines = wrap(text, width, size, weight, font);
	}
	if (lines.length > most) {
		lines = lines.slice(0, most);
		const last = lettersOf(lines[most - 1] ?? "");
		while (last.length > 0 && widthOf(`${last.join("")}…`, size, weight, font) > width) last.pop();
		lines[most - 1] = `${last.join("").trimEnd()}…`;
	}
	const block = { lines, size };
	if (cache.size > 400) cache.clear();
	cache.set(key, block);
	return block;
}

/** Measured before the fonts arrived? Then measure again. */
export const forgetWidths = (): void => cache.clear();
