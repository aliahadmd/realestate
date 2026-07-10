import { Hono } from "hono";
import type { Context } from "hono";
import { z } from "zod";
import type { AppBindings } from "../../app/lib/context.server";
import { getCurrentUser, requireListingOwner, requireVerifiedOwner, type Actor } from "../../app/lib/permissions.server";
import { clearSession, createSession, getSession } from "../../app/lib/session.server";
import { hashValue, validateTurnstile } from "../../app/lib/security.server";
import { bookingSchema, categorySchema, listingDraftSchema, messageSchema, requestCodeSchema, transactionModeSchema, verifyCodeSchema } from "../../app/lib/schemas";
import { getAdminDashboard, getBookings, getConversations, getFavoriteListings, getOwnerDashboard } from "../../app/lib/data/account.server";

export const api = new Hono<{ Bindings: AppBindings }>();
const requestCounts = new Map<string, { count: number; resetAt: number }>();

type ApiResult = { body: Record<string, unknown>; status?: number };

function rateLimited(request: Request, key: string, limit: number, windowMs: number) {
	const bucketKey = `${key}:${request.headers.get("cf-connecting-ip") ?? "local"}`;
	const now = Date.now();
	const bucket = requestCounts.get(bucketKey);
	if (!bucket || bucket.resetAt <= now) {
		requestCounts.set(bucketKey, { count: 1, resetAt: now + windowMs });
		return false;
	}
	bucket.count += 1;
	return bucket.count > limit;
}

function error(c: Context<{ Bindings: AppBindings }>, status: number, code: string, message: string) {
	const requestId = c.req.header("x-request-id") ?? c.req.header("cf-ray")?.split("-")[0] ?? crypto.randomUUID();
	c.header("x-request-id", requestId);
	return c.json({ ok: false, error: { code, message, requestId } }, status as never);
}

function isLocal(env: AppBindings) {
	return !env.ENVIRONMENT || env.ENVIRONMENT === "local" || env.ENVIRONMENT === "test";
}

function authSecret(env: AppBindings) {
	return env.SESSION_SECRET ?? (isLocal(env) ? "local-development-secret" : null);
}

async function actor(c: Context<{ Bindings: AppBindings }>) {
	return getCurrentUser(c.req.raw, c.env);
}

async function requireApiUser(c: Context<{ Bindings: AppBindings }>) {
	const user = await actor(c);
	if (!user) return { response: error(c, 401, "AUTH_REQUIRED", "Sign in to continue.") };
	return { user };
}

async function requireApiOwner(c: Context<{ Bindings: AppBindings }>) {
	const auth = await requireApiUser(c);
	if (auth.response) return auth;
	if (auth.user.role !== "owner" && auth.user.role !== "admin") return { response: error(c, 403, "OWNER_REQUIRED", "Owner access is required.") };
	return auth;
}

async function requireApiAdmin(c: Context<{ Bindings: AppBindings }>) {
	const user = await actor(c);
	const adminEmail = c.env.ADMIN_EMAIL ?? (isLocal(c.env) ? "account@aliahad.com" : "");
	if (!user || user.role !== "admin" || !adminEmail || user.email !== adminEmail) return { response: error(c, 401, "ADMIN_REQUIRED", "Admin access is required.") };
	return { user };
}

async function idempotent(c: Context<{ Bindings: AppBindings }>, userId: string, handler: () => Promise<ApiResult>) {
	const key = c.req.header("idempotency-key");
	if (!key || !c.env.DB) return handler().then((result) => c.json(result.body, (result.status ?? 200) as never));
	const existingKey = await c.env.DB.prepare("SELECT actor_id, response_json, expires_at FROM idempotency_keys WHERE key = ? LIMIT 1").bind(key).first<{ actor_id: string; response_json: string | null; expires_at: number }>();
	if (existingKey && existingKey.actor_id !== userId) return error(c, 409, "IDEMPOTENCY_KEY_CONFLICT", "The idempotency key is already in use.");
	const existing = existingKey && typeof existingKey.expires_at === "number" && existingKey.expires_at > Date.now() ? existingKey : null;
	if (existing?.response_json) return c.json(JSON.parse(existing.response_json));
	const result = await handler();
	await c.env.DB.prepare("INSERT OR REPLACE INTO idempotency_keys (key, actor_id, route, response_json, created_at, expires_at) VALUES (?, ?, ?, ?, ?, ?)").bind(key, userId, c.req.path, JSON.stringify(result.body), Date.now(), Date.now() + 24 * 60 * 60 * 1000).run();
	return c.json(result.body, (result.status ?? 200) as never);
}

