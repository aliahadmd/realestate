import { useState } from "react";
import { Link, useNavigate } from "react-router";
import type { Route } from "./+types/owner";
import { Badge, PageContainer, SectionHeading } from "../components/real-estate";
import { Icon } from "../components/icons";
import { getBindings } from "../lib/context.server";
import { getOwnerDashboard } from "../lib/data/account.server";
import { requireOwner } from "../lib/permissions.server";

export function meta({}: Route.MetaArgs) { return [{ title: "Owner studio — northline/property" }]; }

export async function loader({ request, context }: Route.LoaderArgs) {
	const user = await requireOwner(request, getBindings(context));
	return getOwnerDashboard(getBindings(context), user.id);
}

export default function OwnerStudio({ loaderData }: Route.ComponentProps) {
	const [showForm, setShowForm] = useState(false);
	const [showVerification, setShowVerification] = useState(false);
	const [notice, setNotice] = useState("");
	const navigate = useNavigate();
	const stats = loaderData.stats;
	const profile = loaderData.profile ?? { owner_status: "pending", email: "" };
	const status = profile.owner_status;
	async function createDraft(event: React.FormEvent<HTMLFormElement>) {
		event.preventDefault();
		const data = Object.fromEntries(new FormData(event.currentTarget).entries());
		const response = await fetch("/api/listings", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...data, price: Number(data.price) }) });
		if (!response.ok) { setNotice("The draft could not be saved."); return; }
		setNotice("Draft saved ✓");
		setShowForm(false);
		navigate("/owner", { replace: true });
	}
	async function submitVerification(event: React.FormEvent<HTMLFormElement>) {
		event.preventDefault();
		const file = new FormData(event.currentTarget).get("file");
		if (!(file instanceof File)) { setNotice("Choose a document first."); return; }
		const documentBody = new FormData();
		documentBody.append("file", file);
		const upload = await fetch("/api/uploads/documents", { method: "POST", body: documentBody });
		if (!upload.ok) { setNotice("The document could not be uploaded."); return; }
		const data = await upload.json() as { key: string; sha256: string; mimeType: string; sizeBytes: number };
		const verification = await fetch("/api/owner/verification", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ evidenceKey: data.key, evidenceHash: data.sha256, mimeType: data.mimeType, sizeBytes: data.sizeBytes }) });
		setNotice(verification.ok ? "Verification submitted ✓" : "The verification request could not be saved.");
		if (verification.ok) setShowVerification(false);
	}

	return <PageContainer wide><div className="flex flex-col justify-between gap-5 border-b border-neutral-200 pb-8 dark:border-neutral-800 md:flex-row md:items-end"><div><p className="section-label">Owner studio</p><h1 className="mt-2 text-3xl font-bold tracking-tight">Make the right details easy to find.</h1><p className="mt-3 max-w-xl text-sm leading-relaxed text-neutral-500 dark:text-neutral-400">Manage listings, verification, conversations, and viewing requests from one calm workspace.</p></div><div className="flex gap-2"><Link to="/messages" className="secondary-button border border-neutral-200 dark:border-neutral-800"><Icon name="message" size={16} /> Inbox</Link><button className="primary-button" onClick={() => setShowForm(!showForm)}><Icon name="plus" size={16} /> New listing</button></div></div>
		<div className="mt-8 grid gap-4 sm:grid-cols-4"><Stat label="Published listings" value={String(stats.published)} detail={`${loaderData.listings.filter((listing) => listing.featured === 1).length} featured`} /><Stat label="In review" value={String(stats.pending)} detail="Awaiting moderation" tone="amber" /><Stat label="Viewing requests" value={String(stats.bookings)} detail="Need a reply" /><Stat label="Trust status" value={status === "verified" ? "Verified" : status === "rejected" ? "Action needed" : "Pending"} detail={profile.email} tone={status === "verified" ? "green" : "amber"} /></div>
		{showForm && <form className="mt-10 border-y border-neutral-200 py-8 dark:border-neutral-800" onSubmit={createDraft}><div className="flex items-start justify-between gap-4"><div><p className="section-label">Draft a new place</p><h2 className="mt-2 text-xl font-bold">Start with the essentials</h2></div><Badge tone="amber">Draft</Badge></div><div className="mt-6 grid gap-5 md:grid-cols-2"><label className="block text-xs font-medium text-neutral-500">Listing title<input name="title" className="input mt-1" required placeholder="e.g. Garden-facing two bedroom" /></label><label className="block text-xs font-medium text-neutral-500">Property category<select name="category" className="input mt-1" defaultValue="new_home"><option value="new_home">New home</option><option value="second_hand">Second-hand</option><option value="rental">Rental</option><option value="commercial">Shop & office</option></select></label><label className="block text-xs font-medium text-neutral-500">Transaction<select name="transactionMode" className="input mt-1" defaultValue="sale"><option value="sale">For sale</option><option value="lease">For rent / lease</option></select></label><label className="block text-xs font-medium text-neutral-500">City or neighborhood<input name="location" className="input mt-1" required placeholder="e.g. Kensington, London" /></label><label className="block text-xs font-medium text-neutral-500">Price<input name="price" className="input mt-1" required type="number" min="1" placeholder="Monthly rent or sale price" /></label><label className="block text-xs font-medium text-neutral-500 md:col-span-2">Short description<textarea name="description" className="input mt-1 min-h-28" placeholder="What should a seeker know first?" /></label></div><div className="mt-6 flex items-center justify-between gap-4"><p className="text-xs text-neutral-400">Your listing will go to review before it can be published.</p><button className="primary-button" type="submit">Save draft</button></div></form>}
		{notice && <p className="mt-5 text-sm text-emerald-600 dark:text-emerald-400">{notice}</p>}
		<section className="mt-14"><SectionHeading eyebrow="Your inventory" title="Listings" action={<button className="secondary-button" onClick={() => setShowForm(true)}>Add another <Icon name="plus" size={15} /></button>} /><div className="mt-6 overflow-x-auto border-y border-neutral-200 dark:border-neutral-800"><table className="w-full min-w-[640px] text-left text-sm"><thead className="border-b border-neutral-200 text-xs text-neutral-400 dark:border-neutral-800"><tr><th className="py-3 pr-4 font-medium">Listing</th><th className="py-3 pr-4 font-medium">Location</th><th className="py-3 pr-4 font-medium">Price</th><th className="py-3 pr-4 font-medium">Status</th><th className="py-3 font-medium">Action</th></tr></thead><tbody className="divide-y divide-neutral-100 dark:divide-neutral-800">{loaderData.listings.map((listing) => <tr key={listing.id}><td className="py-4 pr-4"><Link to={`/listing/${listing.slug}`} className="font-medium hover:text-neutral-500">{listing.title}</Link><p className="mt-1 text-xs text-neutral-400">{listing.category} · {listing.transaction_mode}</p></td><td className="py-4 pr-4 text-neutral-500">{listing.location}</td><td className="py-4 pr-4">{new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP", maximumFractionDigits: 0 }).format(listing.price)}</td><td className="py-4 pr-4"><Badge tone={listing.status === "published" ? "green" : listing.status === "rejected" ? "rose" : "amber"}>{listing.status.replace("_", " ")}</Badge></td><td className="py-4">{listing.status === "draft" && <button className="secondary-button px-2 py-1" onClick={() => { void fetch(`/api/listings/${listing.id}/submit`, { method: "POST" }).then((response) => setNotice(response.ok ? "Submitted for review ✓" : "Verification is required before submission.")); }}>Submit</button>}</td></tr>)}</tbody></table>{!loaderData.listings.length && <p className="p-8 text-sm text-neutral-500">No listings yet. Start with a draft.</p>}</div></section>
		<section className="mt-20 grid gap-8 border-y border-neutral-200 py-10 dark:border-neutral-800 md:grid-cols-3"><div><p className="section-label">Verification</p><h2 className="mt-2 text-lg font-bold">{status === "verified" ? "Your account is verified." : "Complete owner verification."}</h2><p className="mt-2 text-sm leading-relaxed text-neutral-500 dark:text-neutral-400">Verified contacts earn more useful conversations and a visible trust badge.</p><button className="secondary-button mt-4 px-0" onClick={() => setShowVerification(!showVerification)}>Review evidence <Icon name="arrow" size={15} /></button>{showVerification && <form className="mt-5 space-y-3" onSubmit={submitVerification}><label className="block text-xs font-medium text-neutral-500">Identity or ownership document<input className="input mt-1" name="file" type="file" accept="application/pdf,image/jpeg,image/png" required /></label><p className="text-xs text-neutral-400">PDF, JPG, or PNG up to 10 MB. Stored privately for admin review.</p><button className="primary-button" type="submit">Submit verification</button></form>}</div><div><p className="section-label">Inbox</p><h2 className="mt-2 text-lg font-bold">{stats.unread} unread replies.</h2><p className="mt-2 text-sm leading-relaxed text-neutral-500 dark:text-neutral-400">Keep viewing requests moving with clear answers and suggested times.</p><Link to="/messages" className="secondary-button mt-4 px-0">Open messages <Icon name="arrow" size={15} /></Link></div><div><p className="section-label">Trust tips</p><h2 className="mt-2 text-lg font-bold">Be specific, be honest.</h2><p className="mt-2 text-sm leading-relaxed text-neutral-500 dark:text-neutral-400">Transparent fees and accurate plans are the fastest way to build confidence.</p></div></section>
	</PageContainer>;
}

function Stat({ label, value, detail, tone = "neutral" }: { label: string; value: string; detail: string; tone?: "neutral" | "green" | "amber" }) {
	return <div className="border-t border-neutral-200 pt-4 dark:border-neutral-800"><p className="section-label">{label}</p><p className={`mt-2 text-2xl font-bold tracking-tight ${tone === "green" ? "text-emerald-600 dark:text-emerald-400" : tone === "amber" ? "text-amber-600 dark:text-amber-400" : ""}`}>{value}</p><p className="mt-1 truncate text-xs text-neutral-400">{detail}</p></div>;
}
