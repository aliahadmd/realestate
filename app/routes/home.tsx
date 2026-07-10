import { useState } from "react";
import { Link, useLoaderData } from "react-router";
import type { Route } from "./+types/home";
import { Badge, ListingCard, PageContainer, SearchBar, SectionHeading } from "../components/real-estate";
import { Icon } from "../components/icons";
import { getBindings } from "../lib/context.server";
import { getHomeData } from "../lib/data/listings.server";

export function meta({}: Route.MetaArgs) {
	return [
		{ title: "northline/property — Find a place that fits" },
		{ name: "description", content: "A trusted marketplace for homes, rentals, shops, and offices." },
		{ property: "og:title", content: "northline/property — Find a place that fits" },
		{ property: "og:description", content: "A trusted marketplace for homes, rentals, shops, and offices." },
	];
}

export async function loader({ context }: Route.LoaderArgs) {
	return getHomeData(getBindings(context));
}

export default function Home({ loaderData }: Route.ComponentProps) {
	const [bannerOpen, setBannerOpen] = useState(true);
	return <>
		<PageContainer wide className="pt-7 md:pt-12">
			<section className="relative overflow-hidden rounded-md bg-neutral-950 px-6 py-12 text-white sm:px-10 md:py-20">
				<div className="absolute inset-y-0 right-0 hidden w-1/2 opacity-70 md:block" style={{ backgroundImage: "linear-gradient(90deg, #0a0a0a 0%, transparent 35%), url(https://images.unsplash.com/photo-1600607687920-4e2a09cf159d?auto=format&fit=crop&w=1200&q=85)", backgroundPosition: "center", backgroundSize: "cover" }} />
				<div className="relative max-w-xl"><Badge>Independent property search</Badge><h1 className="mt-5 max-w-lg text-4xl font-bold tracking-[-0.04em] sm:text-5xl md:text-6xl">Find the place that fits your life.</h1><p className="mt-5 max-w-md text-[15px] leading-relaxed text-neutral-300">Explore homes, rentals, shops, and offices with clear pricing, verified owners, and room to ask the right questions.</p><div className="mt-8"><SearchBar /></div><div className="mt-5 flex flex-wrap gap-x-4 gap-y-2 text-xs text-neutral-400"><span className="flex items-center gap-1.5"><Icon name="shield" size={14} /> Verified listings</span><span className="flex items-center gap-1.5"><Icon name="check" size={14} /> No hidden fees</span><span className="flex items-center gap-1.5"><Icon name="message" size={14} /> Direct conversations</span></div></div>
			</section>

			<section className="mt-14"><SectionHeading eyebrow="Browse by need" title="A better way to look around" description="Start broad, then narrow by the details that matter to you." /><div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{loaderData.categories.slice(1).map((category) => <Link key={category.value} to={`/search?category=${category.value}`} className="group border-t border-neutral-200 py-4 transition-colors hover:border-neutral-900 dark:border-neutral-800 dark:hover:border-neutral-100"><div className="flex items-center justify-between"><span className="text-[15px] font-medium">{category.label}</span><Icon name="arrow" size={16} /></div><p className="mt-2 text-sm text-neutral-400">{category.count} curated places</p></Link>)}</div></section>

			<section className="mt-20"><SectionHeading eyebrow="Selected homes" title="Worth a closer look" action={<Link to="/search" className="secondary-button">View all <Icon name="arrow" size={15} /></Link>} /><div className="mt-6 grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">{loaderData.featured.map((listing) => <ListingCard key={listing.id} listing={listing} />)}</div>{!loaderData.featured.length && <p className="mt-5 text-sm text-neutral-500">Inventory is being prepared. Check back soon.</p>}</section>

			<section className="mt-20 grid gap-10 border-y border-neutral-200 py-12 dark:border-neutral-800 md:grid-cols-[1fr_2fr] md:py-16"><div><p className="section-label">The northline standard</p><h2 className="mt-3 text-2xl font-bold tracking-tight">Useful detail, quietly presented.</h2></div><div className="grid gap-8 sm:grid-cols-3"><div><span className="text-neutral-400"><Icon name="shield" /></span><h3 className="mt-4 text-[15px] font-medium">Trust first</h3><p className="mt-2 text-sm leading-relaxed text-neutral-500 dark:text-neutral-400">Owner and listing verification sits behind every prominent claim.</p></div><div><span className="text-neutral-400"><Icon name="area" /></span><h3 className="mt-4 text-[15px] font-medium">The whole picture</h3><p className="mt-2 text-sm leading-relaxed text-neutral-500 dark:text-neutral-400">Fees, floor plans, policies, and living context are never buried.</p></div><div><span className="text-neutral-400"><Icon name="message" /></span><h3 className="mt-4 text-[15px] font-medium">Ask directly</h3><p className="mt-2 text-sm leading-relaxed text-neutral-500 dark:text-neutral-400">Message owners and request a viewing without a relay race.</p></div></div></section>
		</PageContainer>
		{bannerOpen && loaderData.banners[0] && <div className="fixed bottom-5 left-5 right-5 z-30 mx-auto max-w-md border border-neutral-200 bg-white p-5 shadow-lg dark:border-neutral-800 dark:bg-neutral-900"><div className="flex items-start justify-between gap-4"><div><Badge tone="amber">Featured collection</Badge><h2 className="mt-3 text-lg font-bold">{loaderData.banners[0].title}</h2><p className="mt-2 text-sm leading-relaxed text-neutral-500 dark:text-neutral-400">{loaderData.banners[0].body}</p><Link to={loaderData.banners[0].href ?? "/search"} onClick={() => setBannerOpen(false)} className="mt-4 inline-flex items-center gap-2 text-sm font-medium">Explore collection <Icon name="arrow" size={15} /></Link></div><button className="icon-button" aria-label="Dismiss banner" onClick={() => setBannerOpen(false)}><Icon name="close" size={16} /></button></div></div>}
	</>;
}
