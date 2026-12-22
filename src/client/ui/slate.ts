import { countWords, LIMITS } from "../../shared/contract.ts";
import { play } from "../sound.ts";
import { calm, h } from "./dom.ts";
import { block, chalkboard, mainButton, print, strip } from "./print.ts";

export interface SlateOptions {
	rule: string;
	wordLimit: number;
	/** What the button says when the rule is fine. */
	go: string;
	/** Rules to tap, for people who would rather not type. */
	examples?: string[];
	onDone(rule: string): void;
}
export interface Slate {
	element: HTMLElement;
	input: HTMLTextAreaElement;
	button: HTMLButtonElement;
	readonly value: string;
	/** Draws a red circle round these words, if they are still in the rule. */
	circle(words: string): void;
	/** Runs a finger under the words, one after the other. Returns how to stop. */
	readAloud(): () => void;
	submit(): void;
}

/** A loop as if drawn quickly with a marker: a bit more than once round. */
const LOOP =
	"M8 46C2 18 44 3 104 4c62 0 92 16 90 44-2 30-44 46-98 46C42 95 2 80 6 48 9 24 46 9 88 6";

function loop(): SVGSVGElement {
	const space = "http://www.w3.org/2000/svg";
	const svg = document.createElementNS(space, "svg");
	svg.setAttribute("viewBox", "0 0 200 100");
	svg.setAttribute("preserveAspectRatio", "none");
	svg.setAttribute("class", calm.matches ? "loop" : "loop drawing");
	const path = document.createElementNS(space, "path");
	path.setAttribute("d", LOOP);
	path.setAttribute("pathLength", "1");
	svg.append(path);
	return svg;
}

/**
 * The slate with the rule in chalk. What you see is a copy of the text lying under an
 * invisible text field, so that extra words can be crossed out and others circled.
 */
export function slateEditor({ rule, wordLimit, go, examples = [], onDone }: SlateOptions): Slate {
	const chalk = h("div", { class: "chalk", "aria-hidden": "true" });
	const input = h("textarea", {
		class: "chalk-input",
		"aria-label": `Your rule for the bouncer, up to ${wordLimit} words`,
		maxlength: LIMITS.ruleChars,
		rows: 1,
		spellcheck: "false",
		autocomplete: "off",
		autocapitalize: "sentences",
		enterkeyhint: "done",
	});
	input.value = rule;
	const count = h("p", { class: "count", role: "status" });
	const button = h("button", { class: "button big", type: "button", "data-main": true });
	let circled = "";
	let reading = -1;

	const clean = () => input.value.replace(/\s+/g, " ").trim();
	const extra = () => Math.max(0, countWords(input.value) - wordLimit);

	/** Writes the chalk copy: normal words, crossed out ones, and the one the Algorithm used. */
	const write = () => {
		const text = input.value;
		const from = circled ? text.toLowerCase().indexOf(circled.toLowerCase()) : -1;
		const to = from + circled.length;
		const parts: Node[] = [];
		let ring: HTMLElement | null = null;
		let words = 0;
		for (const { 0: piece, index } of text.matchAll(/\s+|\S+/g)) {
			const isWord = /\S/.test(piece);
			if (isWord) words++;
			const over = isWord && words > wordLimit;
			const inRing = from >= 0 && index < to && index + piece.length > from;
			const node = isWord
				? h(over ? "s" : "span", { class: reading === words - 1 ? "read" : undefined }, piece)
				: document.createTextNode(piece);
			if (inRing) {
				if (!ring) {
					ring = h("span", { class: "ring" }, loop());
					parts.push(ring);
				}
				ring.append(node);
			} else parts.push(node);
		}
		chalk.replaceChildren(...parts);
		if (!text) chalk.append(h("span", { class: "nothing" }, "Nothing here. Everyone is welcome."));
		// A line break at the very end only counts when something follows it.
		if (text.endsWith("\n")) chalk.append("\u200b");

		const total = countWords(text);
		const tooMany = extra();
		count.textContent = `${total} of ${wordLimit} words`;
		count.classList.toggle("over", tooMany > 0);
		const wanted =
			tooMany > 0
				? `Remove ${tooMany} ${tooMany === 1 ? "word" : "words"}`
				: total === 0
					? "Let everyone in"
					: go;
		if (label.textContent !== wanted) label.textContent = wanted;
		button.setAttribute("aria-disabled", String(tooMany > 0));
		const look = tooMany > 0 ? "stop" : "go";
		if (button.dataset.look !== look) {
			button.dataset.look = look;
			print(button, tooMany > 0 ? STOP : mainButton);
		}
		// Long rules get smaller letters, so that they always fit. A phone fits fewer.
		const fits = matchMedia("(max-width: 560px)").matches ? 32 : 52;
		board.dataset.size = text.length > fits * 1.9 ? "small" : text.length > fits ? "medium" : "large";
		scrollTogether();
	};
	const scrollTogether = () => {
		chalk.scrollTop = input.scrollTop;
	};
	const label = h("span");
	button.append(label);
	const board = print(h("div", { class: "slate" }, chalk, input, count), chalkboard);

	const submit = () => {
		if (extra() > 0) {
			board.classList.remove("shake");
			// Reading the size restarts the animation.
			void board.offsetWidth;
			board.classList.add("shake");
			return;
		}
		play("stamp");
		onDone(clean());
	};
	input.addEventListener("input", () => {
		// One line of chalk: pasted line breaks become spaces.
		if (/[\n\r\t]/.test(input.value)) {
			const at = input.selectionStart;
			input.value = input.value.replace(/[\n\r\t]+/g, " ");
			input.setSelectionRange(at, at);
		}
		play("chalk");
		write();
	});
	input.addEventListener("scroll", scrollTogether);
	input.addEventListener("keydown", (event) => {
		// Space may still be held from working at the desk. That must not fill the rule with blanks.
		if (event.key === " " && event.repeat) event.preventDefault();
		if (event.key !== "Enter" || event.isComposing) return;
		event.preventDefault();
		submit();
	});
	button.addEventListener("click", submit);

	const ideas =
		examples.length > 0 &&
		h(
			"div",
			{ class: "ideas" },
			h("span", {}, "Or try"),
			...examples.map((example) =>
				print(
					h(
						"button",
						{
							class: "idea",
							type: "button",
							onclick: () => {
								play("chalk");
								input.value = example;
								write();
								input.focus();
								input.setSelectionRange(example.length, example.length);
							},
						},
						example,
					),
					strip(),
				),
			),
		);

	const element = h(
		"div",
		{ class: "slate-editor" },
		board,
		ideas,
		h(
			"div",
			{ class: "slate-foot" },
			button,
			h("p", { class: "secret" }, "An AI reads your rule. Keep secrets out of it."),
		),
	);
	write();
	return {
		element,
		input,
		button,
		get value() {
			return clean();
		},
		circle(words) {
			circled = words.trim();
			write();
		},
		readAloud() {
			const step = () => {
				reading = (reading + 1) % Math.max(1, countWords(input.value) + 1);
				write();
			};
			const timer = setInterval(step, 260);
			return () => {
				clearInterval(timer);
				reading = -1;
				write();
			};
		},
		submit,
	};
}

const STOP = block("#a89d84", 4.5);
