// Builds the game exactly as it is right now into .preview/<port> and serves that copy,
// so nobody saving a file can reload it or break it while you test.
//
//   pnpm preview          http://localhost:5310
//   pnpm preview 5303     http://localhost:5303
//
// Ctrl+C stops it. Run it again to pick up newer code.

import { execFileSync, spawn } from "node:child_process";
import { cpSync, existsSync, mkdirSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";

const root = join(import.meta.dirname, "..");
const port = process.argv[2] ?? "5310";
if (!/^\d{4,5}$/.test(port) || port === "5300") {
	console.error("Usage: pnpm preview [port]. 5300 belongs to the shared dev server.");
	process.exit(1);
}

const copy = join(root, ".preview", port);
for (const old of ["src", "public", ".cloudflare/output"])
	rmSync(join(copy, old), { recursive: true, force: true });

const wanted = /^(src\/|public\/|index\.html$|package\.json$|tsconfig[^/]*\.json$|(vite|cloudflare)\.config\.ts$)/;
const files = execFileSync("git", ["ls-files", "-z", "-co", "--exclude-standard"], { cwd: root, encoding: "utf8" })
	.split("\0")
	.filter((file) => wanted.test(file) && existsSync(join(root, file)));
for (const file of files) {
	mkdirSync(dirname(join(copy, file)), { recursive: true });
	cpSync(join(root, file), join(copy, file));
}

const tool = join(root, "node_modules/vite-plus/bin/vp");
execFileSync(process.execPath, [tool, "build"], { cwd: copy, stdio: "inherit" });
const server = spawn(process.execPath, [tool, "preview", "--port", port, "--strictPort"], { cwd: copy, stdio: "inherit" });
server.on("exit", (code) => process.exit(code ?? 0));
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => server.kill());
