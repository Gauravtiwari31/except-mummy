import { cloudflare } from "@cloudflare/vite-plugin";
import { defineConfig } from "vite-plus";

export default defineConfig({
	plugins: [cloudflare()],
	fmt: { useTabs: true },
	lint: {
		categories: { correctness: "error" },
		ignorePatterns: ["dist/**", ".cloudflare/**", "node_modules/**", "test-results/**"],
	},
});
