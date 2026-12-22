/** Rules for text that an AI wrote. The prompt asks for all of this too, but we never rely on that. */

/** Real names that have a made-up twin in the game. */
const SWAPS: [RegExp, string][] = [
	[
		/\b(?:you ?tube|netflix|prime video|hotstar|jio ?cinema|disney ?(?:plus|\+)?)\b/gi,
		"StreamBuddy",
	],
	[/\b(?:instagram|insta|tik ?tok|snapchat)\b/gi, "OneMore"],
	[/\b(?:whats ?app|telegram|messenger)\b/gi, "ChitChat"],
	[/\b(?:discord|slack|adda)\b/gi, "BakBak"],
	[/\b(?:amazon|flipkart|meesho|myntra|ebay|ikea|walmart)\b/gi, "ShopKaro"],
	[
		/\b(?:zomato|swiggy|blinkit|zepto|uber ?eats|doordash|domino'?s|pizza hut|kfc|mcdonald'?s|burger king|starbucks)\b/gi,
		"TiffinRush",
	],
	[/\b(?:cricbuzz|cricinfo|espn|dream ?11|ipl)\b/gi, "CricPing"],
	[
		/\b(?:pubg|bgmi|free fire|fortnite|minecraft|roblox|candy crush|clash of clans|pok[eé]mon)\b/gi,
		"PixelRaid",
	],
	[/\b(?:gmail|outlook|yahoo)\b/gi, "MailBox"],
	[/\b(?:paytm|phonepe|gpay|google pay|paypal|hdfc|icici|sbi)\b/gi, "Station Road Bank"],
	[/\b(?:maggi)\b/gi, "noodles"],
	[/\b(?:coca[- ]?cola|pepsi)\b/gi, "cola"],
	[/\b(?:i ?phone|macbook|ipad)\b/gi, "phone"],
	[/\b(?:the )?mummy returns\b/gi, "Mummy, Season 2"],
];

/** Anything here and the ping is thrown away. */
const UNFIT = [
	// Companies, celebrities and politicians without a twin.
	/\b(?:google|microsoft|samsung|facebook|twitter|reddit|linkedin|spotify|chatgpt|openai|alexa|siri|uber|tesla|nike|adidas|lego|marvel|bollywood)\b/i,
	/\b(?:kohli|virat|dhoni|tendulkar|rohit sharma|bumrah|shah ?rukh|srk|salman khan|aamir khan|bachchan|deepika|alia bhatt|ranveer|ranbir|chopra|modi|gandhi|kejriwal|trump|biden|obama|putin|elon|musk|bezos|zuckerberg|taylor swift|beyonc[eé]|messi|ronaldo|neymar|bieber|kardashian|mr ?beast)\b/i,
	// Sex, cruelty, illness and fake emergencies.
	/\b(?:sex|sexy|nude|naked|porn|hot (?:girls?|singles)|dating|kill(?:ed|s|ing)?|suicide|murder(?:ed)?|death|corpse|funeral|cancer|hospital|surgery|ambulance|accident|injured|kidnap(?:ped)?|bomb|gun|blood|rape|drunk|beer|wine|drugs?|idiot|stupid|ugly|fat)\b/i,
	// Politics and religion.
	/\b(?:election|vote|voting|minister|government|parliament|politic\w*|protest|bjp|congress|pakistan|hindu|muslim|islam|christian|allah|jesus|christ|krishna|shiva|ganesh|hanuman|god|gods|goddess|temple|mosque|church|pray|prayers?|puja|priest|bible|quran|holy|ramadan|caste)\b/i,
	// Scams and links.
	/\b(?:lottery|crypto|bitcoin|kyc|loan|password|pin number|you(?:'ve| have) won|account (?:is |has been )?(?:blocked|suspended|locked)|click (?:here|the link)|verify your)\b/i,
	/https?:|www\.|\.(?:com|in|net|org)\b/i,
];

export const swapBrands = (text: string): string =>
	SWAPS.reduce((now, [real, twin]) => now.replace(real, twin), text);
export const isUnfit = (text: string): boolean => UNFIT.some((pattern) => pattern.test(text));

/** One clean line of at most `max` letters. Too long and impossible to shorten well gives "". */
export function tidy(value: unknown, max: number): string {
	if (typeof value !== "string") return "";
	const line = swapBrands(value)
		.normalize("NFC")
		.replace(/[\u200B\u200E\u200F\u202A-\u202E\u2060-\u2069\uFEFF]/g, "")
		.replace(/[\p{Cc}\p{Zl}\p{Zp}]+/gu, " ")
		.replace(/^[\s—–-]+|[\s—–-]+$/g, "")
		.replace(/([.?,!])\s*[—–]\s*/g, "$1 ")
		.replace(/\s*[—–]\s*/g, ", ")
		.replace(/\s+/g, " ")
		.replace(/([?.])!+|!+(?=[?.])/g, "$1")
		.replace(/!+/g, ".")
		.trim()
		.replace(/^["“](.*)["”]$/, "$1");
	if (line.length <= max) return line;
	// Keep whole sentences: half a joke is worse than none.
	const sentences = line.slice(0, max + 1).match(/^.*[.?](?=\s)/)?.[0] ?? "";
	return sentences.length >= max * 0.4 ? sentences : "";
}

/** The first real emoji in the text, or the fallback. Flags and digits don't count. */
export function oneEmoji(value: unknown, fallback: string): string {
	if (typeof value !== "string") return fallback;
	for (const { segment } of new Intl.Segmenter().segment(value.slice(0, 40)))
		if (/\p{Extended_Pictographic}/u.test(segment) && segment.length <= 14) return segment;
	return fallback;
}

/** Finds the words in the player's rule, whatever the capitals, and returns them as the player typed them. */
export function quoteFrom(rule: string, words: unknown): string {
	if (typeof words !== "string") return "";
	const wanted = words.trim().replace(/^["'“”]+|["'“”.,]+$/g, "");
	const at = wanted ? rule.toLowerCase().indexOf(wanted.toLowerCase()) : -1;
	return at < 0 ? "" : rule.slice(at, at + wanted.length);
}

/** So that "Only Mummy." and "only  mummy" share one saved answer. */
export const normalRule = (rule: string): string =>
	rule.toLowerCase().replace(/\s+/g, " ").trim().replace(/\.+$/, "");
