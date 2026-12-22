import { defineConfig } from "vite-plus";

// Plain Node tests: fast, no Worker runtime, no network.
export default defineConfig({
	test: {
		// A busy computer is not a bug.
		testTimeout: 30_000,
		environment: "node",
		include: ["test/**/*.test.ts"],
		exclude: ["test/e2e/**", "node_modules/**"],
	},
});
