import {
	type BouncerId,
	countWords,
	LIMITS,
	type Ping,
	type PingFace,
	type ShiftResult,
} from "../../shared/contract.ts";
import { backupDoor, BOUNCERS } from "../../shared/content/index.ts";
import { TUNING } from "../world/tuning.ts";
import { wordsIn } from "../world/words.ts";

type Lost = Pick<ShiftResult, "rule" | "shift" | "log" | "setup">;
/** Asks the bouncer about several rules at once. Null when the AI is not there. */
type TryRules = (
	bouncer: BouncerId,
	rules: string[],
	pings: PingFace[],
) => Promise<number[][] | null>;

/** What a player would call each kind of junk. */
const KINDS: Partial<Record<Ping["kind"], string>> = {
	video: "shows",
	shop: "shops",
	game: "games",
	food: "food",
	group: "groups",
	sport: "cricket",
	mail: "newsletters",
	news: "news",
};

/** At most this many visitors are tried, so that the question stays small. */
const TRIED = 6;

const shortName = (name: string): string => name.split(",")[0].replace(/^The /, "the ");
const capital = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);
const listed = (words: string[]): string =>
	words.length < 2 ? words.join("") : `${words.slice(0, -1).join(", ")} or ${words.at(-1)}`;

/** Is every word that matters already on the slate? */
function saysAlready(rule: string, words: string[]): boolean {
	const said = wordsIn(rule).map((word) => word.toLowerCase().replace(/s$/, ""));
	return words.every((word) => said.includes(word.toLowerCase().replace(/s$/, "")));
}

/** The junk that got in and the people who were turned away, newest first and nobody twice. */
function mistakes({ log }: Lost): Ping[] {
	const wrong = [...log.missedVips, ...log.letIn.filter(({ truth }) => truth !== "vip")];
	return [...new Map(wrong.map((ping) => [ping.text, ping])).values()].reverse();
}

/** Two or three things that could be written on the slate next, none of them there yet. */
export function ideasFor(result: Lost): string[] {
	const { rule, shift, log } = result;
	const wrong = mistakes(result);
	const room = shift.wordLimit - countWords(rule);
	const ideas: string[] = [];

	for (const { id, name } of shift.vips) {
		if (!log.missedVips.some(({ vip }) => vip === id)) continue;
		const short = shortName(name);
		const [, topic] = name.split(", ");
		if (!saysAlready(rule, [short.split(" ").at(-1) ?? short]))
			ideas.push(`Always let ${short} in.`);
		// Named already, and still turned away: say what they come for.
		else if (topic && !saysAlready(rule, wordsIn(topic)))
			ideas.push(`${capital(short)} comes ${topic}.`);
	}

	const often = new Map<string, number>();
	for (const { truth, kind } of wrong) {
		const word = KINDS[kind];
		if (truth !== "vip" && word && !saysAlready(rule, [word]))
			often.set(word, (often.get(word) ?? 0) + 1);
	}
	const kinds = [...often].sort((a, b) => b[1] - a[1]).map(([word]) => word);
	if (kinds.length > 0) ideas.push(`No ${listed(kinds.slice(0, 3))}.`);

	if (wrong.some(({ truth }) => truth !== "vip")) ideas.push("Only in person, no lookalikes.");
	const names = shift.vips.map(({ name }) => shortName(name));
	const free = ideas.filter(
		(idea) => countWords(idea) <= room && rule.length + idea.length + 2 <= LIMITS.ruleChars,
	);
	const added = free.map((idea) => `${rule.trim().replace(/[.,;!]*$/, "")}. ${idea}`);
	// No room left, or a rule that names nobody: a short new rule instead.
	const fresh = [
		`Only ${names.join(" and ")} in person.`,
		`Only ${names.join(" and ")}. No ${listed([...kinds, "shows", "shops", "games"].filter((word, i, all) => all.indexOf(word) === i).slice(0, 3))}.`,
	].filter((each) => countWords(each) <= shift.wordLimit && !saysAlready(rule, wordsIn(each)));
	const nobodyNamed = !names.some((name) => saysAlready(rule, [name.split(" ").at(-1) ?? name]));
	const all = nobodyNamed ? [...fresh, ...added] : [...added, ...fresh];
	return all.filter((each) => !saysAlready(rule, wordsIn(each))).slice(0, LIMITS.otherRules + 1);
}

const isRight = (ping: Ping, p: number): boolean =>
	p >= TUNING.verdict.letIn === (ping.truth === "vip");

/** What helps most, in one sentence. Counts by keywords first, then asks the bouncer himself. */
export async function adviceFor(result: Lost, ask: TryRules): Promise<string> {
	const { rule, shift, setup, log } = result;
	const wrong = mistakes(result).slice(0, TRIED - 2);
	const start = rule.trim() === "" ? "You had no rule, so everybody got in. " : "";
	if (wrong.length === 0) {
		const looks = log.looksUp ?? 0;
		return `Your rule held. You looked up ${looks} ${looks === 1 ? "time" : "times"}. Trust him and hold on longer.`;
	}
	// People who got in as they should must still get in afterwards.
	const kept = log.letIn.filter(({ truth }) => truth === "vip").slice(-(TRIED - wrong.length));
	const visitors = [...wrong, ...kept];
	const ideas = ideasFor(result);
	const chances = ideas.length > 0 ? await ask(setup.bouncer, ideas, visitors) : null;
	const right = ideas.map((idea, i) => {
		const answers = chances?.[i] ?? backupDoor(setup.bouncer, idea, visitors).map(({ p }) => p);
		return visitors.filter((ping, m) => isRight(ping, answers[m] ?? 0)).length;
	});
	const best = right.indexOf(Math.max(...right));
	if (best >= 0 && right[best] > kept.length) {
		const idea = ideas[best];
		const trimmed = rule.trim().replace(/[.,;!]*$/, "");
		const what =
			trimmed && idea.startsWith(`${trimmed}. `)
				? `Add "${idea.slice(trimmed.length + 2)}"`
				: `Try "${idea}"`;
		const { name } = BOUNCERS[setup.bouncer];
		const tried = chances ? `${name} just tried it on` : "Going by keywords, on";
		return `${start}${what} ${tried} ${visitors.length} of tonight's visitors: ${right[best]} right, not ${kept.length}.`;
	}
	// Nothing he could read would have helped, so it is up to the player.
	const last = wrong[0];
	if (last.truth === "vip") {
		const vip = shift.vips.find(({ id }) => id === last.vip) ?? shift.vips[0];
		return `${start}${capital(shortName(vip.name))} was turned away. When you see that, shout Oye before the kick lands.`;
	}
	return `${start}"${last.from}" was really ${last.reveal}. No rule stops them all, so throw them out faster.`;
}
