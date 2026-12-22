import type { AppKind } from "../shared/contract.ts";

/** Every sound is made here, from oscillators and noise. There are no audio files. */

const MUTE_KEY = "except-mummy-mute";

let audio: AudioContext | null = null;
let master: GainNode | null = null;
let effects: BiquadFilterNode | null = null;
let hiss: AudioBuffer | null = null;
let muted = remembered();

function remembered(): boolean {
	try {
		return localStorage.getItem(MUTE_KEY) === "1";
	} catch {
		return false;
	}
}

/** Browsers only allow sound after a click or a key. Call this from one. */
export function wakeSound(): void {
	if (!audio) {
		audio = new AudioContext();
		master = audio.createGain();
		master.gain.value = muted ? 0 : 0.8;
		const limiter = audio.createDynamicsCompressor();
		limiter.threshold.value = -14;
		master.connect(limiter).connect(audio.destination);
		effects = audio.createBiquadFilter();
		effects.type = "lowpass";
		effects.frequency.value = 18000;
		effects.connect(master);
		hiss = audio.createBuffer(1, audio.sampleRate, audio.sampleRate);
		const samples = hiss.getChannelData(0);
		for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
	}
	if (audio.state === "suspended") void audio.resume();
}

export const isMuted = (): boolean => muted;

export function setMuted(on: boolean): void {
	muted = on;
	if (audio && master) master.gain.setTargetAtTime(on ? 0 : 0.8, audio.currentTime, 0.02);
	try {
		localStorage.setItem(MUTE_KEY, on ? "1" : "0");
	} catch {
		// Private windows may refuse. The button still works.
	}
}

let muffled = false;

/** While you focus, the street is behind a wall. */
export function muffle(on: boolean): void {
	if (on === muffled) return;
	muffled = on;
	if (audio && effects) effects.frequency.setTargetAtTime(on ? 620 : 18000, audio.currentTime, 0.08);
}

/** Stops everything at once, for a pause or a hidden tab. */
export function holdSound(on: boolean): void {
	if (!audio) return;
	if (on) void audio.suspend();
	else void audio.resume();
}

interface Note {
	from: number;
	to?: number;
	/** Seconds from now. */
	at?: number;
	long: number;
	loud: number;
	shape?: OscillatorType;
	/** Skips the muffling, for things that happen in the room. */
	near?: boolean;
}

function tone({ from, to = from, at = 0, long, loud, shape = "triangle", near = false }: Note): void {
	if (!audio || !master || !effects) return;
	const start = audio.currentTime + at;
	const voice = audio.createOscillator();
	const level = audio.createGain();
	voice.type = shape;
	voice.frequency.setValueAtTime(from, start);
	voice.frequency.exponentialRampToValueAtTime(Math.max(20, to), start + long);
	level.gain.setValueAtTime(0.0001, start);
	level.gain.exponentialRampToValueAtTime(loud, start + Math.min(0.012, long / 4));
	level.gain.exponentialRampToValueAtTime(0.0001, start + long);
	voice.connect(level).connect(near ? master : effects);
	voice.start(start);
	voice.stop(start + long + 0.03);
}

function noise({ from, to = from, at = 0, long, loud, near = false }: Omit<Note, "shape">, sharp = 1): void {
	if (!audio || !master || !effects || !hiss) return;
	const start = audio.currentTime + at;
	const source = audio.createBufferSource();
	const band = audio.createBiquadFilter();
	const level = audio.createGain();
	source.buffer = hiss;
	source.loop = true;
	band.type = "bandpass";
	band.Q.value = sharp;
	band.frequency.setValueAtTime(from, start);
	band.frequency.exponentialRampToValueAtTime(to, start + long);
	level.gain.setValueAtTime(loud, start);
	level.gain.exponentialRampToValueAtTime(0.0001, start + long);
	source.connect(band).connect(level).connect(near ? master : effects);
	source.start(start, Math.random() * 0.5);
	source.stop(start + long + 0.03);
}

const chord = (notes: number[], gap: number, note: Omit<Note, "from">): void =>
	notes.forEach((from, i) => tone({ ...note, from, at: (note.at ?? 0) + i * gap }));

