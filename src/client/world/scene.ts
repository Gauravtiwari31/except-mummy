import type { Ping, Vip, World, WorldOptions } from "../../shared/contract.ts";

export type ActorState =
	/** Outside, walking up or waiting. */
	| "queue"
	/** In front of the bouncer. */
	| "door"
	| "kicked"
	/** Allowed in, crossing the street to the door. */
	| "entering"
	/** Junk creeping towards the desk. */
	| "intruding"
	| "tugging"
	| "flicked"
	/** Somebody who matters, bringing something. */
	| "visiting"
	| "leaving"
	| "gone";

/** One ping with legs. x and y are where its feet are, in the units of its panel. */
export interface Actor {
	readonly ping: Ping;
	/** The ping whose verdict counts. Only different for reminders. */
	readonly judgedAs: Ping;
	/** 0 to 1, fixed for life, so that no two look or walk quite the same. */
	readonly quirk: number;
	state: ActorState;
	place: "street" | "room";
	x: number;
	y: number;
	vx: number;
	vy: number;
	angle: number;
	spin: number;
	/** Seconds in the current state. */
	t: number;
	/** Distance walked, which drives the legs. */
	walked: number;
	moving: boolean;
	/** Seconds until it turns up. */
	delay: number;
}

export type DoorPhase =
	| "empty"
	| "stepping"
	/** The answer isn't back yet. He scratches his head and the clock stops. */
	| "waiting"
	| "reading"
	| "unsure"
	| "stamped"
	| "acting";

export interface Door {
	phase: DoorPhase;
	/** Seconds in the current phase. */
	t: number;
	actor: Actor | null;
	/** What the stamp says. Null until there is one. */
	letIn: boolean | null;
	flipped: boolean;
	matched: string[];
	/** How sure he is of the stamp, 0.5 to 1. Null when nobody asked an AI. */
	sure: number | null;
}

export interface Trap {
	ping: Ping;
	/** 1 for the first time this shift. */
	times: number;
	t: number;
	minutes: number;
	/** 0 to 1: how long "Put it down" has been held. */
	hold: number;
	dodgesLeft: number;
	/** Whatever is being held must be let go before it counts. */
	mustRelease: boolean;
	/** Where the button is, 0 to 1 across and down. */
	spot: { x: number; y: number };
}

export interface Call {
	vip: Vip;
	t: number;
}

/** Everything the drawing needs. Read it, never write to it. */
export interface Scene {
	/** Seconds since the shift began, slowed down while the slate is open. */
	time: number;
	actors: Actor[];
	door: Door;
	trap: Trap | null;
	call: Call | null;
	/** Seconds of chai left. */
	chai: number;
	/** Seconds since the last "Oye!". */
	sinceShout: number;
	/** Exact game minutes, for the wall clock. */
	elapsed: number;
	minutes: number;
	clockStopped: boolean;
	/** The very first visitor of the first evening. He is judged with the lights on and the clock stopped. */
	lesson: boolean;
	/** "idle" is before a wave and between waves. */
	phase: "idle" | "wave" | "over";
}

export interface GameWorldOptions extends WorldOptions {
	/** Three in a normal shift. Infinity for the all-nighter. */
	waves?: number;
	/** The wave to start with, for test links. */
	firstWave?: number;
	/** Extra game minutes for every wave survived. */
	minutesPerWave?: number;
}

export interface GameWorld extends World {
	readonly scene: Scene;
}