async function enqueue(c: Context<{ Bindings: AppBindings }>, type: string, entityId: string, payload: Record<string, unknown>) {
	const idempotencyKey = `${type}:${entityId}:${Date.now()}`;
	if (c.env.DB) await c.env.DB.prepare("INSERT OR IGNORE INTO notification_outbox (id, idempotency_key, type, entity_id, payload_json, status, attempts, created_at) VALUES (?, ?, ?, ?, ?, 'pending', 0, ?)").bind(crypto.randomUUID(), idempotencyKey, type, entityId, JSON.stringify(payload), Date.now()).run();
	if (c.env.TASKS) await c.env.TASKS.send({ idempotencyKey, type, entityId, createdAt: new Date().toISOString() });
}

async function audit(c: Context<{ Bindings: AppBindings }>, actorId: string | null, action: string, entityType: string, entityId: string | null, metadata: Record<string, unknown> = {}) {
	if (c.env.DB) await c.env.DB.prepare("INSERT INTO audit_events (id, actor_id, action, entity_type, entity_id, metadata_json, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)").bind(crypto.randomUUID(), actorId, action, entityType, entityId, JSON.stringify(metadata), Date.now()).run();
}

api.get("/me", async (c) => {
	const user = await actor(c);
	return c.json({ ok: true, user });
});

api.get("/health", (c) => c.json({ ok: true, database: Boolean(c.env.DB), storage: Boolean(c.env.STORAGE), stream: Boolean(c.env.STREAM), queue: Boolean(c.env.TASKS), email: Boolean(c.env.EMAIL) }));

api.post("/auth/request-code", async (c) => {
	const input = requestCodeSchema.safeParse(await c.req.json().catch(() => ({})));
	if (!input.success || rateLimited(c.req.raw, "auth-request", 3, 60_000) || !(await validateTurnstile(input.data?.turnstileToken, c.req.raw, c.env))) return c.json({ ok: true });
	const secret = authSecret(c.env);
	if (!secret || !c.env.DB) return c.json({ ok: true });
	const now = Date.now();
	const recent = await c.env.DB.prepare("SELECT id FROM auth_challenges WHERE email = ? AND used_at IS NULL AND created_at > ? LIMIT 1").bind(input.data.email, now - 60_000).first<{ id: string }>();
	if (recent) return c.json({ ok: true });
	const random = new Uint32Array(1);
	crypto.getRandomValues(random);
	const code = String(100000 + (random[0] % 900000));
	const codeHash = await hashValue(code, secret);
	if (c.env.DB) {
		await c.env.DB.prepare("UPDATE auth_challenges SET used_at = ? WHERE email = ? AND used_at IS NULL").bind(now, input.data.email).run();
		await c.env.DB.prepare("INSERT INTO auth_challenges (id, email, code_hash, expires_at, attempts, request_ip, user_agent, created_at) VALUES (?, ?, ?, ?, 0, ?, ?, ?)").bind(crypto.randomUUID(), input.data.email, codeHash, now + 10 * 60 * 1000, c.req.header("cf-connecting-ip"), c.req.header("user-agent"), now).run();
	}
	if (c.env.EMAIL && c.env.AUTH_EMAIL_FROM) await c.env.EMAIL.send({ from: c.env.AUTH_EMAIL_FROM, to: input.data.email, subject: "Your northline/property sign-in code", text: `Your verification code is ${code}. It expires in 10 minutes.` });
	return c.json({ ok: true });
});

api.post("/auth/verify-code", async (c) => {
	const input = verifyCodeSchema.safeParse(await c.req.json().catch(() => ({})));
	if (!input.success || rateLimited(c.req.raw, "auth-verify", 8, 10 * 60_000) || !(await validateTurnstile(input.data?.turnstileToken, c.req.raw, c.env))) return error(c, 400, "INVALID_CODE", "The verification code is invalid.");
	const secret = authSecret(c.env);
	if (!secret || !c.env.DB) return error(c, 503, "AUTH_UNAVAILABLE", "Sign-in is temporarily unavailable.");
	{
		const challenge = await c.env.DB.prepare("SELECT id, code_hash, expires_at, attempts, used_at FROM auth_challenges WHERE email = ? ORDER BY created_at DESC LIMIT 1").bind(input.data.email).first<{ id: string; code_hash: string; expires_at: number; attempts: number; used_at: number | null }>();
		const valid = Boolean(challenge && !challenge.used_at && challenge.expires_at > Date.now() && challenge.attempts < 5 && challenge.code_hash === await hashValue(input.data.code, secret));
		if (!challenge || !valid) {
			if (challenge) await c.env.DB.prepare("UPDATE auth_challenges SET attempts = attempts + 1 WHERE id = ?").bind(challenge.id).run();
			return error(c, 400, "INVALID_CODE", "The verification code is invalid.");
		}
		await c.env.DB.prepare("UPDATE auth_challenges SET used_at = ? WHERE id = ?").bind(Date.now(), challenge.id).run();
		const adminEmail = c.env.ADMIN_EMAIL ?? (isLocal(c.env) ? "account@aliahad.com" : "");
		const role = adminEmail && input.data.email === adminEmail ? "admin" : "house_hunter";
		await c.env.DB.prepare("INSERT OR IGNORE INTO users (id, email, role, status, owner_status, created_at, updated_at) VALUES (?, ?, ?, 'active', 'not_applicable', ?, ?)").bind(crypto.randomUUID(), input.data.email, role, Date.now(), Date.now()).run();
		const user = await c.env.DB.prepare("SELECT id, email, role, owner_status FROM users WHERE email = ? LIMIT 1").bind(input.data.email).first<{ id: string; email: string; role: string; owner_status: string }>();
		const response = c.json({ ok: true, user: user ? { id: user.id, email: user.email, role: user.role, ownerStatus: user.owner_status } : { email: input.data.email }, needsRoleSelection: role === "house_hunter" });
		response.headers.set("set-cookie", await createSession(input.data.email, c.env));
		return response;
	}
});

