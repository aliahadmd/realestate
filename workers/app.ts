import { Hono } from "hono";
import { createRequestHandler } from "react-router";
import type { AppBindings } from "../app/lib/context.server";
import { getCurrentUser } from "../app/lib/permissions.server";
import { api } from "./api/index";
import { handleQueue } from "./queues";
import { robotsResponse, sitemapResponse } from "./seo";

const app = new Hono<{ Bindings: AppBindings }>();

function securityPolicy(env: AppBindings) {
	const mapOrigin = env.MAP_STYLE_URL ? new URL(env.MAP_STYLE_URL).origin : "https://*.mapbox.com https://*.maptiler.com";
	const mediaOrigin = env.PUBLIC_MEDIA_ORIGIN ? new URL(env.PUBLIC_MEDIA_ORIGIN).origin : "https://images.unsplash.com https://images.cloudflare.com https://videodelivery.net";
	return [
		"default-src 'self'",
		"base-uri 'self'",
		"object-src 'none'",
		"frame-ancestors 'none'",
		"worker-src 'self' blob:",
		"script-src 'self' 'unsafe-inline'",
		"style-src 'self' 'unsafe-inline'",
		`img-src 'self' data: ${mediaOrigin}`,
		`media-src 'self' ${mediaOrigin}`,
		`connect-src 'self' ${mapOrigin} https://challenges.cloudflare.com https://api.cloudflare.com`,
		`frame-src 'self' https://www.youtube.com https://player.vimeo.com https://my.matterport.com ${mediaOrigin}`,
	].join("; ");
}

app.use("*", async (c, next) => {
	const started = Date.now();
	const requestId = c.req.header("cf-ray")?.split("-")[0] ?? crypto.randomUUID();
	c.header("x-request-id", requestId);
	try {
		await next();
	} finally {
		c.header("x-content-type-options", "nosniff");
		c.header("referrer-policy", "strict-origin-when-cross-origin");
		c.header("permissions-policy", "camera=(), microphone=(), geolocation=(self), payment=()");
		c.header("content-security-policy", securityPolicy(c.env));
		if (new URL(c.req.url).protocol === "https:") c.header("strict-transport-security", "max-age=31536000; includeSubDomains");
		console.log(JSON.stringify({ event: "request", requestId, method: c.req.method, path: c.req.path, status: c.res.status, durationMs: Date.now() - started, environment: c.env.ENVIRONMENT ?? "local" }));
	}
});

app.onError((error, c) => {
	if (c.req.path.startsWith("/api/")) {
		const status = error instanceof Response ? error.status : 500;
		const requestId = c.req.header("x-request-id") ?? c.req.header("cf-ray")?.split("-")[0] ?? crypto.randomUUID();
		c.header("x-request-id", requestId);
		return c.json({ ok: false, error: { code: status === 500 ? "INTERNAL_ERROR" : "REQUEST_ERROR", message: status === 500 ? "Something went wrong." : "Request failed.", requestId } }, status as never);
	}
	if (error instanceof Response) return error;
	console.error(JSON.stringify({ event: "request_error", requestId: c.req.header("x-request-id"), error: error instanceof Error ? error.message : "unknown" }));
	return new Response("Internal Server Error", { status: 500 });
});

app.get("/healthz", (c) => c.json({ ok: true, environment: c.env.ENVIRONMENT ?? "local", build: "2026.07.10" }));
app.get("/robots.txt", (c) => robotsResponse(c.req.raw));
app.get("/sitemap.xml", async (c) => sitemapResponse(c.req.raw, c.env));
app.route("/api", api);
app.all("/api/*", (c) => { const requestId = c.req.header("x-request-id") ?? c.req.header("cf-ray")?.split("-")[0] ?? crypto.randomUUID(); c.header("x-request-id", requestId); return c.json({ ok: false, error: { code: "NOT_FOUND", message: "API route not found.", requestId } }, 404); });

app.get("/media/*", async (c) => {
	const key = c.req.path.replace(/^\/media\//, "");
	if (!key || !c.env.STORAGE) return c.json({ ok: false, error: "Media unavailable" }, 404);
	const privateObject = key.startsWith("private/") || key.startsWith("verification/");
	if (privateObject) {
		const user = await getCurrentUser(c.req.raw, c.env);
		if (!user || user.role !== "admin") return c.json({ ok: false, error: "Media unavailable" }, 404);
	} else if (!key.startsWith("public/")) {
		return c.json({ ok: false, error: "Media unavailable" }, 404);
	}
	const object = await c.env.STORAGE.get(key);
	if (!object) return c.json({ ok: false, error: "Media not found" }, 404);
	const headers = new Headers();
	object.writeHttpMetadata(headers);
	headers.set("etag", object.httpEtag);
	headers.set("cache-control", privateObject ? "private, no-store" : "public, max-age=31536000, immutable");
	return new Response(object.body, { headers });
});

app.get("*", (c) => {
	const requestHandler = createRequestHandler(() => import("virtual:react-router/server-build"), import.meta.env.MODE);
	return requestHandler(c.req.raw, { cloudflare: { env: c.env, ctx: c.executionCtx } });
});

export default {
	fetch: app.fetch,
	queue: handleQueue,
};
