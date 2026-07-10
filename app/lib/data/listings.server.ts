import type { AppBindings } from "../context.server";
import type { Listing, MediaItem } from "../listing-types";

export type ListingSearchParams = {
	q?: string;
	category?: string;
	transactionMode?: string;
	location?: string;
	minPrice?: number;
	maxPrice?: number;
	bedrooms?: number;
	minArea?: number;
	tags?: string[];
	cursor?: string;
	limit?: number;
	featuredOnly?: boolean;
};

type ListingRow = {
	id: string;
	owner_id: string;
	community_id: string | null;
	slug: string;
	title: string;
	category: string;
	transaction_mode: string;
	status: string;
	price: number;
	area: number | null;
	bedrooms: number | null;
	bathrooms: number | null;
	location: string | null;
	address: string | null;
	description: string | null;
	tags_json: string | null;
	features_json: string | null;
	lat: string | null;
	lng: string | null;
	created_at: number;
	featured: number;
	price_label: string | null;
	deposit_label: string | null;
	floor: string | null;
	year_built: number | null;
	owner_name: string | null;
	owner_initials: string | null;
	owner_agency: string | null;
	owner_verified: number;
	community_name: string | null;
	community_slug: string | null;
	community_overview: string | null;
	community_advantage: string | null;
	house_rules: string | null;
	living_advantage: string | null;
	lease_protection: string | null;
};

type MediaRow = { listing_id: string; kind: string; external_url: string | null; storage_key: string | null; label: string | null; sort_order: number };

const categoryLabels: Record<string, string> = { new_home: "New home", second_hand: "Second-hand", rental: "Rental", commercial: "Shop & office" };

function parseJson<T>(value: string | null, fallback: T): T {
	if (!value) return fallback;
	try { return JSON.parse(value) as T; } catch { return fallback; }
}

function formatPrice(value: number, mode: string) {
	return new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP", maximumFractionDigits: 0 }).format(value) + (mode === "lease" ? " / month" : "");
}

function encodeCursor(row: Pick<ListingRow, "created_at" | "id">) {
	return btoa(JSON.stringify({ createdAt: row.created_at, id: row.id })).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
}

function decodeCursor(value: string | undefined) {
	if (!value) return null;
	try { const normalized = value.replaceAll("-", "+").replaceAll("_", "/"); return JSON.parse(atob(normalized.padEnd(Math.ceil(normalized.length / 4) * 4, "="))) as { createdAt: number; id: string }; } catch { return null; }
}

async function attachMedia(env: AppBindings, rows: ListingRow[]) {
	if (!env.DB || !rows.length) return new Map<string, MediaRow[]>();
	const ids = rows.map((row) => row.id);
	const placeholders = ids.map(() => "?").join(",");
	const result = await env.DB.prepare(`SELECT listing_id, kind, external_url, storage_key, label, sort_order FROM listing_media WHERE listing_id IN (${placeholders}) AND visibility = 'public' AND status IN ('ready', 'published') ORDER BY sort_order ASC`).bind(...ids).all<MediaRow>();
	const grouped = new Map<string, MediaRow[]>();
	for (const row of result.results ?? []) grouped.set(row.listing_id, [...(grouped.get(row.listing_id) ?? []), row]);
	return grouped;
}

function mapListing(row: ListingRow, media: MediaRow[] = []): Listing {
	const images = media.filter((item) => item.kind === "image").map((item) => item.external_url ?? (item.storage_key ? `/media/${item.storage_key}` : "")).filter(Boolean);
	const mediaItems: MediaItem[] = media.map((item) => ({ kind: item.kind as MediaItem["kind"], url: item.external_url ?? (item.storage_key ? `/media/${item.storage_key}` : ""), label: item.label ?? item.kind }));
	const tags = parseJson<string[]>(row.tags_json, []);
	const features = parseJson<string[]>(row.features_json, []);
	return {
		id: row.id,
		slug: row.slug,
		title: row.title,
		category: row.category as Listing["category"],
		categoryLabel: categoryLabels[row.category] ?? row.category,
		transactionMode: row.transaction_mode as Listing["transactionMode"],
		location: row.location ?? "Location to be confirmed",
		address: row.address ?? "Address shared after a viewing request",
		price: row.price,
		priceLabel: row.price_label ?? formatPrice(row.price, row.transaction_mode),
		depositLabel: row.deposit_label ?? undefined,
		area: row.area ?? 0,
		bedrooms: row.bedrooms ?? 0,
		bathrooms: row.bathrooms ?? 0,
		floor: row.floor ?? "Position to be confirmed",
		yearBuilt: row.year_built ?? new Date().getFullYear(),
		image: images[0] ?? `https://placehold.co/1200x900/e5e5e5/525252?text=${encodeURIComponent(row.title)}`,
		images: images.length ? images : [`https://placehold.co/1200x900/e5e5e5/525252?text=${encodeURIComponent(row.title)}`],
		tags,
		features,
		description: row.description ?? "A considered property with clear details and a direct route to the property contact.",
		owner: { name: row.owner_name ?? "Property contact", initials: row.owner_initials ?? "PC", agency: row.owner_agency ?? "Independent owner", verified: row.owner_verified === 1 },
		community: { name: row.community_name ?? "Community details", slug: row.community_slug ?? row.slug, overview: row.community_overview ?? "Community overview will be added after review.", advantage: row.community_advantage ?? "Ask the property contact about the neighborhood." },
		media: mediaItems,
		lat: Number(row.lat ?? 0),
		lng: Number(row.lng ?? 0),
		featured: row.featured === 1,
	};
}

