import type { Ping, ShiftId, WaveReply } from "../contract.ts";
import type { AppName } from "./apps.ts";
import { ruleWords } from "./keywords.ts";
import { bait } from "./make.ts";
import { SHIFTS } from "./shifts/index.ts";
import { TAUNTS, TAUNTS_EMPTY_RULE, TAUNTS_WITH_WORD } from "./taunts.ts";

/** How many pings the Algorithm sends in one wave. */
export const WAVE_SIZE = 6;

/** Bait that can be built from any word, so that even the backup answers the player's own rule. */
const FROM_WORD: [app: AppName, from: string, text: string, reveal: string, icon: string][] = [
	[
		"StreamBuddy",
		"{Word}: The Movie",
		"Three hours long. No {word} until the last scene.",
		"a film with a long song",
		"🎬",
	],
	[
		"ChitChat group",
		"{Word} Lovers (312)",
		"Everybody who likes {word}, say hi. One by one.",
		"312 people saying hi",
		"👋",
	],
	["TiffinRush", "{Word} Rolls", "About {word}: it is a roll. Extra egg.", "an egg roll", "🌯"],
	[
		"MailBox",
		"The {Word} Newsletter",
		"Issue 212. Still nothing new about {word}.",
		"a newsletter nobody ordered",
		"📰",
	],
	[
		"PixelRaid",
		"King {Word}",
		"King {Word} has set fire to your village. Again.",
		"a very small king",
		"👑",
	],
	[
		"OneMore",
		"@only_{word}",
		"Boy says {word} for ten hours. Hour 7 will shock you.",
		"a boy who needs water",
		"🥤",
	],
];

const fill = (text: string, word: string): string =>
	text.replaceAll("{Word}", word[0].toUpperCase() + word.slice(1)).replaceAll("{word}", word);

const mentions = (ping: Ping, word: string): boolean =>
	`${ping.from} ${ping.text}`.toLowerCase().includes(word);

/** The words as the player typed them, so they can be circled on the slate. */
const asTyped = (rule: string, word: string): string => {
	const at = rule.toLowerCase().indexOf(word);
	return at < 0 ? "" : rule.slice(at, at + word.length);
};

/** Written bait for when no AI is available. Always six, the ones that use the player's own words first. */
export function backupWave(shift: ShiftId, wave: number, rule: string): WaveReply {
	const words = ruleWords(rule);
	const uses = (ping: Ping) => words.filter((word) => mentions(ping, word)).length;
	const library = SHIFTS[shift].backupBait;
	const written = (
		library[wave - 2] ?? Object.values(SHIFTS).flatMap(({ backupBait }) => backupBait.flat())
	)
		.map((ping, i) => ({ ping, order: (i * 7 + wave) % 31 }))
		.sort((a, b) => uses(b.ping) - uses(a.ping) || (wave > 3 ? a.order - b.order : 0))
		.map(({ ping }) => ping);

	// Words nobody wrote a joke for yet still get one.
	const fresh = words.filter(
		(word) => word.length <= 12 && !written.some((ping) => mentions(ping, word)),
	);
	const built = fresh.slice(0, 2).map((word, i) => {
		const [app, from, text, reveal, icon] =
			FROM_WORD[(wave + i * 2 + word.length) % FROM_WORD.length];
		return bait(
			`b${wave}-${i}`,
			`You wrote "${word}"`,
			[app, fill(from, word), fill(text, word)],
			[reveal, icon],
		);
	});

	const matching = written.filter((ping) => uses(ping) > 0);
	const rest = written.filter((ping) => uses(ping) === 0);
	const pings = [...matching.slice(0, 3), ...built, ...matching.slice(3), ...rest].slice(
		0,
		WAVE_SIZE,
	);
	const exploit = asTyped(rule, words.find((word) => mentions(pings[0], word)) ?? "");
	const taunts = !rule.trim() ? TAUNTS_EMPTY_RULE : exploit ? TAUNTS_WITH_WORD : TAUNTS;
	const taunt = taunts[(wave + rule.length) % taunts.length].replace("{word}", exploit);
	return {
		source: "backup",
		taunt,
		exploit,
		pings: pings.map((ping) => ({ ...ping, id: `${ping.id}-w${wave}` })),
	};
}
