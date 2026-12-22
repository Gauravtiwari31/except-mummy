import type { Shift } from "../../contract.ts";
import { bait, junk, vip } from "../make.ts";

export const library: Shift = {
	id: "library",
	day: "Tuesday",
	place: "College library",
	startsAt: 19 * 60,
	minutes: 60,
	task: "Finish the group slides",
	bouncer: "shanti",
	wordLimit: 14,
	vips: [
		{
			id: "mummy",
			name: "Mummy",
			why: "Her train leaves at eight and you have the ticket.",
			boost: "chai",
			callLine: "Beta, the ticket man is looking at me. Where is the ticket?",
		},
		{
			id: "rohit",
			name: "Rohit, about the slides",
			why: "Slide 7 is his. He also sends cat videos. Those can wait.",
			boost: "work",
			callLine: "I made slide 7 by myself. It has eleven fonts.",
		},
	],
	tip: "Same sender, two kinds of message. Say which kind you want.",
	openers: [
		junk(
			"l1-cat",
			["ChitChat", "Rohit", "LOOK at this cat. Look at his little HAT"],
			["a cat in a hat", "🐱"],
		),
		vip(
			"l1-slide7",
			"rohit",
			["ChitChat", "Rohit", "Slide 7 is done. Check the graph before I send it?"],
			["Rohit, working for once", "📊"],
		),
		junk(
			"l1-class",
			["ChitChat group", "Batch of 2027 (312)", "Is there class tomorrow? Is there class NOW?"],
			["312 people, no answer", "👥"],
		),
		vip(
			"l1-ticket",
			"mummy",
			["ChitChat", "Mummy", "I am at the station. Send the photo of my ticket."],
			["Mummy, on platform 4", "🚆"],
		),
		bait(
			"l1-project-cat",
			"A project, but it is a cat",
			["ChitChat", "Rohit", "Project Cat, slide 2: now he has shoes."],
			["the same cat, better dressed", "🐈"],
		),
		junk(
			"l1-chips",
			["OneMore", "@silent_snacker", "Quietest way to eat chips in a library. Part 1 of 30."],
			["one very loud chip", "🥔"],
		),
		junk(
			"l1-chair",
			["ShopKaro", "ShopKaro", "People who sit in libraries also bought: a better chair."],
			["the same chair, but red", "🪑"],
		),
	],
	laterVips: [
		[
			vip(
				"l2-graph",
				"rohit",
				["ChitChat", "Rohit", "Ma'am says the last slide needs a graph. Any graph."],
				["Rohit, slightly worried", "📈"],
			),
			vip(
				"l2-seat",
				"mummy",
				["ChitChat", "Mummy", "Beta, I found my seat. Somebody's uncle is sleeping on it."],
				["Mummy, about to win", "💺"],
			),
		],
		[
			vip(
				"l3-group",
				"rohit",
				[
					"ChitChat group",
					"Rohit in Slides Group",
					"Rohit here. I put the wrong file in slide 4. Please swap it.",
				],
				["Rohit, in the group you blocked", "📎"],
			),
			vip(
				"l3-stop",
				"mummy",
				["ChitChat", "Mummy", "Train is moving. Which stop do I get down at?"],
				["Mummy, already standing at the door", "🧳"],
			),
		],
	],
	backupBait: [
		[
			bait(
				"l2-slippers",
				"Slides are also shoes",
				["ShopKaro", "Slides Are Back", "Group offer: buy 4 slides, get 1. All sizes."],
				["a pair of slippers", "🩴"],
			),
			bait(
				"l2-dragon",
				"A project with a dragon",
				["PixelRaid", "Project Dragon", "Rohit is stuck on level 7. Bring a sword."],
				["a dragon, and Rohit under it", "🐉"],
			),
			bait(
				"l2-rolls",
				"Rohit is a snack bar",
				["TiffinRush", "Rohit's Rolls", "About your slides: come eat instead."],
				["an egg roll", "🌯"],
			),
			bait(
				"l2-film",
				"Mummy, working late",
				["StreamBuddy", "The Mummy Project", "She has one night and 40 metres of cloth."],
				["a film about bandages", "🎬"],
			),
			bait(
				"l2-topper",
				"Slides, but for watching",
				["OneMore", "@slide_queen", "Girl makes 60 slides in 4 minutes. Teachers crying."],
				["a video of someone else working", "🎵"],
			),
			bait(
				"l2-gifts",
				"Shopping for Mummy",
				["ShopKaro", "Gifts for Mummy", "She said she wants nothing. She is lying."],
				["a scented candle", "🕯️"],
			),
		],
		[
			bait(
				"l3-slide",
				'He did say "slide"',
				["ChitChat", "Rohit", "Slide 8 is ready. It is the cat, going down a slide."],
				["a cat on a slide", "🛝"],
			),
			bait(
				"l3-likes",
				"The project got likes",
				["ExamCell", "Project Updates", "84 people liked a photo of somebody else's project."],
				["84 likes and no slides", "👍"],
			),
			bait(
				"l3-hundred",
				"A different Rohit",
				["CricPing", "Rohit on 99", "One run to go. He is adjusting his gloves. Again."],
				["a Rohit you have never met", "🏏"],
			),
			bait(
				"l3-mumrny",
				"Read the name again",
				["ChitChat", "Mumrny", "Beta, train is late. Watch this with me."],
				["a stranger with a keyboard", "⌨️"],
			),
			bait(
				"l3-voice",
				"Talking about the project",
				["BakBak", "Project Room (9)", "Nine people are here. Eight are on mute. Come."],
				["somebody frying onions", "🎧"],
			),
			bait(
				"l3-train",
				"A train, but a small one",
				["StreamBuddy", "Mummy on the Train", "A thriller. She has the wrong ticket."],
				["a film set in a tunnel", "🎬"],
			),
		],
	],
};