const SOUNDS = {
	tap: () => tone({ from: 520, to: 340, long: 0.06, loud: 0.16, near: true }),
	chalk: () => {
		for (let i = 0; i < 3; i++) noise({ from: 3400 + i * 500, to: 2600, at: i * 0.07, long: 0.05, loud: 0.12, near: true }, 3);
	},
	stamp: () => {
		tone({ from: 170, to: 55, long: 0.13, loud: 0.6 });
		noise({ from: 900, to: 300, long: 0.07, loud: 0.4 });
	},
	/** Your phone, buzzing on somebody else's behalf. */
	buzz: () => {
		for (const at of [0, 0.16]) tone({ from: 92, to: 88, at, long: 0.11, loud: 0.16, shape: "square" });
	},
	kick: () => {
		tone({ from: 210, to: 38, long: 0.26, loud: 0.95 });
		noise({ from: 2400, to: 500, long: 0.1, loud: 0.7 });
		tone({ from: 480, to: 1500, at: 0.07, long: 0.34, loud: 0.13, shape: "sine" });
	},
	/** A finished page, slapped on the pile. */
	page: () => {
		noise({ from: 1400, to: 5200, long: 0.2, loud: 0.22, near: true }, 1.6);
		tone({ from: 240, to: 70, at: 0.4, long: 0.12, loud: 0.7, near: true });
		noise({ from: 2800, to: 700, at: 0.4, long: 0.09, loud: 0.6, near: true });
		chord([784, 1046], 0.06, { at: 0.46, long: 0.2, loud: 0.12, shape: "sine", near: true });
	},
	/** The work shifts up. */
	gear: () => chord([330, 440, 554], 0.045, { long: 0.13, loud: 0.13, near: true }),
	/** Letting go. */
	sigh: () => {
		noise({ from: 1500, to: 320, long: 0.75, loud: 0.34, near: true }, 1.1);
		tone({ from: 230, to: 120, at: 0.04, long: 0.6, loud: 0.12, shape: "sine", near: true });
	},
	door: () => chord([660, 880], 0.09, { long: 0.22, loud: 0.16, shape: "sine" }),
	/** The disguise comes off. */
	unmask: () => {
		tone({ from: 260, to: 900, long: 0.09, loud: 0.3, near: true });
		noise({ from: 1800, to: 700, at: 0.05, long: 0.12, loud: 0.4, near: true });
		chord([392, 370, 349], 0.13, { at: 0.16, long: 0.17, loud: 0.17, shape: "sawtooth", near: true });
	},
	tug: () => tone({ from: 190, to: 330, long: 0.1, loud: 0.13, shape: "sawtooth", near: true }),
	throw: () => {
		noise({ from: 500, to: 3600, long: 0.2, loud: 0.55, near: true }, 1.4);
		tone({ from: 340, to: 1300, long: 0.24, loud: 0.2, shape: "sine", near: true });
	},
	oye: () => {
		tone({ from: 330, to: 560, long: 0.12, loud: 0.4, shape: "sawtooth" });
		tone({ from: 560, to: 300, at: 0.12, long: 0.24, loud: 0.4, shape: "sawtooth" });
	},
	/** Spoon, glass, chai. */
	chai: () => {
		for (const at of [0, 0.1, 0.2]) tone({ from: 2100 + at * 900, at, long: 0.16, loud: 0.13, shape: "sine", near: true });
		chord([523, 659, 784], 0.07, { at: 0.28, long: 0.4, loud: 0.15, near: true });
	},
	ring: () => {
		for (let i = 0; i < 12; i++) tone({ from: i % 2 ? 1180 : 940, at: i * 0.05 + (i > 5 ? 0.22 : 0), long: 0.05, loud: 0.24, shape: "square", near: true });
	},
	trap: () => {
		tone({ from: 90, to: 720, long: 0.42, loud: 0.4, shape: "sawtooth", near: true });
		noise({ from: 300, to: 5200, long: 0.42, loud: 0.4, near: true });
	},
	/** One pull of the thumb. */
	swipe: () => {
		noise({ from: 2600, to: 900, long: 0.08, loud: 0.2, near: true });
		const from = [392, 494, 587, 659, 784, 988][Math.floor(Math.random() * 6)] ?? 440;
		chord([from, from * 1.25, from * 1.5], 0.06, { long: 0.13, loud: 0.12, shape: "square", near: true });
	},
	dodge: () => tone({ from: 300, to: 1250, long: 0.13, loud: 0.3, shape: "square", near: true }),
	done: () => chord([392, 494, 587, 784, 988], 0.11, { long: 0.5, loud: 0.24, near: true }),
	/** A pressure cooker, three whistles. Time is up. */
	whistle: () => {
		for (const at of [0, 0.62, 1.24]) {
			tone({ from: 1500, to: 2300, at, long: 0.44, loud: 0.13, shape: "sine", near: true });
			noise({ from: 2600, to: 4200, at, long: 0.46, loud: 0.3, near: true }, 3);
		}
	},
} satisfies Record<string, () => void>;

export type SoundName = keyof typeof SOUNDS;

export function play(name: SoundName): void {
	if (audio?.state === "running") SOUNDS[name]();
}

let humming: { low: OscillatorNode; high: OscillatorNode; level: GainNode } | null = null;

