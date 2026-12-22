import type { ShiftResult } from "./contract.ts";

/** What each star is for. The result screen shows these words next to them. */
export const STAR_REASONS = [
	"Finished on time",
	"Missed nobody",
	"Stayed out of The Scroll",
] as const;

/** Which stars were earned. Without finishing there are none. */
export const starsFor = ({ won, log }: Pick<ShiftResult, "won" | "log">): boolean[] =>
	won ? [true, log.missedVips.length === 0, log.timesTrapped === 0] : [false, false, false];

/** Works out the stars and the score of a finished shift. */
export function judgeShift(shift: Omit<ShiftResult, "stars" | "score">): ShiftResult {
	const earned = starsFor(shift).filter(Boolean).length;
	const stars = earned as ShiftResult["stars"];
	// Minutes to spare are what counts. Work done is only a consolation for those who didn't finish.
	const score = shift.won
		? 500 + Math.round(shift.minutesLeft) * 20 + stars * 100
		: Math.round(Math.min(1, Math.max(0, shift.work)) * 400);
	return { ...shift, stars, score };
}
