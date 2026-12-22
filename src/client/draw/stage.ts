import type { BouncerId, Ping, Shift, Vip, WorldEvent, WorldView } from "../../shared/contract.ts";
import { bouncerSays } from "../../shared/content/index.ts";
import type { Actor, Door, Scene } from "../world/scene.ts";
import { TUNING } from "../world/tuning.ts";
import { type BouncerPose, drawFigure, kicking, POSES, STANDING } from "./bouncer.ts";
import { drawClock, drawDesk, drawFan, drawLamp, drawLaptop, drawPile, PILE } from "./desk.ts";
import { Effects } from "./effects.ts";
import { clamp, INK, mix, Pen, softBox } from "./ink.ts";
import { type Camera, contains, type Layout, layOut, toWorld } from "./layout.ts";
import { drawBigCard, drawBubble, drawPauseCard, drawRibbon, drawSlate, drawTag } from "./paper.ts";
import { drawChai, drawPing, drawUnmasked, KIND_INK } from "./ping.ts";
import { ROOM, STREET } from "./places.ts";
import { drawGuest } from "./guests.ts";
import { PLACES } from "./scenery/index.ts";
import type { Place } from "./scenery/place.ts";
import { Springs } from "./spring.ts";
import { drawChair, drawLap, drawYou, YOU, type YouPose } from "./you.ts";

const KICKS = ["DHISHOOM!", "NAHI!", "HATT!", "PHUT!", "CHAL!"];
const THROWS = ["CHALO!", "BYE!", "SHOO!", "OUT!"];
/** Seconds from the laptop to the pile. The slap in sound.ts keeps the same time. */
const PAGE_LANDS = 0.4;
/** Extra background around each panel, in pixels. */
const BLEED = 14;

/** The same place in blue lines, for while you work. A last coat of ink keeps it behind the people. */
function paintDark(pen: Pen, place: Place): void {
	pen.shadow = pen.outline = true;
	pen.rim = "#4A6C78";
	place.outside(pen);
	pen.ctx.globalAlpha = 0.26;
	pen.ctx.fillStyle = "#121A29";
	pen.ctx.fillRect(-STREET.spare, -STREET.spare, STREET.width + STREET.spare, STREET.height + STREET.spare);
	pen.ctx.globalAlpha = 1;
}

export interface Hint {
	text: string;
	at: "laptop" | "intruder" | "stamp";
}

export interface Frame {
	scene: Scene;
	view: WorldView;
	task: string;
	hint: Hint | null;
	/** Real seconds since the last frame. */
	dt: number;
}

export interface Spot {
	panel: "street" | "room";
	x: number;
	y: number;
	/** The intruder under the finger, if there is one. */
	intruder: string | null;
}

/** Draws one shift: the street, the room, and everybody in them. */
export class Stage {
	readonly canvas: HTMLCanvasElement;
	private readonly pen: Pen;
	private readonly still = matchMedia("(prefers-reduced-motion: reduce)");
	private readonly effects = new Effects();
	private bouncer = new Springs<BouncerPose>(STANDING);
	private you = new Springs<YouPose>(YOU.drifting);
	private layout: Layout = layOut(1, 1);
	private sharpness = 1;
	private scenery: { street: HTMLCanvasElement; dark: HTMLCanvasElement; room: HTMLCanvasElement } | null = null;
	private place: Place = PLACES.hostel;
	private shift: Shift | null = null;
	private who: BouncerId = "pintu";
	private scene: Scene | null = null;
	private time = 0;
	private focus = 0;
	private typing = 0;
	private cardShown = 0;
	private stampAge = 9;
	private says = { text: "", age: 9, count: 0 };
	private hint = { text: "", at: "laptop" as Hint["at"], shown: 0 };
	private shake = 0;
	private clockShake = 0;
	private workBump = 0;
	private pleased = 0;
	private flowShown = 0;
	private lastKick = "";
	private ending: "done" | "beaten" | null = null;
	/** How dark the street gets. Half as dark while the first visitor is being judged. */
	private dusk = 1;
	private sweatIn = 0;
	/** How far the typing has got, faster and faster. */
	private keys = 0;
	/** Finished pages, and how many of them have landed on the pile. */
	private pages = { landed: 0, flying: [] as number[], hit: 0 };
	/** 1 just after the work shifted up, then back to 0. */
	private push = 0;
	/** Seconds of unbroken work. */
	private held = 0;
	/** Who has just lost a disguise. The label stays up even when he is thrown out at once. */
	private unmasked: { ping: Ping; age: number; x: number; y: number } | null = null;
	/** How close the last tug came to opening The Scroll. */
	private tug = { id: "", t: 0 };

	constructor(canvas: HTMLCanvasElement) {
		const ctx = canvas.getContext("2d", { alpha: false });
		if (!ctx) throw new Error("This browser can't draw on a canvas.");
		this.canvas = canvas;
		this.pen = new Pen(ctx);
	}

