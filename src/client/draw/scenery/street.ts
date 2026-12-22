import { box, FONT, INK, oval, type Pen, star } from "../ink.ts";
import { inkEmoji } from "../ink-emoji.ts";
import { STREET } from "../places.ts";

const { spare, width, height } = STREET;

/** Night, a wall with old posters, and the hostel with its door. Painted once, then reused. */
export function paintStreet(pen: Pen): void {
	sky(pen);
	rooftops(pen);
	wires(pen);
	wall(pen);
	pavement(pen);
	lampLight(pen);
	posters(pen);
	lamp(pen);
	house(pen);
	doorway(pen);
}

function sky(pen: Pen): void {
	const { ctx } = pen;
	const { x, y, r } = STREET.moon;
	ctx.fillStyle = INK.indigo;
	ctx.fillRect(-spare, -spare, width + spare, height + spare);
	pen.rays(x, y, 1500, 22, 0.06, pen.dots(INK.mint, 9, 0.12), r * 1.5);

	for (const [sx, sy, size] of [
		[214, 40, 9],
		[286, 96, 6],
		[372, 26, 7],
		[474, 70, 10],
		[24, 226, 7],
		[-60, 90, 9],
		[-150, 190, 7],
		[180, -70, 9],
		[420, -90, 8],
		[-40, -60, 8],
	] as const) {
		pen.shape(star(sx, sy, size, size * 0.32, 4, 0.4), { fill: INK.cream, line: 0, sharp: true, wobble: 0.4 });
	}

	// The moon has given up waiting for you to sleep.
	pen.shape(oval(x - 6, y + 6, r, r), { fill: INK.gold, line: 0 });
	pen.shape(oval(x, y, r, r), { fill: INK.cream, shade: INK.gold, depth: 20, seed: 4 });
	pen.stroke([x - 27, y - 6, x - 18, y + 1, x - 9, y - 6], 3.5);
	pen.stroke([x + 7, y - 6, x + 16, y + 1, x + 25, y - 6], 3.5);
	pen.stroke([x - 9, y + 19, x + 1, y + 25, x + 11, y + 18], 3.5);
}

function rooftops(pen: Pen): void {
	const dark = { fill: INK.black, line: 0, sharp: true, wobble: 1.5 };
	for (const [x, y, w] of [
		[-300, 250, 120],
		[-190, 278, 96],
		[-100, 232, 84],
		[-20, 270, 110],
		[84, 246, 74],
		[152, 282, 120],
		[266, 236, 90],
		[350, 272, 130],
		[474, 246, 90],
	] as const) {
		pen.shape(box(x, y, w, 120), { ...dark, seed: x & 63 });
	}
	// Water tanks, because every roof has one.
	for (const [x, y] of [
		[-70, 206],
		[104, 220],
		[292, 210],
		[500, 220],
	] as const) {
		pen.shape(box(x, y, 34, 30), dark);
		pen.shape(oval(x + 17, y, 19, 6), { fill: INK.black, line: 0 });
	}
	for (const [x, y] of [
		[-160, 296],
		[4, 288],
		[36, 288],
		[170, 298],
		[232, 298],
		[372, 290],
		[424, 290],
	] as const) {
		pen.shape(box(x, y, 12, 16), { fill: INK.gold, line: 0, sharp: true, wobble: 0.6 });
	}
}

function wires(pen: Pen): void {
	pen.stroke([-300, 150, 60, 214, 300, 236, 560, 168], 2.5);
	pen.stroke([-300, 172, 60, 232, 300, 250, 560, 186], 2.5);
	// A crow that has seen this queue before.
	const [x, y] = [330, 214];
	pen.shape([x - 14, y + 8, x - 8, y - 10, x + 6, y - 14, x + 14, y - 4, x + 26, y + 10, x + 6, y + 10], {
		fill: INK.black,
		line: 2,
	});
	pen.shape(oval(x - 7, y - 11, 8, 7), { fill: INK.black, line: 2 });
	pen.shape([x - 14, y - 13, x - 26, y - 8, x - 14, y - 7], { fill: INK.gold, line: 2, sharp: true, wobble: 0.4 });
	pen.shape(oval(x - 9, y - 13, 1.8, 1.8), { fill: INK.cream, line: 0 });
	pen.stroke([x + 1, y + 10, x + 1, y + 20], 2.5);
	pen.stroke([x + 7, y + 10, x + 7, y + 20], 2.5);
}

