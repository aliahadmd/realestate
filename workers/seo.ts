import type { AppBindings } from "../app/lib/context.server";

export function robotsResponse(request: Request) {
	const origin = new URL(request.url).origin;
	return new Response(`User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /owner\nDisallow: /api/\nSitemap: ${origin}/sitemap.xml\n`, {
		headers: { "content-type": "text/plain; charset=UTF-8", "cache-control": "public, max-age=3600" },
	});
}

export async function sitemapResponse(request: Request, env: AppBindings) {
	const origin = new URL(request.url).origin;
	const staticUrls = ["/", "/search", "/community/aurora-house-park", "/community/canopy-lofts", "/community/marlow-gardens", "/community/atelier-court"];
	let listingUrls: string[] = [];
	if (env.DB) {
		const result = await env.DB.prepare("SELECT slug FROM listings WHERE status = 'published' ORDER BY updated_at DESC LIMIT 5000").all<{ slug: string }>();
		listingUrls = (result.results ?? []).map((row) => `/listing/${encodeURIComponent(row.slug)}`);
	}
	const urls = [...staticUrls, ...listingUrls].map((path) => `<url><loc>${origin}${path}</loc></url>`).join("");
	return new Response(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls}</urlset>`, {
		headers: { "content-type": "application/xml; charset=UTF-8", "cache-control": "public, max-age=900" },
	});
}
