import type { Shift } from "../../contract.ts";
import { bait, junk, vip } from "../make.ts";

export const bus: Shift = {
	id: "bus",
	day: "Wednesday",
	place: "Night bus",
	startsAt: 20 * 60,
	minutes: 60,
	task: "Submit the exam form",
	bouncer: "pintu",
	wordLimit: 16,
	vips: [
		{
			id: "otp",
			name: "The bank's payment codes (OTPs)",
			why: "The form costs ₹400. No code, no form.",
			boost: "work",
			callLine: "Station Road Bank here. Your code got bored and expired.",
		},
		{
			id: "papa",
			name: "Papa",
			why: "He is picking you up. Only he knows which gate.",
			boost: "time",
			callLine: "I am at the gate. There are four gates. Which gate are you?",
		},
	],
	tip: "The bus goes through tunnels. Quiet, then everyone at once.",
	openers: [
		vip(
			"b1-otp",
			"otp",
			[
				"Station Road Bank",
				"Station Road Bank",
				"OTP 482913 for ₹400 to EXAM FORM. Don't share it.",
			],
			["the code you need", "🔢"],
		),
		junk(
			"b1-eggs",
			["ChitChat group", "Night Bus 22 (36)", "Seat 9: who is eating boiled eggs. Confess."],
			["seat 14, not sorry", "🥚"],
		),
		bait(
			"b1-picks",
			"OTP: three other words",
			["ShopKaro", "ShopKaro", "OTP: Our Top Picks for you tonight."],
			["a lamp shaped like a duck", "🦆"],
		),
		vip(
			"b1-papa",
			"papa",
			["ChitChat", "Papa", "Reached the bus stand. I am standing under the big clock."],
			["Papa, forty minutes early", "🕗"],
		),
		bait(
			"b1-dhaba",
			"Papa is a restaurant",
			["TiffinRush", "Papa's Dhaba", "Your bus stops here in 10 minutes. So does your diet."],
			["a cook. Nobody's papa", "🍛"],
		),
		junk(
			"b1-goat",
			["PixelRaid", "PixelRaid", "Daily reward: one free goat. Expires at midnight."],
			["a goat you must now look after", "🐐"],
		),
		bait(
			"b1-loan",
			"The bank, selling something",
			["Station Road Bank", "Station Road Bank", "Good news! You are now allowed to owe us money."],
			["an advert for a loan", "💳"],
		),
	],
	laterVips: [
		[
			vip(
				"b2-otp",
				"otp",
				["Station Road Bank", "Station Road Bank", "OTP 771204 for ₹400. It works for 5 minutes."],
				["a second code, because the first got lost in a tunnel", "🔢"],
			),
			vip(
				"b2-jacket",
				"papa",
				["ChitChat", "Papa", "I brought your jacket. And your other jacket."],
				["Papa, with two jackets", "🧥"],
			),
		],
		[
			vip(
				"b3-code",
				"otp",
				["ExamCell", "Exam Form Payment", "Your one-time code is 330518. It works for 5 minutes."],
				["the same thing with a longer name", "🔢"],
			),
			vip(
				"b3-tea",
				"papa",
				["ChitChat", "Unknown number", "This is Papa. Tea stall man's phone. Come to gate 3."],
				["Papa, and a man who wants his phone back", "🫖"],
			),
		],
	],
	backupBait: [
		[
			bait(
				"b2-pyjama",
				"OTP, but for sleeping",
				["ShopKaro", "OTP Sale", "One Tremendous Pyjama. Was ₹999. Now ₹998."],
				["striped trousers", "👖"],
			),
			bait(
				"b2-heist",
				"A bank, a code, a film",
				["StreamBuddy", "BANK JOB 4", "They have the bank. They forgot the code. Again."],
				["a film with a lot of masks", "🎬"],
			),
			bait(
				"b2-ship",
				"OTP: one true pairing",
				["BakBak", "OTP Fan Club (91)", "They held hands in episode 40. Come and scream."],
				["91 people screaming", "💞"],
			),
			bait(
				"b2-dance",
				"Everybody's papa",
				["OneMore", "@papa_moves", "Papa tries the new dance. His back does not."],
				["somebody's father, dancing", "🕺"],
			),
			bait(
				"b2-river",
				"A different kind of bank",
				["MailBox", "River Bank Resort", "Your bank holiday is waiting. Real river."],
				["a hotel with frogs", "🐸"],
			),
			bait(
				"b2-code",
				"A code, for fries",
				["TiffinRush", "TiffinRush", "Your code is PAPA. It gets you free fries."],
				["fries, one portion", "🍟"],
			),
		],
		[
			bait(
				"b3-rate",
				"About your last code",
				["Station Road Bank", "Station Road Bank", "How was your last OTP? Rate it out of 5."],
				["a survey about a number", "⭐"],
			),
			bait(
				"b3-goblin",
				"Gate 3, with goblins",
				["PixelRaid", "Papa Goblin", "He is at gate 3. He brought the whole family."],
				["eleven goblins", "👺"],
			),
			bait(
				"b3-dj",
				"Papa has a stage name",
				["OneMore", "DJ Papa", "Live from a bus stand near you. Bring earplugs."],
				["a man with one drum", "🎧"],
			),
			bait(
				"b3-pickup",
				"Something is picking you up",
				["ShopKaro", "Pick-Up Sale", "Picking you up: this sofa. Every evening. ₹8,999."],
				["a sofa", "🛋️"],
			),
			bait(
				"b3-penalty",
				"A payment, in cricket",
				["CricPing", "Payback Match", "They owe us one from last year. Last over."],
				["eleven men with a grudge", "🏏"],
			),
			bait(
				"b3-papaya",
				"Papa, plus two letters",
				["TiffinRush", "Papaya Papa", "Fresh papaya from a man called Papa."],
				["a papaya", "🥭"],
			),
		],
	],
};
