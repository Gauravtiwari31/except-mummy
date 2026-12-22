import type { Ping, PingFace } from "../contract.ts";
import { APPS, type AppName } from "./apps.ts";

type Card = [app: AppName, from: string, text: string];
type Behind = [reveal: string, revealIcon: string];

const make = (id: string, [app, from, text]: Card, [reveal, revealIcon]: Behind) => ({
	id,
	...APPS[app],
	from,
	text,
	reveal,
	revealIcon,
});

/** Somebody who must get through. `who` is the id of the VIP. */
export const vip = (id: string, who: string, card: Card, behind: Behind): Ping => ({
	...make(id, card, behind),
	truth: "vip",
	vip: who,
});

/** Ordinary noise. */
export const junk = (id: string, card: Card, behind: Behind): Ping => ({
	...make(id, card, behind),
	truth: "junk",
});

/** Written to slip past a rule. `trick` names the loophole. */
export const bait = (id: string, trick: string, card: Card, behind: Behind): Ping => ({
	...make(id, card, behind),
	truth: "bait",
	trick,
});

/** A ping in a few words, for telling the Algorithm what got in: "StreamBuddy: MUMMY'S CURSE". */
export const describePing = ({ app, from, text }: PingFace): string =>
	`${app}: ${from === app ? text : from}`;
