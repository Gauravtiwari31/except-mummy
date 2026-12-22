import type { PingFace } from "../../shared/contract.ts";

const words = (list: string): Set<string> => new Set(list.split(" "));

/** Words that say what to do, rather than who or what it is about. */
const COMMON = words(
	"everyone everybody everything anyone anybody anything someone somebody nobody nothing none all any " +
		"except only from block allow let accept reject ignore stop ban keep out unless but and not never always " +
		"the who whom whose that this these those them they their him his her hers she you your yours our mine " +
		"are was were has have had does did can may must should will would with without about for into inside " +
		"when while until than then just else other others people person please",
);
const YES = words("except only allow let accept but unless permit");
const NO = words("block no not never stop ban reject ignore without dont nobody");
const EVERYONE = words("everyone everybody everything anyone anybody anything all nobody none");

export const wordsIn = (text: string): string[] => text.normalize("NFKC").match(/[\p{L}\p{M}\p{N}]+/gu) ?? [];

const sameWord = (a: string, b: string): boolean => a === b || `${a}s` === b || a === `${b}s`;

/** Rule words of three letters or more that are also on the card. */
export function matchedWords(rule: string, ping: Pick<PingFace, "app" | "from" | "text">): string[] {
	const said = wordsIn(`${ping.app} ${ping.from} ${ping.text}`).map((word) => word.toLowerCase());
	const found = new Map<string, string>();
	for (const word of wordsIn(rule)) {
		const key = word.toLowerCase();
		if ([...key].length < 3 || COMMON.has(key) || found.has(key)) continue;
		if (said.some((other) => sameWord(key, other))) found.set(key, word);
	}
	return [...found.values()];
}

/**
 * What a bouncer who only spots keywords would do. Used when the real answer
 * never comes back, so that the door keeps moving.
 */
export function guess(rule: string, ping: PingFace): number {
	const yes: string[] = [];
	const no: string[] = [];
	let blocksEveryone = false;
	let list = yes;
	for (const word of wordsIn(rule.replaceAll(/['’]/g, "")).map((each) => each.toLowerCase())) {
		if (YES.has(word)) list = yes;
		if (NO.has(word)) list = no;
		if (EVERYONE.has(word) && list === no) blocksEveryone = true;
		if ([...word].length >= 3 && !COMMON.has(word)) list.push(word);
	}
	const uses = (wanted: string[], text: string): boolean => {
		const said = wordsIn(text).map((word) => word.toLowerCase());
		return wanted.some((word) => said.some((other) => sameWord(word, other)));
	};
	const { app, from, text, kind } = ping;
	if (uses(no, `${app} ${from} ${text} ${kind}`)) return 0.1;
	if (uses(yes, `${app} ${from}`)) return 0.88;
	if (uses(yes, text)) return 0.61;
	return blocksEveryone || yes.length > 0 ? 0.12 : 0.84;
}
