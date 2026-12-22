const json = (body: unknown, status = 200): Response =>
	Response.json(body, { status, headers: { "cache-control": "no-store" } });

export default {
	fetch(request): Response {
		const { pathname } = new URL(request.url);
		if (pathname === "/api/health" && request.method === "GET") return json({ ok: true });
		return json({ error: "not_found" }, 404);
	},
} satisfies ExportedHandler<Env>;
