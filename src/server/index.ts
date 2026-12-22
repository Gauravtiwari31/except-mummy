import { type AppKit, handle } from "./app.ts";
import type { Keeper } from "./keeper.ts";

export { Keeper } from "./keeper.ts";

/** Connects the app to Cloudflare. */
function makeKit(env: Env, ctx: ExecutionContext): AppKit {
	const keepers = (ctx.exports as unknown as { Keeper?: DurableObjectNamespace<Keeper> }).Keeper;
	// One keeper for the whole world, close to where most players are.
	const keeper = () => {
		if (!keepers) throw new Error("the keeper is not set up");
		return keepers.getByName("keeper", { locationHint: "apac" });
	};
	return {
		ai: (model, input, signal) => env.AI.run(model as string, input, { signal }),
		keeper: {
			open: async (question) => keeper().open(question),
			settle: async (difference) => keeper().settle(difference),
			takeGemini: async () => keeper().takeGemini(),
			pauseGemini: async () => keeper().pauseGemini(),
			save: async (key, body) => keeper().save(key, body),
		},
		today: async () => keeper().today(),
		geminiKey: (env as { GEMINI_API_KEY?: string }).GEMINI_API_KEY?.trim() ?? "",
		fetch: (input, init) => fetch(input, init),
		inLimit: async (address) => (await env.LIMITER.limit({ key: address })).success,
		later: (work) => ctx.waitUntil(work),
		log: (event) => console.log(JSON.stringify(event)),
	};
}

export default {
	fetch: (request, env, ctx) => handle(request, makeKit(env, ctx)),
} satisfies ExportedHandler<Env>;
