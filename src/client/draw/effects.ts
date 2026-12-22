import type { AppKind } from "../../shared/contract.ts";
import { box, clamp, easeOut, FONT, INK, oval, type Pen, pop, star } from "./ink.ts";
import { drawPage } from "./desk.ts";
import { drawPing } from "./ping.ts";
import { widthOf } from "./text.ts";

export type Panel = "street" | "room";

interface Effect {
	panel: Panel;
	age: number;
	life: number;
	behind: boolean;
	draw(pen: Pen, age: number): void;
}

/** Short things that happen and are gone: bursts, dust, numbers, flying disguises. */
export class Effects {
	private list: Effect[] = [];

	step(dt: number): void {
		for (const effect of this.list) effect.age += dt;
		this.list = this.list.filter((effect) => effect.age < effect.life);
	}

	/** Bursts go behind the people they are about. Everything else goes on top. */
	draw(pen: Pen, panel: Panel, behind = false): void {
		for (const effect of this.list) {
			if (effect.panel === panel && effect.behind === behind) effect.draw(pen, effect.age);
		}
	}

	clear(): void {
		this.list = [];
	}

	private add(panel: Panel, life: number, draw: Effect["draw"], behind = false): void {
		this.list.push({ panel, life, draw, behind, age: 0 });
	}

	/** A shouted word in a starburst. */
	shout(panel: Panel, x: number, y: number, word: string, fill: string = INK.gold, size = 46, behind = false): void {
		const turn = (word.length % 3) * 0.07 - 0.1;
		const wide = widthOf(word, size, 400, FONT.title) / 2 + size * 0.5;
		const squash = Math.max(0.62, Math.min(1, (size * 1.5) / wide));
		this.add(
			panel,
			0.85,
			(pen, age) => {
				const grow = pop(age / 0.2, 2.6) * (1 - easeOut((age - 0.66) / 0.19) * 0.96);
				if (grow <= 0.02) return;
				pen.at(
					x,
					y,
					() => {
						const pulse = 1 + Math.sin(age * 34) * 0.02;
						pen.shape(star(0, 0, wide * 1.36 * pulse, wide * 1.02, 13, 0.1, squash), { fill, sharp: true, line: 5, seed: 2, wobble: 2 });
						if (pen.shadow) return;
						pen.shape(star(0, 0, wide * 1.1, wide * 0.88, 13, 0.1, squash), { fill: INK.cream, sharp: true, line: 3, seed: 5, wobble: 1.5 });
						pen.write(word, 0, size * 0.33, { size, font: FONT.title, weight: 400, ink: INK.red, align: "center", outline: 3 });
						pen.write(word, 0, size * 0.33, { size, font: FONT.title, weight: 400, ink: INK.red, align: "center" });
					},
					turn,
					grow,
				);
			},
			behind,
		);
	}

	/** Dust where something heavy happened. */
	dust(panel: Panel, x: number, y: number, count = 7): void {
		this.add(
			panel,
			0.5,
			(pen, age) => {
				const out = easeOut(age / 0.5);
				for (let i = 0; i < count; i++) {
					const a = Math.PI + (i / (count - 1)) * Math.PI;
					const r = (11 - (i % 3) * 2.5) * (1 - out * 0.85);
					if (r < 1.5) continue;
					pen.shape(oval(x + Math.cos(a) * out * 62, y + Math.sin(a) * out * 24 - 4, r, r, 0, 8), { fill: INK.cream, line: 3, seed: i });
				}
			},
		);
	}

	/** A finished page is pulled out of the work, held up, and slapped down. */
	page(number: number, from: readonly [number, number], to: readonly [number, number], lands: number): void {
		this.add("room", lands, (pen, age) => {
			const t = clamp(age / lands);
			const up = easeOut(t / 0.55);
			const down = clamp((t - 0.62) / 0.38) ** 2;
			const x = from[0] + (to[0] - from[0]) * (up * 0.35 + down * 0.65);
			const y = from[1] - up * 92 + (to[1] - from[1] + 92) * down;
			pen.at(x, y, () => drawPage(pen, number), -0.5 + up * 0.62 - down * 0.2, 0.5 + up * 0.85 - down * 0.35, (0.5 + up * 0.85) * (1 - down * 0.75));
		});
	}

	/** A breath let go. */
	puff(panel: Panel, x: number, y: number, size: number): void {
		this.add(panel, 0.8, (pen, age) => {
			const out = easeOut(age / 0.8);
			for (let i = 0; i < 3; i++) {
				const r = (8 + i * 4) * size * (1 - clamp((age - 0.45) / 0.35));
				if (r < 1.5) continue;
				pen.shape(oval(x - out * (22 + i * 24), y - out * i * 9 + Math.sin(age * 9 + i) * 3, r, r * 0.82, 0, 9), { fill: INK.cream, line: 3.2, seed: i + 2 });
			}
		});
	}

	/** Short thick lines all round, for a key that has just gone down. */
	spark(panel: Panel, x: number, y: number): void {
		this.add(panel, 0.22, (pen, age) => {
			const out = easeOut(age / 0.22);
			for (let i = 0; i < 12; i++) {
				const a = (i / 12) * Math.PI * 2 + 0.2;
				const [cos, sin] = [Math.cos(a) * 1.25, Math.sin(a)];
				const [from, to] = [92 + out * 34, 112 + out * 62];
				pen.stroke([x + cos * from, y + sin * from, x + cos * to, y + sin * to], 8 * (1 - out) + 2, INK.gold, i);
			}
		});
	}

