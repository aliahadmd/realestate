import type { AppBindings } from "../context.server";
import { getPublishedListing } from "./listings.server";

export async function getCommunity(env: AppBindings, slug: string) {
	if (!env.DB) return null;
	const community = await env.DB.prepare("SELECT id, slug, name, overview, advantage, address FROM communities WHERE slug = ? LIMIT 1").bind(slug).first<{ id: string; slug: string; name: string; overview: string | null; advantage: string | null; address: string | null }>();
	if (!community) return null;
	const listingRows = await env.DB.prepare("SELECT slug FROM listings WHERE community_id = ? AND status = 'published' ORDER BY featured DESC, created_at DESC LIMIT 6").bind(community.id).all<{ slug: string }>();
	const filtered = (await Promise.all((listingRows.results ?? []).map((row) => getPublishedListing(env, row.slug)))).filter((listing): listing is NonNullable<typeof listing> => Boolean(listing)).slice(0, 3);
	const questions = await env.DB.prepare("SELECT q.id, q.body, q.created_at, (SELECT COUNT(*) FROM community_answers a WHERE a.question_id = q.id) AS answer_count FROM community_questions q WHERE q.community_id = ? ORDER BY q.created_at DESC LIMIT 10").bind(community.id).all<{ id: string; body: string; created_at: number; answer_count: number }>();
	return {
		community: {
			id: community.id,
			slug: community.slug,
			name: community.name,
			overview: community.overview ?? "A considered residential community with useful shared details.",
			advantage: community.advantage ?? "Ask the property contact about the neighborhood.",
			address: community.address ?? "Location shared after a viewing request",
		},
		listings: filtered,
		questions: questions.results ?? [],
	};
}