api.post("/auth/logout", (c) => {
	const response = c.json({ ok: true });
	response.headers.set("set-cookie", clearSession());
	return response;
});

api.patch("/profile/role", async (c) => {
	const auth = await requireApiUser(c);
	if (auth.response) return auth.response;
	const role = z.enum(["house_hunter", "owner"]).safeParse((await c.req.json().catch(() => ({})) as { role?: string }).role);
	if (!role.success) return error(c, 400, "INVALID_ROLE", "Choose a valid account type.");
	if (c.env.DB && auth.user.role !== "admin") await c.env.DB.prepare("UPDATE users SET role = ?, owner_status = ?, updated_at = ? WHERE id = ?").bind(role.data, role.data === "owner" ? "pending" : "not_applicable", Date.now(), auth.user.id).run();
	await audit(c, auth.user.id, "profile.role_changed", "user", auth.user.id, { role: role.data });
	return c.json({ ok: true, role: role.data });
});

api.post("/listings", async (c) => {
	const auth = await requireApiOwner(c);
	if (auth.response) return auth.response;
	const body = await c.req.json().catch(() => ({})) as Record<string, unknown>;
	const input = listingDraftSchema.safeParse({ ...body, price: Number(body.price) });
	if (!input.success) return error(c, 400, "INVALID_LISTING", "Complete the required listing fields.");
	const id = crypto.randomUUID();
	if (c.env.DB) await c.env.DB.prepare("INSERT INTO listings (id, owner_id, slug, title, category, transaction_mode, status, price, location, description, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, 'draft', ?, ?, ?, ?, ?)").bind(id, auth.user.id, `${id}-draft`, input.data.title, input.data.category, input.data.transactionMode, input.data.price, input.data.location, input.data.description ?? null, Date.now(), Date.now()).run();
	await audit(c, auth.user.id, "listing.created", "listing", id, { category: input.data.category });
	return c.json({ ok: true, listingId: id, status: "draft" }, 201);
});

api.patch("/listings/:id", async (c) => {
	const auth = await requireApiOwner(c);
	if (auth.response) return auth.response;
	const listing = await requireListingOwner(auth.user, c.env, c.req.param("id"));
	if (listing.status === "published" && auth.user.role !== "admin") return error(c, 409, "PUBLISHED_LOCKED", "Published listings must be edited through a review update.");
	const body = await c.req.json().catch(() => ({})) as Record<string, unknown>;
	const input = listingDraftSchema.partial().safeParse({ ...body, ...(body.price === undefined ? {} : { price: Number(body.price) }) });
	if (!input.success) return error(c, 400, "INVALID_LISTING", "The listing update is invalid.");
	if (c.env.DB) {
		const fields: string[] = [];
		const values: unknown[] = [];
		for (const [key, value] of Object.entries(input.data)) { fields.push(`${key === "transactionMode" ? "transaction_mode" : key} = ?`); values.push(value); }
		if (fields.length) await c.env.DB.prepare(`UPDATE listings SET ${fields.join(", ")}, updated_at = ? WHERE id = ?`).bind(...values, Date.now(), listing.id).run();
	}
	return c.json({ ok: true, listingId: listing.id });
});

api.post("/listings/:id/submit", async (c) => {
	const auth = await requireApiOwner(c);
	if (auth.response) return auth.response;
	const listing = await requireListingOwner(auth.user, c.env, c.req.param("id"));
	if (auth.user.role !== "admin" && auth.user.ownerStatus !== "verified") return error(c, 403, "OWNER_VERIFICATION_REQUIRED", "Owner verification is required before publishing.");
	if (c.env.DB) await c.env.DB.prepare("UPDATE listings SET status = 'pending_review', updated_at = ? WHERE id = ?").bind(Date.now(), listing.id).run();
	await audit(c, auth.user.id, "listing.submitted", "listing", listing.id);
	await enqueue(c, "listing_review", listing.id, { ownerId: auth.user.id });
	return c.json({ ok: true, status: "pending_review" });
});

