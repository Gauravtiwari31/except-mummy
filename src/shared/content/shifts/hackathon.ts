import type { Shift } from "../../contract.ts";
import { bait, junk, vip } from "../make.ts";

export const hackathon: Shift = {
	id: "hackathon",
	day: "Friday",
	place: "Hackathon hall",
	startsAt: 17 * 60,
	minutes: 60,
	task: "Submit the project",
	bouncer: "choose",
	wordLimit: 20,
	vips: [
		{
			id: "organiser",
			name: "The organiser, about rules or time",
			why: "If the deadline moves, you want to know first.",
			boost: "time",
			callLine: 'Hello? We have your team down as "untitled folder 2".',
		},
		{
			id: "tara",
			name: "Tara, about the bug",
			why: "She is fixing the bug. The bug is winning.",
			boost: "work",
			callLine: "It works on my laptop. Come and look at my laptop.",
		},
	],
	tip: "Everyone here writes @everyone. One of them means it.",
	openers: [
		junk(
			"k1-pizza",
			["ChitChat group", "Hackathon Hall (412)", "@everyone pizza is here"],
			["11 slices, 412 people", "🍕"],
		),
		vip(
			"k1-comma",
			"tara",
			["ChitChat", "Tara", "Found the bug. It was a comma. It is always a comma."],
			["Tara, holding a comma", "🔧"],
		),
		bait(
			"k1-cockroach",
			"A bug with legs",
			["ChitChat", "Tara", "THE BUG HAS LEGS. It is on my keyboard. HELP"],
			["an actual cockroach", "🪳"],
		),
		junk(
			"k1-stickers",
			["ChitChat group", "Hackathon Hall (412)", "@everyone who took ALL the stickers"],
			["table 6, looking innocent", "🏷️"],
		),
		vip(
			"k1-sharp",
			"organiser",
			[
				"ChitChat",
				"Meera (Organiser)",
				"Submissions close at 6:00. Not 6:01. I will be holding a clock.",
			],
			["Meera, and a clock", "🕕"],
		),
		bait(
			"k1-done",
			"They finished early",
			["BakBak", "Table 9", "We finished two hours ago. Come and see. No rush for us."],
			["people who enjoy this", "😌"],
		),
		junk(
			"k1-sleep",
			["ShopKaro", "ShopKaro", "People awake for 30 hours also bought: a pillow."],
			["a pillow you can't use today", "🛏️"],
		),
	],
	laterVips: [
		[
			vip(
				"k2-pull",
				"tara",
				["ChitChat", "Tara", "Bug is back. It brought a friend. Pull my fix first."],
				["Tara, on her fourth coffee", "☕"],
			),
			vip(
				"k2-video",
				"organiser",
				["ChitChat", "Meera (Organiser)", "Rule reminder: the demo video must be under 2 minutes."],
				["Meera, with a stopwatch", "⏱️"],
			),
		],
		[
			vip(
				"k3-moved",
				"organiser",
				[
					"ChitChat group",
					"Hackathon Hall (412)",
					"@everyone Meera (Organiser) here. The deadline has moved to 6:15.",
				],
				["the one @everyone that mattered", "📣"],
			),
			vip(
				"k3-line",
				"tara",
				[
					"ChitChat",
					"Tara (judge's phone)",
					"Tara here, my phone is dead. Don't submit yet. One line is wrong.",
				],
				["Tara, on a judge's phone", "📱"],
			),
		],
	],
	backupBait: [
		[
			bait(
				"k2-dance",
				"The deadline has moves",
				["OneMore", "Deadline Dancers", "The deadline has moved. Look HOW it moved."],
				["four boys in matching shoes", "🕺"],
			),
			bait(
				"k2-shoes",
				"A rule about shoes",
				[
					"ChitChat group",
					"Hackathon Hall (412)",
					"@everyone new rule: shoes stay ON near the pizza.",
				],
				["somebody's socks", "🧦"],
			),
			bait(
				"k2-film",
				"A film with her name",
				["StreamBuddy", "BUG", "Tara has one hour. The bug has six legs."],
				["a film with a big beetle", "🎬"],
			),
			bait(
				"k2-castle",
				"Rules, for a kingdom",
				["PixelRaid", "King of Rules", "It is time to rule. Your castle has no roof."],
				["a castle, leaking", "🏰"],
			),
			bait(
				"k2-net",
				"It does fix bugs",
				["ShopKaro", "Bug Fix, ₹199", "Stops every bug. It is a mosquito net."],
				["a mosquito net", "🦟"],
			),
			bait(
				"k2-samosa",
				"An organised snack",
				["TiffinRush", "Organised Samosas", "On time, or the chutney is free."],
				["samosas in a straight line", "🥟"],
			),
		],
		[
			bait(
				"k3-rain",
				"Rules and time, in cricket",
				["CricPing", "Rain Rule", "New rules. New time. Same rain."],
				["a wet cricket ground", "🌧️"],
			),
			bait(
				"k3-stars",
				"Tara also means star",
				["MailBox", "Tara Star Signs", "The stars say: tomorrow is better for submitting."],
				["a horoscope", "🔮"],
			),
			bait(
				"k3-beetles",
				"People who like bugs",
				["BakBak", "Bug Lovers (77)", "Tonight we discuss beetles. It is about time."],
				["77 people and one beetle", "🪲"],
			),
			bait(
				"k3-planner",
				"An organiser, for your desk",
				["ShopKaro", "The Organiser", "Organises your time. Comes in brown."],
				["a diary nobody will fill in", "📓"],
			),
			bait(
				"k3-charger",
				"One more @everyone",
				[
					"ChitChat group",
					"Hackathon Hall (412)",
					"@everyone URGENT who has a charger. Any charger.",
				],
				["a phone at 2%", "🔌"],
			),
			bait(
				"k3-spider",
				"Tara sent you a bug",
				["PixelRaid", "Tara the Spider", "She has sent you a bug. Level 40, with wings."],
				["a game with too many legs", "🕷️"],
			),
		],
	],
};