function wall(pen: Pen): void {
	const { ctx } = pen;
	const top = 330;
	const bottom = STREET.pavement;
	const across = STREET.house + spare;
	pen.shape(box(-spare - 10, top, across + 10, bottom - top), { fill: INK.mint, sharp: true, seed: 9 });
	ctx.fillStyle = pen.dots(INK.teal, 8, 0.34);
	ctx.fillRect(-spare, top + 118, across, bottom - top - 118);
	ctx.fillStyle = pen.dots(INK.teal, 8, 0.12);
	ctx.fillRect(-spare, top + 60, across, 60);

	// Plaster that fell off years ago.
	for (const [x, y, w] of [
		[-120, 452, 74],
		[148, 466, 62],
		[486, 462, 60],
	] as const) {
		pen.shape([x, y, x + w * 0.3, y - 14, x + w * 0.8, y - 8, x + w, y + 12, x + w * 0.7, y + 30, x + w * 0.2, y + 26], {
			fill: INK.red,
			line: 3,
			seed: x & 31,
		});
		pen.stroke([x + 8, y + 8, x + w - 8, y + 8], 2);
		pen.stroke([x + w * 0.45, y - 8, x + w * 0.45, y + 8], 2);
		pen.stroke([x + w * 0.65, y + 9, x + w * 0.65, y + 24], 2);
	}

	for (const [x, y] of [
		[300, 380],
		[-190, 420],
	] as const) {
		pen.write("STICK NO BILLS", x, y, { size: 36, weight: 700, ink: INK.red, align: "center" });
	}
	pen.shape(box(-spare - 10, top - 14, across + 10, 18), {
		fill: INK.cream,
		shade: INK.indigo,
		depth: 6,
		sharp: true,
		seed: 12,
	});
}

function posters(pen: Pen): void {
	const poster = (x: number, y: number, w: number, h: number, angle: number, fill: string, draw: () => void): void => {
		const [right, top] = [w / 2, -h / 2];
		pen.at(
			x,
			y,
			() => {
				// One corner has come loose.
				pen.shape([-right, top, right - 16, top, right, top + 18, right, -top, -right, -top], {
					fill,
					line: 3,
					sharp: true,
					seed: w,
				});
				pen.shape([right - 16, top, right, top + 18, right - 18, top + 16], { fill: INK.cream, line: 2.5, sharp: true });
				draw();
			},
			angle,
		);
	};
	const icon = (emoji: string, y: number, size: number): void => {
		if (!pen.outline) pen.ctx.drawImage(inkEmoji(emoji, 128, 4), -size / 2, y - size / 2, size, size);
	};
	const title = (text: string, y: number, size: number, ink: string = INK.black): void =>
		pen.write(text, 0, y, { size, ink, font: FONT.title, weight: 400, align: "center" });
	const line = (text: string, y: number, size: number, ink: string = INK.black): void =>
		pen.write(text, 0, y, { size, ink, align: "center", max: 86 });

	poster(38, 436, 92, 118, -0.05, INK.cream, () => {
		title("LOST", -26, 36, INK.red);
		icon("🧠", 2, 46);
		line("Attention.", 38, 17);
		line("Last seen Monday", 53, 15);
	});
	poster(228, 450, 96, 110, 0.045, INK.red, () => {
		title("CIRCUS", -24, 27, INK.cream);
		icon("🐘", 8, 58);
		line("EVERY NIGHT", 48, 17, INK.cream);
	});
	poster(-96, 400, 92, 100, 0.07, INK.gold, () => {
		title("TEA", -16, 34);
		icon("🍵", 18, 52);
	});
	poster(398, 448, 78, 98, -0.035, INK.cream, () => {
		title("SLEEP", -22, 24);
		line("8 hours.", 2, 18, INK.red);
		line("Never", 22, 17);
		line("tried it", 38, 17);
	});
}