api.post("/listings/:id/archive", async (c) => {
	const auth = await requireApiOwner(c);
	if (auth.response) return auth.response;
	const listing = await requireListingOwner(auth.user, c.env, c.req.param("id"));
	if (c.env.DB) await c.env.DB.prepare("UPDATE listings SET status = 'archived', updated_at = ? WHERE id = ?").bind(Date.now(), listing.id).run();
	await audit(c, auth.user.id, "listing.archived", "listing", listing.id);
	return c.json({ ok: true, status: "archived" });
});

api.get("/owner/listings", async (c) => {
	const auth = await requireApiOwner(c);
	if (auth.response) return auth.response;
	const data = await getOwnerDashboard(c.env, auth.user.id);
	return c.json({ ok: true, ...data });
});

api.put("/favorites/:listingId", async (c) => {
	const auth = await requireApiUser(c);
	if (auth.response) return auth.response;
	if (c.env.DB) await c.env.DB.prepare("INSERT OR IGNORE INTO favorites (id, user_id, listing_id, created_at) VALUES (?, ?, ?, ?)").bind(crypto.randomUUID(), auth.user.id, c.req.param("listingId"), Date.now()).run();
	return c.json({ ok: true, saved: true });
});

api.delete("/favorites/:listingId", async (c) => {
	const auth = await requireApiUser(c);
	if (auth.response) return auth.response;
	if (c.env.DB) await c.env.DB.prepare("DELETE FROM favorites WHERE user_id = ? AND listing_id = ?").bind(auth.user.id, c.req.param("listingId")).run();
	return c.json({ ok: true, saved: false });
});

api.get("/favorites", async (c) => {
	const auth = await requireApiUser(c);
	if (auth.response) return auth.response;
	return c.json({ ok: true, listings: await getFavoriteListings(c.env, auth.user.id) });
});

api.post("/bookings", async (c) => {
	const auth = await requireApiUser(c);
	if (auth.response) return auth.response;
	const input = bookingSchema.safeParse(await c.req.json().catch(() => ({})));
	if (!input.success) return error(c, 400, "INVALID_BOOKING", "Choose a preferred viewing date.");
	return idempotent(c, auth.user.id, async () => {
		if (!c.env.DB) return { body: { ok: false, error: { code: "DATABASE_UNAVAILABLE", message: "Booking is temporarily unavailable." } }, status: 503 };
		const listing = await c.env.DB.prepare("SELECT owner_id, status FROM listings WHERE id = ? LIMIT 1").bind(input.data.listingId).first<{ owner_id: string; status: string }>();
		if (!listing || listing.status !== "published" || listing.owner_id === auth.user.id) return { body: { ok: false, error: { code: "LISTING_UNAVAILABLE", message: "This listing is not available for booking." } }, status: 404 };
		await c.env.DB.prepare("INSERT INTO booking_requests (id, listing_id, seeker_id, owner_id, requested_date, note, status, created_at) VALUES (?, ?, ?, ?, ?, ?, 'requested', ?)").bind(crypto.randomUUID(), input.data.listingId, auth.user.id, listing.owner_id, input.data.requestedDate, input.data.note ?? null, Date.now()).run();
		await audit(c, auth.user.id, "booking.created", "listing", input.data.listingId, { requestedDate: input.data.requestedDate });
		await enqueue(c, "booking_notification", input.data.listingId, { seekerId: auth.user.id, requestedDate: input.data.requestedDate });
		return { body: { ok: true, status: "requested" } };
	});
});

api.get("/bookings", async (c) => {
	const auth = await requireApiUser(c);
	if (auth.response) return auth.response;
	return c.json({ ok: true, bookings: await getBookings(c.env, auth.user.id) });
});

api.patch("/bookings/:id", async (c) => {
	const auth = await requireApiUser(c);
	if (auth.response) return auth.response;
	const status = z.enum(["requested", "confirmed", "declined", "rescheduled", "completed", "cancelled"]).safeParse((await c.req.json().catch(() => ({})) as { status?: string }).status);
	if (!status.success) return error(c, 400, "INVALID_BOOKING_STATUS", "Invalid booking status.");
	if (c.env.DB) await c.env.DB.prepare("UPDATE booking_requests SET status = ? WHERE id = ? AND (seeker_id = ? OR owner_id = ?)").bind(status.data, c.req.param("id"), auth.user.id, auth.user.id).run();
	return c.json({ ok: true, status: status.data });
});

