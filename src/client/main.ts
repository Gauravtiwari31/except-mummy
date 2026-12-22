import "@fontsource/rozha-one/400.css";
import "@fontsource/khand/500.css";
import "@fontsource/khand/600.css";
import "@fontsource/khand/700.css";
import "@fontsource/kalam/700.css";
import { SHIFT_IDS, SHIFTS } from "../shared/content/index.ts";
import type { BouncerId, Setup, ShiftId } from "../shared/contract.ts";
import { judgeShift } from "../shared/score.ts";
import { askDoor, askWave } from "./api.ts";
import { Stage } from "./draw/stage.ts";
import { forgetWidths } from "./draw/text.ts";
import { Controls } from "./input.ts";
import { Scroll } from "./scroll/scroll.ts";
import { type Kit, ShiftRun, type Start } from "./shift.ts";
import { isMuted, setMuted, wakeSound } from "./sound.ts";
import { FIRST_RULE } from "./ui/briefing.ts";
import { createScreens } from "./ui/index.ts";

const canvas = document.querySelector<HTMLCanvasElement>("#stage") ?? makeStage();
const stage = new Stage(canvas);
const scroll = new Scroll(document.body);
const screens = createScreens();
let run: ShiftRun | null = null;

const controls = new Controls(
	stage,
	() => {
		const bothering =
			run?.world.scene.actors.filter(({ state }) => state === "tugging" || state === "intruding") ??
			[];
		return bothering.sort((a, b) => b.x - a.x)[0]?.ping.id ?? null;
	},
	press,
);
const kit: Kit = { stage, scroll, controls, screens, api: { askDoor, askWave }, judge: judgeShift };

/** The canvas normally comes with the page. */
function makeStage(): HTMLCanvasElement {
	const made = document.createElement("canvas");
	made.id = "stage";
	made.tabIndex = 0;
	made.style.cssText = "position:fixed;inset:0;width:100%;height:100%;display:block;outline:none";
	document.body.style.cssText = "margin:0;overflow:hidden;background:#1C1714";
	document.body.append(made);
	return made;
}

function press(button: "slate" | "oye" | "pause" | "mute"): void {
	wakeSound();
	if (button === "mute") setMuted(!isMuted());
	if (button === "pause") run?.togglePause();
	if (button === "oye") run?.shout();
	if (button === "slate") void run?.openSlate();
}

const isMock = new URLSearchParams(location.search).has("mock");

/** Starts one evening and waits for how it ends. */
async function playShift(start: Start) {
	run = new ShiftRun(kit, start);
	if (isMock) Object.assign(window, { mummy: run.world });
	const result = await run.result;
	run = null;
	return result;
}

const newSeed = (setup: Setup): number => {
	const today = new Date();
	const day = today.getFullYear() * 10000 + today.getMonth() * 100 + today.getDate();
	return setup.mode === "daily" ? day : Math.floor(Math.random() * 1e9);
};

const bouncerOf = (shift: ShiftId): BouncerId => {
	const { bouncer } = SHIFTS[shift];
	return bouncer === "choose" ? "pintu" : bouncer;
};

/** Title, briefing, shift, result, and round again. A linked start skips the first two once. */
async function game(linked: Start | null): Promise<never> {
	for (let first = linked; ;) {
		let setup = first?.setup ?? (await screens.title());
		for (let playing = true; playing;) {
			const shift = SHIFTS[setup.shift];
			// Usually this rule is played as it stands. Asking now wakes the server while the player reads.
			if (!first && setup.shift === "hostel")
				void askDoor(setup.bouncer, FIRST_RULE, shift.openers);
			const start = first ?? {
				shift,
				setup,
				rule: await screens.briefing(shift, setup),
				seed: newSeed(setup),
			};
			first = null;
			const choice = await screens.result(await playShift(start));
			const next = SHIFT_IDS[SHIFT_IDS.indexOf(setup.shift) + 1];
			if (choice === "home" || (choice === "next" && !next)) playing = false;
			else if (choice === "next" && next)
				setup = { ...setup, shift: next, bouncer: bouncerOf(next) };
		}
	}
}

/** ?shift=library&wave=2&seed=5&rule=...&mode=allnighter goes straight there, for tests. */
function linkedStart(): Start | null {
	const link = new URLSearchParams(location.search);
	const id = SHIFT_IDS.find((each) => each === link.get("shift"));
	if (!id) return null;
	const start = startAt(
		id,
		Number(link.get("wave")) || 1,
		Number(link.get("seed")) || 5,
		link.get("rule"),
	);
	// The all-nighter has no button yet.
	return link.get("mode") === "allnighter"
		? { ...start, setup: { ...start.setup, mode: "allnighter" } }
		: start;
}

function startAt(id: ShiftId, firstWave = 1, seed = 5, rule: string | null = null): Start {
	const shift = SHIFTS[id];
	const names = shift.vips.map(({ name }) => name.split(",")[0].replace(/^The /, "the ")).join(" and ");
	return {
		shift,
		setup: { mode: "week", shift: id, bouncer: bouncerOf(id), task: "", tempt: "" },
		rule: rule ?? (id === "hostel" ? FIRST_RULE : `Only ${names}`),
		seed,
		firstWave,
	};
}

let last = performance.now();
function frame(now: number): void {
	const dt = Math.min(0.1, Math.max(0, (now - last) / 1000));
	last = now;
	run?.frame(dt);
	requestAnimationFrame(frame);
}

screens.onButton(press);
for (const start of ["pointerdown", "keydown"])
	addEventListener(start, wakeSound, { capture: true });
addEventListener("blur", () => run?.togglePause(true));
document.addEventListener("visibilitychange", () => {
	if (document.hidden) run?.togglePause(true);
});
if (import.meta.env.DEV) {
	const tools = {
		get world() {
			return run?.world;
		},
		get screen() {
			return run?.screen ?? "menu";
		},
		jump: (id: ShiftId, wave = 1, seed = 5) => playShift(startAt(id, wave, seed)),
	};
	Object.assign(window, { game: tools });
}

const fonts = [
	"400 40px 'Rozha One'",
	"500 24px Khand",
	"600 24px Khand",
	"700 24px Khand",
	"700 24px Kalam",
];
await Promise.all(fonts.map((font) => document.fonts.load(font)));
forgetWidths();
requestAnimationFrame(frame);
await game(linkedStart());
