export type AppBindings = {
	DB?: D1Database;
	STORAGE?: R2Bucket;
	STREAM?: StreamBinding;
	TASKS?: Queue;
	TASKS_DLQ?: Queue;
	EMAIL?: SendEmail;
	ENVIRONMENT?: string;
	ADMIN_EMAIL?: string;
	AUTH_EMAIL_FROM?: string;
	TURNSTILE_SECRET_KEY?: string;
	SESSION_SECRET?: string;
	CF_ACCOUNT_ID?: string;
	CF_IMAGES_API_TOKEN?: string;
	MAP_STYLE_URL?: string;
	MAP_TILE_TOKEN?: string;
	PUBLIC_MEDIA_ORIGIN?: string;
};

export type AppContext = { cloudflare?: { env: AppBindings; ctx: ExecutionContext } };

export function getBindings(context: unknown): AppBindings {
	return (context as AppContext | undefined)?.cloudflare?.env ?? {};
}
