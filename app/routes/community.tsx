import { Link } from "react-router";
import type { Route } from "./+types/community";
import { Badge, ListingCard, PageContainer, SectionHeading } from "../components/real-estate";
import { Icon } from "../components/icons";
import { getBindings } from "../lib/context.server";
import { getCommunity } from "../lib/data/community.server";

export async function loader({ params, context }: Route.LoaderArgs) {
	const data = await getCommunity(getBindings(context), params.slug ?? "");
	if (!data) throw new Response("Not found", { status: 404 });
	return data;
}

export function meta({ data }: Route.MetaArgs) {
	return [{ title: `${data?.community.name ?? "Community"} — northline/property` }];
}

export default function Community({ loaderData }: Route.ComponentProps) {
	return <PageContainer wide><Link to="/search" className="inline-flex items-center gap-2 text-sm text-neutral-500 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-neutral-100"><Icon name="arrow" size={15} className="rotate-180" /> Back to search</Link><div className="mt-10 grid gap-12 md:grid-cols-[1.1fr_.9fr] md:items-end"><div><Badge>Residential community</Badge><h1 className="mt-4 text-4xl font-bold tracking-tight">{loaderData.community.name}</h1><p className="mt-4 max-w-xl text-[15px] leading-relaxed text-neutral-600 dark:text-neutral-300">{loaderData.community.overview}</p></div><div className="surface overflow-hidden">{loaderData.listings[0] && <img src={loaderData.listings[0].image} alt="" className="aspect-[1.5] w-full object-cover" />}</div></div><section className="mt-20 grid gap-10 border-y border-neutral-200 py-12 dark:border-neutral-800 md:grid-cols-3"><div><p className="section-label">Living advantage</p><p className="mt-3 text-[15px] leading-relaxed">{loaderData.community.advantage}</p></div><div><p className="section-label">Community Q&A</p><p className="mt-3 text-[15px] leading-relaxed">{loaderData.questions.length ? `${loaderData.questions.length} questions from residents and property seekers.` : "No questions yet. Ask the first one from a listing."}</p></div><div><p className="section-label">House view rules</p><p className="mt-3 text-[15px] leading-relaxed">Viewings are guided, respectful, and arranged directly with the contact.</p></div></section>{loaderData.questions.length > 0 && <section className="mt-16"><SectionHeading eyebrow="Community Q&A" title="What people ask" /><div className="mt-5 divide-y divide-neutral-100 border-y border-neutral-200 dark:divide-neutral-800 dark:border-neutral-800">{loaderData.questions.map((question) => <div key={question.id} className="flex items-start justify-between gap-5 py-4"><p className="text-sm">{question.body}</p><span className="shrink-0 text-xs text-neutral-400">{question.answer_count} answers</span></div>)}</div></section>}<section className="mt-20"><SectionHeading eyebrow="Available here" title="Homes in this community" /><div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{loaderData.listings.map((listing) => <ListingCard key={listing.id} listing={listing} />)}</div></section></PageContainer>;
}
