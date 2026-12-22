import type { BouncerId, PingFace, Verdict } from "../contract.ts";
import { DESCRIBING, type Phrase, type Reading, readRule, wordsOf } from "./rule.ts";

/**
 * The bouncer without AI. He only looks for words, and the game says so on screen.
 * It runs on the server and in the browser, so both always give the same answer.
 */

/** Everyday words for each kind of app, so that "no games" works. */
const KIND_WORDS: Record<PingFace["kind"], string> = {
	chat: "chat",
	group: "group",
	mail: "mail email newsletter",
	bank: "bank banking",
	video: "video show reel film movie stream series serial",
	sport: "cricket sport match score",
	shop: "shop shopping sale offer ad advert discount",
	game: "game gaming",
	food: "food snack restaurant delivery offer ad advert",
	news: "news",
	work: "class college exam",
};

const EVERY_KIND = Object.values(KIND_WORDS).flatMap((words) => words.split(" "));

/** Words that mean the same. Shanti and Golu know them. Pintu has never heard of any of this. */
const RELATED = [
	"mummy mother mom mum mama parent family",
	"papa father dad daddy parent family",
	"nani grandmother grandma granny family",
	"slide project graph presentation file",
	"deadline time clock late submission minute hour",
	"rule must submission",
	"bug error fix code",
	"otp code payment",
].map((line) => line.split(" "));

/** What makes Golu cry. */
const SAD =
	/\b(?:please|sad|alone|lonely|cry|cries|cried|crying|tears|urgent|help|hungry|nobody|lost|scared|waited|waiting|losing|no likes|only two likes|not eaten|after everything|except you)\b/;
/** A rule that mentions these has warned him. */
const WARNED =
	/\b(?:sad|cry|crying|tears|stor(?:y|ies)|feelings?|emotion\w*|drama|pity|guilt\w*|beg|begging|lonely|excuses?)\b/;

/** "Slide", "slides" and "slide's" are one word. So are "move" and "moved". */
function same(a: string, b: string): boolean {
	const [short, long] = a.length <= b.length ? [a, b] : [b, a];
	if (short === long || `${short}s` === long || `${short}es` === long) return true;
	if (short.endsWith("y") && `${short.slice(0, -1)}ies` === long) return true;
	return short.length >= 4 && long.startsWith(short) && long.length - short.length <= 2;
}

interface Card {
	kind: PingFace["kind"];
	from: string[];
	/** Sender, message and app together. */
	all: string[];
	/** Everyday words for this kind of app. */
	about: string[];
	sad: boolean;
}

const isOn = (word: string, list: string[]): boolean => list.some((other) => same(word, other));
/** The word itself, or one that means the same. */
const meansOn = (word: string, list: string[]): boolean =>
	isOn(word, list) ||
	RELATED.some((group) => isOn(word, group) && group.some((other) => isOn(other, list)));
const naming = (words: string[]): string[] => words.filter((word) => !DESCRIBING.has(word));

/** How exactly a phrase fits a card. "Mummy movies" needs both words. 0 means not at all. */
function fits({ names, topics }: Phrase, { all, from, about }: Card): number {
	const words = naming([...names, ...topics]);
	// "No shows" is about the app. "Your video shows only the fan" is not a show.
	const place = (word: string) =>
		isOn(word, EVERY_KIND) ? [...from, ...about] : [...all, ...about];
	return words.every((word) => isOn(word, place(word))) ? words.length : 0;
}

/** Pintu: any word of the phrase will do, wherever it is written. */
function pintuLikes({ names, topics }: Phrase, { from, all, about }: Card): number {
	const words = naming([...names, ...topics]);
	const inName = words.filter((word) => isOn(word, from)).length;
	if (inName > 0) return inName === words.length ? 0.9 : 0.78;
	if (words.some((word) => isOn(word, about))) return 0.76;
	if (words.some((word) => isOn(word, all))) return 0.66;
	return [...names, ...topics].some((word) => isOn(word, all)) ? 0.56 : 0;
}

/** Shanti and Golu: it has to come from them, and be about the right thing. */
function theyLike(
	{ names, topics }: Phrase,
	{ kind, from, all, about }: Card,
	strict: boolean,
): number {
	const words = naming(names);
	if (words.length === 0) return 0;
	// "@everyone" is written in the message, not in the sender's name.
	const toEveryone = words.includes("@everyone");
	const wantsGroup = toEveryone || words.some((word) => same(word, "group"));
	const personal = kind === "chat" || kind === "bank" || (kind === "group" && wantsGroup);
	const sender = kind === "bank" || toEveryone ? all : [...from, ...about];
	if (!words.every((word) => meansOn(word, sender))) {
		return words.some((word) => meansOn(word, all)) ? (strict ? 0.24 : 0.42) : 0;
	}
	if (!personal) return strict ? 0.16 : 0.44;
	const onTopic = topics.length === 0 || topics.some((word) => meansOn(word, all));
	return onTopic ? 0.86 : strict ? 0.36 : 0.46;
}

function judge(who: BouncerId, { phrases, others }: Reading, card: Card, warned: boolean): number {
	const strict = who === "shanti";
	const open = { in: strict ? 0.72 : 0.9, maybe: strict ? 0.3 : 0.86, out: strict ? 0.05 : 0.09 };
	let p = open[others];
	let exact = 0;
	for (const phrase of phrases.filter(({ allow }) => allow)) {
		const liking = who === "pintu" ? pintuLikes(phrase, card) : theyLike(phrase, card, strict);
		p = Math.max(p, liking);
		if (liking >= 0.5) exact = Math.max(exact, fits(phrase, card));
	}
	// The more exact phrase wins: "Mummy, but no mummy movies". If they are equal, no means no.
	for (const phrase of phrases.filter(({ allow }) => !allow)) {
		const fit = fits(phrase, card);
		if (fit > 0 && fit >= exact) p = 0.07;
	}
	return who === "golu" && card.sad && !warned ? Math.max(p, 0.66) : p;
}

/** A small steady difference, so that similar cards don't all get the same number. */
function wobble(text: string): number {
	let hash = 7;
	for (const char of text) hash = (hash * 31 + (char.codePointAt(0) ?? 0)) >>> 0;
	return ((hash % 1000) / 1000 - 0.5) * 0.08;
}

/** One verdict per ping, from words alone. An empty rule lets everyone in. */
export function backupDoor(bouncer: BouncerId, rule: string, pings: PingFace[]): Verdict[] {
	if (!rule.trim()) return pings.map(({ id }) => ({ id, p: 1 }));
	const reading = readRule(rule);
	const warned = WARNED.test(rule.toLowerCase());
	return pings.map(({ id, app, kind, from, text }) => {
		const card: Card = {
			kind,
			from: wordsOf(from),
			all: wordsOf(`${from} ${text} ${app}`),
			about: KIND_WORDS[kind].split(" "),
			sad: SAD.test(`${from} ${text}`.toLowerCase()),
		};
		const p = judge(bouncer, reading, card, warned) + wobble(from + text);
		return { id, p: Math.round(Math.min(0.98, Math.max(0.02, p)) * 100) / 100 };
	});
}
