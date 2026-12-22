import "@fontsource/rozha-one/400.css";
import "@fontsource/khand/500.css";
import "@fontsource/khand/600.css";
import "@fontsource/khand/700.css";
import "@fontsource/kalam/700.css";
import { backupDoor, SHIFTS } from "../shared/content/index.ts";
import { Stage } from "./draw/stage.ts";
import { forgetWidths } from "./draw/text.ts";
import { Controls } from "./input.ts";
import { mixWave } from "./world/mix.ts";
import type { GameWorld } from "./world/scene.ts";
import { createWorld } from "./world/world.ts";

/** Stand-in until the screens arrive: the page is one canvas and shift 1 starts by itself. */
const app = document.querySelector<HTMLElement>("#app") ?? document.body;
const canvas = document.createElement("canvas");
canvas.id = "stage";
canvas.tabIndex = 0;
canvas.style.cssText = "position:fixed;inset:0;width:100%;height:100%;display:block;outline:none";
app.append(canvas);
document.body.style.cssText = "margin:0;overflow:hidden;background:#1C1714";

const stage = new Stage(canvas);
let world: GameWorld;
let wave = 1;
const shift = SHIFTS.hostel;
const controls = new Controls(
	stage,
	() => {
		const bothering = world.scene.actors.filter(({ state }) => state === "tugging" || state === "intruding");
		return bothering.sort((a, b) => b.x - a.x)[0]?.ping.id ?? null;
	},
	() => {},
);

function begin(): void {
	wave = 1;
	world = createWorld({
		shift,
		bouncer: "pintu",
		seed: 5,
		rule: "Block everyone except Mummy",
		ask: async (rule, faces) => {
			await new Promise((done) => setTimeout(done, 700));
			return backupDoor("pintu", rule, faces);
		},
	});
	stage.open(shift, "pintu");
	world.startWave(shift.openers);
	Object.assign(window, { mummy: world });
	controls.listen(true);
}

let last = performance.now();
let over = 0;
function frame(now: number): void {
	const dt = Math.min(0.1, Math.max(0, (now - last) / 1000));
	last = now;
	world.update(dt, controls.read());
	for (const event of world.takeEvents()) {
		stage.react(event);
		if (event.type === "wave-over") {
			world.startWave(mixWave(shift.backupBait[wave - 1] ?? [], shift.laterVips[wave - 1] ?? []));
			wave += 1;
		}
		if (event.type === "finished" || event.type === "deadline") over = 4;
	}
	stage.draw({ scene: world.scene, view: world.view, task: shift.task, hint: null, dt });
	if (over > 0) {
		over -= dt;
		if (over <= 0) begin();
	}
	requestAnimationFrame(frame);
}

const fonts = ["400 40px 'Rozha One'", "500 24px Khand", "600 24px Khand", "700 24px Khand", "700 24px Kalam"];
await Promise.all(fonts.map((font) => document.fonts.load(font)));
forgetWidths();
begin();
requestAnimationFrame(frame);
