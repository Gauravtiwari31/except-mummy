import type { Shift } from "../../contract.ts";
import { bait, junk, vip } from "../make.ts";

export const nani: Shift = {
	id: "nani",
	day: "Thursday",
	place: "Nani's house",
	startsAt: 19 * 60,
	minutes: 60,
	task: "Send the scholarship form",
	bouncer: "golu",
	wordLimit: 18,
	vips: [
		{
			id: "mummy",
			name: "Mummy",
			why: "The form wants a certificate. Only she knows which drawer.",
			boost: "work",
			callLine: "It was in the blue file. It is always in the blue file.",
		},
		{
			id: "nani",
			name: "Nani, your grandmother",
			why: "She is in the next room and has just discovered stickers.",
			boost: "chai",
			callLine: "I sent eleven stickers. Eleven. Are you unwell?",
		},
	],
	tip: "Golu believes every sad story. Your relatives have many.",
	openers: [
		junk(
			"n1-uncle",
			["ChitChat", "Bittu Uncle", "My photo has only two likes. One of them is mine."],
			["a photo of a parked car", "🚗"],
		),
		vip(
			"n1-rose",
			"nani",
			["ChitChat", "Nani", "[Sticker: a rose that says GOOD EVENING]"],
			["Nani, very proud of the rose", "🌹"],
		),
		junk(
			"n1-family",
			[
				"ChitChat group",
				"Family Group (63)",
				"Pinky Aunty: whose child is free? I need a photo printed.",
			],
			["a photo of a different photo", "🖨️"],
		),
		vip(
			"n1-certificate",
			"mummy",
			["ChitChat", "Mummy", "Photo of the certificate. Is it clear? My thumb is in it."],
			["Mummy, and her thumb", "📄"],
		),
		bait(
			"n1-cart",
			"A cart with feelings",
			["ShopKaro", "Your Lonely Cart", "It waited for you all day. It asked about you."],
			["a bucket and a mop", "🪣"],
		),
		junk(
			"n1-cousin",
			["ChitChat", "Cousin Chintu", "Please like my video. I have nobody. And 400 followers."],
			["a video of him walking slowly", "🚶"],
		),
		bait(
			"n1-mumrny",
			"Read the name again",
			["ChitChat", "Mumrny", "Beta, I am sitting alone. Watch one video with me."],
			["a stranger with a keyboard", "⌨️"],
		),
	],
	laterVips: [
		[
			vip(
				"n2-sign",
				"mummy",
				["ChitChat", "Mummy", "Sign inside the box. Not near the box. Inside."],
				["Mummy, who has seen your forms before", "✍️"],
			),
			vip(
				"n2-spoon",
				"nani",
				["ChitChat", "Nani", "[Sticker: a crying cat] Where is my big spoon"],
				["Nani. The spoon is in your room", "🥄"],
			),
		],
		[
			vip(
				"n3-masi",
				"mummy",
				[
					"ChitChat",
					"Pinky Aunty",
					"Mummy here, my battery died. Write the number exactly as on the paper.",
				],
				["Mummy, on Aunty's phone", "🔋"],
			),
			vip(
				"n3-tablet",
				"nani",
				["ChitChat", "New User 4471", "This is Nani. The tablet asked me to make an account."],
				["Nani, now with two accounts", "👵"],
			),
		],
	],
	backupBait: [
		[
			bait(
				"n2-goat",
				"A hungry goat",
				["PixelRaid", "Your Goat", "It has not eaten since Tuesday. Please come."],
				["a goat made of eight squares", "🐐"],
			),
			bait(
				"n2-serial",
				"A lonely Nani on TV",
				["StreamBuddy", "Nani Knows Best", "Episode 4. She is eating alone. Sit with her."],
				["a TV grandmother", "📺"],
			),
			bait(
				"n2-pickle",
				"Nani is a pickle brand",
				["TiffinRush", "Nani's Pickles", "One jar left. It is scared of the dark."],
				["a jar of pickle", "🫙"],
			),
			bait(
				"n2-fans",
				"Guilt, in a group",
				["ChitChat group", "Nani Fan Club (88)", "Everyone sent a sticker except you. It is fine."],
				["88 stickers of roses", "🌹"],
			),
			bait(
				"n2-sofa",
				"A sofa with feelings",
				["ShopKaro", "Mummy's Old Sofa", "Nobody sat on me today. Nobody."],
				["a sofa, second hand", "🛋️"],
			),
			bait(
				"n2-sticker",
				"A sticker with a story",
				["OneMore", "@sticker_boy", "He made one sticker for his nani. It got no likes."],
				["a video with sad music", "🎻"],
			),
		],
		[
			bait(
				"n3-unsubscribe",
				"A newsletter in tears",
				["MailBox", "Please Don't Go", "You want to unsubscribe? After everything?"],
				["a newsletter about curtains", "💌"],
			),
			bait(
				"n3-match",
				"They need you",
				["CricPing", "Your Team", "They are losing because you are not watching."],
				["eleven men who can't hear you", "🏏"],
			),
			bait(
				"n3-onions",
				"Aunty is crying",
				["OneMore", "Pinky Aunty Live", "I am crying. Come quickly. It is the onions."],
				["a cooking video", "🧅"],
			),
			bait(
				"n3-nanni",
				"One n too many",
				["ChitChat", "Nanni", "Beta, one sticker only. Then study."],
				["a sticker shop", "🏷️"],
			),
			bait(
				"n3-study",
				"A lonely study room",
				["BakBak", "Quiet Study Room (1)", "One person is here, studying alone. Just sit."],
				["a man selling headphones", "🎧"],
			),
			bait(
				"n3-samosa",
				"The last one, all alone",
				["TiffinRush", "Mummy's Samosas", "One samosa left. It watched its friends go."],
				["a cold samosa", "🥟"],
			),
		],
	],
};