	/** Sweat, flying off somebody who is thinking hard. */
	sweat(panel: Panel, x: number, y: number, side: number): void {
		this.add(panel, 0.5, (pen, age) => {
			if (pen.shadow) return;
			const [dx, dy] = [x + side * (14 + age * 120), y - age * 130 + age * age * 420];
			pen.shape([dx, dy - 13, dx + 7, dy + 3, dx, dy + 9, dx - 7, dy + 3], { fill: INK.mint, line: 3, seed: 2 });
		});
	}

	/** Speed lines around a hit. */
	impact(panel: Panel, x: number, y: number): void {
		this.add(panel, 0.2, (pen, age) => {
			const out = age / 0.2;
			for (let i = 0; i < 9; i++) {
				const a = (i / 9) * Math.PI * 2 + 0.3;
				const from = 26 + out * 40;
				const to = 44 + out * 74;
				pen.stroke([x + Math.cos(a) * from, y + Math.sin(a) * from, x + Math.cos(a) * to, y + Math.sin(a) * to], 6 * (1 - out) + 1, INK.black, i);
			}
		});
	}

	/** "-2 min" jumping off the clock: what a visitor costs. */
	minutes(panel: Panel, x: number, y: number, text: string): void {
		this.add(panel, 1.7, (pen, age) => {
			const up = easeOut(age / 1.2) * 66;
			const grow = pop(age / 0.24, 2.4) * (1 - easeOut((age - 1.45) / 0.25) * 0.95);
			const half = widthOf(text, 44, 400, FONT.title) / 2 + 16;
			pen.at(
				x,
				y + 30 - up + Math.max(0, 0.2 - age) * 120,
				() => {
					pen.shape([-half, -26, half + 6, -30, half - 3, 0, half + 7, 24, -half - 4, 27, -half + 6, 2], { fill: INK.red, sharp: true, line: 5, seed: 4 });
					pen.write(text, 0, 15, { size: 44, font: FONT.title, weight: 400, ink: INK.cream, align: "center" });
				},
				-0.07 + Math.sin(age * 30) * 0.05 * Math.exp(-age * 4),
				Math.max(0.01, grow),
			);
		});
	}

	/** The disguise pops off and flies away. */
	unmask(panel: Panel, x: number, y: number, look: { kind: AppKind; icon: string; quirk: number }): void {
		this.add(panel, 0.9, (pen, age) => {
			pen.at(
				x - age * 60,
				y - 40 - Math.sin(clamp(age / 0.9) * Math.PI) * 190,
				() => {
					pen.ctx.save();
					// Only the head: the legs belong to somebody else.
					pen.ctx.beginPath();
					pen.ctx.rect(-80, -140, 160, 96);
					pen.ctx.clip();
					drawPing(pen, { ...look, walked: 0, moving: false, time: 0, mood: "flying", card: false, count: "" });
					pen.ctx.restore();
				},
				-age * 7,
				1 - age * 0.4,
			);
		});
		this.add(panel, 0.32, (pen, age) => {
			const out = easeOut(age / 0.32);
			pen.shape(star(x, y - 70, 60 + out * 70, 30 + out * 40, 11, age * 3), { fill: INK.gold, sharp: true, line: 5 * (1 - out) + 1, seed: 7, wobble: 3 });
		});
	}

	/** The card, torn out of its owner's hand by the kick. */
	flyingCard(x: number, y: number, fill: string): void {
		this.add("street", 0.8, (pen, age) => {
			pen.at(
				x - age * 420,
				y - Math.sin(clamp(age / 0.8) * Math.PI) * 90 + age * 60,
				() => {
					pen.shape(box(-70, -40, 140, 80), { fill: INK.cream, sharp: true, line: 4, seed: 3 });
					pen.shape(box(-70, -40, 140, 20), { fill, sharp: true, line: 3.5, seed: 4 });
					if (!pen.shadow) for (const line of [-6, 8, 22]) pen.stroke([-56, line, line === 22 ? 6 : 52, line], 3.5, INK.black, line + 9);
				},
				-age * 9,
				1.2 - age * 1.2,
			);
		});
	}

	/** An old telephone, and the whole room hears it: jagged rings from wall to wall. */
	ringing(x: number, y: number): void {
		this.add("room", 1.25, (pen, age) => {
			for (let ring = 0; ring < 5; ring++) {
				const t = age * 1.5 - ring * 0.27;
				if (t <= 0 || t >= 1) continue;
				const points: number[] = [];
				for (let i = 0; i < 44; i++) {
					const a = (i / 44) * Math.PI * 2;
					const r = (40 + easeOut(t) * 520) * (i % 2 ? 1 : 0.9);
					points.push(x + Math.cos(a) * r, y + Math.sin(a) * r);
				}
				pen.shape(points, { sharp: true, line: 15 * (1 - t) + 3, lineInk: INK.black, seed: ring });
				pen.shape(points, { sharp: true, line: 9 * (1 - t) + 0.5, lineInk: ring % 2 ? INK.red : INK.gold, seed: ring });
			}
		}, true);
	}

	/** Paper scraps for a finished job. */
	confetti(panel: Panel, width: number): void {
		const inks = [INK.red, INK.gold, INK.cream, INK.mint];
		this.add(panel, 3.2, (pen, age) => {
			for (let i = 0; i < 46; i++) {
				const seed = (i * 73) % 101;
				const x = ((seed * 37) % width) + Math.sin(age * 3 + i) * 16;
				const y = -60 - (seed % 40) * 7 + age * (230 + (seed % 30) * 7);
				if (y > 640) continue;
				pen.at(x, y, () => pen.shape(box(-6, -4, 12, 8), { fill: inks[i % 4] ?? INK.red, sharp: true, line: 2, slip: 0 }), age * (3 + (seed % 5)) + i);
			}
		});
	}
}
