import type { Decision } from "../../shared/contract.ts";
import { INK } from "../draw/ink.ts";
import { KIND_INK } from "../draw/ping.ts";
import { play } from "../sound.ts";
import { isTouch } from "./briefing.ts";
import { calm, h, ignoreHeldKeys, wait } from "./dom.ts";
import { icon } from "./print.ts";

const MOST = 6;
/** Seconds between two cards, and how long the last one stays. */
const BEAT = 0.5;
const LAST = 1.7;

function verdict({ ping, letIn }: Decision): string {
	if (ping.truth === "vip") return letIn ? "The real one." : "That was the real one.";
	return letIn ? `Really: ${ping.reveal}` : "";
}

function card(decision: Decision, place: number): HTMLElement {
	const { ping, letIn } = decision;
	const wrong = letIn !== (ping.truth === "vip");
	const element = h(
		"li",
		{ class: wrong ? "wrong" : "" },
		h("header", {}, icon(ping.icon, 24), h("span", {}, ping.app)),
		h("b", {}, ping.from),
		h("p", {}, ping.text),
		verdict(decision) !== "" && h("small", {}, verdict(decision)),
		h("span", { class: letIn ? "mark in" : "mark out" }, letIn ? "IN" : "OUT"),
	);
	const ink = KIND_INK[ping.kind];
	element.style.setProperty("--ink", ink === INK.cream ? INK.gold : ink);
	element.style.setProperty("--turn", `${((place * 5) % 7) - 3}deg`);
	return element;
}

/** What happened at the door while the player was working. Any key or tap ends it at once. */
export function whileYouWereWorking(parent: HTMLElement, unseen: Decision[]): Promise<void> {
	if (unseen.length === 0) return Promise.resolve();
	const cards = h("ul", {});
	const layer = h(
		"div",
		{ class: "missed-cards", role: "status" },
		h("h2", {}, "While you were working"),
		cards,
		h("p", { class: "go-on" }, isTouch() ? "Tap to go on" : "Any key to go on"),
	);
	parent.append(layer);

	const { promise, resolve } = Promise.withResolvers<void>();
	let over = false;
	const finish = (): void => {
		if (over) return;
		over = true;
		removeEventListener("keydown", onKey, true);
		layer.remove();
		resolve();
	};
	function onKey(event: KeyboardEvent): void {
		// Nothing typed here may reach the slate underneath. A key still held from working is not an answer.
		event.preventDefault();
		event.stopPropagation();
		if (event.repeat) return;
		finish();
		ignoreHeldKeys();
	}
	addEventListener("keydown", onKey, true);
	layer.addEventListener("pointerdown", (event) => {
		event.preventDefault();
		finish();
	});

	void (async () => {
		await wait(0.25);
		for (const [place, decision] of unseen.slice(-MOST).entries()) {
			if (over) return;
			cards.append(card(decision, place));
			play("stamp");
			await wait(calm.matches ? 0.2 : BEAT);
		}
		await wait(LAST);
		finish();
	})();
	return promise;
}
