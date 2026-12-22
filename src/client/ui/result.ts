import type { ShiftResult } from "../../shared/contract.ts";
import { BOUNCERS, SHIFT_IDS } from "../../shared/content/index.ts";
import { STAR_REASONS, starsFor } from "../../shared/score.ts";
import { INK, star } from "../draw/ink.ts";
import { play } from "../sound.ts";
import { remember } from "../store.ts";
import { tryRules } from "../api.ts";
import { adviceFor } from "./advice.ts";
import type { Screen } from "./briefing.ts";
import { copy, h } from "./dom.ts";
import { block, chalkboard, icon, mainButton, paper, print } from "./print.ts";

type Choice = "next" | "again" | "home";

const minutes = (n: number): string =>
	`${Math.round(n)} ${Math.round(n) === 1 ? "minute" : "minutes"}`;

function headline({ won, minutesLeft, work }: ShiftResult): string {
	if (won) return `Work finished, with ${minutes(minutesLeft)} to spare.`;
	return `${Math.floor(work * 100)}% done. The deadline didn't wait.`;
}

function stars(result: ShiftResult): HTMLElement {
	const earned = starsFor(result);
	return h(
		"ul",
		{ class: "stars" },
		...STAR_REASONS.map((reason, i) =>
			h(
				"li",
				{ class: earned[i] ? "earned" : "" },
				print(
					h("span", {
						class: "star",
						role: "img",
						"aria-label": earned[i] ? "Star earned" : "No star",
					}),
					(pen, w, t) =>
						pen.shape(star(w / 2, t / 2, w * 0.56, w * 0.25, 5, -Math.PI / 2), {
							fill: earned[i] ? INK.gold : INK.cream,
							line: 4,
							sharp: true,
							seed: i + 3,
							shade: earned[i] ? INK.red : undefined,
							depth: 7,
						}),
				),
				h("span", {}, reason),
			),
		),
	);
}

/** Where the evening went, as one bar and a list. */
function evening({ shift, minutesLeft, log }: ShiftResult): HTMLElement {
	const scroll = Math.round(log.scrollMinutes);
	const bothered = Math.round(log.interruptionMinutes ?? 0);
	const spare = Math.max(0, Math.round(minutesLeft));
	const parts: [string, string, number][] = [
		["work", "At your desk", Math.max(0, shift.minutes - scroll - bothered - spare)],
		["bothered", "Interrupted", bothered],
		["scrolled", "In The Scroll", scroll],
		["spare", "To spare", spare],
	];
	const looks = log.looksUp ?? 0;
	return h(
		"div",
		{},
		h("h3", {}, "Where the evening went"),
		h(
			"div",
			{ class: "bar", "aria-hidden": "true" },
			...parts.map(([kind, , size]) => {
				const piece = h("i", { class: kind });
				piece.style.flexGrow = String(size);
				return piece;
			}),
		),
		h(
			"ul",
			{ class: "parts" },
			...parts.map(([kind, label, size]) => h("li", { class: kind }, `${label}: ${size} min`)),
		),
		h(
			"p",
			{},
			`You looked up ${looks} ${looks === 1 ? "time" : "times"} and took ${log.callsTaken} ${log.callsTaken === 1 ? "call" : "calls"}.`,
		),
	);
}

/** Every decision with how sure he was. The numbers come straight from the AI. */
function thinking({ log, setup, usedBackup }: ShiftResult): HTMLElement | false {
	const { decisions = [] } = log;
	if (decisions.length === 0) return false;
	return h(
		"div",
		{},
		h("h3", {}, `What ${BOUNCERS[setup.bouncer].name} was thinking`),
		h(
			"p",
			{},
			usedBackup
				? "The AI was asleep for part of this shift, so some of these are keyword guesses."
				: "How sure he was each time, straight from the AI.",
		),
		h(
			"ol",
			{ class: "decisions", tabindex: 0, "aria-label": "Decisions at the door" },
			...decisions.map(({ ping, p, letIn, flipped, guess }) =>
				h(
					"li",
					{ class: letIn ? "in" : "out" },
					icon(ping.icon, 26),
					h(
						"span",
						{ class: "from" },
						h("b", {}, ping.from),
						h("small", {}, ping.truth === "vip" ? "the real one" : `really ${ping.reveal}`),
					),
					h(
						"span",
						{ class: "sure" },
						guess ? "guess" : `${Math.round(Math.max(p, 1 - p) * 100)}%`,
					),
					h("span", { class: "stamp" }, letIn ? "IN" : "OUT", flipped && " (Oye!)"),
				),
			),
		),
	);
}

