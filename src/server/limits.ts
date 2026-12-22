/** How much AI we may use. Every number can be changed with the LIMITS value in cloudflare.config.ts. */
export interface Limits {
	/** Google's free tier allows more. We stay well below it. */
	geminiPerMinute: number;
	geminiPerDay: number;
	/** How long Gemini stays closed after Google says "too many requests". */
	geminiPauseSeconds: number;
	/** The free Cloudflare allowance is 10,000 a day. */
	neuronsPerDay: number;
	/** Requests that needed AI, per day. A hostel shares one address, so an address gets more. */
	playerPerDay: number;
	addressPerDay: number;
	/** One person's largest share of the Cloudflare allowance. A whole shift costs about 80. */
	playerNeurons: number;
	addressNeurons: number;
	/** One address's largest share of the Gemini calls. */
	addressGemini: number;
	/** How long a saved answer is kept. */
	savedDays: number;
}

const DEFAULTS: Limits = {
	geminiPerMinute: 8,
	geminiPerDay: 200,
	geminiPauseSeconds: 60,
	neuronsPerDay: 9000,
	playerPerDay: 150,
	addressPerDay: 600,
	playerNeurons: 1000,
	addressNeurons: 3000,
	addressGemini: 60,
	savedDays: 14,
};

/** Takes the known limits from the config and ignores everything that isn't a sensible number. */
export function readLimits(config: unknown): Limits {
	const limits = { ...DEFAULTS };
	if (typeof config !== "object" || config === null) return limits;
	for (const name of Object.keys(DEFAULTS) as (keyof Limits)[]) {
		const value = (config as Record<string, unknown>)[name];
		if (typeof value === "number" && Number.isFinite(value) && value >= 0) limits[name] = value;
	}
	return limits;
}
