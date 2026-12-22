/** The second AI, used only when Cloudflare can't answer. The key travels in a header and nowhere else. */
export const GEMINI_MODEL = "gemini-3.5-flash-lite";
const ENDPOINT = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`;

/** Google wants us to slow down. */
export class TooManyRequests extends Error {}

export interface Turn {
	role: "user" | "assistant";
	content: string;
}
export interface Prompt {
	system: string;
	turns: Turn[];
	/** JSON Schema of the answer. */
	schema: Record<string, unknown>;
	temperature: number;
}

interface GeminiReply {
	candidates?: { content?: { parts?: { text?: string; thought?: boolean }[] } }[];
}

export async function askGemini(
	key: string,
	prompt: Prompt,
	signal: AbortSignal,
	send: typeof fetch,
): Promise<unknown> {
	const response = await send(ENDPOINT, {
		method: "POST",
		signal,
		headers: { "content-type": "application/json", "x-goog-api-key": key },
		body: JSON.stringify({
			systemInstruction: { parts: [{ text: prompt.system }] },
			contents: prompt.turns.map(({ role, content }) => ({
				role: role === "assistant" ? "model" : "user",
				parts: [{ text: content }],
			})),
			generationConfig: {
				responseMimeType: "application/json",
				responseJsonSchema: prompt.schema,
				temperature: prompt.temperature,
				maxOutputTokens: 1500,
				thinkingConfig: { thinkingLevel: "MINIMAL" },
			},
		}),
	});
	if (response.status === 429) throw new TooManyRequests("Gemini is busy");
	if (!response.ok) throw new Error(`Gemini answered ${response.status}`);
	const { candidates } = (await response.json()) as GeminiReply;
	const parts = candidates?.[0]?.content?.parts ?? [];
	return JSON.parse(parts.map(({ text, thought }) => (thought ? "" : (text ?? ""))).join(""));
}
