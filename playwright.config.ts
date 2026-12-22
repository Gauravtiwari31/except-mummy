import { defineConfig } from "playwright/test";

// Uses the Edge that is already installed. Never downloads a browser.
//   BASE_URL     the copy to test, e.g. http://localhost:5301
//   HOST_RULES   optional, for a network whose DNS is behind,
//                e.g. "MAP play.notwork.world 104.21.30.168"
const hostRules = process.env.HOST_RULES;

export default defineConfig({
	testDir: "./test/e2e",
	testMatch: "**/*.e2e.ts",
	outputDir: "./test-results",
	timeout: 90_000,
	fullyParallel: false,
	workers: 1,
	reporter: [["list"]],
	use: {
		baseURL: process.env.BASE_URL ?? "http://localhost:5304",
		channel: "msedge",
		headless: true,
		viewport: { width: 1280, height: 800 },
		screenshot: "only-on-failure",
		video: "off",
		launchOptions: { args: hostRules ? [`--host-resolver-rules=${hostRules}`] : [] },
	},
});
