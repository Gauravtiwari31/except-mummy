import type { Ping } from "../../shared/contract.ts";

/** Bait keeps its order, strongest first. People who matter come third and sixth, never first or last. */
export function mixWave(bait: readonly Ping[], vips: readonly Ping[]): Ping[] {
	const wave = [...bait];
	vips.forEach((vip, index) => {
		const place = 2 + index * 3;
		wave.splice(Math.min(place, Math.max(1, wave.length - 1)), 0, vip);
	});
	return wave;
}