export function resultScreen(result: ShiftResult): Screen<Choice> {
	const { setup, shift, won, rule, log } = result;
	const { promise, resolve } = Promise.withResolvers<Choice>();
	const isBest = remember(result);
	const missed = [
		...new Set(
			log.missedVips.map((ping) => shift.vips.find(({ id }) => id === ping.vip)?.name ?? ping.from),
		),
	];
	const hasNext = setup.mode === "week" && shift.id !== SHIFT_IDS.at(-1);
	const dayName = setup.mode === "daily" ? "Today" : shift.day;
	const forward: Choice = won && hasNext ? "next" : "again";

	const button = (label: string, action: () => void, main = false) =>
		print(
			h(
				"button",
				{
					class: main ? "button big" : "button quiet",
					type: "button",
					"data-main": main,
					onclick: action,
				},
				label,
			),
			main ? mainButton : block(INK.cream, 4, INK.mint),
		);
	const leave = (choice: Choice) => () => {
		play("stamp");
		resolve(choice);
	};
	const told = h("p", { class: "told", role: "status" });
	const copyAs = (text: string, thanks: string) => async () => {
		play("tap");
		told.textContent = (await copy(text)) ? thanks : "Your browser did not allow copying.";
	};
	const share = [
		`Except Mummy, ${dayName}: ${"★".repeat(result.stars)}${"☆".repeat(3 - result.stars)}`,
		headline(result),
		rule ? `My rule: "${rule}"` : "I had no rule at all.",
		location.origin,
	].join("\n");
	const hint = h(
		"p",
		{ class: "advice", role: "status" },
		`${BOUNCERS[setup.bouncer].name} is reading your rule again...`,
	);
	if (!won) void adviceFor(result, tryRules).then((text) => hint.replaceChildren(text));
	const main = button(forward === "next" ? "One more shift" : won ? "Play again" : "Try again", leave(forward), true);

	const element = h(
		"section",
		{ class: "screen sheet result", "data-screen": "result", "aria-labelledby": "ending" },
		h(
			"div",
			{ class: "columns" },
			h(
				"div",
				{ class: "column" },
				h(
					"header",
					{},
					h(
						"p",
						{ class: "kicker" },
						`${dayName}, ${shift.place}${isBest && won ? ". Your best yet" : ""}`,
					),
					h("h2", { id: "ending" }, won ? "Done!" : result.work >= 0.75 ? "So close!" : "Too late"),
					h("p", { class: "on-dark" }, headline(result)),
				),
				stars(result),
				missed.length > 0 && h("p", { class: "missed" }, `You missed ${missed.join(" and ")}.`),
				print(
					h("div", { class: "final-rule" }, h("p", {}, rule || "No rule. Everyone was welcome.")),
					chalkboard,
				),
				h(
					"div",
					{ class: "buttons" },
					rule !== "" &&
						button(
							"Copy my rule",
							copyAs(
								rule,
								"Copied. Now open Do Not Disturb on your real phone and allow only these people.",
							),
						),
					button("Copy result", copyAs(share, "Copied. Send it to someone who should be working.")),
				),
				told,
				!won && hint,
				h(
					"div",
					{ class: "buttons" },
					main,
					forward === "next" && button("Play again", leave("again")),
					button("All evenings", leave("home")),
				),
			),
			h(
				"div",
				{ class: "column" },
				print(
					h("div", { class: "panel" }, evening(result), thinking(result)),
					paper(INK.cream, INK.gold),
				),
			),
		),
	);
	return { element, done: promise, focus: main };
}
