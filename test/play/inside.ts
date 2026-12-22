// Runs inside the page, before the game does. It lets a tool speed up time, count
// frames, hear what the world announces, and read the text drawn on a canvas.

import type { GameWorld } from "../../src/client/world/scene.ts";
import type { WorldEvent } from "../../src/shared/contract.ts";

export interface Drawn {
	text: string;
	/** Size on screen in CSS pixels. */
	px: number;
	left: number;
	top: number;
	right: number;
	bottom: number;
	/** False when it was first drawn on a hidden canvas, so its place on screen is unknown. */
	placed: boolean;
}

export interface Tester {
	setSpeed(speed: number): void;
	/** Milliseconds between frames since the last call, in real time. */
	frames(): number[];
	/** Every piece of canvas text drawn in the next few frames. */
	readCanvas(): Promise<Drawn[]>;
	/** Everything the world has announced since the page opened. */
	events: WorldEvent[];
	/** Starts listening to the running world, if there is a new one. */
	listen(): void;
}

declare global {
	interface Window {
		tester: Tester;
		/** The running world. The game sets this in mock mode. */
		mummy?: GameWorld;
	}
}

export function insideThePage(): void {
	const realNow = performance.now.bind(performance);
	const realFrame = window.requestAnimationFrame.bind(window);
	const realTimeout = window.setTimeout.bind(window);
	const realInterval = window.setInterval.bind(window);
	let speed = 1;
	let since = realNow();
	let gameSince = since;
	let latest = 0;
	const gameNow = (real = realNow()): number => {
		latest = Math.max(latest, gameSince + (real - since) * speed);
		return latest;
	};
	performance.now = () => gameNow();
	window.requestAnimationFrame = (run) => realFrame((time) => run(gameNow(time)));
	window.setTimeout = ((run: TimerHandler, ms = 0, ...rest: unknown[]) =>
		realTimeout(run, ms / speed, ...rest)) as typeof setTimeout;
	window.setInterval = ((run: TimerHandler, ms = 0, ...rest: unknown[]) =>
		realInterval(run, ms / speed, ...rest)) as typeof setInterval;

	let gaps: number[] = [];
	let before = 0;
	const count = (time: number): void => {
		if (before) gaps.push(time - before);
		before = time;
		realFrame(count);
	};
	realFrame(count);

	let reading = false;
	const drawn = new Map<string, Drawn>();
	const note = (
		pen: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
		text: string,
		x: number,
		y: number,
	): void => {
		if (!reading || !text.trim()) return;
		const canvas = pen.canvas;
		const placed = canvas instanceof HTMLCanvasElement && canvas.isConnected;
		const box = placed ? canvas.getBoundingClientRect() : null;
		const shrink = box && canvas.width ? box.width / canvas.width : 1;
		const at = pen.getTransform();
		const size = pen.measureText(text);
		const xs: number[] = [];
		const ys: number[] = [];
		for (const dx of [-size.actualBoundingBoxLeft, size.actualBoundingBoxRight]) {
			for (const dy of [-size.actualBoundingBoxAscent, size.actualBoundingBoxDescent]) {
				xs.push((at.a * (x + dx) + at.c * (y + dy) + at.e) * shrink + (box?.left ?? 0));
				ys.push((at.b * (x + dx) + at.d * (y + dy) + at.f) * shrink + (box?.top ?? 0));
			}
		}
		const fontPx = Number(/([\d.]+)px/.exec(pen.font)?.[1] ?? 0);
		drawn.set(`${text}|${Math.round(xs[0])}|${Math.round(ys[0])}`, {
			text,
			px: fontPx * Math.hypot(at.a, at.b) * shrink,
			left: Math.min(...xs),
			right: Math.max(...xs),
			top: Math.min(...ys),
			bottom: Math.max(...ys),
			placed,
		});
	};
	for (const kind of [CanvasRenderingContext2D, OffscreenCanvasRenderingContext2D]) {
		for (const name of ["fillText", "strokeText"] as const) {
			const real = kind.prototype[name];
			kind.prototype[name] = function (
				this: CanvasRenderingContext2D & OffscreenCanvasRenderingContext2D,
				...args: [string, number, number, number?]
			) {
				note(this, String(args[0]), args[1], args[2]);
				return real.apply(this, args as [string, number, number]);
			};
		}
	}

	const events: WorldEvent[] = [];
	const heard = new WeakSet<object>();
	window.tester = {
		setSpeed(next) {
			const real = realNow();
			gameSince = gameNow(real);
			since = real;
			speed = next;
		},
		frames() {
			const result = gaps;
			gaps = [];
			return result;
		},
		readCanvas() {
			drawn.clear();
			reading = true;
			return new Promise((done) => {
				let left = 4;
				const next = (): void => {
					if (left-- > 0) realFrame(next);
					else {
						reading = false;
						done([...drawn.values()]);
					}
				};
				realFrame(next);
			});
		},
		events,
		listen() {
			const world = window.mummy;
			if (!world || heard.has(world)) return;
			heard.add(world);
			const take = world.takeEvents.bind(world);
			world.takeEvents = () => {
				const list = take();
				events.push(...list);
				return list;
			};
		},
	};
}