api.post("/conversations", async (c) => {
	const auth = await requireApiUser(c);
	if (auth.response) return auth.response;
	const body = await c.req.json().catch(() => ({})) as { listingId?: string };
	if (!body.listingId) return error(c, 400, "INVALID_CONVERSATION", "A listing is required.");
	if (!c.env.DB) return error(c, 503, "DATABASE_UNAVAILABLE", "Messaging is temporarily unavailable.");
	const listing = await c.env.DB.prepare("SELECT owner_id, status FROM listings WHERE id = ? LIMIT 1").bind(body.listingId).first<{ owner_id: string; status: string }>();
	if (!listing || listing.status !== "published" || listing.owner_id === auth.user.id) return error(c, 404, "LISTING_UNAVAILABLE", "This listing is not available for messaging.");
	const existing = await c.env.DB.prepare("SELECT id FROM conversations WHERE listing_id = ? AND seeker_id = ? LIMIT 1").bind(body.listingId, auth.user.id).first<{ id: string }>();
	const id = existing?.id ?? crypto.randomUUID();
	if (!existing) await c.env.DB.prepare("INSERT INTO conversations (id, listing_id, seeker_id, owner_id, created_at) VALUES (?, ?, ?, ?, ?)").bind(id, body.listingId, auth.user.id, listing.owner_id, Date.now()).run();
	if (!existing) await audit(c, auth.user.id, "conversation.created", "conversation", id, { listingId: body.listingId });
	return c.json({ ok: true, conversationId: id }, 201);
});

api.get("/conversations", async (c) => {
	const auth = await requireApiUser(c);
	if (auth.response) return auth.response;
	return c.json({ ok: true, conversations: await getConversations(c.env, auth.user.id) });
});

api.post("/conversations/:id/messages", async (c) => {
	const auth = await requireApiUser(c);
	if (auth.response) return auth.response;
	const input = messageSchema.omit({ listingId: true }).safeParse(await c.req.json().catch(() => ({})));
	if (!input.success) return error(c, 400, "INVALID_MESSAGE", "Write a message before sending.");
	if (c.env.DB) await c.env.DB.prepare("INSERT INTO messages (id, conversation_id, sender_id, body, created_at) SELECT ?, ?, ?, ?, ? WHERE EXISTS (SELECT 1 FROM conversations WHERE id = ? AND (seeker_id = ? OR owner_id = ?))").bind(crypto.randomUUID(), c.req.param("id"), auth.user.id, input.data.message, Date.now(), c.req.param("id"), auth.user.id, auth.user.id).run();
	await audit(c, auth.user.id, "message.sent", "conversation", c.req.param("id"));
	await enqueue(c, "message_notification", c.req.param("id"), { senderId: auth.user.id });
	return c.json({ ok: true, status: "sent" });
});

api.post("/communities/:id/questions", async (c) => {
	const auth = await requireApiUser(c);
	if (auth.response) return auth.response;
	const body = z.object({ body: z.string().min(3).max(2000) }).safeParse(await c.req.json().catch(() => ({})));
	if (!body.success) return error(c, 400, "INVALID_QUESTION", "Write a question before posting.");
	const id = crypto.randomUUID();
	if (c.env.DB) await c.env.DB.prepare("INSERT INTO community_questions (id, community_id, author_id, body, created_at) VALUES (?, ?, ?, ?, ?)").bind(id, c.req.param("id"), auth.user.id, body.data.body, Date.now()).run();
	return c.json({ ok: true, questionId: id }, 201);
});

api.post("/questions/:id/answers", async (c) => {
	const auth = await requireApiUser(c);
	if (auth.response) return auth.response;
	const body = z.object({ body: z.string().min(1).max(2000) }).safeParse(await c.req.json().catch(() => ({})));
	if (!body.success) return error(c, 400, "INVALID_ANSWER", "Write an answer before posting.");
	const id = crypto.randomUUID();
	if (c.env.DB) await c.env.DB.prepare("INSERT INTO community_answers (id, question_id, author_id, body, created_at) VALUES (?, ?, ?, ?, ?)").bind(id, c.req.param("id"), auth.user.id, body.data.body, Date.now()).run();
	return c.json({ ok: true, answerId: id }, 201);
});

api.post("/reports", async (c) => {
	const auth = await requireApiUser(c);
	if (auth.response) return auth.response;
	const body = z.object({ listingId: z.string().optional(), reason: z.string().min(2).max(120), details: z.string().max(2000).optional() }).safeParse(await c.req.json().catch(() => ({})));
	if (!body.success) return error(c, 400, "INVALID_REPORT", "Choose a report reason.");
	if (c.env.DB) await c.env.DB.prepare("INSERT INTO reports (id, reporter_id, listing_id, reason, details, status, created_at) VALUES (?, ?, ?, ?, ?, 'open', ?)").bind(crypto.randomUUID(), auth.user.id, body.data.listingId ?? null, body.data.reason, body.data.details ?? null, Date.now()).run();
	await audit(c, auth.user.id, "report.created", "listing", body.data.listingId ?? null, { reason: body.data.reason });
	return c.json({ ok: true, status: "open" }, 201);
});

