import { redirect } from "react-router";
import type { AppBindings } from "./context.server";
import { getSession } from "./session.server";

export type Actor = { id: string; email: string; role: "house_hunter" | "owner" | "admin"; ownerStatus: string };

export async function getCurrentUser(request: Request, env: AppBindings): Promise<Actor | null> {
	const session = await getSession(request, env);
	if (!session || !env.DB) return null;
	const user = await env.DB.prepare("SELECT id, email, role, owner_status FROM users WHERE email = ? AND status = 'active' LIMIT 1").bind(session.email).first<{ id: string; email: string; role: Actor["role"]; owner_status: string }>();
	return user ? { id: user.id, email: user.email, role: user.role, ownerStatus: user.owner_status } : null;
}

export async function requireUser(request: Request, env: AppBindings) {
	const user = await getCurrentUser(request, env);
	if (!user) throw redirect("/login");
	return user;
}

export async function requireOwner(request: Request, env: AppBindings) {
	const user = await requireUser(request, env);
	if (user.role !== "owner" && user.role !== "admin") throw redirect("/owner?upgrade=1");
	return user;
}

export async function requireAdmin(request: Request, env: AppBindings) {
	const user = await requireUser(request, env);
	const adminEmail = env.ADMIN_EMAIL ?? ((!env.ENVIRONMENT || env.ENVIRONMENT === "local" || env.ENVIRONMENT === "test") ? "account@aliahad.com" : "");
	if (user.role !== "admin" || !adminEmail || user.email !== adminEmail) throw redirect("/");
	return user;
}

export async function requireListingOwner(user: Actor, env: AppBindings, listingId: string) {
	if (!env.DB) throw new Response("Database unavailable", { status: 503 });
	const listing = await env.DB.prepare("SELECT id, owner_id, status FROM listings WHERE id = ? LIMIT 1").bind(listingId).first<{ id: string; owner_id: string; status: string }>();
	if (!listing || (listing.owner_id !== user.id && user.role !== "admin")) throw new Response("Not found", { status: 404 });
	return listing;
}

export function requireVerifiedOwner(user: Actor) {
	if (user.role !== "admin" && user.ownerStatus !== "verified") throw new Response("Owner verification required", { status: 403 });
}
