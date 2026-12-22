import type { BouncerId, Vip } from "../../shared/contract.ts";
import { BOUNCERS } from "../../shared/content/index.ts";
import { type AlgorithmMood, drawAlgorithm, drawBouncer } from "../draw/faces.ts";
import { drawMummy } from "../draw/ping.ts";
import { icon, portrait } from "./print.ts";

const standing = (w: number, h: number) => ({ x: -w / 2, y: 14 - h, w, h });

/** Who is on the door. */
export const bouncerFace = (id: BouncerId): HTMLCanvasElement =>
	portrait(BOUNCERS[id].name, 270, 330, (pen, time) =>
		drawBouncer(pen.ctx, standing(270, 330), id, "calm", time),
	);

const GIFTS: Record<Vip["boost"], string> = { chai: "☕", work: "📄", time: "⏰" };

export function vipFace({ id, name, boost }: Vip): HTMLCanvasElement {
	if (id !== "mummy") return icon(GIFTS[boost], 52);
	return portrait(name, 150, 170, (pen, time) =>
		drawMummy(pen, { time, walked: 0, moving: false, carries: true }),
	);
}

/** The Algorithm reads until he speaks, enjoys saying it, then waits for you to make it worse. */
export function algorithmFace(isTalking: () => boolean): HTMLCanvasElement {
	let mood: AlgorithmMood = "reading";
	return portrait("The Algorithm", 250, 316, (pen, time) => {
		if (isTalking()) mood = "gloating";
		else if (mood === "gloating") mood = "scheming";
		drawAlgorithm(pen.ctx, standing(250, 316), mood, time);
	});
}
