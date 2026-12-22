import type { ShiftResult } from "../../shared/contract.ts";
import { TUNING } from "../world/tuning.ts";
import { matchedWords } from "../world/words.ts";

/** The one change to the rule that would have helped most. Used after a lost evening. */
export function adviceFor({ rule, shift, log }: Pick<ShiftResult, "rule" | "shift" | "log">): string {
	if (rule.trim() === "") return "You had no rule, so everybody got in. Start with who may come in.";

	const junk = log.letIn.filter((ping) => ping.truth !== "vip");
	const lostToJunk = (log.interruptionMinutes ?? 0) + log.scrollMinutes;
	const turnedAway = log.missedVips.at(-1);
	if (turnedAway && (junk.length === 0 || log.callsTaken * TUNING.call.minutes >= lostToJunk)) {
		const vip = shift.vips.find(({ id }) => id === turnedAway.vip) ?? shift.vips[0];
		const name = vip?.name.split(",")[0] ?? turnedAway.from;
		return `He turned ${name} away. Say in the rule that ${name} may always come in.`;
	}

	const users = new Map<string, string[]>();
	for (const ping of junk) {
		for (const word of matchedWords(rule, ping)) users.set(word, [...(users.get(word) ?? []), ping.from]);
	}
	const [abused] = [...users].sort((a, b) => b[1].length - a[1].length);
	if (abused) {
		const [word, who] = abused;
		const how = who.length === 1 ? `"${who[0]}" got in` : `${who.length} fakes got in`;
		return `${how} on the word "${word}". Say what the real one never does, like selling things or sending videos.`;
	}
	const last = junk.at(-1);
	if (last) return `"${last.from}" was really ${last.reveal}. Say who may come in, and shut the door to all the rest.`;

	const looks = log.looksUp ?? 0;
	return `Your rule held. You looked up ${looks} ${looks === 1 ? "time" : "times"}. Trust him and hold on longer.`;
}
