export interface Random {
	/** 0 up to, but not including, 1. */
	next(): number;
	between(low: number, high: number): number;
	whole(low: number, high: number): number;
}

/** Small seeded generator (mulberry32), so the same seed always gives the same shift. */
export function createRandom(seed: number): Random {
	let state = seed >>> 0;
	const next = (): number => {
		state = (state + 0x6d2b79f5) >>> 0;
		let mixed = state;
		mixed = Math.imul(mixed ^ (mixed >>> 15), mixed | 1);
		mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
		return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
	};
	const between = (low: number, high: number): number => low + next() * (high - low);
	return { next, between, whole: (low, high) => Math.floor(between(low, high + 1)) };
}