/** The hum of somebody working well. It climbs with `heat`, 0 to 1. Null lets it die away. */
export function hum(heat: number | null): void {
	if (!audio || !master) return;
	if (heat === null && !humming) return;
	if (!humming) {
		const level = audio.createGain();
		level.gain.value = 0;
		const tame = audio.createBiquadFilter();
		tame.type = "lowpass";
		tame.frequency.value = 700;
		const [low, high] = [audio.createOscillator(), audio.createOscillator()];
		low.type = "triangle";
		high.type = "sawtooth";
		for (const voice of [low, high]) {
			voice.connect(level);
			voice.start();
		}
		level.connect(tame).connect(master);
		humming = { low, high, level };
	}
	const now = audio.currentTime;
	if (heat !== null) {
		const pitch = 82 * 2 ** (heat * 1.25);
		humming.low.frequency.setTargetAtTime(pitch, now, 0.09);
		humming.high.frequency.setTargetAtTime(pitch * 1.503, now, 0.09);
	}
	humming.level.gain.setTargetAtTime(heat === null ? 0 : 0.035 + heat * 0.05, now, heat === null ? 0.05 : 0.12);
}

/** Footsteps: pitch, weight and beat tell you what kind of visitor is outside. */
const STEPS: Record<AppKind, [pitch: number, long: number, click: boolean]> = {
	chat: [210, 0.06, false],
	group: [150, 0.04, true],
	mail: [120, 0.05, true],
	bank: [330, 0.03, true],
	video: [180, 0.1, false],
	sport: [250, 0.04, false],
	shop: [420, 0.09, false],
	game: [520, 0.05, true],
	food: [95, 0.1, false],
	news: [280, 0.03, true],
	work: [110, 0.12, false],
};

export function step(kind: AppKind, loud = 1): void {
	if (audio?.state !== "running") return;
	const [from, long, click] = STEPS[kind];
	tone({ from, to: from * (kind === "shop" ? 1.6 : 0.5), long, loud: 0.13 * loud, shape: kind === "game" ? "square" : "triangle" });
	if (click) noise({ from: 2200, long: 0.02, loud: 0.12 * loud }, 2);
}

/* ---------- The harmonium and the drum ---------- */

const CHORDS = [
	[130.8, 196, 261.6, 329.6],
	[116.5, 174.6, 233.1, 293.7],
] as const;
/** Sixteen beats of a hand drum: 2 is the low side, 1 the high side. */
const DRUM = [2, 0, 1, 1, 0, 1, 2, 0, 2, 0, 1, 1, 0, 1, 1, 0] as const;

let music: { timer: number; beat: number; next: number; hurry: number; calm: boolean } | null = null;

export function startMusic(): void {
	if (music || !audio) return;
	music = { timer: window.setInterval(schedule, 60), beat: 0, next: audio.currentTime + 0.1, hurry: 0, calm: false };
}

export function stopMusic(): void {
	if (music) clearInterval(music.timer);
	music = null;
}

/** `hurry` goes from 0 to 1 as the deadline comes closer. `calm` thins it out while you focus. */
export function setMusic(hurry: number, calm: boolean): void {
	if (!music) return;
	music.hurry = hurry;
	music.calm = calm;
}

/** Two reeds, slightly out of tune with each other, and somebody pumping the bellows. */
function reed(from: number, at: number, long: number, loud: number): void {
	if (!audio || !master) return;
	const start = audio.currentTime + at;
	const level = audio.createGain();
	level.gain.setValueAtTime(0, start);
	level.gain.linearRampToValueAtTime(loud, start + long * 0.25);
	level.gain.linearRampToValueAtTime(loud * 0.6, start + long * 0.6);
	level.gain.linearRampToValueAtTime(0, start + long * 1.08);
	const tame = audio.createBiquadFilter();
	tame.type = "lowpass";
	tame.frequency.value = 1100;
	level.connect(tame).connect(master);
	for (const drift of [0.997, 1.003]) {
		const voice = audio.createOscillator();
		voice.type = "sawtooth";
		voice.frequency.value = from * drift;
		voice.connect(level);
		voice.start(start);
		voice.stop(start + long * 1.1);
	}
}

function schedule(): void {
	if (!audio || !music || audio.state !== "running") return;
	// After a pause, start from now instead of catching up.
	if (music.next < audio.currentTime - 0.2) music.next = audio.currentTime + 0.05;
	while (music.next < audio.currentTime + 0.18) {
		const at = music.next - audio.currentTime;
		const { beat, hurry, calm } = music;
		const length = 0.19 - hurry * 0.055;
		const hit = DRUM[beat % 16];
		const drum = calm ? 0.09 : 0.13;
		if (hit === 2) tone({ from: 105, to: 62, at, long: 0.2, loud: drum * 1.5, shape: "sine", near: true });
		if (hit === 1) tone({ from: 330, to: 250, at, long: 0.07, loud: drum * 0.6, near: true });
		if (hurry > 0.6 && beat % 2) noise({ from: 6000, at, long: 0.03, loud: 0.05, near: true }, 2);
		if (beat % 16 === 0) {
			const notes = CHORDS[Math.floor(beat / 16) % 2] ?? CHORDS[0];
			for (const from of notes) reed(from, at, length * 16, calm ? 0.026 : 0.02);
		}
		music.beat += 1;
		music.next += length;
	}
}