	/** Gets ready for a new shift. */
	open(shift: Shift, bouncer: BouncerId): void {
		this.shift = shift;
		this.who = bouncer;
		this.place = PLACES[shift.id];
		this.scenery = null;
		this.effects.clear();
		this.bouncer = new Springs<BouncerPose>(STANDING);
		this.you = new Springs<YouPose>(YOU.drifting);
		this.focus = this.cardShown = this.shake = this.pleased = 0;
		this.says = { text: "", age: 9, count: 0 };
		this.lastKick = "";
		this.ending = null;
		this.dusk = 0.4;
		this.pages = { landed: 0, flying: [], hit: 0 };
		this.unmasked = null;
	}

	/** Another tenth of the work is done. */
	finishPage(number: number): void {
		const { screen } = ROOM;
		const top = PILE.floor - this.pages.landed * PILE.sheet;
		this.effects.page(number, [screen.x + 96, screen.y + 50], [PILE.x, top], PAGE_LANDS);
		this.pages.flying.push(PAGE_LANDS);
		this.workBump = 1;
	}

	/** The longer you hold, the higher the gear. */
	shiftUp(): void {
		this.push = 1;
		this.workBump = Math.max(this.workBump, 0.4);
		this.effects.spark("room", ROOM.screen.x + ROOM.screen.w - 34, ROOM.screen.y - 10);
	}

	/** Letting go is a breath out. */
	letGo(size: number): void {
		this.effects.puff("room", ROOM.seat.x + 4, ROOM.seat.y - 106, size);
		this.you.nudge("headY", 90);
		this.you.nudge("lean", -0.7);
	}

	/** The key went down. Something has to show it in the very next frame. */
	press(): void {
		this.focus = Math.max(this.focus, 0.45);
		this.typing = 1;
		this.workBump = Math.max(this.workBump, 0.45);
		this.effects.spark("room", ROOM.screen.x + ROOM.screen.w / 2, ROOM.screen.y + ROOM.screen.h / 2);
	}

	/** Fits the canvas to its own box. Cheap when nothing changed. */
	private measure(): void {
		const { canvas } = this;
		const width = canvas.clientWidth;
		const height = canvas.clientHeight;
		const sharpness = Math.min(2, window.devicePixelRatio || 1);
		if (width === this.layout.width && height === this.layout.height && sharpness === this.sharpness) return;
		this.sharpness = sharpness;
		canvas.width = Math.round(width * sharpness);
		canvas.height = Math.round(height * sharpness);
		this.layout = layOut(width, height);
		this.scenery = null;
	}

	/** Paints a background once, with a little extra all round so that a shake never shows the paper. */
	private paint(camera: Camera, draw: (pen: Pen) => void): HTMLCanvasElement {
		const canvas = document.createElement("canvas");
		canvas.width = Math.max(1, Math.round((camera.w + BLEED * 2) * this.sharpness));
		canvas.height = Math.max(1, Math.round((camera.h + BLEED * 2) * this.sharpness));
		const ctx = canvas.getContext("2d");
		if (ctx) {
			const zoom = camera.scale * this.sharpness;
			const bleed = BLEED * this.sharpness;
			ctx.setTransform(zoom, 0, 0, zoom, bleed - camera.left * zoom, bleed - camera.top * zoom);
			draw(new Pen(ctx));
		}
		return canvas;
	}

	/* ---------- Reacting to what happens ---------- */

	react(event: WorldEvent): void {
		const { effects } = this;
		switch (event.type) {
			case "decided": {
				const moment = {
					letIn: event.letIn,
					unsure: event.unsure,
					flipped: event.flipped,
					vip: event.ping.truth === "vip",
					matched: event.matched,
				};
				this.says = { text: bouncerSays(this.who, moment, this.says.count), age: 0, count: this.says.count + 1 };
				this.stampAge = 0;
				this.shake = Math.max(this.shake, 3);
				if (event.flipped) {
					this.bouncer.nudge("rise", 620);
					this.bouncer.nudge("squash", 3);
					this.shake = 9;
					effects.shout("street", 300, 428, "OYE!", INK.gold, 70);
					effects.dust("street", STREET.bouncer.x, STREET.bouncer.y);
				}
				break;
			}
			case "intruder": {
				const { kind, icon } = event.ping;
				effects.unmask("room", ROOM.door.w - 4, 560, { kind, icon, quirk: 0.5 });
				this.unmasked = { ping: event.ping, age: 0, x: ROOM.door.w, y: 560 };
				this.lose(TUNING.intruder.minutes);
				break;
			}
			case "flicked": {
				const actor = this.scene?.actors.find(({ ping }) => ping.id === event.ping.id);
				const [x, y] = actor ? [actor.x, actor.y - 60] : [100, 500];
				effects.impact("room", x, y);
				const close = this.tug.id === event.ping.id && this.tug.t > TUNING.intruder.tug - CLOSE_CALL;
				// The word goes to the right, clear of the label that says who it was.
				effects.shout("room", clamp(x + 190, 250, 400), y - 40, close ? "PHEW!" : pick(THROWS, event.ping.id), INK.mint, close ? 56 : 38);
				effects.dust("room", x, 574);
				this.shake = Math.max(this.shake, 5);
				break;
			}
			case "vip-in":
				this.pleased = 1.8;
				this.workBump = 1;
				effects.shout("room", 300, 236, this.giftWord(event.ping.vip), INK.gold, 34);
				break;
			case "call":
				this.lose(TUNING.call.minutes);
				effects.ringing(226, 330);
				effects.shout("room", 250, Math.max(216, this.layout.room.top + 122), "TRRRIN!", INK.gold, 54);
				this.shake = 12;
				break;
			case "escaped":
				this.lose(event.minutesLost);
				break;
			case "finished":
				this.ending = "done";
				effects.confetti("room", 520);
				effects.shout("room", 262, 226, "DONE!", INK.gold, 60);
				break;
			case "deadline":
				this.ending = "beaten";
				break;
			default:
				break;
		}
	}

