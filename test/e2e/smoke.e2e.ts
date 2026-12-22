import { expect, test } from "playwright/test";

test("a stranger can open the page and the server is alive", async ({ page, request }) => {
	const problems: string[] = [];
	page.on("pageerror", (error) => problems.push(error.message));

	await page.goto("/");
	await expect(page).toHaveTitle(/Except Mummy/);
	await expect(page.locator("#app")).not.toBeEmpty();
	expect(problems).toEqual([]);

	const health = await request.get("/api/health");
	expect(health.status()).toBe(200);
	expect(await health.json()).toMatchObject({ ok: true });

	const missing = await request.get("/api/nope");
	expect(missing.status()).toBe(404);
	expect(missing.headers()["content-type"]).toContain("application/json");
});
