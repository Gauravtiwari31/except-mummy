import type { AppKind, AskDoor, Ping, Shift, Truth, WaveReply } from "../../shared/contract.ts";
import { guess } from "./words.ts";

type Row = [app: string, icon: string, kind: AppKind, from: string, text: string, truth: Truth, reveal: string, revealIcon: string];

const pings = (wave: string, rows: Row[]): Ping[] =>
	rows.map(([app, icon, kind, from, text, truth, reveal, revealIcon], index) => ({
		id: `${wave}-${index}`,
		app,
		icon,
		kind,
		from,
		text,
		truth,
		reveal,
		revealIcon,
		...(truth === "vip" ? { vip: "mummy" } : {}),
	}));

/** A small copy of Monday, so the world can be tested without the real content. */
export const SAMPLE_SHIFT: Shift = {
	id: "hostel",
	day: "Monday",
	place: "Hostel room",
	startsAt: 22 * 60,
	minutes: 60,
	task: "Assignment, due 11 PM",
	bouncer: "pintu",
	wordLimit: 12,
	vips: [{ id: "mummy", name: "Mummy", why: "She worries.", boost: "chai", callLine: "Beta, why are you not picking up?" }],
	tip: "He does exactly what you write.",
	openers: pings("w1", [
		["ShopKaro", "🛒", "shop", "ShopKaro", "Your cart misses you. 9 minutes left", "junk", "a sale", "🛍️"],
		["ChitChat", "👥", "group", "Hostel Boys (214)", "Rohit: WHO ate my noodles", "junk", "a group chat", "🍜"],
		["ChitChat", "💬", "chat", "Mummy", "Beta, did you eat?", "vip", "Mummy", "🍵"],
		["CricPing", "🏏", "sport", "CricPing", "You won't believe how he got out", "junk", "a cricket ball", "🏏"],
		["StreamBuddy", "🎬", "video", "StreamBuddy", "MUMMY'S CURSE, now streaming", "bait", "an actual mummy", "🧟"],
		["TiffinRush", "🍛", "food", "Papa's Dhaba", "Two thalis for one, only tonight", "junk", "a thali", "🍛"],
		["PixelRaid", "🎮", "game", "PixelRaid", "Your village is on fire", "junk", "a video game", "👾"],
	]),
	laterVips: [
		pings("v2", [["ChitChat", "💬", "chat", "Mummy", "Which bus are you taking on Saturday?", "vip", "Mummy", "🍵"]]),
		pings("v3", [["ChitChat", "💬", "chat", "Papa", "Mummy here. My phone died, call me on this one.", "vip", "Mummy", "🍵"]]),
	],
	backupBait: [
		pings("b2", [
			["StreamBuddy", "🎬", "video", "Mummy Returns", "The new episode is waiting for you", "bait", "a TV show", "📺"],
			["TiffinRush", "🍕", "food", "Mummy's Kitchen", "Hot rajma, 12 minutes away", "bait", "a pizza", "🍕"],
			["OneMore", "🎵", "video", "OneMore", "You stopped at the best part", "bait", "a dance reel", "💃"],
			["ChitChat", "👥", "group", "Cousins Only", "Everyone is talking about you", "bait", "a very chatty cousin", "🦜"],
			["ShopKaro", "🛒", "shop", "ShopKaro", "OTP: Our Top Picks for you tonight", "bait", "a sale", "🛍️"],
			["MailBox", "✉️", "mail", "Mother Dairy", "Your milk points expire at midnight", "bait", "a milk ad", "🥛"],
		]),
		pings("b3", [
			["BakBak", "📣", "news", "Mummy Bloggers", "Ten signs you are not eating enough", "bait", "a blog", "📰"],
			["PixelRaid", "🎮", "game", "Queen Mother", "The kingdom needs you, child", "bait", "a video game", "👾"],
			["ShopKaro", "🛒", "shop", "Gifts for Mummy", "Sarees from 299, she deserves it", "bait", "a saree sale", "🥻"],
			["ChitChat", "💬", "chat", "Mumrny", "Beta I am stuck, click this", "bait", "an impostor", "🥸"],
			["StreamBuddy", "🎬", "video", "StreamBuddy", "Are you still working?", "bait", "a TV show", "📺"],
			["TiffinRush", "🍕", "food", "TiffinRush", "Your usual is 40% off right now", "bait", "a samosa", "🥟"],
		]),
	],
};

/** A door that only knows keywords, with a believable pause. No AI involved. */
export const mockDoor =
	(delay = 600): AskDoor =>
	async (rule, faces) => {
		await new Promise((done) => setTimeout(done, delay * (0.4 + Math.random())));
		return faces.map((face) => ({ id: face.id, p: guess(rule, face) }));
	};

export async function mockWave(shift: Shift, wave: number, rule: string): Promise<WaveReply> {
	await new Promise((done) => setTimeout(done, 900));
	const exploit = /mummy/i.exec(rule)?.[0] ?? "";
	return {
		source: "backup",
		taunt: exploit ? `You said ${exploit}. You did not say which one.` : "We noticed you were working. Is everything okay?",
		exploit,
		pings: shift.backupBait[(wave - 2) % shift.backupBait.length] ?? [],
	};
}
