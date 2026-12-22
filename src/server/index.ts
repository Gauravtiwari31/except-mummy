import { type AppKit, handle } from "./app.ts";
import type { Keeper } from "./keeper.ts";

export { Keeper } from "./keeper.ts";

/** Today's numbers, remembered for ten seconds so that health checks don't keep waking the keeper. */
let lastLook: { at: number; today: ReturnType<AppKit["today"]> } | undefined;

/** Connects the app to Cloudflare. */
function makeKit(env: Env, ctx: ExecutionContext): AppKit {
	const keepers = (ctx.exports as { Keeper?: DurableObjectNamespace<Keeper> }).Keeper;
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
			takeGemini: async (address) => keeper().takeGemini(address),
			pauseGemini: async () => keeper().pauseGemini(),
			save: async (key, versions, body) => keeper().save(key, versions, body),
		},
		today: () => {
			if (!lastLook || Date.now() - lastLook.at > 10_000) {
				lastLook = { at: Date.now(), today: Promise.resolve().then(() => keeper().today()) };
			}
			return lastLook.today;
		},
		geminiKey: env.GEMINI_API_KEY?.trim() ?? "",
		fetch: (input, init) => fetch(input, init),
		inLimit: async (address) => (await env.LIMITER.limit({ key: address })).success,
		later: (work) => ctx.waitUntil(work),
		log: (event) => console.log(JSON.stringify(event)),
	};
}

export default {
	fetch: (request, env, ctx) => handle(request, makeKit(env, ctx)),
} satisfies ExportedHandler<Env>;
