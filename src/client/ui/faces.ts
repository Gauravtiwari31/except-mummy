import type { BouncerId, Vip } from "../../shared/contract.ts";
import { BOUNCERS } from "../../shared/content/index.ts";
import { drawPintu, POSES } from "../draw/bouncer.ts";
import { INK, oval, type Pen, softBox } from "../draw/ink.ts";
import { drawMummy } from "../draw/ping.ts";
import { icon, portrait } from "./print.ts";

/** Who is on the door. Only Pintu has been drawn so far; the others are shown by what they carry. */
export function bouncerFace(id: BouncerId): HTMLCanvasElement {
	if (id === "pintu")
		return portrait(BOUNCERS.pintu.name, 300, 400, (pen, time) =>
			drawPintu(pen, POSES.standing, time),
		);
	return icon(id === "shanti" ? "🔦" : "🥺", 72);
}

const GIFTS: Record<Vip["boost"], string> = { chai: "☕", work: "📄", time: "⏰" };

export function vipFace({ id, name, boost }: Vip): HTMLCanvasElement {
	if (id !== "mummy") return icon(GIFTS[boost], 52);
	return portrait(name, 150, 170, (pen, time) =>
		drawMummy(pen, { time, walked: 0, moving: false, carries: true }),
	);
}

/** The Algorithm: a very good suit with a phone where the head should be. */
export function algorithmFace(isTalking: () => boolean): HTMLCanvasElement {
	return portrait("The Algorithm", 300, 390, (pen, time) => drawAlgorithm(pen, time, isTalking()));
}

function drawAlgorithm(pen: Pen, time: number, talking: boolean): void {
	const suit = [-112, 0, -98, -120, -34, -158, 34, -158, 98, -120, 112, 0];
	pen.shape(suit, { fill: INK.indigo, line: 5, sharp: true, shade: INK.black, depth: 16, seed: 4 });
	pen.shape([-26, -156, 26, -156, 0, -58], { fill: INK.cream, line: 3, sharp: true, seed: 5 });
	pen.shape([-9, -138, 9, -138, 11, -78, 0, -62, -11, -78], {
		fill: INK.red,
		line: 3,
		sharp: true,
		seed: 6,
	});
	const lean = Math.sin(time * 1.5) * 0.045;
	const head = () => {
		pen.shape(softBox(-76, -206, 152, 206, 20), { fill: INK.black, line: 5, seed: 7 });
		pen.shape(softBox(-61, -188, 122, 162, 8), {
			fill: INK.gold,
			line: 3,
			shade: INK.red,
			depth: 14,
			seed: 8,
		});
		const shut = time % 3.7 < 0.13;
		for (const x of [-27, 27]) {
			pen.shape(oval(x, -122, 16, shut ? 2 : 18), { fill: INK.cream, line: 4, seed: 9 });
			if (!shut)
				pen.shape(oval(x + Math.sin(time * 0.9) * 6, -118, 6, 8), {
					fill: INK.black,
					line: 0,
					seed: 10,
				});
		}
		pen.stroke([-48, -152, -28, -146, -12, -140], 7, INK.black, 11);
		pen.stroke([48, -156, 28, -150, 12, -141], 7, INK.black, 12);
		if (talking && time % 0.26 < 0.13)
			pen.shape(oval(4, -68, 22, 13), { fill: INK.black, line: 4, seed: 13 });
		else pen.stroke([-32, -76, -8, -60, 18, -62, 38, -84], 7, INK.black, 14);
	};
	pen.at(0, -150, head, lean);
}
