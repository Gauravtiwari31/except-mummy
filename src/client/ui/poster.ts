import type { AppKind } from "../../shared/contract.ts";
import { drawPintu, POSES } from "../draw/bouncer.ts";
import { box, easeInOut, INK, mix, type Pen } from "../draw/ink.ts";
import { drawMummy, drawPing } from "../draw/ping.ts";

/** The title picture: everybody wants in, and only one of them may. */

interface Visitor {
	kind: AppKind;
	icon: string;
	x: number;
	y: number;
	size: number;
}
/** The ones who are trying their luck over the wall. */
const PEEKING: Visitor[] = [
	{ kind: "mail", icon: "📧", x: -262, y: 0, size: 0.92 },
	{ kind: "work", icon: "📚", x: -150, y: -10, size: 0.96 },
	{ kind: "game", icon: "👾", x: 92, y: -6, size: 0.96 },
	{ kind: "bank", icon: "🏦", x: 196, y: 2, size: 0.9 },
	{ kind: "food", icon: "🍛", x: 292, y: -8, size: 0.95 },
];
const WAITING: Visitor[] = [
	{ kind: "shop", icon: "🛒", x: -272, y: -4, size: 1.1 },
	{ kind: "video", icon: "📺", x: -182, y: 6, size: 1.16 },
];
const WALL = 128;

/** Slowly from one pose to another and back. */
const between = (time: number) => {
	const amount = easeInOut(Math.sin(time * 0.9) * 1.6 + 0.5);
	const [a, b] = [POSES.refusing, POSES.reading];
	return Object.fromEntries(
		Object.entries(a).map(([name, value]) => [
			name,
			mix(value, b[name as keyof typeof b], amount * 0.35),
		]),
	) as unknown as typeof a;
};

export function drawPoster(pen: Pen, width: number, height: number, time: number): void {
	const { ctx } = pen;
	const wide = width > height * 1.05;
	// The people stand on the right of a wide poster, and between the name and the form of a tall one.
	const scale = wide ? Math.min(height / 500, width / 1010) : Math.min(width / 540, height / 1180);
	const x = wide ? width - 300 * scale : width * 0.5;
	const floor = wide ? height * 0.86 : height * 0.475;

	ctx.fillStyle = INK.gold;
	ctx.fillRect(0, 0, width, height);
	pen.rays(x, floor - 170 * scale, width + height, 22, time * 0.025, INK.cream, 60 * scale);

	const crowd = (visitors: Visitor[], card: boolean) =>
		visitors.forEach(({ kind, icon, x: px, y, size }, i) => {
			// Every now and then one of them jumps to see better.
			const jump = card ? 0 : Math.max(0, Math.sin(time * 1.7 + i * 2.4)) ** 6 * 20;
			const figure = {
				kind,
				icon,
				quirk: i / 7,
				walked: 0,
				moving: false,
				time: time + i,
				count: "",
				card,
			};
			pen.at(
				px + Math.sin(time * 1.3 + i * 2) * 4,
				y - jump,
				() => drawPing(pen, { ...figure, mood: "sneaky" }),
				0,
				size,
			);
		});

	pen.at(
		x,
		floor,
		() => {
			pen.at(0, -WALL + 62, () => crowd(PEEKING, false));
			const left = -x / scale - 20;
			const long = width / scale + 40;
			pen.shape(box(left, -WALL, long, WALL + 10), {
				fill: INK.mint,
				line: 4.5,
				sharp: true,
				seed: 9,
				slip: 0,
			});
			ctx.fillStyle = pen.dots(INK.teal, 9, 0.3);
			ctx.fillRect(left, -WALL + 24, long, WALL);
			pen.shape(box(left, -WALL - 3, long, 19), {
				fill: INK.cream,
				line: 4.5,
				sharp: true,
				seed: 14,
			});
			pen.shape(box(left, 0, long, (height - floor) / scale + 40), {
				fill: INK.red,
				line: 5,
				sharp: true,
				seed: 4,
				slip: 0,
			});
			ctx.fillStyle = pen.dots(INK.black, 9, 0.3);
			ctx.fillRect(left, 4, long, 16);
		},
		0,
		scale,
	);
	pen.at(
		x,
		floor + 34 * scale,
		() => {
			crowd(wide ? WAITING.slice(1) : WAITING, true);
			pen.at(0, 0, () => drawPintu(pen, between(time), time), 0, 1.16);
			pen.at(
				150,
				12,
				() => drawMummy(pen, { time, walked: 0, moving: false, carries: true }),
				0,
				1.16,
			);
		},
		0,
		scale,
	);
}