export async function searchPublishedListings(env: AppBindings, params: ListingSearchParams) {
	if (!env.DB) return { listings: [] as Listing[], nextCursor: null, unavailable: true };
	const where = ["l.status = 'published'"];
	const bindings: unknown[] = [];
	let join = "";
	if (params.q?.trim()) {
		const query = params.q.trim().split(/\s+/).map((token) => `"${token.replaceAll('"', "")}*"`).join(" AND ");
		join = "JOIN listing_search s ON s.listing_id = l.id";
		where.push("listing_search MATCH ?");
		bindings.push(query);
	}
	if (params.category && params.category !== "all") { where.push("l.category = ?"); bindings.push(params.category); }
	if (params.transactionMode && params.transactionMode !== "all") { where.push("l.transaction_mode = ?"); bindings.push(params.transactionMode); }
	if (params.location) { where.push("LOWER(l.location) LIKE ?"); bindings.push(`%${params.location.toLowerCase()}%`); }
	if (params.minPrice) { where.push("l.price >= ?"); bindings.push(params.minPrice); }
	if (params.maxPrice) { where.push("l.price <= ?"); bindings.push(params.maxPrice); }
	if (params.bedrooms) { where.push("l.bedrooms >= ?"); bindings.push(params.bedrooms); }
	if (params.minArea) { where.push("l.area >= ?"); bindings.push(params.minArea); }
	if (params.featuredOnly) where.push("l.featured = 1");
	for (const tag of params.tags ?? []) { where.push("l.tags_json LIKE ?"); bindings.push(`%${tag}%`); }
	const cursor = decodeCursor(params.cursor);
	if (cursor) { where.push("(l.created_at < ? OR (l.created_at = ? AND l.id < ?))"); bindings.push(cursor.createdAt, cursor.createdAt, cursor.id); }
	const limit = Math.min(Math.max(params.limit ?? 24, 1), 50);
	bindings.push(limit + 1);
	const result = await env.DB.prepare(`SELECT l.* FROM listings l ${join} WHERE ${where.join(" AND ")} ORDER BY l.featured DESC, l.created_at DESC, l.id DESC LIMIT ?`).bind(...bindings).all<ListingRow>();
	const rows = result.results ?? [];
	const hasNext = rows.length > limit;
	const page = rows.slice(0, limit);
	const media = await attachMedia(env, page);
	return { listings: page.map((row) => mapListing(row, media.get(row.id))), nextCursor: hasNext ? encodeCursor(page[page.length - 1]) : null, unavailable: false };
}

export async function getPublishedListing(env: AppBindings, slug: string) {
	if (!env.DB) return null;
	const row = await env.DB.prepare("SELECT l.* FROM listings l WHERE l.slug = ? AND l.status = 'published' LIMIT 1").bind(slug).first<ListingRow>();
	if (!row) return null;
	const media = await attachMedia(env, [row]);
	return mapListing(row, media.get(row.id));
}

export async function getHomeData(env: AppBindings) {
	const result = await searchPublishedListings(env, { limit: 6 });
	if (!env.DB) return { featured: [], categories: [], banners: [], unavailable: true };
	const featured = await searchPublishedListings(env, { limit: 6, featuredOnly: true });
	const banners = await env.DB.prepare("SELECT id, title, body, href, image_url, dismiss_key FROM marketing_banners WHERE status = 'published' AND (starts_at IS NULL OR starts_at <= ?) AND (ends_at IS NULL OR ends_at >= ?) ORDER BY created_at DESC").bind(Date.now(), Date.now()).all<{ id: string; title: string; body: string | null; href: string | null; image_url: string | null; dismiss_key: string | null }>();
	const categories = await env.DB.prepare("SELECT category, COUNT(*) AS count FROM listings WHERE status = 'published' GROUP BY category").all<{ category: string; count: number }>();
	return {
		featured: featured.listings.length ? featured.listings : result.listings,
		categories: [
			{ value: "all", label: "All places", count: result.listings.length },
			...(categories.results ?? []).map((category) => ({ value: category.category, label: categoryLabels[category.category] ?? category.category, count: category.count })),
		],
		banners: banners.results ?? [],
		unavailable: false,
	};
}

export async function listSimilarListings(env: AppBindings, listing: Listing) {
	const result = await searchPublishedListings(env, { category: listing.category, transactionMode: listing.transactionMode, limit: 4 });
	return result.listings.filter((item) => item.id !== listing.id).slice(0, 3);
}
