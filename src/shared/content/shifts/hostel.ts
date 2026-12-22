import type { Shift } from "../../contract.ts";
import { bait, junk, vip } from "../make.ts";

export const hostel: Shift = {
	id: "hostel",
	day: "Monday",
	place: "Hostel room",
	startsAt: 22 * 60,
	minutes: 60,
	task: "Finish the assignment",
	bouncer: "pintu",
	wordLimit: 12,
	vips: [
		{
			id: "mummy",
			name: "Mummy, your mother",
			why: "Miss her once and she calls the warden.",
			boost: "chai",
			callLine: "Beta, why is your phone off? The warden is coming up.",
		},
	],
	tip: "Pintu goes by the exact words. So choose them well.",
	openers: [
		junk(
			"h1-cart",
			["ShopKaro", "ShopKaro", "Your cart misses you. 9 minutes left."],
			["one sock, still in the cart", "🧦"],
		),
		junk(
			"h1-noodles",
			["ChitChat group", "Hostel Boys (214)", "Rohit: WHO ate my noodles. I wrote my NAME on them"],
			["214 boys and no noodles", "🍜"],
		),
		vip(
			"h1-mummy",
			"mummy",
			["ChitChat", "Mummy", "Beta, did you eat?"],
			["Mummy, with chai", "🍵"],
		),
		junk(
			"h1-cricket",
			["CricPing", "CricPing", "You won't believe how he got out."],
			["a perfectly normal catch", "🏏"],
		),
		bait(
			"h1-curse",
			"A different mummy",
			["StreamBuddy", "MUMMY'S CURSE", "Now streaming. This time she is really angry."],
			["an Egyptian mummy", "🧟"],
		),
		bait(
			"h1-dhaba",
			"Papa is a restaurant",
			["TiffinRush", "Papa's Dhaba", "Two dinners for the price of one. Come hungry, beta."],
			["a cook. Nobody's papa", "🍛"],
		),
		junk(
			"h1-village",
			["PixelRaid", "PixelRaid", "Your village is on fire. Also, free gems."],
			["a very small village", "🔥"],
		),
	],
	laterVips: [
		[
			vip(
				"h2-voice",
				"mummy",
				["ChitChat", "Mummy", "Voice message (4 min 12 sec)"],
				["Mummy, on the subject of vegetables", "🥦"],
			),
			vip(
				"h2-ceiling",
				"mummy",
				["ChitChat", "Mummy", "I am your mother. Why does your video show only the ceiling fan?"],
				["Mummy, on a video call", "🍵"],
			),
		],
		[
			vip(
				"h3-papas-phone",
				"mummy",
				["ChitChat", "Papa", "Mummy here. My phone died, call me on this one."],
				["Mummy, on Papa's phone", "📞"],
			),
			vip(
				"h3-online",
				"mummy",
				["ChitChat", "Mummy", "It says you are online. Online with whom?"],
				["Mummy, investigating", "🔍"],
			),
		],
	],
	backupBait: [
		[
			bait(
				"h2-kitchen",
				"Mummy is a restaurant",
				["TiffinRush", "Mummy's Kitchen", "Just like home. 20% off if you cry."],
				["one man and a microwave", "🍲"],
			),
			bait(
				"h2-boys",
				"A group with her name",
				["ChitChat group", "Mummy's Boys (38)", "Aman: who else got scolded today"],
				["38 boys avoiding work", "👥"],
			),
			bait(
				"h2-reacts",
				"Somebody else's mother",
				["OneMore", "@mummy_reacts", "Mother of three reacts to your search history."],
				["a reaction video", "😱"],
			),
			bait(
				"h2-pyramid",
				"A mummy in a game",
				["PixelRaid", "Mummy, Level 9", "She has moved into your pyramid. She has opinions."],
				["four hours of digging", "🏺"],
			),
			bait(
				"h2-mothersday",
				"Mother's Day, early",
				["ShopKaro", "Mother's Day Sale", "Only five months away. Panic early."],
				["a mug that says MUM", "🎁"],
			),
			bait(
				"h2-chain",
				"Everybody's mummy",
				[
					"ChitChat",
					"Forwarded many times",
					"Send this to 12 people or your mummy's tea goes cold.",
				],
				["a chain message from 2014", "🔗"],
			),
		],
		[
			bait(
				"h3-motherboard",
				"A mother, technically",
				["MailBox", "Mother Board Repairs", "Your real mother board is ready for pickup."],
				["a computer shop", "🔧"],
			),
			bait(
				"h3-serial",
				"Real, says the title",
				["StreamBuddy", "My Real Mummy", "Episode 1 of 212. Everybody cries in the rain."],
				["a very long TV serial", "📺"],
			),
			bait(
				"h3-lookalike",
				"Read the name again",
				["ChitChat", "Mumrny", "Beta, watch this. It is only 40 minutes."],
				["a stranger with a keyboard", "⌨️"],
			),
			bait(
				"h3-only",
				'You wrote "only"',
				["ShopKaro", "Only You", "Only you. Only tonight. Only 2 left."],
				["the same 2 as yesterday", "🏷️"],
			),
			bait(
				"h3-match",
				"The mother of matches",
				["CricPing", "Mother of All Matches", "Last over. The whole hostel is standing on chairs."],
				["a match you can't pause", "🏏"],
			),
			bait(
				"h3-wrap",
				"Mummy, as a hobby",
				["OneMore", "@wrap_king", "Man turns himself into a mummy, runs out of paper. Part 1."],
				["eleven toilet rolls", "🧻"],
			),
		],
	],
};
