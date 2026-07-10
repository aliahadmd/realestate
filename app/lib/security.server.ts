import type { AppBindings } from "./context.server";

export async function hashValue(value: string, secret: string) {
	const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
	const signature = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(value));
	return Array.from(new Uint8Array(signature)).map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

export async function validateTurnstile(token: string | undefined, request: Request, env: AppBindings) {
	if (!env.TURNSTILE_SECRET_KEY) return true;
	if (!token) return false;
	const body = new URLSearchParams({ secret: env.TURNSTILE_SECRET_KEY, response: token });
	const response = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", { method: "POST", body, signal: AbortSignal.timeout(5_000) });
	if (!response.ok) return false;
	const result = await response.json() as { success?: boolean; hostname?: string };
	return result.success === true && (!result.hostname || result.hostname === new URL(request.url).hostname);
}
