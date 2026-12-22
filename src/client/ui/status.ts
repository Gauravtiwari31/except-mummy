import type { WorldView } from "../../shared/contract.ts";
import { INK } from "../draw/ink.ts";
import { isMuted } from "../sound.ts";
import { keep } from "../store.ts";
import { h } from "./dom.ts";
import { block, chalkboard, icon, print } from "./print.ts";

export type StatusButton = "slate" | "oye" | "pause" | "mute";

/** The bar above the game. On a phone the two buttons used most sit at the bottom, near the thumbs. */
export function statusBar(game: HTMLElement): {
	show(view: WorldView): void;
	onButton(handler: (button: StatusButton) => void): void;
} {
	let press: (button: StatusButton) => void = () => {};

	/** Reacts when touched, not when let go: a second thumb never makes a click. */
	const button = (name: StatusButton, label: string, ...inside: Node[]) => {
		const element = h(
			"button",
			{ class: `bar-button ${name}`, type: "button", "aria-label": label },
			...inside,
		);
		element.addEventListener("pointerdown", (event) => {
			event.preventDefault();
			if (event.button === 0) press(name);
		});
		// The game keeps the keyboard.
		element.addEventListener("mousedown", (event) => event.preventDefault());
		element.addEventListener("click", (event) => {
			if (event.detail !== 0) return;
			document.querySelector<HTMLElement>("#stage")?.focus({ preventScroll: true });
			press(name);
		});
		return element;
	};

	const clock = h("b", { class: "clock" });
	const left = h("span");
	const fill = h("i");
	const percent = h("span");
	const flow = h("b", { class: "flow" });
	const wave = h("span", { class: "wave" });
	const rule = h("span", { class: "rule" });
	const oyes = h("span");
	const speaker = [icon("🔊", 28), icon("🔇", 28)];
	const slate = print(button("slate", "Change the rule", h("small", {}, "Rule"), rule), chalkboard);
	const oye = print(
		button("oye", "Shout Oye! to overrule the bouncer", h("b", {}, "Oye!"), oyes),
		block(INK.red, 4),
	);
	const mute = button("mute", "Sound", ...speaker);

	game.prepend(
		h(
			"div",
			{ class: "meters" },
			h("div", { class: "time" }, clock, left),
			h("div", { class: "work" }, h("div", { class: "work-bar" }, fill), percent),
			flow,
			wave,
		),
		h("div", { class: "tools" }, slate, oye),
		h("div", { class: "corner" }, button("pause", "Pause", h("b", {}, "II")), mute),
	);

	/** Touches the page only when something changed: this runs on every frame. */
	const shown = new Map<Element, string>();
	const write = (element: Element, text: string) => {
		if (shown.get(element) === text) return;
		shown.set(element, text);
		element.textContent = text;
	};
	let done = -1;
	let quiet: boolean | null = null;
	return {
		show(view) {
			write(clock, view.clock);
			write(left, `${Math.max(0, Math.ceil(view.minutesLeft))} min left`);
			write(percent, `${Math.floor(view.work * 100)}% done`);
			write(flow, `x${view.flow.toFixed(1)}`);
			write(wave, `Wave ${view.wave}/${view.waves}`);
			write(rule, view.rule || "No rule");
			write(oyes, `${view.oyes} left`);
			const work = Math.round(view.work * 500) / 500;
			if (work !== done) {
				done = work;
				fill.style.transform = `scaleX(${work})`;
			}
			oye.classList.toggle("spent", view.oyes === 0);
			flow.classList.toggle("on", view.focusing);
			if (quiet !== isMuted()) {
				quiet = isMuted();
				speaker[0].hidden = quiet;
				speaker[1].hidden = !quiet;
				mute.setAttribute("aria-pressed", String(quiet));
				keep({ muted: quiet });
			}
		},
		onButton(handler) {
			press = handler;
		},
	};
}
