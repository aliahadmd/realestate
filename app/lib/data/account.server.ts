import type { AppBindings } from "../context.server";
import { getPublishedListing } from "./listings.server";

export async function getFavoriteListings(env: AppBindings, userId: string) {
	if (!env.DB) return [];
	const rows = await env.DB.prepare("SELECT listing_id FROM favorites WHERE user_id = ? ORDER BY created_at DESC").bind(userId).all<{ listing_id: string }>();
	const listings = [];
	for (const row of rows.results ?? []) {
		const listing = await env.DB.prepare("SELECT slug FROM listings WHERE id = ? AND status = 'published'").bind(row.listing_id).first<{ slug: string }>();
		if (listing) {
			const result = await getPublishedListing(env, listing.slug);
			if (result) listings.push(result);
		}
	}
	return listings;
}

export async function getConversations(env: AppBindings, userId: string) {
	if (!env.DB) return [];
	const result = await env.DB.prepare("SELECT c.id, c.listing_id, c.created_at, l.title, l.slug, (SELECT body FROM messages m WHERE m.conversation_id = c.id ORDER BY m.created_at DESC LIMIT 1) AS last_message, (SELECT created_at FROM messages m WHERE m.conversation_id = c.id ORDER BY m.created_at DESC LIMIT 1) AS last_message_at FROM conversations c JOIN listings l ON l.id = c.listing_id WHERE c.seeker_id = ? OR c.owner_id = ? ORDER BY COALESCE(last_message_at, c.created_at) DESC").bind(userId, userId).all<{ id: string; listing_id: string; created_at: number; title: string; slug: string; last_message: string | null; last_message_at: number | null }>();
	return result.results ?? [];
}

export async function getBookings(env: AppBindings, userId: string) {
	if (!env.DB) return [];
	const result = await env.DB.prepare("SELECT b.id, b.listing_id, b.requested_date, b.note, b.status, b.created_at, l.title, l.slug, l.location FROM booking_requests b JOIN listings l ON l.id = b.listing_id WHERE b.seeker_id = ? OR b.owner_id = ? ORDER BY b.created_at DESC").bind(userId, userId).all<{ id: string; listing_id: string; requested_date: string; note: string | null; status: string; created_at: number; title: string; slug: string; location: string | null }>();
	return result.results ?? [];
}

export async function getOwnerDashboard(env: AppBindings, ownerId: string) {
	if (!env.DB) return { listings: [], stats: { published: 0, pending: 0, bookings: 0, unread: 0 } };
	const listings = await env.DB.prepare("SELECT id, slug, title, status, price, location, category, transaction_mode, featured, created_at FROM listings WHERE owner_id = ? ORDER BY created_at DESC").bind(ownerId).all<{ id: string; slug: string; title: string; status: string; price: number; location: string | null; category: string; transaction_mode: string; featured: number; created_at: number }>();
	const stats = await env.DB.prepare("SELECT (SELECT COUNT(*) FROM listings WHERE owner_id = ? AND status = 'published') AS published, (SELECT COUNT(*) FROM listings WHERE owner_id = ? AND status = 'pending_review') AS pending, (SELECT COUNT(*) FROM booking_requests WHERE owner_id = ? AND status = 'requested') AS bookings, (SELECT COUNT(*) FROM messages m JOIN conversations c ON c.id = m.conversation_id WHERE c.owner_id = ? AND m.read_at IS NULL) AS unread").bind(ownerId, ownerId, ownerId, ownerId).first<{ published: number; pending: number; bookings: number; unread: number }>();
	const profile = await env.DB.prepare("SELECT name, email, owner_status FROM users WHERE id = ? LIMIT 1").bind(ownerId).first<{ name: string | null; email: string; owner_status: string }>();
	return { listings: listings.results ?? [], stats: stats ?? { published: 0, pending: 0, bookings: 0, unread: 0 }, profile: profile ?? { name: null, email: "", owner_status: "pending" } };
}

export async function getAdminDashboard(env: AppBindings) {
	if (!env.DB) return { reviews: [], banners: [], stats: { pendingListings: 0, pendingOwners: 0, openReports: 0, published: 0 } };
	const reviews = await env.DB.prepare("SELECT l.id, l.slug, l.title, l.status, l.category, l.location, l.created_at, u.name AS owner_name, u.email AS owner_email FROM listings l LEFT JOIN users u ON u.id = l.owner_id WHERE l.status IN ('pending_review', 'rejected') ORDER BY l.created_at DESC LIMIT 50").all<{ id: string; slug: string; title: string; status: string; category: string; location: string | null; created_at: number; owner_name: string | null; owner_email: string | null }>();
	const stats = await env.DB.prepare("SELECT (SELECT COUNT(*) FROM listings WHERE status = 'pending_review') AS pendingListings, (SELECT COUNT(*) FROM owner_verifications WHERE status = 'pending') AS pendingOwners, (SELECT COUNT(*) FROM reports WHERE status = 'open') AS openReports, (SELECT COUNT(*) FROM listings WHERE status = 'published') AS published").first<{ pendingListings: number; pendingOwners: number; openReports: number; published: number }>();
	const banners = await env.DB.prepare("SELECT id, title, status, starts_at, ends_at FROM marketing_banners ORDER BY created_at DESC LIMIT 20").all<{ id: string; title: string; status: string; starts_at: number | null; ends_at: number | null }>();
	return { reviews: reviews.results ?? [], banners: banners.results ?? [], stats: stats ?? { pendingListings: 0, pendingOwners: 0, openReports: 0, published: 0 } };
}
