import { cloudflare } from "@cloudflare/vite-plugin";
import { defineConfig } from "vite-plus";

// The shared dev server on 5300 uses the usual folders. Any other port gets its own local
// database and cache, because two servers sharing one lock each other out.
const port = /--port[= ](\d+)/.exec(process.argv.join(" "))?.[1];
const own = port && port !== "5300" ? `-${port}` : "";

export default defineConfig({
	cacheDir: `node_modules/.vite${own}`,
	plugins: [cloudflare({ persistState: { path: `.cloudflare/state${own}` } })],
	server: { strictPort: true, watch: { ignored: ["**/.preview/**", "**/test-results/**"] } },
	fmt: { useTabs: true },
	lint: {
		categories: { correctness: "error" },
		rules: { "unicorn/no-useless-spread": "off" },
		ignorePatterns: ["dist/**", ".cloudflare/**", ".preview/**", "node_modules/**", "test-results/**"],
	},
});
