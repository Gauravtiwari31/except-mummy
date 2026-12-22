import type { WorldEvent, WorldView } from "../shared/contract.ts";
import type { Hint } from "./draw/stage.ts";
import type { Scene } from "./world/scene.ts";

/** Lessons already learned, so that nobody is told twice. */
const learned = new Set<Lesson>();
type Lesson = "work" | "throw" | "shout";

/** One hint at a time, right beside the thing it is about, and never again once it has been done. */
export class Hints {
	private readonly teaching: boolean;

	constructor(teaching: boolean) {
		this.teaching = teaching;
	}

	hear(event: WorldEvent): void {
		if (event.type === "flicked") learned.add("throw");
		if (event.type === "decided" && event.flipped) learned.add("shout");
	}

	next(scene: Scene, view: WorldView, touch: boolean): Hint | null {
		if (view.focusing && view.work > 0.02) learned.add("work");
		const { door } = scene;
		if (!learned.has("throw") && scene.actors.some(({ state }) => state === "intruding" || state === "tugging")) {
			return { at: "intruder", text: touch ? "Swipe him out" : "Press F to throw him out" };
		}
		// Anybody, on any evening, who is about to lose somebody that matters.
		const losing = door.phase === "stamped" && door.letIn === false && door.actor?.ping.truth === "vip";
		if (!learned.has("shout") && losing && view.oyes > 0 && !view.focusing) {
			return { at: "stamp", text: touch ? "Tap him to overrule" : "Press E to overrule him" };
		}
		const started = this.teaching && view.wave === 1 && !scene.clockStopped;
		if (started && !learned.has("work")) {
			return { at: "laptop", text: touch ? "Hold here to work" : "Hold SPACE to work" };
		}
		return null;
	}
}