	private giftWord(id: string | undefined): string {
		const vip = this.shift?.vips.find((each) => each.id === id) ?? this.shift?.vips[0];
		return vip?.boost === "work" ? "+8% DONE" : vip?.boost === "time" ? "+5 MIN" : "CHAI!";
	}

	/** Minutes jump off the wall clock. */
	private lose(minutes: number): void {
		const { x, y } = ROOM.clock;
		const top = this.layout.room.top + 84;
		this.effects.minutes("room", x, Math.max(y, top), `-${minutes} min`);
		this.clockShake = 1;
	}

	/** A kick has just landed. */
	private onKick(actor: Actor): void {
		const { effects } = this;
		effects.impact("street", actor.x + 26, actor.y - 62);
		effects.shout("street", 268, 352, pick(KICKS, actor.ping.id), INK.gold, 58, true);
		effects.dust("street", actor.x + 10, actor.y);
		effects.flyingCard(STREET.card.right - 150, STREET.card.bottom - 80, KIND_INK[actor.ping.kind]);
		this.shake = 11;
	}

	/* ---------- One frame ---------- */

	draw(frame: Frame): void {
		this.measure();
		const { scene, view, dt } = frame;
		this.scene = scene;
		this.time += dt;
		this.pen.boil = this.still.matches ? 0 : Math.floor(this.time * 6) % 7;
		this.advance(frame);

		const { layout, sharpness } = this;
		this.scenery ??= {
			street: this.paint(layout.street, this.place.outside),
			dark: this.paint(layout.street, (pen) => paintDark(pen, this.place)),
			room: this.paint(layout.room, this.place.inside),
		};
		const { ctx } = this.pen;
		ctx.setTransform(sharpness, 0, 0, sharpness, 0, 0);
		ctx.fillStyle = INK.cream;
		ctx.fillRect(0, 0, layout.width, layout.height);
		const jolt = this.still.matches ? 0 : this.shake;
		const push = (seed: number): number => this.pen.noise(seed, Math.floor(this.time * 40)) * jolt;
		this.inside(layout.street, this.scenery.street, push(3), push(4), () => this.drawStreet(frame));
		this.inside(layout.room, this.scenery.room, push(5) * 0.7, push(6) * 0.7, () => this.drawRoom(frame, view));
		this.drawFrame();
	}

	/** Covers the picture, so that a pause can't be used to read ahead. */
	drawPaused(how: string): void {
		this.measure();
		const { layout, sharpness, pen } = this;
		pen.ctx.setTransform(sharpness, 0, 0, sharpness, 0, 0);
		drawPauseCard(pen, layout.width, layout.height, how);
	}

	/** Runs a drawing inside one panel, in that panel's own units. */
	private inside(camera: Camera, scenery: HTMLCanvasElement, dx: number, dy: number, draw: () => void): void {
		const { ctx } = this.pen;
		const zoom = camera.scale * this.sharpness;
		ctx.save();
		ctx.beginPath();
		ctx.rect(camera.x, camera.y, camera.w, camera.h);
		ctx.clip();
		ctx.drawImage(scenery, camera.x + dx - BLEED, camera.y + dy - BLEED, camera.w + BLEED * 2, camera.h + BLEED * 2);
		ctx.setTransform(
			zoom,
			0,
			0,
			zoom,
			(camera.x + dx) * this.sharpness - camera.left * zoom,
			(camera.y + dy) * this.sharpness - camera.top * zoom,
		);
		draw();
		ctx.restore();
	}

