import type { AppBindings } from "./context.server";

const cookieName = "northline_session";

function sessionSecret(env: AppBindings) {
	if (env.SESSION_SECRET) return env.SESSION_SECRET;
	if (!env.ENVIRONMENT || env.ENVIRONMENT === "local" || env.ENVIRONMENT === "test") return "local-development-secret";
	return null;
}

function encode(value: string) {
	return btoa(value).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
}

function decode(value: string) {
	const normalized = value.replaceAll("-", "+").replaceAll("_", "/");
	return atob(normalized.padEnd(Math.ceil(normalized.length / 4) * 4, "="));
}

async function hmac(value: string, secret: string) {
	const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
	const signature = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(value));
	return encode(String.fromCharCode(...new Uint8Array(signature)));
}

export async function createSession(email: string, env: AppBindings) {
	const secret = sessionSecret(env);
	if (!secret) throw new Error("SESSION_SECRET is required outside local development");
	const payload = encode(JSON.stringify({ v: 2, email, exp: Date.now() + 1000 * 60 * 60 * 24 * 7 }));
	const signature = await hmac(payload, secret);
	return `${cookieName}=${payload}.${signature}; Path=/; HttpOnly; SameSite=Lax; Secure; Max-Age=604800`;
}

export async function getSession(request: Request, env: AppBindings) {
	const cookie = request.headers.get("cookie")?.split(";").map((item) => item.trim()).find((item) => item.startsWith(`${cookieName}=`));
	if (!cookie) return null;
	const value = cookie.slice(cookieName.length + 1);
	const [payload, signature] = value.split(".");
	if (!payload || !signature) return null;
	const secret = sessionSecret(env);
	if (!secret) return null;
	const expected = await hmac(payload, secret);
	if (signature !== expected) return null;
	try {
		const result = JSON.parse(decode(payload)) as { v: number; email: string; exp: number };
		return result.v === 2 && result.exp > Date.now() ? result : null;
	} catch {
		return null;
	}
}

export function clearSession() {
	return `${cookieName}=; Path=/; HttpOnly; SameSite=Lax; Secure; Max-Age=0`;
}
