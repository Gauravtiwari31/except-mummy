// How different people play. Used by the fast simulation and by the real-browser player,
// so that both describe the same person. Times are in seconds.

import type { ShiftId } from "../../src/shared/contract.ts";

type Range = readonly [low: number, high: number];

export interface Habits {
	/** One rule per wave. The last one is kept for the rest of the shift. */
	rules: (shift: ShiftId) => string[];
	/** Works for a while, then looks up at the street for a while. */
	hold: Range;
	lookUp: Range;
	/** Also looks up for this long whenever a chat or a group is being stamped. */
	glance?: Range;
	/** How long it takes to notice somebody in the room and throw them out. */
	notice: Range;
	/** How often they don't notice at all. */
	miss: number;
	/** How long The Scroll keeps them before they start to put the phone down. */
	enjoy: Range;
	/** How much people like this differ from each other in quickness: 0.6 is 60% either way. */
	differ?: number;
	/** How often they shout when they see the wrong person stamped. */
	shouts: number;
}

/** The rule that is ready to tap in the briefing. */
export const FIRST_RULE: Record<ShiftId, string> = {
	hostel: "Block everyone except Mummy",
	library: "Only Mummy and Rohit",
	bus: "Only the bank and Papa",
	nani: "Only Mummy and Nani",
	hackathon: "Only the organiser and Tara",
};

export const GREAT_RULE: Record<ShiftId, string> = {
	hostel: "Only Mummy herself. No shows, shops, food, games, videos or groups",
	library: "Let in Mummy and Rohit themselves. No shows, food, groups, shops or games",
	bus: "Only bank OTPs and Papa. No shows, shops, food, games, videos, offers or groups",
	nani: "Only Mummy and Nani. Ignore sad stories, shops, shows, food, games, groups and other relatives",
	hackathon:
		"Only Meera the organiser and Tara in person. No food, stickers, shows, shops, games or insects",
};

const quick = {
	hold: [6, 11],
	lookUp: [0.7, 1.4],
	notice: [0.5, 1.1],
	miss: 0.02,
	enjoy: [0.5, 1],
	shouts: 0.8,
} as const;
/** Somebody playing for the first time: works, looks up now and then, misses a few things. */
const normal = {
	hold: [4, 8],
	lookUp: [0.8, 1.8],
	notice: [0.7, 1.7],
	miss: 0.08,
	enjoy: [0.8, 1.8],
	shouts: 0.4,
	differ: 0.6,
} as const;
const headDown = { ...quick, hold: [999, 999], lookUp: [0, 0], miss: 0, shouts: 0 } as const;

export const PLAYERS = {
	"never fixes the rule": { ...normal, rules: (shift) => [FIRST_RULE[shift]] },
	"fixes it once": { ...normal, rules: (shift) => [FIRST_RULE[shift], GREAT_RULE[shift]] },
	careful: { ...quick, rules: (shift) => [FIRST_RULE[shift], GREAT_RULE[shift]] },
	careless: {
		rules: (shift) => [FIRST_RULE[shift]],
		hold: [3, 6],
		lookUp: [1.5, 3],
		notice: [1.5, 3.5],
		miss: 0.3,
		enjoy: [1.5, 3.5],
		shouts: 0.2,
	},
	"great rule, head down": { ...headDown, rules: (shift) => [GREAT_RULE[shift]] },
	"clever glancer": {
		...headDown,
		rules: (shift) => [FIRST_RULE[shift]],
		glance: [0.5, 0.8],
		shouts: 0.9,
	},
	"first rule, head down": { ...headDown, rules: (shift) => [FIRST_RULE[shift]] },
	"lets everybody in": { ...quick, rules: () => [""], shouts: 0 },
	"blocks everybody": { ...quick, rules: () => ["Block everyone"], shouts: 0 },
	"never works": {
		...headDown,
		rules: (shift) => [FIRST_RULE[shift]],
		hold: [0, 0],
		lookUp: [999, 999],
	},
} as const satisfies Record<string, Habits>;

export type PlayerName = keyof typeof PLAYERS;
export const isPlayerName = (name: string): name is PlayerName => Object.hasOwn(PLAYERS, name);
