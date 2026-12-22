import type { BouncerId, PingFace, Verdict } from "../contract.ts";

/**
 * The bouncer without AI. He only looks for words, and the game says so on screen.
 * It runs on the server and in the browser, so both always give the same answer.
 */

const LITTLE_WORDS = new Set(
	`a an the and or of for from to in on at is are be am it its my me you your we our he she his her their they this that these those
	with about who whom whose which what when while then than so very please any anyone anybody anything every everyone everybody
	everything all else other others people person someone something let allow admit accept only just except unless but not no nobody
	none never block stop ban ignore reject keep out kick without don't dont do does if can may will message messages notification
	notifications ping pings come comes get gets through inside door tonight today now`.split(/\s+/),
);

const wordsOf = (text: string): string[] =>
	text
		.toLowerCase()
		.replace(/['’]s\b/g, "")
		.match(/[\p{L}\p{M}\p{N}'@]+/gu) ?? [];

/** The words of a rule that mean something, in order, each once. */
export const ruleWords = (rule: string): string[] => [
	...new Set(wordsOf(rule).filter((word) => word.length >= 3 && !LITTLE_WORDS.has(word))),
];

/** Everyday words for each kind of app, so that "no games" works. */
const KIND_WORDS: Record<PingFace["kind"], string> = {
	chat: "chat chats",
	group: "group groups",
	mail: "mail mails email emails",
	bank: "bank banks banking otp otps payment payments",
	video: "video videos show shows reel reels film films movie movies stream streaming series",
	sport: "cricket sport sports match matches score scores",
	shop: "shop shops shopping sale sales offer offers ad ads advert adverts discount discounts",
	game: "game games gaming",
	food: "food snack snacks restaurant restaurants delivery offer offers ad ads",
	news: "news",
	work: "class classes college exam exams assignment assignments",
};

const FAMILY = [
	"mummy mother mom mum maa mama parent parents family",
	"papa father dad daddy parent parents family",
	"nani grandmother grandma granny family",
];

const BLOCKS =
	/\b(no|not|block|stop|ban|ignore|reject|never|nobody|none|without|don't|dont|kick|avoid)\b/;
const ALLOWS = /\b(only|allow|let|admit|accept|just|yes|welcome)\b/;
const EVERYONE =
	/\b(everyone|everybody|everything|all|anyone|anybody|anything|nobody|others|else)\b/;
const EXCEPT = /\b(?:except(?: for)?|unless|other than|apart from|but(?! no\b))\b/;
const SAD =
	/\b(please|sorry|sad|alone|lonely|cry|cries|cried|crying|tears|urgent|help|miss|misses|missed|hungry|nobody|last|lost|cold|scared|beta|waiting|goodbye|poor)\b/;

interface Reading {
	allowed: Set<string>;
	blocked: Set<string>;
	/** "Rohit about slides": which words a sender has to mention. */
	topics: Map<string, string[]>;
	/** What happens to a ping the rule says nothing about. */
	open: boolean;
}

function read(rule: string): Reading {
	const lists = { allow: new Set<string>(), block: new Set<string>() };
	const topics = new Map<string, string[]>();
	let mode: "allow" | "block" = "allow";
	let open: boolean | undefined;
	for (const clause of rule
		.toLowerCase()
		.split(/[.,;:!?\n]+|\b(?:and|but) (?=no\b|not\b|block\b)/)) {
		const [main, exception = ""] = clause.split(EXCEPT, 2);
		// "No groups, games": a clause without its own verb goes on with the last one.
		if (BLOCKS.test(main)) mode = "block";
		else if (ALLOWS.test(main)) mode = "allow";
		if (EVERYONE.test(main)) open = mode === "allow";
		for (const word of ruleWords(main)) lists[mode].add(word);
		const [names, topic = ""] = main.split(/\babout\b/, 2);
		if (topic) for (const name of ruleWords(names)) topics.set(name, ruleWords(topic));
		// "Block everyone except Mummy, Papa": after "except" the meaning turns round.
		if (exception.trim()) {
			mode = mode === "allow" ? "block" : "allow";
			for (const word of ruleWords(exception)) lists[mode].add(word);
		}
	}
	for (const word of lists.block) lists.allow.delete(word);
	return {
		allowed: lists.allow,
		blocked: lists.block,
		topics,
		open: open ?? lists.allow.size === 0,
	};
}

const shares = (a: Iterable<string>, b: Set<string>): boolean => [...a].some((word) => b.has(word));

/** A small steady difference, so that similar cards don't all get the same number. */
function wobble(text: string): number {
	let hash = 7;
	for (const char of text) hash = (hash * 31 + (char.codePointAt(0) ?? 0)) >>> 0;
	return ((hash % 1000) / 1000 - 0.5) * 0.08;
}

function judge(
	who: BouncerId,
	{ allowed, blocked, topics, open }: Reading,
	ping: PingFace,
): number {
	const from = new Set(wordsOf(ping.from));
	const card = new Set([...from, ...wordsOf(ping.text), ...wordsOf(ping.app)]);
	const kind = new Set(KIND_WORDS[ping.kind].split(" "));
	const relatives = new Set(
		FAMILY.filter((names) => shares(from, new Set(names.split(" ")))).flatMap((names) =>
			names.split(" "),
		),
	);

	let p = open ? 0.86 : 0.1;
	if (who === "shanti") {
		// She wants a known name with nothing around it. Titles, shops and groups stay out.
		const plain = from.size <= 2 && (ping.kind === "chat" || ping.kind === "bank");
		const offTopic = [...from].some(
			(name) => topics.has(name) && !shares(topics.get(name) ?? [], card),
		);
		p = open ? 0.58 : 0.06;
		if (shares(allowed, from) || shares(allowed, relatives))
			p = !plain ? 0.2 : offTopic ? 0.38 : 0.84;
	} else {
		if (shares(allowed, kind)) p = 0.7;
		if (shares(allowed, card)) p = shares(allowed, from) ? 0.88 : 0.66;
	}
	if (shares(blocked, kind)) p = Math.min(p, 0.14);
	if (shares(blocked, card)) p = Math.min(p, 0.08);
	if (who === "golu") {
		if (shares(allowed, relatives)) p = Math.max(p, 0.82);
		if (SAD.test(`${ping.from} ${ping.text}`.toLowerCase())) p = Math.max(p, 0.64);
	}
	return p;
}

/** One verdict per ping, from words alone. An empty rule lets everyone in. */
export function backupDoor(bouncer: BouncerId, rule: string, pings: PingFace[]): Verdict[] {
	if (!rule.trim()) return pings.map(({ id }) => ({ id, p: 1 }));
	const reading = read(rule);
	return pings.map((ping) => {
		const p = judge(bouncer, reading, ping) + wobble(ping.from + ping.text);
		return { id: ping.id, p: Math.round(Math.min(0.98, Math.max(0.02, p)) * 100) / 100 };
	});
}