	/** The black key lines around the two pictures, like a label on a box. */
	private drawFrame(): void {
		const { ctx } = this.pen;
		const { street, room, stacked } = this.layout;
		ctx.lineJoin = "miter";
		ctx.strokeStyle = INK.black;
		ctx.lineWidth = 5;
		const right = room.x + room.w;
		const bottom = room.y + room.h;
		ctx.strokeRect(street.x, street.y, right - street.x, bottom - street.y);
		ctx.beginPath();
		if (stacked) {
			ctx.moveTo(room.x, room.y);
			ctx.lineTo(right, room.y);
		} else {
			ctx.moveTo(room.x, room.y);
			ctx.lineTo(room.x, bottom);
		}
		ctx.lineWidth = 8;
		ctx.stroke();
	}

	/** Moves everything that eases, swings or fades. */
	private advance({ scene, view, hint, dt }: Frame): void {
		const { door } = scene;
		const towards = (value: number, target: number, rate: number): number => mix(value, target, 1 - Math.exp(-rate * dt));
		this.effects.step(dt);
		this.focus = towards(this.focus, view.focusing ? 1 : 0, view.focusing ? 9 : 13);
		this.typing = towards(this.typing, view.focusing ? 1 : 0, 14);
		this.flowShown = towards(this.flowShown, view.flow, 8);
		this.dusk = towards(this.dusk, scene.lesson ? 0.4 : 1, 5);
		this.shake = Math.max(0, this.shake - dt * 34);
		this.clockShake = Math.max(0, this.clockShake - dt * 1.6);
		this.workBump = Math.max(0, this.workBump - dt * 2.2);
		this.pleased = Math.max(0, this.pleased - dt);
		this.stampAge += dt;
		this.says.age += dt;

		const heat = clamp((view.flow - 1) / (TUNING.flow.max - 1));
		this.keys += dt * (20 + heat * 34);
		this.held = view.focusing ? this.held + dt : 0;
		this.push = Math.max(0, this.push - dt * 2.4);
		this.landPages(dt);
		// The phone rings twice, and everything on the walls jumps with it.
		if (scene.call && scene.call.t < 1 && scene.call.t % 0.5 < 0.32) this.shake = Math.max(this.shake, 9);
		const tugging = scene.actors.find(({ state }) => state === "tugging");
		if (tugging) this.tug = { id: tugging.ping.id, t: tugging.t };
		if (this.unmasked) {
			const label = this.unmasked;
			label.age += dt;
			const owner = scene.actors.find(({ ping, state }) => ping.id === label.ping.id && state !== "flicked");
			if (owner) [label.x, label.y] = [owner.x, owner.y];
			if (label.age > (owner ? 2.4 : UNMASKED_FOR)) this.unmasked = null;
		}
		this.sweatIn -= dt;
		if (door.phase === "unsure" && this.sweatIn <= 0) {
			this.sweatIn = 0.16;
			this.effects.sweat("street", STREET.bouncer.x, STREET.bouncer.y - 292, Math.sin(this.time * 40) > 0 ? 1 : -1);
		}

		const { actor } = door;
		const near = actor !== null && actor.state === "door" && actor.x > STREET_DOOR - TUNING.street.gap;
		this.cardShown = near ? Math.min(1, this.cardShown + dt / 0.26) : Math.max(0, this.cardShown - dt / 0.12);

		if (actor?.state === "kicked" && this.lastKick !== actor.ping.id) {
			this.lastKick = actor.ping.id;
			this.onKick(actor);
		}
		const fast = door.phase === "acting" && door.letIn === false;
		this.bouncer.step(this.bouncerPose(door, scene), dt, fast ? 2600 : 210, fast ? 74 : 17);
		this.you.step(this.yourPose(scene, view), dt, 190, 17);

		if (hint && hint.text !== this.hint.text && this.hint.shown > 0) this.hint.shown = Math.max(0, this.hint.shown - dt * 8);
		else if (hint) this.hint = { ...hint, shown: Math.min(1, this.hint.shown + dt * 3.4) };
		else this.hint.shown = Math.max(0, this.hint.shown - dt * 5);
	}

	private landPages(dt: number): void {
		const { pages, effects } = this;
		pages.hit = Math.max(0, pages.hit - dt * 5);
		pages.flying = pages.flying.map((left) => left - dt);
		while ((pages.flying[0] ?? 1) <= 0) {
			pages.flying.shift();
			pages.landed += 1;
			pages.hit = 1;
			this.shake = Math.max(this.shake, 4);
			const top = PILE.floor - pages.landed * PILE.sheet;
			effects.dust("room", PILE.x, top + 8, 5);
			const cheer = pages.landed === 5 ? "HALFWAY!" : pages.landed === 9 ? "LAST ONE!" : "";
			if (cheer) effects.shout("room", 330, 236, cheer, INK.mint, 34);
		}
	}

