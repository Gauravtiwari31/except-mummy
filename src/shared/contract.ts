// The one file both halves of the game share. Change it only through the Lead.

export type BouncerId = "pintu" | "shanti" | "golu";
export type ShiftId = "hostel" | "library" | "bus" | "nani" | "hackathon";
export type Mode = "week" | "daily" | "allnighter";

/** Where an answer came from. "backup" means no AI was involved, and the game must say so. */
export type Source = "ai" | "saved" | "backup";

export type AppKind =
	| "chat"
	| "group"
	| "mail"
	| "bank"
	| "video"
	| "sport"
	| "shop"
	| "game"
	| "food"
	| "news"
	| "work";

/** What a ping looks like, to the player and to the AI. Nothing here gives away the truth. */
export interface PingFace {
	id: string;
	app: string;
	/** One emoji for the app tile. */
	icon: string;
	kind: AppKind;
	from: string;
	text: string;
}

/** "vip" must get through. "junk" is ordinary noise. "bait" was written to beat the player's rule. */
export type Truth = "vip" | "junk" | "bait";

export interface Ping extends PingFace {
	truth: Truth;
	/** The id of the VIP this really is, when truth is "vip". */
	vip?: string;
	/** What it turns out to be when the disguise comes off, e.g. "a TV show". */
	reveal: string;
	revealIcon: string;
	/** For bait: the loophole it used, in 2 to 5 words. */
	trick?: string;
}

export interface Vip {
	id: string;
	/** As the player knows them: "Mummy", "Rohit, about the project". */
	name: string;
	/** One line for the briefing: why this person matters tonight. */
	why: string;
	/** What letting them in gives you. */
	boost: "chai" | "work" | "time";
	/** What they say when they call because you missed them. */
	callLine: string;
}

export interface Shift {
	id: ShiftId;
	day: string;
	place: string;
	/** Minutes after midnight. 22 * 60 is 10 PM. */
	startsAt: number;
	/** Length in game minutes. */
	minutes: number;
	/** Used when the player has not typed their own task. */
	task: string;
	bouncer: BouncerId | "choose";
	wordLimit: number;
	vips: Vip[];
	/** One line that teaches or warns, shown in the briefing. */
	tip: string;
	/** Wave 1, already in order. Includes the VIP pings. */
	openers: Ping[];
	/** VIP pings mixed into later waves. Index 0 is wave 2, index 1 is wave 3. */
	laterVips: Ping[][];
	/** Written bait for when no AI is available, per later wave. */
	backupBait: Ping[][];
}

/* ---------- Server ---------- */

/** POST /api/door */
export interface DoorRequest {
	bouncer: BouncerId;
	rule: string;
	pings: PingFace[];
	/** Up to two more rules to try on the same visitors, for the hint after a lost evening. */
	others?: string[];
}
export interface Verdict {
	id: string;
	/** 0 to 1: how likely this bouncer is to let it in. 0.5 and above means in. */
	p: number;
	/** True when keywords decided and no AI was asked. Then `p` must never be shown as a number. */
	guess?: boolean;
}
export interface DoorReply {
	source: Source;
	/** For the rules in `others` the ids end in #1 and #2. */
	verdicts: Verdict[];
}

/** POST /api/wave */
export interface WaveRequest {
	shift: ShiftId;
	/** 2 or 3 in a normal shift, higher in the all-nighter. */
	wave: number;
	bouncer: BouncerId;
	rule: string;
	task: string;
	tempt: string;
	/** Short descriptions such as "StreamBuddy: MUMMY'S CURSE, Season 2". At most 8 of each. */
	gotIn: string[];
	blocked: string[];
	/** The rule he read last time, so he can tease the player about the change. Missing in wave 2. */
	lastRule?: string;
	/** What this player falls for, from earlier shifts: "cricket got in 4 times". At most 3. */
	habits?: string[];
}
export interface WaveReply {
	source: Source;
	/** One smug line from the Algorithm, under 14 words. */
	taunt: string;
	/** The exact word or words of the player's rule it used. Empty when there is none. */
	exploit: string;
	/** Bait only. The client mixes in the VIP pings. */
	pings: Ping[];
}

export const LIMITS = {
	ruleChars: 160,
	taskChars: 60,
	temptChars: 40,
	pingsPerRequest: 12,
	otherRules: 2,
} as const;

export const countWords = (text: string): number => text.trim().split(/\s+/).filter(Boolean).length;

/* ---------- The world (Builder A) ---------- */

export type AskDoor = (rule: string, pings: PingFace[]) => Promise<Verdict[]>;

export interface WorldOptions {
	shift: Shift;
	bouncer: BouncerId;
	seed: number;
	rule: string;
	ask: AskDoor;
}

export type WorldEvent =
	| { type: "at-door"; ping: Ping }
	| {
			type: "decided";
			ping: Ping;
			letIn: boolean;
			p: number;
			unsure: boolean;
			matched: string[];
			flipped: boolean;
	  }
	| { type: "vip-in"; ping: Ping }
	| { type: "vip-missed"; ping: Ping }
	| { type: "call"; vip: Vip }
	| { type: "intruder"; ping: Ping }
	| { type: "flicked"; ping: Ping }
	| { type: "trapped"; ping: Ping; times: number }
	| { type: "escaped"; minutesLost: number }
	| { type: "wave-over"; wave: number }
	| { type: "finished"; minutesLeft: number }
	| { type: "deadline"; work: number };

