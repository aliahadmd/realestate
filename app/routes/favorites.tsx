import { Link } from "react-router";
import type { Route } from "./+types/favorites";
import { EmptyState, ListingCard, PageContainer, SectionHeading } from "../components/real-estate";
import { getBindings } from "../lib/context.server";
import { getFavoriteListings } from "../lib/data/account.server";
import { requireUser } from "../lib/permissions.server";

export function meta({}: Route.MetaArgs) { return [{ title: "Favorites — northline/property" }]; }

export async function loader({ request, context }: Route.LoaderArgs) {
	const user = await requireUser(request, getBindings(context));
	return { listings: await getFavoriteListings(getBindings(context), user.id) };
}

export default function Favorites({ loaderData }: Route.ComponentProps) {
	return <PageContainer><SectionHeading eyebrow="Your shortlist" title="Favorites" description="Keep the places worth a second look close at hand." />{loaderData.listings.length ? <div className="mt-8 grid gap-8 sm:grid-cols-2">{loaderData.listings.map((listing) => <ListingCard key={listing.id} listing={listing} />)}</div> : <div className="mt-12"><EmptyState title="Your saved homes will live here" description="Tap the heart on any listing to build a calmer shortlist." action={<Link className="primary-button" to="/search">Explore properties</Link>} /></div>}</PageContainer>;
}
