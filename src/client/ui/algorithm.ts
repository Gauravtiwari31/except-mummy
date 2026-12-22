import type { Decision, Ping, ShiftLog, WaveReply } from "../../shared/contract.ts";
import { INK } from "../draw/ink.ts";
import { play } from "../sound.ts";
import { isTouch, type Screen } from "./briefing.ts";
import { h, typeOut } from "./dom.ts";
import { algorithmFace } from "./faces.ts";
import { whileYouWereWorking } from "./missed.ts";
import { icon, paper, print } from "./print.ts";
import { slateEditor } from "./slate.ts";

const SHOWN = 4;

/** The latest few at the door, newest first. */
function list(title: string, pings: Ping[], nobody: string): HTMLElement {
	const latest = pings.slice(-SHOWN).reverse();
	const more = pings.length - latest.length;
	return h(
		"div",
		{ class: "crowd" },
		h("h3", {}, title),
		h(
			"ul",
			{},
			...latest.map((ping) => h("li", {}, icon(ping.icon, 26), h("span", {}, ping.from))),
			more > 0 && h("li", {}, `and ${more} more`),
			pings.length === 0 && h("li", {}, nobody),
		),
	);
}

/** Between waves. The player can already edit while the Algorithm is still reading. */
export function algorithmScreen(
	reply: Promise<WaveReply>,
	rule: string,
	wordLimit: number,
	log: ShiftLog,
	unseen: Decision[] = [],
): Screen<string> {
	const { promise, resolve } = Promise.withResolvers<string>();
	let talking = false;
	let left = false;
	const slate = slateEditor({
		rule,
		wordLimit,
		go: "Back to work",
		onDone: (next) => {
			left = true;
			resolve(next);
		},
	});
	const taunt = h(
		"p",
		{ class: "taunt", role: "status" },
		rule ? "Let me read your rule..." : "No rule? How generous.",
	);
	const note = h("p", { class: "note" });
	const element = h(
		"section",
		{ class: "screen sheet algorithm", "data-screen": "algorithm", "aria-label": "The Algorithm" },
		h(
			"div",
			{ class: "columns" },
			h(
				"div",
				{ class: "column" },
				h(
					"header",
					{},
					h("p", { class: "kicker" }, "He makes the notifications"),
					h("h2", {}, "The Algorithm"),
				),
				h(
					"div",
					{ class: "speaker" },
					algorithmFace(() => talking),
					print(h("div", { class: "bubble" }, taunt, note), paper(INK.cream, INK.red)),
				),
			),
			h(
				"div",
				{ class: "column" },
				h("h3", { class: "on-dark" }, "Fix your rule before he comes back"),
				slate.element,
				print(
					h(
						"div",
						{ class: "panel crowds" },
						list("Got in", log.letIn, "Nobody"),
						list("Kept out", log.keptOut, "Nobody"),
					),
					paper(INK.cream, INK.gold),
				),
			),
		),
	);

	const stopReading = slate.readAloud();
	// He may think while the player looks at what came to the door.
	const looked = whileYouWereWorking(element, unseen);
	void Promise.all([reply, looked]).then(async ([answer]) => {
		stopReading();
		if (left) return;
		talking = true;
		if (answer.source === "backup")
			note.textContent = "The AI is asleep, so this one was written in advance.";
		if (answer.source === "saved")
			note.textContent = "Saved: he wrote this one on an earlier evening.";
		await typeOut(taunt, answer.taunt, () => left);
		talking = false;
		if (left || !answer.exploit) return;
		play("chalk");
		slate.circle(answer.exploit);
	}, stopReading);
	return { element, done: promise, focus: isTouch() ? slate.button : slate.input };
}