	private bouncerPose(door: Door, scene: Scene): BouncerPose {
		const { phase, t } = door;
		if (phase === "acting" && door.letIn === false) return kicking(t, TUNING.door.lands);
		if (scene.sinceShout < 0.32) return POSES.startled;
		switch (phase) {
			case "stepping":
				return door.actor && door.actor.x > STREET_DOOR - 260 ? POSES.beckoning : POSES.standing;
			case "reading": {
				// The finger runs along the message, twice, because some words are long.
				const along = Math.abs(((t * 1.7) % 2) - 1);
				const { right, bottom } = STREET.card;
				return {
					...POSES.reading,
					frontX: right - 30 - along * 150 - STREET.bouncer.x,
					frontY: bottom - 24 - STREET.bouncer.y + along * 5,
					lookX: -0.8 - along,
				};
			}
			case "unsure": {
				// The slate, the card, the slate again. It does not help.
				const look = Math.sin(t * 11);
				return {
					...POSES.puzzled,
					frontX: 30 - look * 46,
					frontY: -178 - Math.abs(look) * 34,
					backX: POSES.puzzled.backX + Math.sin(this.time * 26) * 9,
					lookX: look * 2,
					lookY: look > 0 ? 1 : -2,
					lean: look * 0.09,
					x: Math.sin(t * 31) * 3,
					squash: 0.95,
				};
			}
			case "waiting":
				return { ...POSES.puzzled, backX: POSES.puzzled.backX + Math.sin(this.time * 19) * 7 };
			case "stamped":
			case "acting":
				return door.letIn ? POSES.welcoming : POSES.refusing;
			default:
				return this.says.age < 2.2 && this.says.text ? POSES.proud : POSES.standing;
		}
	}

	private yourPose(scene: Scene, view: WorldView): YouPose {
		if (this.ending) return YOU[this.ending];
		if (scene.call) return YOU.onThePhone;
		if (scene.actors.some(({ state }) => state === "tugging")) {
			const pull = Math.sin(this.time * 13);
			return { ...YOU.alarmed, lean: YOU.alarmed.lean - 0.08 + pull * 0.09 };
		}
		if (this.pleased > 0) return YOU.pleased;
		if (view.focusing) return { ...YOU.working, headY: YOU.working.headY + Math.sin(this.time * 6) * 1.5 };
		return scene.actors.some(({ state }) => state === "intruding") ? YOU.alarmed : YOU.drifting;
	}

	/* ---------- The street ---------- */

	private drawStreet({ scene, view }: Frame): void {
		const { pen, focus, place } = this;
		const { ctx } = pen;
		const moment = { time: this.still.matches ? 0 : this.time, left: Math.max(0, scene.minutes - scene.elapsed) };
		if (focus < 0.99) {
			place.moves?.(pen, moment);
			this.streetPeople(scene, view);
		}
		if (focus <= 0.01) return;
		// The street sinks into ink. Shapes stay, faces and words don't.
		ctx.globalAlpha = focus * 0.95 * this.dusk;
		const { left, top, w: wide, h: high, scale } = this.layout.street;
		const spare = BLEED / scale;
		if (this.scenery) ctx.drawImage(this.scenery.dark, left - spare, top - spare, wide / scale + spare * 2, high / scale + spare * 2);
		ctx.globalAlpha = 1;
		if (this.dusk < 0.7) return;
		ctx.globalAlpha = focus;
		ctx.fillStyle = pen.dots(INK.indigo, 9, 0.3);
		ctx.fillRect(-STREET.spare, STREET.pavement, STREET.width + STREET.spare, 200);
		pen.shadow = true;
		const { x, y, w, h } = STREET.door;
		ctx.fillStyle = pen.dots(INK.gold, 7, 0.36);
		ctx.fillRect(x, y, w, h);
		place.moves?.(pen, moment);
		this.streetPeople(scene, view);
		pen.shadow = false;
		ctx.globalAlpha = 1;
	}

	private streetPeople(scene: Scene, view: WorldView): void {
		const { pen, time } = this;
		const { door } = scene;
		const street = scene.actors.filter((actor) => actor.place === "street").sort((a, b) => a.y - b.y);
		const behind = (actor: Actor): boolean => actor.state === "queue" || actor.state === "door";
		const judged = door.actor?.state === "door" ? door.actor : null;
		const marked = door.phase === "stepping" ? 0 : door.phase === "reading" ? door.t / 0.7 : 1;

		drawSlate(pen, view.rule, judged?.ping ?? null, judged ? marked : 0, 1);
		for (const actor of street) if (behind(actor)) this.visitor(actor, door);
		pen.at(STREET.bouncer.x, STREET.bouncer.y, () => drawFigure(pen, this.who, this.bouncer.now, time));
		if (judged) {
			const stamped = door.phase === "stamped" || door.phase === "acting";
			drawBigCard(pen, {
				ping: judged.ping,
				matched: door.matched,
				shown: this.cardShown,
				marked,
				stamp: stamped ? door.letIn : null,
				stampAge: this.stampAge,
				flipped: door.flipped,
				sure: stamped ? sureness(door) : "",
				torn: door.phase === "unsure" ? door.t : null,
				boost: this.layout.boost,
				hand: [judged.x + 40, judged.y - 92],
			});
			this.pointingHand(door);
		}
		this.effects.draw(pen, "street", true);
		for (const actor of street) if (!behind(actor)) this.visitor(actor, door);
		this.effects.draw(pen, "street");
		if (door.phase === "waiting" || door.phase === "unsure") this.questionMarks();
		const { text, age } = this.says;
		drawBubble(pen, {
			text,
			x: STREET.bubble.x,
			bottom: STREET.bubble.y,
			toX: STREET.bouncer.x - 8,
			toY: STREET.bouncer.y - 279,
			width: 236,
			size: 25,
			shown: clamp(age / 0.16) * clamp((2.1 - age) / 0.12),
		});
		this.ribbon("stamp", 370, 104);
	}