api.post("/owner/verification", async (c) => {
	const auth = await requireApiOwner(c);
	if (auth.response) return auth.response;
	const body = z.object({ evidenceKey: z.string().min(1), evidenceHash: z.string().min(8), mimeType: z.string().min(1), sizeBytes: z.number().positive() }).safeParse(await c.req.json().catch(() => ({})));
	if (!body.success || !body.data.evidenceKey.startsWith(`private/verification/${auth.user.id}/`)) return error(c, 400, "INVALID_VERIFICATION", "Verification evidence is incomplete.");
	const verificationId = crypto.randomUUID();
	if (c.env.DB) {
		await c.env.DB.prepare("INSERT INTO owner_verifications (id, user_id, status, evidence_key, evidence_hash, submitted_at, created_at) VALUES (?, ?, 'pending', ?, ?, ?, ?)").bind(verificationId, auth.user.id, body.data.evidenceKey, body.data.evidenceHash, Date.now(), Date.now()).run();
		await c.env.DB.prepare("INSERT INTO verification_documents (id, verification_id, storage_key, mime_type, size_bytes, sha256, status, created_at) VALUES (?, ?, ?, ?, ?, ?, 'pending', ?)").bind(crypto.randomUUID(), verificationId, body.data.evidenceKey, body.data.mimeType, body.data.sizeBytes, body.data.evidenceHash, Date.now()).run();
		await c.env.DB.prepare("UPDATE users SET owner_status = 'pending', updated_at = ? WHERE id = ?").bind(Date.now(), auth.user.id).run();
	}
	await audit(c, auth.user.id, "verification.submitted", "verification", verificationId);
	await enqueue(c, "verification_review", verificationId, { ownerId: auth.user.id });
	return c.json({ ok: true, verificationId, status: "pending" }, 201);
});

api.post("/uploads/documents", async (c) => {
	const auth = await requireApiOwner(c);
	if (auth.response) return auth.response;
	if (!c.env.STORAGE) return error(c, 503, "STORAGE_NOT_CONFIGURED", "Private document storage is not configured.");
	const form = await c.req.parseBody();
	const file = form.file;
	if (!(file instanceof File)) return error(c, 400, "INVALID_DOCUMENT", "Attach a verification document.");
	const allowed = new Set(["application/pdf", "image/jpeg", "image/png"]);
	if (!allowed.has(file.type) || file.size > 10 * 1024 * 1024) return error(c, 400, "INVALID_DOCUMENT", "Use a PDF, JPG, or PNG smaller than 10 MB.");
	const extension = file.type === "application/pdf" ? "pdf" : file.type === "image/png" ? "png" : "jpg";
	const key = `private/verification/${auth.user.id}/${crypto.randomUUID()}.${extension}`;
	const bytes = await file.arrayBuffer();
	const digest = await crypto.subtle.digest("SHA-256", bytes);
	const hash = Array.from(new Uint8Array(digest)).map((value) => value.toString(16).padStart(2, "0")).join("");
	await c.env.STORAGE.put(key, bytes, { httpMetadata: { contentType: file.type, cacheControl: "private, no-store" }, customMetadata: { ownerId: auth.user.id, purpose: "owner-verification", sha256: hash } });
	return c.json({ ok: true, key, sha256: hash, mimeType: file.type, sizeBytes: file.size }, 201);
});

