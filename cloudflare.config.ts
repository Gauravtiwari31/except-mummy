import { bindings, defineConfig, exports } from "cf/config";
import * as entrypoint from "./src/server/index.ts" with { type: "cf-worker" };

declare const process: { env: Record<string, string | undefined> };

export default defineConfig(({ mode }) => ({
	worker: {
		name: "except-mummy",
		compatibilityDate: "2026-12-17",
		entrypoint,
		domains: ["play.notwork.world"],
		workersDev: false,
		previewUrls: false,
		assets: {
			notFoundHandling: "single-page-application",
			runWorkerFirst: ["/api/*"],
		},
		observability: {
			enabled: true,
			logs: { enabled: true },
			traces: { enabled: true, headSamplingRate: 0.05 },
			issues: { enabled: true },
		},
		// Counts every AI call, so neither the key nor the free allowance can run out.
		exports: { Keeper: exports.durableObject({ storage: "sqlite" }) },
		env: {
			AI: bindings.ai({ dev: { remote: true } }),
			LIMITER: bindings.rateLimit({
				namespace: "5201",
				simple: { limit: 40, period: 60 },
			}),
			// The backup AI key is optional, but declaring a secret makes it required. So a
			// deploy only declares it when there is one. The game runs without it.
			GEMINI_API_KEY:
				mode === "development" || process.env.BACKUP_KEY === "set" ? bindings.secret() : undefined,
		},
	},
}));
