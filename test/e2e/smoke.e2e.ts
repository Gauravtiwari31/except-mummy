import { expect, test, type Page } from "playwright/test";

// Asked from inside the page, so it takes the same road a player's browser does.
const ask = (page: Page, path: string) =>
	page.evaluate(async (url) => {
		const reply = await fetch(url);
		return { status: reply.status, type: reply.headers.get("content-type"), body: await reply.text() };
	}, path);

test("a stranger can open the page and the server is alive", async ({ page }) => {
	const problems: string[] = [];
	page.on("pageerror", (error) => problems.push(error.message));
	page.on("console", (message) => {
		if (message.type() === "error") problems.push(message.text());
	});

	await page.goto("/");
	await expect(page).toHaveTitle(/Except Mummy/);
	await expect(page.locator("body")).toContainText(/Except Mummy/i);
	expect(problems).toEqual([]);

	const health = await ask(page, "/api/health");
	expect(health.status).toBe(200);
	expect(JSON.parse(health.body)).toMatchObject({ ok: true });

	const missing = await ask(page, "/api/nope");
	expect(missing.status).toBe(404);
	expect(missing.type).toContain("application/json");
});
