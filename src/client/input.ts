import type { WorldInput } from "../shared/contract.ts";
import { STREET } from "./draw/places.ts";
import type { Stage } from "./draw/stage.ts";

export type Command = "slate" | "pause" | "mute";
export type Mode = "play" | "paused" | "off";

interface Finger {
	job: "focus" | "throw";
	intruder: string | null;
	x: number;
	y: number;
}

/** A swipe longer than this, in pixels, throws at once. A tap throws when the finger comes up. */
const SWIPE = 26;

const isTyping = (target: EventTarget | null): boolean =>
	target instanceof HTMLElement && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName));

/**
 * Keys, mouse and touch, turned into what the world understands. Each of the
 * three is enough to play everything.
 */
export class Controls {
	/** True once somebody has used a finger, so that hints can say the right thing. */
	touch = matchMedia("(hover: none) and (pointer: coarse)").matches;
	/** "off" while a screen is open: then the page belongs to the screen. */
	private mode: Mode = "off";
	private space = false;
	private readonly fingers = new Map<number, Finger>();
	private oye = false;
	private flick: WorldInput["flick"] = null;
	private readonly stage: Stage;
	/** The intruder that F throws out. */
	private readonly nearest: () => string | null;
	private readonly command: (name: Command) => void;

	constructor(stage: Stage, nearest: () => string | null, command: (name: Command) => void) {
		this.stage = stage;
		this.nearest = nearest;
		this.command = command;
		const { canvas } = stage;
		addEventListener("keydown", (event) => this.keyDown(event));
		addEventListener("keyup", (event) => {
			if (event.code === "Space") this.space = false;
		});
		addEventListener("blur", () => this.release());
		// Paused: a click anywhere on the picture goes on, and does nothing else.
		addEventListener(
			"pointerdown",
			(event) => {
				if (this.mode !== "paused" || !(event.target instanceof Element) || !event.target.closest("#stage, #scroll")) return;
				event.preventDefault();
				event.stopImmediatePropagation();
				this.command("pause");
			},
			{ capture: true },
		);
		canvas.addEventListener("pointerdown", (event) => this.down(event));
		canvas.addEventListener("pointermove", (event) => this.move(event));
		for (const end of ["pointerup", "pointercancel", "lostpointercapture"] as const) {
			canvas.addEventListener(end, (event) => this.up(event, end === "pointerup"));
		}
		for (const nuisance of ["contextmenu", "selectstart", "dragstart"]) {
			canvas.addEventListener(nuisance, (event) => event.preventDefault());
		}
		canvas.style.touchAction = "none";
		canvas.style.userSelect = "none";
	}

	set(mode: Mode): void {
		this.mode = mode;
		this.release();
	}

	/** Forgets everything that was held down. */
	release(): void {
		this.space = false;
		this.fingers.clear();
		this.oye = false;
		this.flick = null;
	}

	shout(): void {
		if (this.mode === "play") this.oye = true;
	}

	/** What the player is doing right now. Shouts and throws count once. */
	read(): WorldInput {
		const holding = [...this.fingers.values()].some((finger) => finger.job === "focus");
		const input: WorldInput = {
			focus: this.space || holding,
			oye: this.oye,
			flick: this.flick,
			puttingDown: this.space,
		};
		this.oye = false;
		this.flick = null;
		return input;
	}

	private keyDown(event: KeyboardEvent): void {
		if (this.mode === "off" || isTyping(event.target) || event.ctrlKey || event.metaKey || event.altKey) return;
		if (this.mode === "paused") {
			if (!["Space", "Enter", "KeyP", "Escape", "KeyM"].includes(event.code)) return;
			event.preventDefault();
			if (!event.repeat) this.command(event.code === "KeyM" ? "mute" : "pause");
			return;
		}
		switch (event.code) {
			case "Space":
				this.space = true;
				break;
			case "KeyF": {
				const id = this.nearest();
				if (id && !event.repeat) this.flick = { id, dx: 0, dy: 0 };
				break;
			}
			case "KeyE":
				if (!event.repeat) this.oye = true;
				break;
			case "KeyR":
				if (!event.repeat) this.command("slate");
				break;
			case "KeyP":
			case "Escape":
				if (!event.repeat) this.command("pause");
				break;
			case "KeyM":
				if (!event.repeat) this.command("mute");
				break;
			default:
				return;
		}
		// Keeps the page from scrolling, and the "r" out of the slate it opens.
		event.preventDefault();
	}

	private down(event: PointerEvent): void {
		if (this.mode !== "play" || event.button > 0) return;
		event.preventDefault();
		this.touch = event.pointerType === "touch";
		const spot = this.stage.locate(event.clientX, event.clientY);
		if (spot.panel === "room") {
			this.stage.canvas.setPointerCapture(event.pointerId);
			this.fingers.set(event.pointerId, {
				job: spot.intruder ? "throw" : "focus",
				intruder: spot.intruder,
				x: event.clientX,
				y: event.clientY,
			});
			return;
		}
		const { x, y, w, h } = STREET.slate;
		if (spot.x > x && spot.x < x + w && spot.y > y - 20 && spot.y < y + h) this.command("slate");
		else if (Math.abs(spot.x - STREET.bouncer.x) < 90 && spot.y > 290) this.oye = true;
	}

	private move(event: PointerEvent): void {
		const finger = this.fingers.get(event.pointerId);
		if (!finger) return;
		const [dx, dy] = [event.clientX - finger.x, event.clientY - finger.y];
		if (Math.hypot(dx, dy) < SWIPE) return;
		// Dragging across an intruder throws it too, even in the middle of a hold.
		const id = finger.intruder ?? this.stage.locate(event.clientX, event.clientY).intruder;
		if (!id) return;
		this.throwOut(id, dx, dy);
		if (finger.job === "throw") this.fingers.delete(event.pointerId);
	}

	private up(event: PointerEvent, clean: boolean): void {
		const finger = this.fingers.get(event.pointerId);
		if (!finger) return;
		this.fingers.delete(event.pointerId);
		if (clean && finger.job === "throw" && finger.intruder) this.flick = { id: finger.intruder, dx: 0, dy: 0 };
	}

	private throwOut(id: string, dx: number, dy: number): void {
		const reach = Math.max(1, Math.hypot(dx, dy));
		const force = Math.min(1, 0.4 + reach / 140);
		this.flick = { id, dx: (dx / reach) * force, dy: (dy / reach) * force };
	}
}
