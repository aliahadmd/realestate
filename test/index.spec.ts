import { applyD1Migrations, createExecutionContext, env, waitOnExecutionContext } from "cloudflare:test";
import { beforeAll, describe, expect, it } from "vitest";
import worker from "../workers/app";
import { createSession } from "../app/lib/session.server";
import type { AppBindings } from "../app/lib/context.server";
import { getPublishedListing, searchPublishedListings } from "../app/lib/data/listings.server";

const testEnv = env as unknown as AppBindings & { SESSION_SECRET: string };
testEnv.SESSION_SECRET = "test-session-secret";

declare const __TEST_D1_MIGRATIONS__: Array<{ name: string; queries: string[] }>;

beforeAll(async () => {
	await applyD1Migrations(env.DB, __TEST_D1_MIGRATIONS__);
});

async function cookie(email: string) {
	return createSession(email, testEnv);
}

describe("northline property worker", () => {
	it("serves health, security headers, and SEO endpoints", async () => {
		const ctx = createExecutionContext();
		const response = await worker.fetch(new Request("http://example.com/healthz"), env, ctx);
		await waitOnExecutionContext(ctx);
		expect(response.status).toBe(200);
		expect(response.headers.get("x-content-type-options")).toBe("nosniff");
		expect(response.headers.get("content-security-policy")).toContain("frame-ancestors 'none'");
		expect(await response.json()).toMatchObject({ ok: true });
	});

	it("reads published D1 inventory and FTS search", async () => {
		const listing = await getPublishedListing(testEnv, "aurora-house-park");
		expect(listing?.title).toBe("Aurora House Park");
		const search = await searchPublishedListings(testEnv, { q: "London", limit: 10 });
		expect(search.listings.some((item) => item.title === "Aurora House Park")).toBe(true);
	});

	it("returns JSON 404s for unknown API routes and protects bookings", async () => {
		const unknown = await worker.fetch(new Request("http://example.com/api/does-not-exist"), env, createExecutionContext());
		expect(unknown.status).toBe(404);
		const unknownPayload = await unknown.json() as { ok: boolean; error: { code: string; requestId: string } };
		expect(unknownPayload).toMatchObject({ ok: false, error: { code: "NOT_FOUND" } });
		expect(unknownPayload.error.requestId).not.toBe("unknown");
		const unauthenticated = await worker.fetch(new Request("http://example.com/api/bookings", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ listingId: "listing-aurora", requestedDate: "2026-07-18" }) }), env, createExecutionContext());
		expect(unauthenticated.status).toBe(401);
	});

	it("persists favorites and bookings for an authenticated seeker", async () => {
		await env.DB.prepare("INSERT OR IGNORE INTO users (id, email, role, status, owner_status, created_at, updated_at) VALUES (?, ?, 'house_hunter', 'active', 'not_applicable', ?, ?)").bind("test-seeker", "test-seeker@example.com", Date.now(), Date.now()).run();
		const headers = { cookie: await cookie("test-seeker@example.com"), "content-type": "application/json" };
		const favorite = await worker.fetch(new Request("http://example.com/api/favorites/listing-aurora", { method: "PUT", headers }), env, createExecutionContext());
		expect(favorite.status).toBe(200);
		const booking = await worker.fetch(new Request("http://example.com/api/bookings", { method: "POST", headers: { ...headers, "idempotency-key": "test-booking-1" }, body: JSON.stringify({ listingId: "listing-aurora", requestedDate: "2026-07-18", note: "Morning viewing" }) }), env, createExecutionContext());
		expect(booking.status).toBe(200);
		expect(await booking.json()).toMatchObject({ ok: true, status: "requested" });
		const saved = await env.DB.prepare("SELECT COUNT(*) AS count FROM favorites WHERE user_id = ? AND listing_id = ?").bind("test-seeker", "listing-aurora").first<{ count: number }>();
		expect(saved?.count).toBe(1);
	});

	it("enforces admin-only moderation", async () => {
		await env.DB.prepare("INSERT OR IGNORE INTO users (id, email, role, status, owner_status, created_at, updated_at) VALUES (?, ?, 'house_hunter', 'active', 'not_applicable', ?, ?)").bind("test-not-admin", "not-admin@example.com", Date.now(), Date.now()).run();
		const response = await worker.fetch(new Request("http://example.com/api/admin/reviews", { headers: { cookie: await cookie("not-admin@example.com") } }), env, createExecutionContext());
		expect(response.status).toBe(401);
	});
});