api.post("/uploads/images", async (c) => {
	const auth = await requireApiOwner(c);
	if (auth.response) return auth.response;
	const body = z.object({ listingId: z.string(), contentType: z.string().regex(/^image\//), altText: z.string().max(240).optional() }).safeParse(await c.req.json().catch(() => ({})));
	if (!body.success) return error(c, 400, "INVALID_IMAGE_UPLOAD", "Choose a valid image.");
	await requireListingOwner(auth.user, c.env, body.data.listingId);
	if (!c.env.CF_ACCOUNT_ID || !c.env.CF_IMAGES_API_TOKEN) return error(c, 503, "IMAGES_NOT_CONFIGURED", "Image uploads are not configured.");
	const form = new FormData();
	form.append("requireSignedURLs", "true");
	form.append("metadata", JSON.stringify({ listingId: body.data.listingId, ownerId: auth.user.id, altText: body.data.altText ?? "" }));
	const response = await fetch(`https://api.cloudflare.com/client/v4/accounts/${c.env.CF_ACCOUNT_ID}/images/v2/direct_upload`, { method: "POST", headers: { Authorization: `Bearer ${c.env.CF_IMAGES_API_TOKEN}` }, body: form });
	if (!response.ok) return error(c, 502, "IMAGES_UPLOAD_FAILED", "The image provider could not create an upload.");
	const payload = await response.json() as { result?: { id?: string; uploadURL?: string } };
	if (!payload.result?.id || !payload.result.uploadURL) return error(c, 502, "IMAGES_UPLOAD_FAILED", "The image provider returned an invalid upload.");
	const mediaId = crypto.randomUUID();
	if (c.env.DB) await c.env.DB.prepare("INSERT INTO listing_media (id, listing_id, kind, provider, provider_id, label, sort_order, created_at, visibility, status, mime_type, alt_text) VALUES (?, ?, 'image', 'images', ?, ?, COALESCE((SELECT MAX(sort_order) + 1 FROM listing_media WHERE listing_id = ?), 0), ?, 'public', 'pending', ?, ?)").bind(mediaId, body.data.listingId, payload.result.id, body.data.altText ?? "Property image", body.data.listingId, Date.now(), body.data.contentType, body.data.altText ?? null).run();
	return c.json({ ok: true, mediaId, providerId: payload.result.id, uploadURL: payload.result.uploadURL });
});

api.post("/uploads/videos", async (c) => {
	const auth = await requireApiOwner(c);
	if (auth.response) return auth.response;
	const body = z.object({ listingId: z.string(), maxDurationSeconds: z.number().int().min(1).max(600) }).safeParse(await c.req.json().catch(() => ({})));
	if (!body.success) return error(c, 400, "INVALID_VIDEO_UPLOAD", "Video upload metadata is invalid.");
	await requireListingOwner(auth.user, c.env, body.data.listingId);
	if (!c.env.STREAM) return error(c, 503, "STREAM_NOT_CONFIGURED", "Video uploads are not configured.");
	const upload = await c.env.STREAM.createDirectUpload({ maxDurationSeconds: body.data.maxDurationSeconds, creator: auth.user.id, requireSignedURLs: false, meta: { listingId: body.data.listingId } });
	const mediaId = crypto.randomUUID();
	if (c.env.DB) await c.env.DB.prepare("INSERT INTO listing_media (id, listing_id, kind, provider, provider_id, label, sort_order, created_at, visibility, status) VALUES (?, ?, 'video', 'stream', ?, 'Walkthrough video', COALESCE((SELECT MAX(sort_order) + 1 FROM listing_media WHERE listing_id = ?), 0), ?, 'public', 'pending')").bind(mediaId, body.data.listingId, upload.id, body.data.listingId, Date.now()).run();
	return c.json({ ok: true, mediaId, providerId: upload.id, uploadURL: upload.uploadURL });
});

api.post("/media/:id/complete", async (c) => {
	const auth = await requireApiOwner(c);
	if (auth.response) return auth.response;
	const media = c.env.DB ? await c.env.DB.prepare("SELECT id, listing_id, provider, provider_id FROM listing_media WHERE id = ? LIMIT 1").bind(c.req.param("id")).first<{ id: string; listing_id: string; provider: string; provider_id: string }>() : null;
	if (!media) return error(c, 404, "MEDIA_NOT_FOUND", "Media not found.");
	await requireListingOwner(auth.user, c.env, media.listing_id);
	const body = z.object({ url: z.string().url().optional() }).safeParse(await c.req.json().catch(() => ({})));
	if (!body.success) return error(c, 400, "INVALID_MEDIA", "Media metadata is invalid.");
	return idempotent(c, auth.user.id, async () => {
		const providerUrl = body.data.url ?? (media.provider === "stream" ? `https://videodelivery.net/${media.provider_id}/manifest/video.m3u8` : c.env.PUBLIC_MEDIA_ORIGIN ? `${c.env.PUBLIC_MEDIA_ORIGIN}/${media.provider_id}/public` : null);
		if (c.env.DB) await c.env.DB.prepare("UPDATE listing_media SET status = 'ready', external_url = ? WHERE id = ?").bind(providerUrl, media.id).run();
		return { body: { ok: true, status: "ready", url: providerUrl } };
	});
});

api.use("/admin/*", async (c, next) => {
	const auth = await requireApiAdmin(c);
	if (auth.response) return auth.response;
	await next();
});

api.get("/admin/reviews", async (c) => c.json({ ok: true, ...(await getAdminDashboard(c.env)) }));

api.patch("/admin/listings/:id/status", async (c) => {
	const auth = await requireApiAdmin(c);
	if (auth.response) return auth.response;
	const status = z.enum(["draft", "pending_review", "published", "rejected", "archived"]).safeParse((await c.req.json().catch(() => ({})) as { status?: string }).status);
	if (!status.success) return error(c, 400, "INVALID_STATUS", "Invalid listing status.");
	if (c.env.DB) {
		const listing = await c.env.DB.prepare("SELECT id FROM listings WHERE id = ? LIMIT 1").bind(c.req.param("id")).first<{ id: string }>();
		if (!listing) return error(c, 404, "LISTING_NOT_FOUND", "Listing not found.");
		await c.env.DB.prepare("UPDATE listings SET status = ?, published_at = CASE WHEN ? = 'published' THEN ? ELSE published_at END, updated_at = ? WHERE id = ?").bind(status.data, status.data, Date.now(), Date.now(), c.req.param("id")).run();
		await audit(c, auth.user.id, "listing.status_changed", "listing", c.req.param("id"), { status: status.data });
	}
	return c.json({ ok: true, status: status.data });
});

api.patch("/admin/verifications/:id", async (c) => {
	const auth = await requireApiAdmin(c);
	if (auth.response) return auth.response;
	const body = z.object({ status: z.enum(["approved", "rejected"]), rejectionReason: z.string().max(1000).optional() }).safeParse(await c.req.json().catch(() => ({})));
	if (!body.success) return error(c, 400, "INVALID_VERIFICATION", "Invalid verification decision.");
	if (c.env.DB) {
		const verification = await c.env.DB.prepare("SELECT user_id FROM owner_verifications WHERE id = ? LIMIT 1").bind(c.req.param("id")).first<{ user_id: string }>();
		if (!verification) return error(c, 404, "VERIFICATION_NOT_FOUND", "Verification not found.");
		await c.env.DB.prepare("UPDATE owner_verifications SET status = ?, rejection_reason = ?, reviewed_by = ?, reviewed_at = ? WHERE id = ?").bind(body.data.status, body.data.rejectionReason ?? null, auth.user.id, Date.now(), c.req.param("id")).run();
		await c.env.DB.prepare("UPDATE users SET owner_status = ?, updated_at = ? WHERE id = ?").bind(body.data.status === "approved" ? "verified" : "rejected", Date.now(), verification.user_id).run();
	}
	await audit(c, auth.user.id, "verification.reviewed", "verification", c.req.param("id"), { status: body.data.status });
	return c.json({ ok: true, status: body.data.status });
});

api.patch("/admin/reports/:id", async (c) => {
	const auth = await requireApiAdmin(c);
	if (auth.response) return auth.response;
	const body = z.object({ status: z.enum(["open", "resolved", "dismissed"]), resolutionNote: z.string().max(1000).optional() }).safeParse(await c.req.json().catch(() => ({})));
	if (!body.success) return error(c, 400, "INVALID_REPORT", "Invalid report decision.");
	if (c.env.DB) await c.env.DB.prepare("UPDATE reports SET status = ?, resolution_note = ?, reviewed_by = ?, resolved_at = ? WHERE id = ?").bind(body.data.status, body.data.resolutionNote ?? null, auth.user.id, Date.now(), c.req.param("id")).run();
	await audit(c, auth.user.id, "report.reviewed", "report", c.req.param("id"), { status: body.data.status });
	return c.json({ ok: true, status: body.data.status });
});

api.post("/admin/banners", async (c) => {
	const auth = await requireApiAdmin(c);
	if (auth.response) return auth.response;
	const body = z.object({ title: z.string().min(2).max(120), body: z.string().max(1000).optional(), href: z.string().max(300).optional(), startsAt: z.number().optional(), endsAt: z.number().optional() }).safeParse(await c.req.json().catch(() => ({})));
	if (!body.success) return error(c, 400, "INVALID_BANNER", "Banner details are invalid.");
	const id = crypto.randomUUID();
	if (c.env.DB) await c.env.DB.prepare("INSERT INTO marketing_banners (id, title, body, href, status, starts_at, ends_at, created_at, dismiss_key) VALUES (?, ?, ?, ?, 'draft', ?, ?, ?, ?)").bind(id, body.data.title, body.data.body ?? null, body.data.href ?? null, body.data.startsAt ?? null, body.data.endsAt ?? null, Date.now(), id).run();
	await audit(c, auth.user.id, "banner.created", "banner", id);
	return c.json({ ok: true, bannerId: id, status: "draft" }, 201);
});

api.patch("/admin/banners/:id", async (c) => {
	const auth = await requireApiAdmin(c);
	if (auth.response) return auth.response;
	const body = z.object({ status: z.enum(["draft", "published", "archived"]).optional(), title: z.string().min(2).max(120).optional(), body: z.string().max(1000).optional() }).safeParse(await c.req.json().catch(() => ({})));
	if (!body.success) return error(c, 400, "INVALID_BANNER", "Banner details are invalid.");
	if (c.env.DB) {
		const updates: string[] = [];
		const values: unknown[] = [];
		for (const [key, value] of Object.entries(body.data)) { if (value !== undefined) { updates.push(`${key} = ?`); values.push(value); } }
		if (updates.length) await c.env.DB.prepare(`UPDATE marketing_banners SET ${updates.join(", ")} WHERE id = ?`).bind(...values, c.req.param("id")).run();
	}
	await audit(c, auth.user.id, "banner.updated", "banner", c.req.param("id"), body.data);
	return c.json({ ok: true });
});

api.notFound((c) => error(c, 404, "NOT_FOUND", "API route not found."));