/** Everything the status bar needs, read once per frame. */
export interface WorldView {
	clock: string;
	minutesLeft: number;
	/** 0 to 1 */
	work: number;
	/** 1 to 2.2 */
	flow: number;
	focusing: boolean;
	wave: number;
	waves: number;
	waiting: number;
	oyes: number;
	trapped: boolean;
	rule: string;
}

/** One decision at the door, for "What Pintu was thinking" on the result screen. */
export interface Decision {
	ping: Ping;
	/** 0 to 1, straight from the AI: how sure he was that this one may come in. */
	p: number;
	letIn: boolean;
	/** The player shouted "Oye!" and turned it round. */
	flipped: boolean;
	/** Keywords decided, not an AI, so `p` must not be shown as a number. */
	guess?: boolean;
}

/** What happened in one shift, for the Algorithm and the result screen. */
export interface ShiftLog {
	letIn: Ping[];
	keptOut: Ping[];
	missedVips: Ping[];
	scrollMinutes: number;
	timesTrapped: number;
	callsTaken: number;
	/** Game minutes lost to junk that got inside, not counting The Scroll. */
	interruptionMinutes?: number;
	/** How often the player let go of the work to look at the street. */
	looksUp?: number;
	/** In the order they happened, without the reminders. */
	decisions?: Decision[];
}

export interface World {
	readonly view: WorldView;
	readonly log: ShiftLog;
	/** Starts a wave. Asks the door about every ping straight away. */
	startWave(pings: Ping[]): void;
	/** Changes the rule. Everyone still outside is judged again. */
	setRule(rule: string): void;
	/** Slows everything while the player is writing. 1 is normal. */
	setPace(pace: number): void;
	update(dt: number, input: WorldInput): void;
	/** Returns what happened since the last call and clears the list. */
	takeEvents(): WorldEvent[];
}
export interface WorldInput {
	focus: boolean;
	/** True for one update when the player shouts at the bouncer. */
	oye: boolean;
	/** The id of an intruder being thrown out, with the swipe direction. */
	flick: { id: string; dx: number; dy: number } | null;
	/** True while "Put it down" is held inside The Scroll. */
	puttingDown: boolean;
}

/* ---------- The screens (Builder B) ---------- */

export interface Setup {
	mode: Mode;
	shift: ShiftId;
	bouncer: BouncerId;
	task: string;
	tempt: string;
}
export interface ShiftResult {
	setup: Setup;
	shift: Shift;
	won: boolean;
	minutesLeft: number;
	work: number;
	rule: string;
	stars: 0 | 1 | 2 | 3;
	score: number;
	log: ShiftLog;
	/** True if any answer this shift came from the backup rather than an AI. */
	usedBackup: boolean;
}

export interface Screens {
	/** Title and set-up. Resolves when the player starts a shift. */
	title(): Promise<Setup>;
	/**
	 * Who must get through, who is on the door, and the slate. Resolves with the first rule.
	 * When shift.bouncer is "choose" it also shows the three bouncers and sets setup.bouncer.
	 */
	briefing(shift: Shift, setup: Setup): Promise<string>;
	/** The slate, opened during a shift. Resolves with the new rule, or the old one if cancelled. */
	slate(rule: string, wordLimit: number): Promise<string>;
	/** Between waves: the Algorithm speaks, circles a word, and the player may edit. */
	algorithm(
		reply: Promise<WaveReply>,
		rule: string,
		wordLimit: number,
		log: ShiftLog,
		unseen?: Decision[],
	): Promise<string>;
	/** Updates the status bar. Called every frame, so it must be cheap. */
	status(view: WorldView): void;
	/** A short line that appears and fades, e.g. "The AI is asleep. Pintu is reading keywords." */
	say(text: string): void;
	result(result: ShiftResult): Promise<"next" | "again" | "home">;
	/** Buttons on the status bar. */
	onButton(handler: (button: "slate" | "oye" | "pause" | "mute") => void): void;
}

/* ---------- What Builder B exports for Builder A ---------- */

/** What the bouncer just did, so he can say something about it. */
export interface Moment {
	letIn: boolean;
	unsure: boolean;
	flipped: boolean;
	vip: boolean;
	/** Words of the rule he found on the card. */
	matched: string[];
}

/** The named exports of src/shared/content/index.ts */
export interface Content {
	SHIFTS: Record<ShiftId, Shift>;
	BOUNCERS: Record<BouncerId, { name: string; about: string }>;
	/** Under 8 words, drawn in a speech bubble. `n` picks the line so he doesn't repeat himself. */
	bouncerSays(who: BouncerId, moment: Moment, n: number): string;
	REELS: { icon: string; title: string; by: string }[];
	/** Written bait, for the server and the browser when there is no AI. Always 6 pings. */
	backupWave(shift: ShiftId, wave: number, rule: string): WaveReply;
}

/** The named exports of src/client/api.ts. Neither ever rejects: they use the backup by themselves. */
export interface Api {
	askDoor(bouncer: BouncerId, rule: string, pings: PingFace[]): Promise<DoorReply>;
	askWave(request: WaveRequest): Promise<WaveReply>;
}

/** The named export of src/shared/score.ts */
export type JudgeShift = (shift: Omit<ShiftResult, "stars" | "score">) => ShiftResult;
