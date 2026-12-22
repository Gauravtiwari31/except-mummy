import { bindings, defineConfig } from "cf/config";
import * as entrypoint from "./src/server/index.ts" with { type: "cf-worker" };

export default defineConfig({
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
		env: {
			AI: bindings.ai({ dev: { remote: true } }),
			ANSWERS: bindings.kv(),
			LIMITER: bindings.rateLimit({
				namespace: "5201",
				simple: { limit: 40, period: 60 },
			}),
		},
	},
});