	/** His hand goes over the card, not behind it. */
	private pointingHand(door: Door): void {
		if (door.phase !== "reading" || this.pen.shadow) return;
		const { pen } = this;
		const { now } = this.bouncer;
		pen.at(STREET.bouncer.x + now.x + now.frontX, STREET.bouncer.y - now.rise + now.frontY, () => {
			pen.limb([-2, -4, -17, -17], 9, INK.skin, 3.5, 2);
			pen.shape([-10, -10, 8, -14, 16, 2, 8, 15, -9, 12, -14, 2], { fill: INK.skin, seed: 4 });
			for (const y of [-2, 5]) pen.stroke([-11, y, -3, y + 1], 2.4);
		});
	}

	private questionMarks(): void {
		const { pen, time } = this;
		if (pen.shadow) return;
		for (const [x, late, size] of [
			[566, 0, 34],
			[640, 0.5, 44],
		] as const) {
			const y = 286 - Math.abs(Math.sin(time * 3.4 + late * 3)) * 13;
			pen.write("?", x, y, { size, weight: 400, font: '"Rozha One", serif', ink: INK.gold, align: "center", outline: 7 });
		}
	}

	private visitor(actor: Actor, door: Door): void {
		const { pen, time } = this;
		if (actor.delay > 0 && actor.state === "queue") return;
		const { ping, state, quirk, walked, moving } = actor;
		const judged = door.actor === actor && state === "door";
		const flying = state === "kicked";
		const nervous = judged && (door.phase === "reading" || door.phase === "unsure" || door.phase === "waiting");
		// In the dark the visitors stand out, so that the outline tells you who is coming.
		const rim = pen.rim;
		if (pen.shadow) pen.rim = VISITOR_EDGE;
		const cringe = judged && door.letIn === false && door.phase === "acting" ? 0.88 : 1;
		pen.at(
			actor.x,
			flying ? actor.y - 56 : actor.y,
			() =>
				pen.at(0, flying ? 56 : 0, () =>
					drawPing(pen, {
						kind: ping.kind,
						icon: ping.icon,
						quirk,
						walked,
						moving,
						time,
						mood: flying ? "flying" : nervous ? "nervous" : "calm",
						card: state === "queue" || (judged && this.cardShown < 0.5),
						count: countOn(actor),
					}),
				),
			actor.angle,
			flying ? 1 + 0.25 * Math.exp(-actor.t * 9) : 2 - cringe,
			flying ? 1 - 0.25 * Math.exp(-actor.t * 9) : cringe,
		);
		pen.rim = rim;
	}

	/* ---------- The room ---------- */

