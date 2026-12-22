import { countWords, type Setup, type Shift } from "../../shared/contract.ts";
import { BOUNCER_IDS, BOUNCERS } from "../../shared/content/index.ts";
import { INK } from "../draw/ink.ts";
import { play } from "../sound.ts";
import { h } from "./dom.ts";
import { bouncerFace, vipFace } from "./faces.ts";
import { paper, print } from "./print.ts";
import { slateEditor } from "./slate.ts";

export interface Screen<T> {
	element: HTMLElement;
	done: Promise<T>;
	focus: HTMLElement;
}

/** On a phone the keyboard would cover half the page, so there it waits for a tap. */
export const isTouch = (): boolean => matchMedia("(pointer: coarse)").matches;

/** 1320 becomes "10 PM". */
function hour(minutes: number): string {
	const hours = Math.floor(minutes / 60) % 24;
	const rest = minutes % 60;
	const shown = `${hours % 12 || 12}${rest ? `:${String(rest).padStart(2, "0")}` : ""}`;
	return `${shown} ${hours < 12 ? "AM" : "PM"}`;
}

/** A few rules to tap. None of them is the best one. */
function examplesFor({ vips, wordLimit }: Shift): string[] {
	const names = vips.map(({ name }) => name.split(",")[0].replace(/^The /, "the "));
	const ideas = [
		`Only ${names.join(" and ")}`,
		`Family only. No offers, no games`,
		`Real people yes, apps no`,
	];
	return ideas.filter((idea) => countWords(idea) <= wordLimit);
}

/** The first slate is already filled in, with the obvious rule. It is a trap. */
export const FIRST_RULE = "Block everyone except Mummy";

export function briefingScreen(shift: Shift, setup: Setup, lastRule?: string): Screen<string> {
	const { promise, resolve } = Promise.withResolvers<string>();
	const slate = slateEditor({
		rule: lastRule ?? (shift.id === "hostel" ? FIRST_RULE : ""),
		wordLimit: shift.wordLimit,
		go: "Open the door",
		examples: examplesFor(shift),
		onDone: resolve,
	});
	slate.input.addEventListener("focus", () => slate.input.select(), { once: true });

	const about = (id: Setup["bouncer"]) => {
		const { name, about, weakness } = BOUNCERS[id];
		return h(
			"div",
			{ class: "who" },
			h("b", {}, name),
			h("span", {}, about),
			h("span", {}, weakness),
		);
	};
	const choose = shift.bouncer === "choose";
	/** On a phone the three faces have no room for this, so it is said once below them. */
	const trait = h("p", { class: "trait" }, BOUNCERS[setup.bouncer].weakness);
	const door = choose
		? BOUNCER_IDS.map((id) => {
				const radio = h("input", {
					type: "radio",
					name: "bouncer",
					checked: setup.bouncer === id,
					onchange: () => {
						play("tap");
						setup.bouncer = id;
						trait.textContent = BOUNCERS[id].weakness;
					},
				});
				return h("label", { class: "person pick" }, radio, bouncerFace(id), about(id));
			})
		: [h("div", { class: "person" }, bouncerFace(setup.bouncer), about(setup.bouncer))];

	const element = h(
		"section",
		{ class: "screen sheet briefing", "data-screen": "briefing", "aria-labelledby": "place" },
		h(
			"div",
			{ class: "columns" },
			h(
				"div",
				{ class: "column" },
				h(
					"header",
					{},
					h("p", { class: "kicker" }, `${setup.mode === "daily" ? "Today" : shift.day}, ${hour(shift.startsAt)}`),
					h("h2", { id: "place" }, shift.place),
				),
				print(
					h(
						"div",
						{ class: "panel" },
						h("h3", {}, "Let these people in"),
						...shift.vips.map((vip) =>
							h(
								"div",
								{ class: "person" },
								vipFace(vip),
								h("div", { class: "who" }, h("b", {}, vip.name), h("span", {}, vip.why)),
							),
						),
					),
					paper(INK.cream, INK.gold),
				),
				print(
					h(
						"div",
						{ class: choose ? "panel picks" : "panel" },
						h("h3", {}, choose ? "Pick your bouncer" : "On the door tonight"),
						...door,
						choose && trait,
					),
					paper(INK.gold, INK.red, INK.red),
				),
			),
			h(
				"div",
				{ class: "column" },
				h("h3", { class: "on-dark" }, "Write one rule for the door"),
				slate.element,
				h("p", { class: "tip" }, shift.tip),
			),
		),
	);
	return { element, done: promise, focus: isTouch() ? slate.button : slate.input };
}

/** The slate in the middle of a shift. Escape keeps the old rule. */
export function slateScreen(rule: string, wordLimit: number): Screen<string> {
	const { promise, resolve } = Promise.withResolvers<string>();
	const slate = slateEditor({ rule, wordLimit, go: "Hang it up", onDone: resolve });
	const element = h(
		"section",
		{
			class: "screen over-game",
			"data-screen": "slate",
			"aria-label": "Change the rule",
			onkeydown: (event: KeyboardEvent) => {
				if (event.key === "Escape") resolve(rule);
			},
		},
		h(
			"div",
			{ class: "alone" },
			h("h3", { class: "on-dark" }, "Change the rule"),
			slate.element,
			h(
				"button",
				{ class: "plain-link", type: "button", onclick: () => resolve(rule) },
				"Keep the old rule",
			),
		),
	);
	return { element, done: promise, focus: slate.input };
}