function pavement(pen: Pen): void {
	const { ctx } = pen;
	const { pavement: top, kerb } = STREET;
	pen.shape(box(-spare - 10, top, width + spare + 20, kerb - top), { fill: INK.cream, sharp: true, seed: 21 });
	ctx.fillStyle = pen.dots(INK.skin, 8, 0.26);
	ctx.fillRect(-spare, top + 2, width + spare, 14);
	for (let x = -spare; x < width; x += 118) pen.stroke([x + 26, top + 3, x, kerb - 2], 2.2, INK.black, x & 31);
	for (let x = -spare, i = 0; x < width; x += 58, i++) {
		pen.shape(box(x, kerb, 58, 16), { fill: i % 2 ? INK.gold : INK.black, line: 3, sharp: true, seed: i, wobble: 0.7 });
	}
	ctx.fillStyle = INK.black;
	ctx.fillRect(-spare, kerb + 17, width + spare, 40);
}

const LAMP = { x: 172, y: 268 };

/** Light, printed as dots over whatever is behind it. */
function lampLight(pen: Pen): void {
	const { ctx } = pen;
	const { x, y } = LAMP;
	ctx.beginPath();
	ctx.moveTo(x - 24, y + 8);
	ctx.lineTo(x + 26, y + 4);
	ctx.lineTo(x + 170, 560);
	ctx.lineTo(x - 120, 572);
	ctx.closePath();
	ctx.fillStyle = pen.dots(INK.gold, 7, 0.4);
	ctx.fill();
}

function lamp(pen: Pen): void {
	const { x: headX, y: headY } = LAMP;
	pen.limb([128, 566, 122, 420, 108, 262, 134, 238, 166, 250], 7, INK.teal, 3.5);
	pen.shape(box(108, 548, 40, 20), { fill: INK.teal, sharp: true, shade: INK.black, depth: 12 });
	pen.shape([headX - 32, headY + 8, headX - 16, headY - 18, headX + 12, headY - 22, headX + 32, headY + 2], {
		fill: INK.red,
		sharp: true,
	});
	pen.shape(oval(headX, headY + 7, 16, 9), { fill: INK.gold, line: 3.5 });
}

function house(pen: Pen): void {
	const { ctx } = pen;
	const left = STREET.house;
	const bottom = STREET.pavement + 6;
	pen.shape(box(left, -spare, width - left + 20, bottom + spare), { fill: INK.red, sharp: true, seed: 14 });
	// Only a few bricks are drawn. The eye fills in the rest.
	for (let row = 0; row < 38; row++) {
		const y = bottom - 26 - row * 20;
		for (let column = 0; column < 6; column++) {
			const mark = (row * 7 + column * 13) % 11;
			if (mark > 3) continue;
			const x = left + 8 + column * 36 + (row % 2) * 16;
			pen.stroke([x, y, x + 26, y], 2.4, INK.black, mark);
			if (mark < 2) pen.stroke([x + 26, y, x + 26, y + 14], 2.4, INK.black, mark);
		}
	}
	ctx.fillStyle = pen.dots(INK.black, 7, 0.3);
	ctx.fillRect(left + 2, -spare, 16, bottom + spare);
	pen.shape(box(left - 4, bottom - 22, width - left + 30, 24), { fill: INK.teal, sharp: true, seed: 3 });
}

function doorway(pen: Pen): void {
	const { ctx } = pen;
	const { x, y, w, h } = STREET.door;
	pen.shape(box(x - 18, y - 18, w + 60, h + 18), { fill: INK.teal, sharp: true, shade: INK.black, depth: 5, seed: 6 });
	pen.shape(box(x, y, w + 40, h), { fill: INK.gold, sharp: true, seed: 8 });
	ctx.save();
	ctx.beginPath();
	ctx.rect(x + 2, y + 2, w + 40, h - 4);
	ctx.clip();
	pen.rays(x + w + 10, y + h * 0.62, 260, 14, 0.2, INK.cream, 20);
	ctx.restore();
	pen.shape(box(x - 24, y + h - 2, w + 80, 12), { fill: INK.skin, sharp: true, seed: 2 });

	// Marigolds and mango leaves over the door.
	for (let i = 0; i < 6; i++) {
		const gx = x - 8 + i * 15;
		const gy = y + 4 + Math.sin((i / 5) * Math.PI) * 9;
		pen.shape([gx + 7, gy + 2, gx + 12, gy + 14, gx + 7, gy + 26, gx + 2, gy + 14], { fill: INK.teal, line: 2.5, seed: i });
		pen.shape(oval(gx, gy, 7, 7), { fill: i % 2 ? INK.gold : INK.red, line: 2.5, seed: i + 9 });
	}
}
