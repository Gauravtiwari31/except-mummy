import "./ui.css";
import type { Screens, ShiftId } from "../../shared/contract.ts";
import { setMuted } from "../sound.ts";
import { saved } from "../store.ts";
import { algorithmScreen } from "./algorithm.ts";
import { briefingScreen, type Screen, slateScreen } from "./briefing.ts";
import { h, ignoreHeldKeys } from "./dom.ts";
import { resultScreen } from "./result.ts";
import { statusBar } from "./status.ts";
import { titleScreen } from "./title.ts";

/** Finds an element that normally comes with the page, or makes it. */
function place(id: string): HTMLElement {
	const found = document.querySelector<HTMLElement>(`#${id}`);
	if (found) return found;
	const made = h("div", { id });
	document.body.append(made);
	return made;
}

/** Every page around the game. */
export function createScreens(root = place("screens"), game = place("game")): Screens {
	const bar = statusBar(game);
	const line = h("p", { class: "says", role: "status" });
	document.body.append(line);
	let fading = 0;
	/** What the player wrote last time on each evening, so that "Try again" starts from there. */
	const rules = new Map<ShiftId, string>();
	if (saved().muted) setMuted(true);

	/** Shows one screen, waits for its answer, then hands the keyboard back to the game. */
	async function show<T>({ element, done, focus }: Screen<T>): Promise<T> {
		root.replaceChildren(element);
		game.inert = true;
		ignoreHeldKeys();
		focus.focus({ preventScroll: true });
		const answer = await done;
		element.remove();
		game.inert = false;
		document.querySelector<HTMLElement>("#stage")?.focus({ preventScroll: true });
		return answer;
	}

	return {
		title: () => show(titleScreen()),
		briefing: (shift, setup) => show(briefingScreen(shift, setup, rules.get(shift.id))),
		slate: (rule, wordLimit) => show(slateScreen(rule, wordLimit)),
		algorithm: (reply, rule, wordLimit, log, unseen) => show(algorithmScreen(reply, rule, wordLimit, log, unseen)),
		result(result) {
			if (result.rule) rules.set(result.shift.id, result.rule);
			return show(resultScreen(result));
		},
		status: bar.show,
		onButton: bar.onButton,
		say(text) {
			line.textContent = text;
			line.classList.add("shown");
			clearTimeout(fading);
			fading = window.setTimeout(() => line.classList.remove("shown"), 4200);
		},
	};
}
