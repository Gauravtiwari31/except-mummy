import { backupDoor, backupWave } from "../shared/content/index.ts";
import type { Api, JudgeShift, Screens } from "../shared/contract.ts";

/** Plain stand-ins for the real screens, server and score, until those are ready. */

const wait = (ms: number): Promise<void> => new Promise((done) => setTimeout(done, ms));

function card(title: string, lines: string[], rule: string | null, button: string): Promise<string> {
	return new Promise((done) => {
		const form = document.createElement("form");
		form.style.cssText =
			"position:fixed;z-index:30;left:50%;top:50%;translate:-50% -50%;width:min(88vw,460px);padding:22px;background:#F4E6C3;border:5px solid #1C1714;box-shadow:8px 8px 0 #1C1714;font:600 22px Khand;color:#1C1714";
		const heading = document.createElement("h2");
		heading.textContent = title;
		heading.style.cssText = "margin:0 0 8px;font:400 34px 'Rozha One';color:#D8392B";
		form.append(heading, ...lines.map((line) => Object.assign(document.createElement("p"), { textContent: line })));
		const box = document.createElement("textarea");
		if (rule !== null) {
			box.value = rule;
			box.maxLength = 160;
			box.style.cssText = "width:100%;box-sizing:border-box;height:92px;font:700 24px Kalam;background:#1C1714;color:#F4E6C3;padding:10px";
			form.append(box);
		}
		const go = Object.assign(document.createElement("button"), { textContent: button });
		go.style.cssText = "display:block;margin-top:14px;padding:8px 22px;font:700 24px Khand;background:#F2A81D;border:4px solid #1C1714";
		form.append(go);
		const close = (event: Event): void => {
			event.preventDefault();
			form.remove();
			done(box.value);
		};
		form.addEventListener("submit", close);
		form.addEventListener("keydown", (event) => {
			if (event.key === "Enter") close(event);
		});
		document.body.append(form);
		(rule === null ? go : box).focus();
		box.select();
	});
}

export const createScreens = (): Screens => ({
	async title() {
		await card("Except Mummy", ["Your phone will not stop. One of these is your mother."], null, "Start");
		return { mode: "week", shift: "hostel", bouncer: "pintu", task: "", tempt: "" };
	},
	briefing: (shift) => card(`${shift.day}, ${shift.place}`, [shift.tip], "Block everyone except Mummy", "Open the door"),
	slate: (rule) => card("Change the rule", [], rule, "Done"),
	async algorithm(reply, rule) {
		const { taunt, exploit } = await reply;
		return card("The Algorithm", [taunt, exploit ? `He used your word: ${exploit}` : ""], rule, "Send them in");
	},
	status: () => {},
	say: (text) => console.info(text),
	async result({ won, minutesLeft, work }) {
		const line = won ? `Done, with ${minutesLeft} minutes to spare.` : `Time is up at ${Math.floor(work * 100)}%.`;
		await card(won ? "Done" : "Too late", [line], null, "Again");
		return "again";
	},
	onButton: () => {},
});

export const api: Api = {
	async askDoor(bouncer, rule, pings) {
		await wait(300 + Math.random() * 600);
		return { source: "ai", verdicts: backupDoor(bouncer, rule, pings) };
	},
	async askWave({ shift, wave, rule }) {
		await wait(900);
		return { ...backupWave(shift, wave, rule), source: "ai" };
	},
};

export const judgeShift: JudgeShift = (shift) => ({
	...shift,
	stars: shift.won ? (shift.minutesLeft >= 15 ? 3 : shift.minutesLeft >= 6 ? 2 : 1) : 0,
	score: Math.round(shift.work * 100) + shift.minutesLeft * 10,
});
