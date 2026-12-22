import { REELS } from "../../shared/content/index.ts";
import { clamp, easeInOut, easeOut, FONT, INK, mix, oval, Pen, pop, star } from "../draw/ink.ts";
import { inkEmoji } from "../draw/ink-emoji.ts";
import { drawPauseCard } from "../draw/paper.ts";
import { fit, widthOf } from "../draw/text.ts";
import { createRandom } from "../world/random.ts";
import type { Trap } from "../world/scene.ts";
import "./scroll.css";

type Reel = (typeof REELS)[number];

/** Clashing pairs of inks: background and rays. The one place where calm is not wanted. */
const CLASHES = [
	[INK.red, INK.gold],
	[INK.gold, INK.teal],
	[INK.teal, INK.red],
	[INK.mint, INK.red],
	[INK.indigo, INK.gold],
	[INK.cream, INK.red],
] as const;
/** What it says while it jumps out of your hand. */
const AFTER_DODGE = ["Just one more.", "This one is only 20 seconds.", "But the goat.", "Part 2 is next.", "You were almost at the good bit."];
/** Seconds of nothing after The Scroll: the words come late, the small print later. */
const FLAT = { all: 2.3, words: 0.3, small: 1 };

/** The Scroll: a feed that takes over the whole window until you put it down. */
export class Scroll {
	/** True while a finger or the mouse holds the button. */
	held = false;
	private readonly box = document.createElement("div");
	private readonly canvas = document.createElement("canvas");
	private readonly button = document.createElement("button");
	private readonly label = document.createElement("small");
	private readonly plea = document.createElement("span");
	private pleas = 0;
	private origin: readonly [number, number] = [0, 0];
	private lastDodges = 0;
	private readonly pen: Pen;
	private reels: Reel[] = REELS;
	private place = 0;
	private from = 0;
	private rest = 0;
	private time = 0;
	private flat: { minutes: number; left: number } | null = null;
	/** Where the tallest caption starts, and for which window that was worked out. */
	private caption = { top: 0, w: 0, h: 0 };

	constructor(parent: HTMLElement) {
		const ctx = this.canvas.getContext("2d");
		if (!ctx) throw new Error("This browser can't draw on a canvas.");
		this.pen = new Pen(ctx);
		this.box.id = "scroll";
		this.box.hidden = true;
		this.button.className = "put-down";
		this.button.type = "button";
		// Space already works from anywhere, so the button never takes the keyboard.
		this.button.tabIndex = -1;
		this.plea.className = "plea";
		this.plea.setAttribute("role", "status");
		this.button.append(this.plea, "Put it down", this.label);
		this.box.append(this.canvas, this.button);
		parent.append(this.box);

		this.button.addEventListener("pointerdown", (event) => {
			event.preventDefault();
			this.held = event.button === 0;
		});
		for (const end of ["pointerup", "pointercancel"]) addEventListener(end, () => (this.held = false));
		addEventListener("blur", () => (this.held = false));
		this.button.addEventListener("pointerleave", () => (this.held = false));
		this.box.addEventListener("contextmenu", (event) => event.preventDefault());
	}

	get isOpen(): boolean {
		return !this.box.hidden;
	}

	/** `origin` is where the phone is. `tempt` is what the player said distracts them. */
	open(seed: number, origin: readonly [number, number], tempt = ""): void {
		const random = createRandom(seed);
		this.reels = REELS.map((reel) => ({ reel, order: random.next() }))
			.sort((a, b) => a.order - b.order)
			.map(({ reel }) => reel);
		if (tempt) this.reels.splice(2, 0, { ...(REELS[0] as Reel), icon: "👀", title: `${tempt}: part 2`, by: "@picked_just_for_you" });
		this.origin = origin;
		this.lastDodges = 99;
		this.plea.textContent = "";
		this.place = this.from = this.rest = this.time = 0;
		this.caption.w = 0;
		this.flat = null;
		this.held = false;
		this.button.hidden = false;
		this.box.hidden = false;
	}

	close(): void {
		this.box.hidden = true;
		this.held = false;
		this.flat = null;
	}

