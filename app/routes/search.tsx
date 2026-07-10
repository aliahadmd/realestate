import { useState } from "react";
import { Form, Link } from "react-router";
import type { Route } from "./+types/search";
import { getBindings } from "../lib/context.server";
import { searchPublishedListings } from "../lib/data/listings.server";
import { Badge, ListingCard, PageContainer, SectionHeading } from "../components/real-estate";
import { Icon } from "../components/icons";

export function meta({}: Route.MetaArgs) {
	return [{ title: "Search properties — northline/property" }, { name: "description", content: "Search verified homes, rentals, shops, and offices." }];
}

export async function loader({ request, context }: Route.LoaderArgs) {
	const url = new URL(request.url);
	const positive = (key: string) => { const value = Number(url.searchParams.get(key)); return Number.isFinite(value) && value > 0 ? value : undefined; };
	const result = await searchPublishedListings(getBindings(context), {
		q: url.searchParams.get("q") ?? undefined,
		category: url.searchParams.get("category") ?? undefined,
		transactionMode: url.searchParams.get("mode") ?? undefined,
		minPrice: positive("minPrice"),
		maxPrice: positive("maxPrice"),
		bedrooms: positive("bedrooms"),
		minArea: positive("minArea"),
		cursor: url.searchParams.get("cursor") ?? undefined,
	});
	return { ...result, query: Object.fromEntries(url.searchParams.entries()) };
}

export default function Search({ loaderData }: Route.ComponentProps) {
	const [view, setView] = useState<"grid" | "list">("grid");
	const query = loaderData.query.q ?? "";
	return <PageContainer wide>
		<div className="flex flex-col justify-between gap-5 border-b border-neutral-200 pb-8 dark:border-neutral-800 md:flex-row md:items-end"><div><p className="section-label">Property search</p><h1 className="mt-2 text-3xl font-bold tracking-tight">{query ? `Places matching “${query}”` : "All places"}</h1><p className="mt-2 text-sm text-neutral-500 dark:text-neutral-400">{loaderData.listings.length} homes and commercial spaces available to explore.</p></div><div className="flex items-center gap-1 border border-neutral-200 rounded-md p-1 dark:border-neutral-800"><button className={`icon-button ${view === "grid" ? "bg-neutral-100 text-neutral-900 dark:bg-neutral-800 dark:text-neutral-100" : ""}`} aria-label="Grid view" onClick={() => setView("grid")}><Icon name="grid" size={16} /></button><button className={`icon-button ${view === "list" ? "bg-neutral-100 text-neutral-900 dark:bg-neutral-800 dark:text-neutral-100" : ""}`} aria-label="List view" onClick={() => setView("list")}><Icon name="list" size={16} /></button></div></div>
		<div className="mt-8 grid gap-10 lg:grid-cols-[220px_1fr]">
			<aside><Form method="get" className="sticky top-20 space-y-6"><div><label className="mb-1 block text-xs font-medium text-neutral-500 dark:text-neutral-400">Search</label><div className="relative"><Icon name="search" size={16} /><input className="input pl-9" name="q" defaultValue={query} placeholder="City or neighborhood" /></div></div><div><label className="mb-1 block text-xs font-medium text-neutral-500 dark:text-neutral-400">Property type</label><select className="input" name="category" defaultValue={loaderData.query.category ?? "all"}><option value="all">All places</option><option value="new_home">New homes</option><option value="second_hand">Second-hand</option><option value="rental">Rental</option><option value="commercial">Shop & office</option></select></div><div><label className="mb-1 block text-xs font-medium text-neutral-500 dark:text-neutral-400">Transaction</label><select className="input" name="mode" defaultValue={loaderData.query.mode ?? "all"}><option value="all">Buy or rent</option><option value="sale">For sale</option><option value="lease">For rent / lease</option></select></div><div className="grid grid-cols-2 gap-2"><div><label className="mb-1 block text-xs font-medium text-neutral-500 dark:text-neutral-400">Min price</label><input className="input" name="minPrice" type="number" defaultValue={loaderData.query.minPrice} placeholder="Any" /></div><div><label className="mb-1 block text-xs font-medium text-neutral-500 dark:text-neutral-400">Max price</label><input className="input" name="maxPrice" type="number" defaultValue={loaderData.query.maxPrice} placeholder="Any" /></div></div><button className="primary-button w-full" type="submit">Update search</button></Form></aside>
			<section className="min-w-0">{loaderData.listings.length ? <><div className={view === "grid" ? "grid gap-x-6 gap-y-10 sm:grid-cols-2" : "space-y-7"}>{loaderData.listings.map((listing) => <ListingCard key={listing.id} listing={listing} compact={view === "list"} />)}</div>{loaderData.nextCursor && <div className="mt-10 text-center"><Link className="secondary-button" to={{ pathname: "/search", search: new URLSearchParams({ ...loaderData.query, cursor: loaderData.nextCursor }).toString() }}>Load more <Icon name="arrow" size={15} /></Link></div>}</> : <div className="py-10"><Badge tone="amber">No matches</Badge><h2 className="mt-4 text-xl font-bold">Try a wider search</h2><p className="mt-2 text-sm text-neutral-500">Remove a filter or search by a nearby neighborhood.</p><Link to="/search" className="primary-button mt-5">Clear filters</Link></div>}</section>
		</div>
	</PageContainer>;
}
