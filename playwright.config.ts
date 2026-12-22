import { defineConfig } from "playwright/test";

// Uses the Edge that is already installed. Never downloads a browser.
// Point it at any running copy: BASE_URL=http://localhost:5301 pnpm e2e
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
	},
});