	/** Silence, and what it cost. */
	showCost(minutes: number): void {
		this.flat = { minutes, left: FLAT.all };
		this.button.hidden = true;
		this.held = false;
	}

	/** Returns false once the black page has been up long enough. */
	drawCost(dt: number): boolean {
		if (!this.flat) return false;
		this.flat.left -= dt;
		const { pen, flat } = this;
		const [w, h] = this.measure();
		pen.ctx.fillStyle = INK.black;
		pen.ctx.fillRect(0, 0, w, h);
		const age = FLAT.all - flat.left;
		if (age < FLAT.words) return true;
		const { minutes } = flat;
		const text = `That was ${minutes} ${minutes === 1 ? "minute" : "minutes"}.`;
		const block = fit(text, { width: Math.min(w - 40, 900), lines: 2, size: clamp(w * 0.062, 34, 72), smallest: 26, weight: 400, font: FONT.title });
		block.lines.forEach((line, i) => {
			const y = h / 2 + (i - (block.lines.length - 1) / 2) * block.size * 1.15 + block.size * 0.3;
			pen.write(line, w / 2, y, { size: block.size, font: FONT.title, weight: 400, ink: INK.cream, align: "center" });
		});
		if (age > FLAT.small) {
			const seen = Math.max(1, this.from);
			const small = `You saw ${seen} ${seen === 1 ? "video" : "videos"}. Name one.`;
			pen.write(small, w / 2, h / 2 + block.size * (block.lines.length * 0.6 + 0.9), { size: clamp(w * 0.024, 20, 28), weight: 600, ink: INK.gold, align: "center" });
		}
		return flat.left > 0;
	}

	draw(trap: Trap, clock: string, dt: number, spaceKey: boolean): void {
		this.time += dt;
		// First the mouth, then the way out.
		this.button.hidden = trap.t < 0.36;
		const [w, h] = this.measure();
		this.pen.boil = Math.floor(this.time * 11) % 7;
		this.advance(dt, trap);
		this.feed(w, h);
		this.clockFace(w, h, trap, clock);
		this.moveButton(trap, spaceKey);
		this.opening(w, h, trap.t);
	}

	drawPaused(how: string): void {
		const [w, h] = this.measure();
		this.button.hidden = true;
		drawPauseCard(this.pen, w, h, how);
	}

	private measure(): [number, number] {
		const sharpness = Math.min(2, devicePixelRatio || 1);
		const w = this.box.clientWidth;
		const h = this.box.clientHeight;
		if (this.canvas.width !== Math.round(w * sharpness) || this.canvas.height !== Math.round(h * sharpness)) {
			this.canvas.width = Math.round(w * sharpness);
			this.canvas.height = Math.round(h * sharpness);
		}
		this.pen.ctx.setTransform(sharpness, 0, 0, sharpness, 0, 0);
		return [w, h];
	}

	/** A quick pull of the thumb, a short look, another pull. The looks get shorter. */
	private advance(dt: number, trap: Trap): void {
		this.rest -= dt;
		if (this.rest <= 0) {
			this.from += 1;
			this.rest = Math.max(0.55, 1.15 - trap.t * 0.06);
		}
		this.place = mix(this.place, this.from, 1 - Math.exp(-13 * dt));
	}

	private feed(w: number, h: number): void {
		const { pen } = this;
		const first = Math.floor(this.place);
		for (const index of [first, first + 1]) {
			const reel = this.reels[index % this.reels.length];
			if (!reel) continue;
			pen.ctx.save();
			pen.ctx.beginPath();
			pen.ctx.rect(0, (index - this.place) * h, w, h + 1);
			pen.ctx.clip();
			pen.at(0, (index - this.place) * h, () => this.reel(reel, index, w, h));
			pen.ctx.restore();
		}
	}

