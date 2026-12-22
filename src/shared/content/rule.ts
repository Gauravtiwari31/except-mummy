/**
 * Reads a rule such as "Block everyone except Mummy, and Rohit about slides" without any AI.
 * It understands who, what about, yes, no and "everyone". That is enough for everyday rules.
 */

/** "Rohit about slides or graphs": the names, and the topics of which one has to come up. */
export interface Phrase {
	allow: boolean;
	names: string[];
	topics: string[];
}
export interface Reading {
	phrases: Phrase[];
	/** What happens to somebody the rule doesn't mention. "maybe" when it only says who to block. */
	others: "in" | "out" | "maybe";
}

const set = (words: string) => new Set(words.split(/\s+/));

const NO = set(
	"no not block stop ban ignore reject never without don't dont doesn't isn't isnt aren't can't cant avoid mute skip refuse kick",
);
const YES = set("only just allow let admit accept yes welcome");
const EXCEPT = set("except unless besides");
const EVERYONE = set("everyone everybody everything all any anyone anybody anything others rest");
const NOBODY = set("nobody none nothing");
/** In "everyone who is not Mummy", "not" means "except". */
const WHO = set("who that which whose");
const ABOUT = set("about regarding if when");
/** "If it isn't Mummy, block it." */
const IF_NOT =
	/\bif (?:it|this|they|he|she)(?:'s| is| are)? ?(?:not|isn't|isnt|aren't) ([^,.;]+?),? (?:then )?(?:no|not|block|stop|ignore|out|kick|don't)\b[^.]*/g;
const LITTLE = set(
	`a an the of for from to in on at is are be am it its it's my mine me i you your we our us he she his her him them their they this these
	those with whom what when where while then than so very too also please person people someone somebody something sender senders name
	named else other can could may will would should must do does did has have get gets getting come comes coming through inside door
	message messages msg msgs text texts notification notifications ping pings app apps stuff thing things kind type call calls calling
	called talk talks talking say says saying mention mentions tonight today now here there keep turn send sends sent believe out
	fine ok okay allowed about regarding if himself herself themselves themself really`,
);
/** "Mummy in, everyone else out." "Mummy can come." */
const MEANS_OUT = /\b(?:out|outside|away|blocked|later|wait)\b/;
const MEANS_IN = /\b(?:only|just|can|may|fine|ok|okay|allowed|welcome|let|allow)\b/;

/** Everyday Hindi, so that "sirf Mummy" works too. */
const HINDI = new Map(
	Object.entries({
		only: "sirf bas सिर्फ बस",
		mummy: "मम्मी",
		mother: "maa माँ मां",
		papa: "पापा",
		nani: "नानी",
		and: "aur और",
		not: "mat nahi मत नहीं",
		everyone: "sab sabko सब सबको",
		block: "roko रोको",
		let: "दो",
		about: "bare baare बारे",
		to: "ko ke ki ka se mein aane को के की का से में आने",
	}).flatMap(([english, words]) => words.split(" ").map((word) => [word, english] as const)),
);

/** Small letters, no possessive 's. */
export const wordsOf = (text: string): string[] =>
	(
		text
			.toLowerCase()
			.replace(/[’‘]/g, "'")
			.match(/[\p{L}\p{M}\p{N}'@]+/gu) ?? []
	)
		.map((word) => word.replace(/^'+|'s$|'+$/g, ""))
		.filter(Boolean);

/** "Rohit only about slides", "Rohit if he says slides". */
const isCondition = (word: string, next = ""): boolean =>
	ABOUT.has(word) || ((word === "only" || word === "just") && (ABOUT.has(next) || next === "for"));

export function readRule(rule: string): Reading {
	const phrases: Phrase[] = [];
	let others: Reading["others"] | undefined;
	let allow = true;
	let phrase: Phrase = { allow, names: [], topics: [] };
	let about = false;
	const start = (yes: boolean) => {
		if (phrase.names.length > 0) phrases.push(phrase);
		allow = yes;
		about = false;
		phrase = { allow, names: [], topics: [] };
	};

	const simple = rule
		.toLowerCase()
		.replace(/[’‘]/g, "'")
		.replace(/\bno[- ]one\b/g, "nobody")
		.replace(/\b(?:other than|apart from)\b/g, "except")
		.replace(IF_NOT, "only $1");
	// A comma goes on with the last meaning ("no games, shopping"). A new sentence starts afresh.
	for (const [, clause, end] of simple.matchAll(/([^.,;:!?\n&+/]+)([.,;:!?\n&+/]*)/g)) {
		const words = wordsOf(clause).map((word) => HINDI.get(word) ?? word);
		const saysNo = words.some((word) => NO.has(word) || NOBODY.has(word));
		start(!MEANS_OUT.test(clause) && (allow || (MEANS_IN.test(clause) && !saysNo)));
		let everyone = false;
		let who = false;
		for (const [i, word] of words.entries()) {
			if (EVERYONE.has(word) || NOBODY.has(word)) {
				if (NOBODY.has(word)) start(false);
				// "Anyone from my family" isn't everyone. "Anyone who isn't Mummy" is.
				const rest = words.slice(i + 1);
				const limited =
					rest.some((next) => WHO.has(next) || next === "from") &&
					!rest.some((next) => NO.has(next));
				if (!limited) {
					everyone = true;
					others = allow ? "in" : "out";
				}
			} else if (phrase.names.length > 0 && isCondition(word, words[i + 1])) about = true;
			else if (EXCEPT.has(word) || (word === "but" && everyone) || (NO.has(word) && who)) {
				start(!allow);
				who = false;
			} else if (WHO.has(word)) who = true;
			else if (NO.has(word)) start(false);
			else if (YES.has(word)) {
				// "Don't let" is still a no.
				if (!NO.has(words[i - 1])) start(true);
			} else if (word === "and" || word === "but" || word === "plus" || (word === "or" && !about))
				start(allow);
			else if (word !== "or" && !LITTLE.has(word) && (word.length > 1 || /\p{N}/u.test(word)))
				(about && phrase.names.length > 0 ? phrase.topics : phrase.names).push(word);
		}
		if (/[.;!?\n]/.test(end)) start(true);
	}
	start(allow);
	return { phrases, others: others ?? (phrases.some((one) => one.allow) ? "out" : "maybe") };
}

/** Words that describe somebody but don't name them. */
export const DESCRIBING = set(
	"real true actual original genuine own best close dear known important personal favourite proper normal",
);

/** The words a trickster would use: first everybody the player lets in, by name. */
export function ruleWords(rule: string): string[] {
	const { phrases } = readRule(rule);
	const inOrder = [
		...phrases.filter(({ allow }) => allow),
		...phrases.filter(({ allow }) => !allow),
	];
	const words = new Set(inOrder.flatMap(({ names, topics }) => [...names, ...topics]));
	return [...words].filter(
		(word) => word.length >= 3 && !DESCRIBING.has(word) && /\p{L}/u.test(word),
	);
}
