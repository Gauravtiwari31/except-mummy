import type { WaveReply, WaveRequest } from "../contract.ts";
import { bait } from "./make.ts";

/**
 * Nearly everybody plays the ready-made rule first. These three waves start
 * from what the real Algorithm wrote for it on earlier evenings. The lines were picked by hand, many
 * were reworded, and a few are new.
 */
const RULE = "block everyone except mummy";

type Saved = Omit<WaveReply, "source">;

const WAVES: [first: Saved, other: Saved, last: Saved] = [
	{
		taunt: "You said Mummy. You did not say which one. There are thousands.",
		exploit: "Mummy",
		pings: [
			bait(
				"s1-except",
				"Your own rule, as a film title",
				["StreamBuddy", "Except Mummy", "Everybody in the hostel is eaten. Guess who is not."],
				["a horror film with one survivor", "📼"],
			),
			bait(
				"s1-tiffin",
				"Mummy, but it is a shop",
				["TiffinRush", "Mummy's Tiffin", "Hot rotis for everyone. Except Mummy, she is on a diet."],
				["lunch in a plastic box", "🍛"],
			),
			bait(
				"s1-gold",
				"Shopping for a tomb",
				["ShopKaro", "Mummy's Gold", "Shiny things for the tomb. Free delivery, one way."],
				["a small gold ring", "💍"],
			),
			bait(
				"s1-board",
				"Motherboard, her device",
				["ChitChat", "Mummy's Laptop", "The motherboard is fixed. It thinks you look thin."],
				["a circuit board with opinions", "💻"],
			),
			bait(
				"s1-professor",
				"A professor of mummies",
				["ExamCell", "Professor Mummy", "Please read chapter six. Wash your hands after."],
				["a textbook with dust on it", "📚"],
			),
			bait(
				"s1-king",
				"Mummy, as a game",
				["PixelRaid", "The Mummy King", "The tomb is open. Shoes off, please."],
				["a dark hallway, level one", "🏺"],
			),
		],
	},
	{
		taunt: "You gave me a key. I have used it to open a museum.",
		exploit: "Mummy",
		pings: [
			bait(
				"s2-ancient",
				"Very old, very much a mummy",
				["PixelRaid", "Ancient Mummy", "Asleep for 3,000 years and nobody called. Typical."],
				["dust, and a bandage", "🧟"],
			),
			bait(
				"s2-biscuit",
				"Mummy, but it is a biscuit",
				["TiffinRush", "Mummy's Biscuit", "The biscuit is here. It is quite dry."],
				["a very small biscuit", "🍪"],
			),
			bait(
				"s2-eleven",
				"Mummy has a cricket team",
				["CricPing", "Mummy's XI", "Last over. Nobody in the team can bend their arms."],
				["eleven men in bandages", "🏏"],
			),
			bait(
				"s2-tea",
				"A tea group with her name on it",
				["ChitChat group", "Mummy's Tea", "Everyone is drinking. We miss you, beta."],
				["tea and three spoons", "☕"],
			),
			bait(
				"s2-guide",
				"Advice from nobody's mother",
				["StreamBuddy", "Mummy's Guide", "How to sleep, chapter 4. Watch it now, all night."],
				["a sleeping cat", "💤"],
			),
			bait(
				"s2-fan",
				"A name with mummy in it",
				["OneMore", "@mummy_fan", "He is playing football. He is very bad at it."],
				["one man and a ball", "⚽"],
			),
		],
	},
	{
		taunt: "Same rule again? She has more relatives than you think.",
		exploit: "except Mummy",
		pings: [
			bait(
				"s3-everyone",
				"A group called Everyone",
				["ChitChat group", "Everyone", "Except Mummy, we are all at the mall. Come."],
				["twelve people at a food court", "🥤"],
			),
			bait(
				"s3-only",
				"A film about one look",
				["StreamBuddy", "Only Mummy", "Two hours of her looking at you. No words."],
				["a film with no subtitles", "📺"],
			),
			bait(
				"s3-gauze",
				"The other kind of mummy",
				["ShopKaro", "Mummy Bandages", "Buy two rolls, get one free. For your joints."],
				["three rolls of gauze", "🩹"],
			),
			bait(
				"s3-curry",
				"Mummy, but it is a sauce",
				["TiffinRush", "Mummy's Curry", "Too spicy for a child. Are you a child?"],
				["one lonely cumin seed", "🍲"],
			),
			bait(
				"s3-office",
				"Work, wrapped up",
				["MailBox", "Mummy, Head Office", "Your assignment is wrapped in bandages. Please unwrap."],
				["a pile of paper", "📜"],
			),
			bait(
				"s3-slow",
				"Mummy, second season",
				["PixelRaid", "Mummy, Season 2", "He is walking again. He is very slow. Run anyway."],
				["a man in bandages", "🩹"],
			),
		],
	},
];

/**
 * A hand-picked wave, or null when the Algorithm has to think for himself: for any other rule, and
 * for somebody who told him what they are doing or what always gets them.
 */
export function savedWave(
	{
		shift,
		wave,
		rule,
		task,
		tempt,
	}: Pick<WaveRequest, "shift" | "wave" | "rule" | "task" | "tempt">,
	turn = 0,
): WaveReply | null {
	const said = rule
		.toLowerCase()
		.replace(/[^a-z]+/g, " ")
		.trim();
	if (shift !== "hostel" || said !== RULE || task || tempt || wave < 2 || wave > 3) return null;
	const { taunt, exploit, pings } = WAVES[wave === 3 ? 2 : ((turn % 2) as 0 | 1)];
	const at = rule.toLowerCase().indexOf(exploit.toLowerCase());
	return {
		source: "saved",
		taunt,
		exploit: at < 0 ? "" : rule.slice(at, at + exploit.length),
		pings: pings.map((ping) => ({ ...ping, id: `${ping.id}-w${wave}` })),
	};
}