	private reel(reel: Reel, index: number, w: number, h: number): void {
		const { pen, time } = this;
		const { ctx } = pen;
		const [ground, rays] = CLASHES[index % CLASHES.length] ?? CLASHES[0];
		const unit = Math.min(w, h * 0.75);
		const [cx, cy] = [w / 2, h * 0.42];
		ctx.fillStyle = ground;
		ctx.fillRect(0, 0, w, h);
		pen.rays(cx, cy, Math.hypot(w, h), 16, time * (index % 2 ? 0.9 : -0.9), rays);
		ctx.fillStyle = pen.dots(INK.black, 11, 0.2);
		ctx.fillRect(0, h * 0.6, w, h * 0.4);

		// Printed twice, badly.
		const beat = 1 + Math.abs(Math.sin(time * 8)) * 0.09;
		const size = unit * 0.5 * beat;
		pen.at(
			cx,
			cy,
			() => {
				pen.shape(star(0, 0, size * 0.78, size * 0.6, 14, time * 0.7), { fill: ground === INK.cream ? INK.gold : INK.cream, sharp: true, line: 7, seed: 3, wobble: 4 });
				const picture = inkEmoji(reel.icon, 256, 9);
				ctx.globalAlpha = 0.55;
				ctx.drawImage(picture, -size / 2 + 12, -size / 2 - 8, size, size);
				ctx.globalAlpha = 1;
				ctx.drawImage(picture, -size / 2, -size / 2, size, size);
			},
			Math.sin(time * 5 + index) * 0.09,
		);

		const { title, step, top } = this.words(reel, w, h);
		title.lines.forEach((line, i) => pen.write(line, 20, top + step * (i + 0.8), { size: title.size, weight: 700, ink: INK.cream, outline: 9 }));
		pen.write(reel.by, 20, h - 42, { size: 24, weight: 600, ink: INK.gold, outline: 7 });
		this.counters(w, h, index);
	}

	private words(reel: Reel, w: number, h: number) {
		const size = clamp(Math.min(w, h * 0.75) * 0.115, 32, 62);
		const title = fit(reel.title, { width: Math.min(w - 32, 760), lines: h < 480 ? 1 : 3, size, smallest: 24, weight: 700 });
		const step = title.size * 1.02;
		return { title, step, top: h - 78 - title.lines.length * step };
	}

	/** The button stays above this line, so that the bait can always be read. */
	private captionTop(): number {
		const w = this.box.clientWidth;
		const h = this.box.clientHeight;
		if (this.caption.w !== w || this.caption.h !== h) {
			this.caption = { top: Math.min(...this.reels.map((reel) => this.words(reel, w, h).top)), w, h };
		}
		return this.caption.top;
	}

	/** Hearts and numbers that go up for no reason. */
	private counters(w: number, h: number, index: number): void {
		const { pen, time } = this;
		const x = w - 46;
		["❤️", "💬", "🔁"].forEach((icon, i) => {
			const y = h * 0.44 + i * 84;
			const jump = i === 0 ? 1 + Math.abs(Math.sin(time * 9)) * 0.2 : 1;
			pen.ctx.drawImage(inkEmoji(icon, 128, 7), x - 27 * jump, y - 27 * jump, 54 * jump, 54 * jump);
			const count = `${((index * 37 + i * 53) % 90) / 10 + 1 + Math.floor(time * 3) / 10}`.slice(0, 3);
			pen.write(`${count}M`, x, y + 44, { size: 20, weight: 700, ink: INK.cream, align: "center", outline: 6 });
		});
	}

