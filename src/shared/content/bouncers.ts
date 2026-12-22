import type { BouncerId, Moment } from "../contract.ts";

export interface Bouncer {
	id: BouncerId;
	name: string;
	/** For the briefing: who this is. */
	about: string;
	/** For the briefing: how he goes wrong. */
	weakness: string;
	/** Sent to the AI as the bouncer's character. */
	character: string;
	/** Shown when no AI could answer. */
	asleep: string;
}

export const BOUNCERS: Record<BouncerId, Bouncer> = {
	pintu: {
		id: "pintu",
		name: "Pintu",
		about: "Thin. Loyal. Reads one word at a time.",
		weakness: "Does exactly what you wrote. Never what you meant.",
		character:
			"Pintu, a proud and loyal doorman. He is loyal but painfully literal. He goes only by the exact words of the rule and never asks what the owner meant. If a word the rule allows appears anywhere in the sender's name or the message, he thinks it matches and lets it in, even when it is obviously something else.",
		asleep: "The AI is asleep. Pintu is reading keywords.",
	},
	shanti: {
		id: "shanti",
		name: "Shanti Tai",
		about: "Small. Steel torch. Never once surprised.",
		weakness: "Trusts nobody. Name people clearly or they stay out.",
		character:
			"Shanti Tai, a small, stern night guard with a steel torch. She trusts nobody. Somebody the rule lets in by name walks straight past her, whatever they want. Everybody else stays out: shows, shops, clubs, pages and anybody whose name only looks or sounds like it.",
		asleep: "The AI is asleep. Shanti Tai is checking names.",
	},
	golu: {
		id: "golu",
		name: "Golu",
		about: "Enormous. Cries at adverts.",
		weakness: "Any sad story works on him. Warn him in the rule.",
		character:
			"Golu, an enormous, gentle doorman who cries easily. He has a soft heart. If a message sounds sad, urgent, polite or lonely, he lets it in even if the rule says no.",
		asleep: "The AI is asleep. Golu is going by his feelings.",
	},
};

export const BOUNCER_IDS = Object.keys(BOUNCERS) as BouncerId[];

interface Lines {
	/** Let in, and {word} from the rule is on the card. */
	matched: string[];
	in: string[];
	out: string[];
	unsureIn: string[];
	unsureOut: string[];
	/** The player shouted "Oye!" and overruled him. */
	flippedIn: string[];
	flippedOut: string[];
	vipIn: string[];
	vipOut: string[];
}

/** Every line is seven words or fewer: it has to be read in one second. */
export const LINES: Record<BouncerId, Lines> = {
	pintu: {
		matched: [
			'It says "{word}". Go in.',
			'"{word}". Even the spelling is right.',
			'"{word}" is on the slate. Welcome.',
			'I can read "{word}". Go in.',
			'"{word}". Rule is rule.',
		],
		in: [
			"Nothing says no. Go in.",
			"Slate didn't stop you. Welcome.",
			"Nobody told me to stop you.",
		],
		out: [
			"Not on the slate.",
			"No word, no entry.",
			"Nice shoes. Still no.",
			"I read it twice. No.",
			"Wrong door, boss.",
			"The slate has never met you.",
		],
		unsureIn: [
			"Nearly the word. Go in.",
			"Half of it matches. Go in.",
			"I used a finger. It matches.",
		],
		unsureOut: ["Nearly is not the word.", "One letter short. No.", "I thought hard. It hurt. No."],
		flippedIn: ["You are the boss. Go in.", "But the slate... okay. Go in."],
		flippedOut: ["But the word was there! Okay.", "Okay, okay. Out you go."],
		vipIn: [
			"Straight ahead. Mind your head.",
			"Good evening. Go right in.",
			"This one even wiped the feet.",
		],
		vipOut: [
			"Says it knows you. Everybody does.",
			"Good try. Not the word.",
			"Sad face. Wrong word. Out.",
		],
	},
	shanti: {
		matched: [
			'"{word}". Fine. Wipe your feet.',
			'"{word}", you said. Two minutes.',
			'I see "{word}". I am watching you.',
		],
		in: [
			"Fine. Wipe your feet.",
			"Go in. Touch nothing.",
			"Two minutes. I am counting.",
			"You may pass. Don't smile.",
		],
		out: [
			"No.",
			"I know your type.",
			"Tell it to the wall.",
			"My torch has seen better faces.",
			"Not today. Not tomorrow.",
			"Go home. Read a book.",
			"Shh. Also, no.",
		],
		unsureIn: ["I don't like it. Go.", "Fine. But I am watching you."],
		unsureOut: ["Almost. I don't do almost.", "You blinked. Out.", "Good costume. Out."],
		flippedIn: ["On your head, then. Go.", "I will remember this. Go."],
		flippedOut: ["Good. You are learning.", "Finally, some sense."],
		vipIn: ["You, I was told about.", "Real name, real face. Go."],
		vipOut: [
			"Big story. Small proof. No.",
			"Never heard of you. Next.",
			"That is what they all say.",
		],
	},
	golu: {
		matched: [
			'It said "{word}". So sweetly.',
			'"{word}"! Come in. Did you eat?',
			'"{word}". My favourite word. Come.',
		],
		in: [
			"Come in. Did you eat?",
			"It sounded so alone.",
			"Everyone deserves a chair.",
			"It is cold outside. Come.",
			"Don't cry. You'll start me off.",
		],
		out: [
			"I am sorry. So, so sorry.",
			"Don't look at me like that.",
			"It isn't you. It's the slate.",
			"Take this biscuit. But go.",
			"This hurts me more. Bye.",
		],
		unsureIn: [
			"My head says no. Come in.",
			"Only because of those eyes.",
			"One minute only. Okay, ten.",
		],
		unsureOut: ["I almost hugged you. Go.", "Heart says yes. Slate says no."],
		flippedIn: ["Oh, thank you! Come, come.", "I knew you were kind!"],
		flippedOut: ["You are right. (Sniff.) Go.", "But I packed them a snack."],
		vipIn: ["I know that voice! Come in!", "Somebody who loves you. Go, go."],
		vipOut: ["Be brave. Both of us.", "I waved. It waved. I cried."],
	},
};

/** What he says while stamping. `n` picks the line, so he doesn't repeat himself. */
export function bouncerSays(who: BouncerId, moment: Moment, n: number): string {
	const lines = LINES[who];
	const { letIn, unsure, flipped, vip, matched } = moment;
	const word = matched.find((candidate) => candidate.length <= 14);
	let choice = letIn ? lines.in : lines.out;
	if (flipped) choice = letIn ? lines.flippedIn : lines.flippedOut;
	else if (vip) choice = letIn ? lines.vipIn : lines.vipOut;
	else if (unsure) choice = letIn ? lines.unsureIn : lines.unsureOut;
	else if (letIn && word) choice = lines.matched;
	return choice[Math.abs(Math.trunc(n)) % choice.length].replace("{word}", word ?? "");
}