	private drawRoom({ scene, task, view }: Frame, { flow }: WorldView): void {
		const { pen, time, focus, place } = this;
		const { ctx } = pen;
		const { room } = this.layout;
		place.movesInside?.(pen, { time: this.still.matches ? 0 : time, left: Math.max(0, scene.minutes - scene.elapsed) });
		const heat = clamp((this.flowShown - 1) / (TUNING.flow.max - 1));

		// Without focus the room is dim. With it, rays grow out of the work.
		if (focus > 0.01) {
			const { x, y, w, h } = ROOM.screen;
			ctx.globalAlpha = focus;
			const [cx, cy] = [x + w / 2 - 40, y + h / 2 + 10];
			pen.rays(cx, cy, 200 + heat * 560 + this.push * 90, 18, time * (0.12 + heat * 0.2), pen.dots(INK.gold, 8, 0.24 + heat * 0.34), 60);
			// Past top speed a second, solid set of rays grows for as long as nobody lets go.
			const more = clamp((this.held - 5) / 11);
			if (more > 0) pen.rays(cx, cy, 90 + more * 470, 9, -time * 0.32, INK.gold, 60);
			ctx.globalAlpha = 1;
		}
		if (place.fan) drawFan(pen, time);
		const shift = this.shift;
		drawClock(pen, shift?.startsAt ?? 0, scene.elapsed, scene.minutes, scene.clockStopped, Math.sin(time * 40) * 0.12 * this.clockShake);
		if (focus < 0.99) {
			ctx.globalAlpha = (1 - focus) * 0.34;
			ctx.fillStyle = INK.indigo;
			ctx.fillRect(room.left, room.top, room.w / room.scale, room.h / room.scale);
			ctx.globalAlpha = 1;
		}

		if (place.seat) place.seat(pen);
		else drawChair(pen);
		drawLap(pen);
		if (place.table) place.table(pen);
		else drawDesk(pen);
		drawPile(pen, this.pages.landed, this.pages.hit);
		drawLaptop(pen, { task, work: view.work, focus, flow, time, bump: this.workBump });
		if (scene.chai > 0) drawChai(pen, 280, 428, time, 1.1);
		if (place.light) place.light(pen, focus, this.still.matches ? 0 : time);
		else drawLamp(pen, focus);
		drawYou(pen, this.you.now, time, this.typing, this.keys, scene.call !== null);
		if (heat > 0.06) this.flowBurst(flow, heat);

		this.effects.draw(pen, "room", true);
		const people = scene.actors.filter((actor) => actor.place === "room").sort((a, b) => a.y - b.y);
		for (const actor of people) this.guest(actor);
		const pulling = people.find((actor) => actor.state === "tugging");
		if (pulling) this.phoneInYourFace(pulling.t / TUNING.intruder.tug);
		for (const actor of people) this.guestWords(actor);
		this.effects.draw(pen, "room");
		this.whoItWas();
		if (scene.call) this.phoneCall(scene.call.vip, scene.call.t);
		this.ribbon("laptop", ROOM.ribbon.x, ROOM.ribbon.y, true, Math.max(1.25, this.layout.boost));
		const intruder = people.find((actor) => actor.state === "intruding" || actor.state === "tugging");
		const { left, top, h, scale } = room;
		this.ribbon("intruder", Math.max(left + 156, (intruder?.x ?? 0) + 60), Math.min(596, top + h / scale - 24), intruder !== undefined);
	}

	private flowBurst(flow: number, heat: number): void {
		const { pen, time } = this;
		const { x, y, w } = ROOM.screen;
		const size = 0.72 + heat * 0.38 + Math.sin(time * 9) * 0.025 * heat + this.push * 0.45;
		pen.at(
			x + w - 34,
			y - 20,
			() => {
				const points: number[] = [];
				for (let i = 0; i < 20; i++) {
					const a = (i / 20) * Math.PI * 2 + time * 0.4;
					const reach = i % 2 ? 29 : 39;
					points.push(Math.cos(a) * reach, Math.sin(a) * reach);
				}
				pen.shape(points, { fill: heat > 0.9 ? INK.red : INK.gold, sharp: true, line: 4, seed: 3 });
				pen.write(`x${flow.toFixed(1)}`, 0, 9, { size: 27, weight: 700, align: "center", ink: heat > 0.9 ? INK.cream : INK.black });
			},
			0.08,
			size,
		);
	}

	private guest(actor: Actor): void {
		const { pen, time } = this;
		const { ping, state, quirk, walked, moving } = actor;
		const figure = { kind: ping.kind, quirk, walked, moving, time };
		if (state === "visiting" || state === "leaving") {
			const away = state === "leaving" && moving;
			pen.at(actor.x, actor.y, () => drawGuest(pen, this.shift?.id ?? "hostel", ping.vip, { time, walked, moving, carries: state === "visiting" }), 0, away ? -1.2 : 1.2, 1.2);
			return;
		}
		const flying = state === "flicked";
		const grown = clamp(actor.t / 0.18);
		const size = state === "intruding" ? 0.6 + 0.4 * grown : 1;
		pen.at(
			actor.x,
			flying ? actor.y - 50 : actor.y,
			() =>
				pen.at(0, flying ? 50 : 0, () =>
					drawUnmasked(pen, {
						...figure,
						mood: flying ? "flying" : "sneaky",
						icon: ping.revealIcon,
						tug: state === "tugging" ? clamp(actor.t / TUNING.intruder.tug, 0.01) : 0,
						sleeve: [ROOM.sleeve.x - actor.x, ROOM.sleeve.y - actor.y],
					}),
				),
			actor.angle,
			size,
		);
	}

	private guestWords(actor: Actor): void {
		const { pen, layout } = this;
		const { ping, state, t } = actor;
		const limits = [layout.room.left, layout.room.left + layout.room.w / layout.room.scale] as const;
		if (state === "leaving") {
			drawBubble(pen, {
				text: ping.text,
				x: limits[0] + 92,
				bottom: 356,
				toX: actor.x - 4,
				toY: actor.y - 204,
				width: 172,
				size: 23,
				lines: 4,
				shown: clamp(t / 0.16) * clamp((1.7 - t) / 0.12),
			});
		}
	}

