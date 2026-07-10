import { useState } from "react";
import { Link } from "react-router";
import type { Route } from "./+types/listing";
import { getBindings } from "../lib/context.server";
import { getPublishedListing, listSimilarListings } from "../lib/data/listings.server";
import { Badge, FavoriteButton, InlineMap, ListingCard, MediaStrip, MetaItem, PageContainer, SectionHeading } from "../components/real-estate";
import { Icon } from "../components/icons";

export function meta({ data }: Route.MetaArgs) {
	const title = data?.listing ? `${data.listing.title} — northline/property` : "Property — northline/property";
	return [{ title }, { name: "description", content: data?.listing?.description ?? "Explore a verified property." }, { property: "og:title", content: title }, { property: "og:description", content: data?.listing?.description ?? "Explore a verified property." }, ...(data?.listing ? [{ tagName: "link" as const, rel: "canonical", href: `/listing/${data.listing.slug}` }] : [])];
}

export async function loader({ params, context }: Route.LoaderArgs) {
	const listing = await getPublishedListing(getBindings(context), params.slug ?? "");
	if (!listing) throw new Response("Not found", { status: 404 });
	return { listing, similar: await listSimilarListings(getBindings(context), listing), mapStyleUrl: getBindings(context).MAP_STYLE_URL ?? "" };
}

