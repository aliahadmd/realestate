import { Link } from "react-router";
import type { Route } from "./+types/bookings";
import { Badge, EmptyState, PageContainer, SectionHeading } from "../components/real-estate";
import { Icon } from "../components/icons";
import { getBindings } from "../lib/context.server";
import { getBookings } from "../lib/data/account.server";
import { requireUser } from "../lib/permissions.server";

export function meta({}: Route.MetaArgs) { return [{ title: "Bookings — northline/property" }]; }

export async function loader({ request, context }: Route.LoaderArgs) {
	const user = await requireUser(request, getBindings(context));
	return { bookings: await getBookings(getBindings(context), user.id) };
}

export default function Bookings({ loaderData }: Route.ComponentProps) {
	return <PageContainer><SectionHeading eyebrow="Your next steps" title="Viewing requests" action={<Link to="/search" className="secondary-button">Browse homes <Icon name="arrow" size={15} /></Link>} />{loaderData.bookings.length ? <div className="mt-8 border-y border-neutral-200 dark:border-neutral-800">{loaderData.bookings.map((booking) => <div key={booking.id} className="flex flex-wrap items-start justify-between gap-4 border-b border-neutral-100 py-5 last:border-b-0 dark:border-neutral-800"><div><Badge tone={booking.status === "confirmed" ? "green" : booking.status === "declined" ? "rose" : "amber"}>{booking.status.replace("_", " ")}</Badge><h2 className="mt-3 text-[15px] font-medium">{booking.title}</h2><p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">Preferred date: {booking.requested_date} · {booking.location}</p></div><Link to={`/listing/${booking.slug}`} className="secondary-button">View listing <Icon name="arrow" size={15} /></Link></div>)}</div> : <div className="mt-10"><EmptyState title="No viewing requests yet" description="Quick booking keeps the first step simple. The property contact will confirm the time in your messages." /></div>}</PageContainer>;
}