	/** The real time, racing. */
	private clockFace(w: number, h: number, trap: Trap, clock: string): void {
		const { pen } = this;
		const r = clamp(Math.min(w, h) * 0.12, 44, 78);
		const [x, y] = [r + 20, r + 20];
		const spin = trap.minutes * 0.1047 * 6;
		pen.shape(oval(x, y, r, r, 0, 16), { fill: INK.cream, line: 7, seed: 5 });
		for (let i = 0; i < 12; i++) {
			const a = (i / 12) * Math.PI * 2;
			pen.stroke([x + Math.cos(a) * r * 0.78, y + Math.sin(a) * r * 0.78, x + Math.cos(a) * r * 0.9, y + Math.sin(a) * r * 0.9], 4, INK.black, i);
		}
		for (const [turn, length, width] of [
			[spin, 0.72, 6],
			[spin / 12 - 1, 0.46, 9],
		] as const) {
			pen.stroke([x, y, x + Math.cos(turn - 1.57) * r * length, y + Math.sin(turn - 1.57) * r * length], width, INK.red, 2);
		}
		const lost = `-${Math.max(1, Math.round(trap.minutes))} min`;
		const size = r * 0.62;
		const wide = widthOf(lost, size, 400, FONT.title) + 26;
		pen.at(
			x + r + 14,
			y - 6,
			() => {
				pen.shape([0, -size * 0.75, wide, -size * 0.85, wide - 6, size * 0.38, 4, size * 0.45], { fill: INK.red, sharp: true, line: 6, seed: 8 });
				pen.write(lost, 13, size * 0.18, { size, font: FONT.title, weight: 400, ink: INK.cream });
			},
			-0.05 + Math.sin(this.time * 20) * 0.015,
		);
		pen.write(clock, x + r + 18, y + size * 0.95, { size: size * 0.72, weight: 700, ink: INK.cream, outline: 8 });
	}

	private moveButton(trap: Trap, spaceKey: boolean): void {
		const { button, label } = this;
		button.style.left = `${mix(0.06, 0.94, trap.spot.x) * 100}%`;
		const lowest = this.captionTop() - button.offsetHeight / 2 - 12;
		button.style.top = `${Math.round(Math.min(trap.spot.y * this.box.clientHeight, lowest))}px`;
		// Never let it hang over the edge of a narrow phone.
		button.style.marginLeft = `${this.pushInside(trap.spot.x)}px`;
		button.style.setProperty("--held", trap.hold.toFixed(3));
		button.classList.toggle("is-held", trap.hold > 0 && !trap.mustRelease);
		if (trap.dodgesLeft < this.lastDodges && this.lastDodges !== 99) {
			this.plea.textContent = AFTER_DODGE[this.pleas % AFTER_DODGE.length] ?? "";
			this.pleas += 1;
			this.plea.classList.toggle("odd", this.pleas % 2 === 1);
			this.plea.classList.toggle("even", this.pleas % 2 === 0);
		}
		this.lastDodges = trap.dodgesLeft;
		if (trap.hold > 0.45) this.plea.textContent = "";
		const dodged = trap.dodgesLeft < Math.min(trap.times, 3);
		const how = spaceKey ? "Hold SPACE" : "Hold it";
		const text = trap.mustRelease && dodged ? "Let go, then hold again" : how;
		if (label.textContent !== text) label.textContent = text;
	}

	private pushInside(x: number): number {
		const w = this.box.clientWidth;
		const half = this.button.offsetWidth / 2 + 12;
		const centre = mix(0.06, 0.94, x) * w;
		return clamp(centre, half, Math.max(half, w - half)) - centre;
	}

	/** It opens like a mouth: ink on all sides, then colour. */
	private opening(w: number, h: number, t: number): void {
		if (t > 0.42) return;
		const { ctx } = this.pen;
		const open = easeInOut(t / 0.42);
		ctx.fillStyle = INK.black;
		ctx.beginPath();
		ctx.rect(0, 0, w, h);
		const [x, y] = this.origin;
		const reach = Math.hypot(Math.max(x, w - x), Math.max(y, h - y)) * 1.27 * open;
		for (let i = 0; i <= 26; i++) {
			const a = (i / 26) * Math.PI * 2;
			const r = reach * (i % 2 ? 1 : 0.8) + easeOut(open) * 4;
			ctx[i ? "lineTo" : "moveTo"](x + Math.cos(a) * r, y + Math.sin(a) * r);
		}
		ctx.fill("evenodd");
		if (t < 0.36) {
			const size = clamp(w * 0.11, 44, 110);
			this.pen.at(w / 2, h / 2, () => this.pen.write("ONE MORE", 0, size * 0.3, { size, font: FONT.title, weight: 400, ink: INK.gold, align: "center", outline: 12 }), -0.06, pop(t / 0.2));
		}
	}
}
