import { clamp } from "./ink.ts";
import { ROOM, STREET } from "./places.ts";

/** One panel: where it is on the page, and which part of its world it shows. */
export interface Camera {
	x: number;
	y: number;
	w: number;
	h: number;
	scale: number;
	/** The world point in the panel's top left corner. */
	left: number;
	top: number;
}

export interface Layout {
	width: number;
	height: number;
	/** Street above the room, for a phone held upright. */
	stacked: boolean;
	street: Camera;
	room: Camera;
	/** How much bigger to draw words, so that they stay readable on a small screen. */
	boost: number;
}

/** The parts that must always be in view. */
const STREET_CORE = 560;
const ROOM_CORE = 506;
const CORE_HEIGHT = 580;
const ROOM_CORE_HEIGHT = 408;
/** Where the picture ends at the bottom when there is no space to spare. */
const LOW = 606;

export function layOut(width: number, height: number): Layout {
	const edge = clamp(Math.min(width, height) * 0.012, 4, 10);
	const w = Math.max(120, width - edge * 2);
	const h = Math.max(120, height - edge * 2);
	const stacked = w / h < 1.02;

	const camera = (x: number, y: number, cw: number, ch: number, scale: number, anchor: "left" | "right"): Camera => {
		const shown = ch / scale;
		const bottom = clamp(LOW + (shown - CORE_HEIGHT) * 0.35, LOW, STREET.height);
		return {
			x,
			y,
			w: cw,
			h: ch,
			scale,
			left: anchor === "right" ? STREET.width - cw / scale : 0,
			top: bottom - shown,
		};
	};

	if (stacked) {
		const share = h * 0.565;
		const streetScale = Math.min(w / STREET_CORE, share / CORE_HEIGHT);
		const streetHeight = Math.min(share, streetScale * 640);
		const roomHeight = h - streetHeight;
		const roomScale = Math.min(w / ROOM_CORE, roomHeight / ROOM_CORE_HEIGHT);
		return {
			width,
			height,
			stacked,
			street: camera(edge, edge, w, streetHeight, streetScale, "right"),
			room: camera(edge, edge + streetHeight, w, roomHeight, roomScale, "left"),
			boost: clamp(15.5 / (24 * streetScale), 1, 1.25),
		};
	}

	const whole = Math.min(w / (STREET.width + ROOM.width), h / STREET.height);
	const closer = Math.min(w / (STREET_CORE + ROOM_CORE), h / CORE_HEIGHT);
	const scale = Math.max(whole, Math.min(closer, 0.95));
	const units = w / scale;
	const roomUnits = clamp(ROOM.width + (units - STREET.width - ROOM.width) * 0.34, ROOM_CORE, ROOM.width + ROOM.spare);
	const roomWidth = roomUnits * scale;
	return {
		width,
		height,
		stacked,
		street: camera(edge, edge, w - roomWidth, h, scale, "right"),
		room: camera(edge + w - roomWidth, edge, roomWidth, h, scale, "left"),
		boost: clamp(15.5 / (24 * scale), 1, 1.25),
	};
}

export const toWorld = (camera: Camera, x: number, y: number): [number, number] => [
	(x - camera.x) / camera.scale + camera.left,
	(y - camera.y) / camera.scale + camera.top,
];

export const contains = (camera: Camera, x: number, y: number): boolean =>
	x >= camera.x && x <= camera.x + camera.w && y >= camera.y && y <= camera.y + camera.h;