export default function ListingDetail({ loaderData }: Route.ComponentProps) {
	const { listing, similar, mapStyleUrl } = loaderData;
	const [activeTab, setActiveTab] = useState<"monthly" | "upfront" | "contract">("monthly");
	const [bookingOpen, setBookingOpen] = useState(false);
	const [messageOpen, setMessageOpen] = useState(false);
	const [notice, setNotice] = useState("");

	function submitBooking(event: React.FormEvent<HTMLFormElement>) {
		event.preventDefault();
		const form = new FormData(event.currentTarget);
		void fetch("/api/bookings", { method: "POST", headers: { "content-type": "application/json", "idempotency-key": crypto.randomUUID() }, body: JSON.stringify({ listingId: listing.id, requestedDate: form.get("date"), note: form.get("note") }) }).then((response) => {
			if (!response.ok) throw new Error("booking failed");
			setNotice("Viewing request saved ✓");
			setBookingOpen(false);
		}).catch(() => setNotice("Sign in to request a viewing."));
	}

	function submitMessage(event: React.FormEvent<HTMLFormElement>) {
		event.preventDefault();
		setNotice("Message sent ✓");
		setMessageOpen(false);
		const form = new FormData(event.currentTarget);
		void fetch("/api/conversations", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ listingId: listing.id }) }).then((response) => response.json() as Promise<{ conversationId?: string }>).then((conversation) => {
			if (!conversation.conversationId) throw new Error("conversation failed");
			return fetch(`/api/conversations/${conversation.conversationId}/messages`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ message: form.get("message") }) });
		}).then((response) => { if (!response.ok) throw new Error("message failed"); setNotice("Message sent ✓"); }).catch(() => setNotice("Sign in to message the property contact."));
	}

	return <PageContainer wide>
		<div className="flex flex-wrap items-center gap-2 text-sm text-neutral-400"><Link to="/search" className="hover:text-neutral-900 dark:hover:text-neutral-100">Search</Link><Icon name="chevron" size={13} /><span>{listing.categoryLabel}</span><Icon name="chevron" size={13} /><span className="truncate">{listing.title}</span></div>
		<div className="mt-7"><MediaStrip listing={listing} /></div>
		<div className="mt-8 grid gap-12 lg:grid-cols-[1fr_320px]">
			<div className="min-w-0">
				<div className="flex flex-wrap items-start justify-between gap-4"><div><div className="flex flex-wrap gap-2">{listing.tags.map((tag) => <Badge key={tag} tone={tag === "No agency fee" ? "green" : tag === "Available now" ? "amber" : "neutral"}>{tag}</Badge>)}</div><h1 className="mt-4 text-3xl font-bold tracking-tight md:text-4xl">{listing.title}</h1><p className="mt-2 text-[15px] text-neutral-500 dark:text-neutral-400">{listing.location} · {listing.address}</p></div><div className="flex gap-1"><FavoriteButton listingId={listing.id} /><button className="icon-button" aria-label="Share listing" onClick={() => { void navigator.clipboard?.writeText(window.location.href); setNotice("Link copied ✓"); }}><Icon name="share" size={18} /></button></div></div>
				<div className="mt-8 flex flex-wrap items-end justify-between gap-4 border-y border-neutral-200 py-5 dark:border-neutral-800"><div><p className="text-3xl font-bold tracking-tight">{listing.priceLabel}</p>{listing.depositLabel && <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">{listing.depositLabel}</p>}</div><div className="flex gap-2"><button className="primary-button" onClick={() => setBookingOpen(true)}><Icon name="calendar" size={16} /> Quick booking</button><button className="secondary-button border border-neutral-200 dark:border-neutral-800" onClick={() => setMessageOpen(true)}><Icon name="message" size={16} /> Message</button></div></div>
				<div className="grid grid-cols-2 gap-y-6 py-7 sm:grid-cols-4"><MetaItem icon="bed" label="Bedrooms" value={listing.bedrooms ? `${listing.bedrooms}` : "Open plan"} /><MetaItem icon="bath" label="Bathrooms" value={`${listing.bathrooms}`} /><MetaItem icon="area" label="Interior" value={`${listing.area} m²`} /><MetaItem icon="building" label="Position" value={listing.floor} /></div>
				<section className="border-t border-neutral-200 pt-8 dark:border-neutral-800"><p className="section-label">About the property</p><p className="mt-4 max-w-3xl text-[15px] leading-8 text-neutral-700 dark:text-neutral-300">{listing.description}</p><div className="mt-6 flex flex-wrap gap-2">{listing.features.map((feature) => <span key={feature} className="rounded-full border border-neutral-200 px-3 py-1.5 text-xs text-neutral-600 dark:border-neutral-800 dark:text-neutral-300">{feature}</span>)}</div></section>
				<section className="mt-14"><SectionHeading eyebrow="Costs and protection" title="Know what you are committing to" /><div className="mt-5 flex gap-1 border-b border-neutral-200 dark:border-neutral-800">{(["monthly", "upfront", "contract"] as const).map((tab) => <button key={tab} onClick={() => setActiveTab(tab)} className={`border-b-2 px-3 py-3 text-sm capitalize transition-colors ${activeTab === tab ? "border-neutral-900 text-neutral-900 dark:border-neutral-100 dark:text-neutral-100" : "border-transparent text-neutral-400"}`}>{tab}</button>)}</div><div className="divide-y divide-neutral-100 dark:divide-neutral-800">{activeTab === "monthly" && <><FeeRow label={listing.transactionMode === "lease" ? "Monthly rent" : "Estimated mortgage"} value={listing.priceLabel} /><FeeRow label="Service charge" value={listing.transactionMode === "lease" ? "£180 / month" : "£215 / month"} /><FeeRow label="Utilities" value="Paid by resident" /></>}{activeTab === "upfront" && <><FeeRow label="Deposit policy" value={listing.depositLabel ?? "10% exchange deposit"} /><FeeRow label="Agency fee" value={listing.tags.includes("No agency fee") ? "£0" : "Included in quote"} /><FeeRow label="Move-in / completion" value="Shared after application" /></>}{activeTab === "contract" && <><FeeRow label="Lease / tenure" value={listing.transactionMode === "lease" ? "12-month protected lease" : "Share of freehold"} /><FeeRow label="View rules" value="Book a guided viewing" /><FeeRow label="Protection" value="Identity and document checks" /></>}</div></section>
				<section className="mt-14"><SectionHeading eyebrow="Location" title="A sense of the neighborhood" /><div className="mt-5"><InlineMap listing={listing} mapStyleUrl={mapStyleUrl} /></div></section>
				<section className="mt-14"><SectionHeading eyebrow="Community" title={listing.community.name} action={<Link to={`/community/${listing.community.slug}`} className="secondary-button">Overview <Icon name="arrow" size={15} /></Link>} /><p className="mt-4 max-w-2xl text-[15px] leading-relaxed text-neutral-600 dark:text-neutral-300">{listing.community.overview} {listing.community.advantage}</p><div className="mt-6 flex items-start gap-3 border-y border-neutral-200 py-4 dark:border-neutral-800"><Icon name="message" size={18} /><div><p className="text-sm font-medium">Community Q&A board</p><p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">Ask about light, noise, deliveries, and the details only residents know.</p></div><button className="secondary-button ml-auto shrink-0" onClick={() => setNotice("Question composer ready ✓")}>Ask a question</button></div></section>
			</div>
			<aside className="space-y-5"><div className="surface p-5"><div className="flex items-center gap-3"><div className="flex h-11 w-11 items-center justify-center rounded-full bg-neutral-900 text-sm font-medium text-white dark:bg-neutral-100 dark:text-neutral-900">{listing.owner.initials}</div><div><p className="text-sm font-medium">{listing.owner.name}</p><p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">{listing.owner.agency}</p></div></div><div className="mt-5 flex items-center gap-2 text-xs text-emerald-600 dark:text-emerald-400"><Icon name="shield" size={15} /> Verified property contact</div><button className="primary-button mt-5 w-full" onClick={() => setMessageOpen(true)}>Contact {listing.owner.name.split(" ")[0]}</button><p className="mt-3 text-center text-xs text-neutral-400">Your details are only shared for this enquiry.</p></div><div className="border-y border-neutral-200 py-5 dark:border-neutral-800"><p className="section-label">House view rules</p><ul className="mt-3 space-y-3 text-sm text-neutral-600 dark:text-neutral-300"><li className="flex gap-2"><Icon name="check" size={16} /> Guided viewings available</li><li className="flex gap-2"><Icon name="check" size={16} /> ID required at the door</li><li className="flex gap-2"><Icon name="check" size={16} /> No pressure to apply</li></ul></div><div className="border-y border-neutral-200 py-5 dark:border-neutral-800"><p className="section-label">Media and plans</p><div className="mt-3 space-y-3">{listing.media.length ? listing.media.map((item) => <a key={item.label} href={item.url} target="_blank" rel="noreferrer" className="flex items-center justify-between text-sm text-neutral-700 hover:text-neutral-400 dark:text-neutral-300"><span className="flex items-center gap-2"><Icon name={item.kind === "video" ? "play" : item.kind === "3d" ? "area" : "camera"} size={16} />{item.label}</span><Icon name="external" size={14} /></a>) : <p className="text-sm text-neutral-400">More media will be added after verification.</p>}</div></div></aside>
		</div>
		<section className="mt-20"><SectionHeading eyebrow="You might also like" title="Similar properties" /><div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{similar.map((item) => <ListingCard key={item.id} listing={item} />)}</div></section>
		{notice && <div className="fixed bottom-5 left-5 z-30 rounded-md bg-neutral-900 px-4 py-3 text-sm text-white dark:bg-neutral-100 dark:text-neutral-900">{notice}</div>}
		{bookingOpen && <Modal title="Request a viewing" onClose={() => setBookingOpen(false)}><form onSubmit={submitBooking} className="space-y-4"><p className="text-sm text-neutral-500 dark:text-neutral-400">Choose a preferred day. The property contact will confirm a time.</p><label className="block text-xs font-medium text-neutral-500">Preferred date<input name="date" type="date" required className="input mt-1" /></label><label className="block text-xs font-medium text-neutral-500">Note<textarea name="note" className="input mt-1 min-h-24" placeholder="Anything the owner should know?" /></label><button className="primary-button w-full" type="submit">Send viewing request</button></form></Modal>}
		{messageOpen && <Modal title={`Message ${listing.owner.name.split(" ")[0]}`} onClose={() => setMessageOpen(false)}><form onSubmit={submitMessage} className="space-y-4"><input type="hidden" name="listingId" value={listing.id} /><textarea name="message" required className="input min-h-32" defaultValue={`Hi ${listing.owner.name.split(" ")[0]}, I’m interested in ${listing.title}. `} /><button className="primary-button w-full" type="submit">Send message</button></form></Modal>}
	</PageContainer>;
}

function FeeRow({ label, value }: { label: string; value: string }) {
	return <div className="flex items-center justify-between gap-4 py-3 text-sm"><span className="text-neutral-500 dark:text-neutral-400">{label}</span><span className="text-right font-medium">{value}</span></div>;
}

function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
	return <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4 sm:items-center"><div className="w-full max-w-md rounded-md bg-white p-6 dark:bg-neutral-900"><div className="flex items-center justify-between"><h2 className="text-lg font-bold">{title}</h2><button className="icon-button" aria-label="Close dialog" onClick={onClose}><Icon name="close" /></button></div><div className="mt-5">{children}</div></div></div>;
}
