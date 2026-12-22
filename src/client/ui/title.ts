import { type BouncerId, LIMITS, type Setup, type ShiftId } from "../../shared/contract.ts";
import { BOUNCER_IDS, SHIFT_IDS, SHIFTS } from "../../shared/content/index.ts";
import { INK } from "../draw/ink.ts";
import { play, wakeSound } from "../sound.ts";
import { keep, saved, today } from "../store.ts";
import { h } from "./dom.ts";
import { drawPoster } from "./poster.ts";
import { animate, mainButton, paper, penOn, print, strip } from "./print.ts";

/** The same place and bouncer for everybody on the same day. */
export function dailySetup(date = today()): { shift: ShiftId; bouncer: BouncerId } {
	const days = Math.floor(Date.parse(`${date}T00:00:00Z`) / 86_400_000);
	return {
		shift: SHIFT_IDS[(days * 3) % SHIFT_IDS.length],
		bouncer: BOUNCER_IDS[(days * 2 + 1) % BOUNCER_IDS.length],
	};
}

type Choice = ShiftId | "daily";

/** A blank inside the sentence that grows with what is typed. */
function blank(label: string, value: string, example: string, max: number): HTMLInputElement {
	const input = h("input", {
		class: "blank",
		type: "text",
		"aria-label": label,
		placeholder: example,
		maxlength: max,
		autocomplete: "off",
		autocapitalize: "off",
		spellcheck: "false",
		enterkeyhint: "go",
	});
	input.value = value.slice(0, max);
	const fit = () => {
		input.style.width = `${Math.min(24, Math.max(example.length, input.value.length) + 1.5) * 0.52}em`;
	};
	input.addEventListener("input", fit);
	fit();
	return input;
}

/** The title is a poster with one sentence to finish and one button. */
export function titleScreen(): { element: HTMLElement; done: Promise<Setup>; focus: HTMLElement } {
	const { task, tempt, best, daily, streak } = saved();
	const picture = h("canvas", { class: "poster", "aria-hidden": "true" });
	animate(picture, (time, boil) => {
		const { clientWidth, clientHeight } = picture;
		const pen = penOn(picture, clientWidth, clientHeight);
		if (!pen) return;
		pen.boil = boil;
		drawPoster(pen, clientWidth, clientHeight, time);
	});

	const doing = blank(
		"What should you be doing right now?",
		task,
		"my assignment",
		LIMITS.taskChars,
	);
	const always = blank("What always gets you?", tempt, "cricket", LIMITS.temptChars);
	const start = print(
		h("button", { class: "button big", type: "submit", "data-main": true }, "Start"),
		mainButton,
	);

	// The first day without a star is the next one to play.
	let choice: Choice = SHIFT_IDS.find((id) => !best[id]?.stars) ?? "hostel";
	const tickets = h("div", {
		class: "tickets",
		role: "radiogroup",
		"aria-label": "Which evening?",
	});
	const choose = (next: Choice) => {
		choice = next;
		for (const ticket of tickets.querySelectorAll<HTMLElement>(".ticket")) {
			const chosen = ticket.dataset.choice === next;
			ticket.setAttribute("aria-checked", String(chosen));
			ticket.tabIndex = chosen ? 0 : -1;
			print(ticket, strip(chosen ? INK.gold : INK.cream));
		}
	};
	const ticket = (id: Choice, day: string, place: string, stars: number) =>
		h(
			"button",
			{
				class: "ticket",
				type: "button",
				role: "radio",
				"data-choice": id,
				onclick: () => {
					play("tap");
					choose(id);
				},
			},
			h("b", {}, day),
			h("span", {}, place),
			h(
				"span",
				{ class: "tiny-stars", "aria-label": `${stars} of 3 stars` },
				"★".repeat(stars) + "☆".repeat(3 - stars),
			),
		);
	for (const id of SHIFT_IDS)
		tickets.append(ticket(id, SHIFTS[id].day.slice(0, 3), SHIFTS[id].place, best[id]?.stars ?? 0));
	const played = daily?.date === today();
	tickets.append(
		ticket(
			"daily",
			"Today",
			streak > 1 ? `${streak} days in a row` : "Same for everyone",
			played ? daily.stars : 0,
		),
	);
	tickets.addEventListener("keydown", (event) => {
		const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
		if (!step) return;
		event.preventDefault();
		const all = [...tickets.querySelectorAll<HTMLElement>(".ticket")];
		const next =
			all[(all.findIndex((one) => one.dataset.choice === choice) + step + all.length) % all.length];
		choose(next.dataset.choice as Choice);
		next.focus();
	});
	choose(choice);

	const { promise, resolve } = Promise.withResolvers<Setup>();
	const form = h(
		"form",
		{
			class: "title-form",
			onsubmit: (event: SubmitEvent) => {
				event.preventDefault();
				wakeSound();
				play("stamp");
				const typed = { task: doing.value.trim(), tempt: always.value.trim() };
				keep(typed);
				const setup: Pick<Setup, "mode" | "shift" | "bouncer"> =
					choice === "daily"
						? { mode: "daily", ...dailySetup() }
						: {
								mode: "week",
								shift: choice,
								bouncer:
									SHIFTS[choice].bouncer === "choose"
										? "pintu"
										: (SHIFTS[choice].bouncer as BouncerId),
							};
				resolve({ ...setup, ...typed });
			},
		},
		print(
			h(
				"p",
				{ class: "sentence" },
				"I should be doing ",
				h("span", { class: "together" }, doing, ","),
				" but ",
				always,
				" always gets me.",
			),
			paper(INK.cream, INK.teal),
		),
		h("div", { class: "go" }, start, h("p", { class: "go-note" }, "Takes about two minutes.")),
		tickets,
	);

	const element = h(
		"section",
		{ class: "screen title", "data-screen": "title", "aria-label": "Except Mummy" },
		picture,
		h(
			"div",
			{ class: "title-words" },
			h("h1", {}, ...["Except", "Mummy"].map((word) => h("span", { "data-word": word }, word))),
			h(
				"p",
				{ class: "pitch" },
				"Your phone won't let you work. So hire a bouncer and write him one rule: everybody out, except your mother. Then hope he reads it the way you meant it.",
			),
			form,
		),
	);
	return { element, done: promise, focus: start };
}