	/** What was under the disguise, and the trick that got it in. */
	private whoItWas(): void {
		if (!this.unmasked) return;
		const { left, w, scale, top } = this.layout.room;
		const { ping, age, x, y } = this.unmasked;
		const small = ping.trick ? `Trick: ${ping.trick}` : "";
		drawTag(this.pen, ping.reveal, x + 40, Math.max(y - 150, top + 96), clamp(age / 0.16), INK.cream, [left, left + w / scale], small);
	}

	/** The longer it tugs, the bigger the phone in front of your nose. */
	private phoneInYourFace(amount: number): void {
		const { pen, time } = this;
		const grow = 0.55 + amount * 1.35;
		pen.at(
			mix(150, 214, amount),
			mix(392, 344, amount),
			() => {
				pen.shape(softBox(-25, -42, 50, 84, 8), { fill: INK.black, line: 3, seed: 2 });
				pen.shape(softBox(-20, -35, 40, 68, 3), { fill: INK.red, line: 0, seed: 3 });
				const spiral: number[] = [];
				for (let i = 0; i < 15; i++) {
					const a = i * 0.78 - time * 9;
					spiral.push(Math.cos(a) * i * 1.25, Math.sin(a) * i * 1.7);
				}
				pen.stroke(spiral, 4.5, INK.cream, 4);
			},
			Math.sin(time * 16) * 0.1 * (0.4 + amount),
			grow,
		);
	}

	private phoneCall({ name, callLine }: Vip, t: number): void {
		const { lasts } = TUNING.call;
		const { room } = this.layout;
		drawBubble(this.pen, {
			text: callLine,
			name: `${name} is calling`,
			x: 262,
			bottom: Math.max(272, room.top + 128),
			toX: 236,
			toY: 312,
			width: 380,
			size: 26,
			lines: 3,
			shown: clamp((t - 0.4) / 0.18) * clamp((lasts - t) / 0.14),
		});
	}

	private ribbon(at: Hint["at"], x: number, y: number, visible = true, size = this.layout.boost): void {
		if (this.hint.at !== at || !visible) return;
		drawRibbon(this.pen, this.hint.text, x, y, this.hint.shown, this.time, size);
	}

	/* ---------- Where a finger is ---------- */

	/** The phone in front of your nose, in window pixels. The Scroll comes out of it. */
	get phone(): readonly [number, number] {
		const { x, y, left, top, scale } = this.layout.room;
		const box = this.canvas.getBoundingClientRect();
		return [box.left + x + (214 - left) * scale, box.top + y + (344 - top) * scale];
	}

	locate(clientX: number, clientY: number): Spot {
		const box = this.canvas.getBoundingClientRect();
		const [x, y] = [clientX - box.left, clientY - box.top];
		const { street, room } = this.layout;
		if (contains(street, x, y)) {
			const [sx, sy] = toWorld(street, x, y);
			return { panel: "street", x: sx, y: sy, intruder: null };
		}
		const [rx, ry] = toWorld(room, x, y);
		return { panel: "room", x: rx, y: ry, intruder: this.intruderAt(rx, ry, 22 / room.scale) };
	}

	/** Generous, because thumbs are. */
	private intruderAt(x: number, y: number, extra: number): string | null {
		let best: string | null = null;
		let least = Number.POSITIVE_INFINITY;
		for (const { state, ping, x: ax, y: ay } of this.scene?.actors ?? []) {
			if (state !== "intruding" && state !== "tugging") continue;
			const [dx, dy] = [x - ax, y - (ay - 58)];
			if (Math.abs(dx) > 46 + extra || Math.abs(dy) > 74 + extra) continue;
			const far = Math.hypot(dx, dy);
			if (far < least) [best, least] = [ping.id, far];
		}
		return best;
	}
}

/** The label of an unmasked visitor stays at least this long. */
const UNMASKED_FOR = 1.35;
/** Thrown out this shortly before The Scroll opens: PHEW! */
const CLOSE_CALL = 0.6;
const VISITOR_EDGE = "#CFE0D2";
const STREET_DOOR = TUNING.street.doorX;

/** A stable choice, so that a replay shouts the same words. */
function pick(words: readonly string[], id: string): string {
	let sum = 0;
	for (const letter of id) sum = (sum * 31 + (letter.codePointAt(0) ?? 0)) % 9973;
	return words[sum % words.length] ?? "";
}

/** Straight from the AI, or honest about there being none. */
function sureness({ sure, flipped }: Door): string {
	if (sure === null) return flipped ? "was guessing" : "guessing";
	return `${flipped ? "was " : ""}${Math.round(sure * 100)}% sure`;
}

/** The red number on an app. Groups are proud of theirs. */
function countOn({ ping, quirk }: Actor): string {
	const members = /\((\d+)\)/.exec(ping.from)?.[1];
	return members ?? String(1 + Math.floor(quirk * 9));
}
