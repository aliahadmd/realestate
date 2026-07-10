import { useEffect, useRef, useState } from "react";
import { Form, Link, NavLink, useLocation } from "react-router";
import type { Listing } from "../lib/listing-types";
import { formatMoney } from "../lib/listing-types";
import { Icon, type IconName } from "./icons";

const navItems = [
	{ to: "/search?category=new_home", label: "New homes" },
	{ to: "/search?category=second_hand", label: "Second-hand" },
	{ to: "/search?category=rental", label: "Rental" },
	{ to: "/search?category=commercial", label: "Shop & office" },
];

export function SiteHeader() {
	const [menuOpen, setMenuOpen] = useState(false);
	const [dark, setDark] = useState(false);
	const [user, setUser] = useState<{ email: string; role: string } | null>(null);
	const location = useLocation();

	useEffect(() => {
		setDark(document.documentElement.classList.contains("dark"));
		void fetch("/api/me").then((response) => response.json() as Promise<{ user?: { email: string; role: string } | null }>).then((payload) => setUser(payload.user ?? null)).catch(() => setUser(null));
	}, []);

	function toggleTheme() {
		const next = !dark;
		document.documentElement.classList.toggle("dark", next);
		localStorage.setItem("theme", next ? "dark" : "light");
		setDark(next);
	}

	return (
		<>
			<header className="sticky top-0 z-40 h-14 border-b border-neutral-200/80 bg-white/90 backdrop-blur-sm dark:border-neutral-800/80 dark:bg-neutral-950/90">
				<div className="mx-auto flex h-full max-w-7xl items-center justify-between gap-4 px-5 sm:px-8">
					<div className="flex min-w-0 items-center gap-5">
						<button className="icon-button md:hidden" aria-label="Open navigation" onClick={() => setMenuOpen(true)}><Icon name="menu" /></button>
						<Link to="/" className="shrink-0 text-[15px] font-bold tracking-tight text-neutral-900 dark:text-neutral-100">northline<span className="text-neutral-400">/</span>property</Link>
						<nav className="hidden items-center gap-4 lg:flex">
							{navItems.map((item) => <NavLink key={item.to} to={item.to} className={({ isActive }) => `text-sm transition-colors ${isActive || location.pathname === "/search" ? "text-neutral-900 dark:text-neutral-100" : "text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100"}`}>{item.label}</NavLink>)}
						</nav>
					</div>
					<div className="flex items-center gap-1.5">
						<NavLink to="/favorites" className="icon-button" aria-label="Favorites"><Icon name="heart" size={17} /></NavLink>
						<NavLink to="/messages" className="icon-button" aria-label="Messages"><Icon name="message" size={17} /></NavLink>
						<button className="icon-button" aria-label="Toggle color theme" onClick={toggleTheme}><Icon name={dark ? "sun" : "moon"} size={17} /></button>
						{user ? <button className="secondary-button ml-1 hidden px-2 py-1.5 sm:inline-flex" onClick={() => { void fetch("/api/auth/logout", { method: "POST" }).then(() => { setUser(null); window.location.assign("/"); }); }}>Sign out</button> : <Link to="/login" className="primary-button ml-1 hidden px-3 py-1.5 sm:inline-flex">Sign in</Link>}
					</div>
				</div>
			</header>
			{menuOpen && <div className="fixed inset-0 z-50 bg-white px-6 py-6 dark:bg-neutral-950">
				<div className="flex items-center justify-between"><Link to="/" onClick={() => setMenuOpen(false)} className="text-[15px] font-bold">northline<span className="text-neutral-400">/</span>property</Link><button className="icon-button" aria-label="Close navigation" onClick={() => setMenuOpen(false)}><Icon name="close" /></button></div>
				<nav className="mt-16 flex flex-col gap-5 text-2xl font-semibold">{navItems.map((item) => <Link key={item.to} to={item.to} onClick={() => setMenuOpen(false)}>{item.label}</Link>)}<Link to="/owner" onClick={() => setMenuOpen(false)}>Owner studio</Link><Link to="/admin" onClick={() => setMenuOpen(false)}>Admin</Link></nav>
			</div>}
		</>
	);
}

export function PageContainer({ children, wide = false, className = "" }: { children: React.ReactNode; wide?: boolean; className?: string }) {
	return <main className={`mx-auto w-full ${wide ? "max-w-7xl" : "max-w-5xl"} px-5 pb-20 pt-10 sm:px-8 md:pt-16 ${className}`}>{children}</main>;
}

export function SectionHeading({ eyebrow, title, description, action }: { eyebrow: string; title: string; description?: string; action?: React.ReactNode }) {
	return <div className="flex items-end justify-between gap-4"><div><p className="section-label">{eyebrow}</p><h2 className="mt-2 text-xl font-bold tracking-tight text-neutral-900 dark:text-neutral-100 md:text-2xl">{title}</h2>{description && <p className="mt-2 max-w-xl text-sm leading-relaxed text-neutral-500 dark:text-neutral-400">{description}</p>}</div>{action}</div>;
}

export function Badge({ children, tone = "neutral" }: { children: React.ReactNode; tone?: "neutral" | "green" | "amber" | "rose" }) {
	const tones = { neutral: "bg-neutral-100 text-neutral-600 dark:bg-neutral-800 dark:text-neutral-300", green: "bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300", amber: "bg-amber-50 text-amber-700 dark:bg-amber-950 dark:text-amber-300", rose: "bg-rose-50 text-rose-600 dark:bg-rose-950 dark:text-rose-300" };
	return <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${tones[tone]}`}>{children}</span>;
}

export function SearchBar({ compact = false }: { compact?: boolean }) {
	return <Form method="get" action="/search" className={`surface flex w-full items-center gap-2 p-1.5 ${compact ? "max-w-xl" : "max-w-3xl"}`}>
		<Icon name="search" size={18} />
		<input name="q" className="min-w-0 flex-1 bg-transparent px-2 py-2 text-sm outline-none placeholder:text-neutral-400" placeholder="Search by city, neighborhood, or community" />
		<select name="category" defaultValue="all" className="hidden border-l border-neutral-200 bg-transparent px-3 py-2 text-sm text-neutral-500 outline-none dark:border-neutral-800 md:block"><option value="all">All types</option><option value="new_home">New homes</option><option value="second_hand">Second-hand</option><option value="rental">Rental</option><option value="commercial">Shop & office</option></select>
		<button className="primary-button px-3 py-2" type="submit">Search</button>
	</Form>;
}

export function FavoriteButton({ listingId }: { listingId: string }) {
	const [saved, setSaved] = useState(false);
	async function toggle() {
		const next = !saved;
		const response = await fetch(`/api/favorites/${encodeURIComponent(listingId)}`, { method: next ? "PUT" : "DELETE", headers: { "content-type": "application/json" } });
		if (response.ok) setSaved(next);
	}
	return <button className={`icon-button ${saved ? "text-rose-500" : ""}`} aria-label={saved ? "Remove from favorites" : "Add to favorites"} aria-pressed={saved} onClick={() => { void toggle(); }}><Icon name="heart" size={18} /></button>;
}

export function ListingCard({ listing, compact = false }: { listing: Listing; compact?: boolean }) {
	return <article className={`group min-w-0 ${compact ? "grid grid-cols-[112px_1fr] gap-4" : ""}`}>
		<Link to={`/listing/${listing.slug}`} className={`relative block overflow-hidden rounded-md bg-neutral-100 dark:bg-neutral-900 ${compact ? "h-28" : "aspect-[1.36]"}`}>
			<img src={listing.image} alt="" className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]" />
			<div className="absolute left-3 top-3 flex flex-wrap gap-1.5">{listing.tags.slice(0, 2).map((tag) => <Badge key={tag} tone={tag === "No agency fee" ? "green" : "neutral"}>{tag}</Badge>)}</div>
			{!compact && <span className="absolute bottom-3 right-3 rounded-full bg-black/50 px-2 py-1 text-xs text-white backdrop-blur-sm"><Icon name="camera" size={13} /> <span className="ml-1">{listing.images.length}</span></span>}
		</Link>
		<div className={compact ? "min-w-0" : "pt-3"}>
			<div className="flex items-start justify-between gap-3"><div className="min-w-0"><Link to={`/listing/${listing.slug}`} className="line-clamp-1 text-[15px] font-medium text-neutral-900 hover:text-neutral-500 dark:text-neutral-100 dark:hover:text-neutral-400">{listing.title}</Link><p className="mt-1 truncate text-sm text-neutral-500 dark:text-neutral-400">{listing.location}</p></div>{!compact && <FavoriteButton listingId={listing.id} />}</div>
			<p className="mt-3 text-lg font-bold tracking-tight text-neutral-900 dark:text-neutral-100">{listing.priceLabel}</p>
			<div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-neutral-500 dark:text-neutral-400"><span>{listing.bedrooms ? `${listing.bedrooms} bed` : "Open plan"}</span><span>{listing.bathrooms} bath</span><span>{listing.area} m²</span></div>
		</div>
	</article>;
}

export function MediaStrip({ listing }: { listing: Listing }) {
	return <div className="grid grid-cols-2 gap-1 overflow-hidden rounded-md md:grid-cols-4">
		{listing.images.slice(0, 4).map((src, index) => <div key={src} className={`${index === 0 ? "col-span-2 row-span-2 aspect-square md:aspect-auto" : "aspect-[1.2]"} relative overflow-hidden bg-neutral-100 dark:bg-neutral-900`}><img src={src} alt={`${listing.title} view ${index + 1}`} className="h-full w-full object-cover" />{index === 0 && <div className="absolute bottom-4 left-4 flex gap-2"><Badge><Icon name="camera" size={13} /> <span className="ml-1">Photo album</span></Badge>{listing.media.find((item) => item.kind === "video") && <Badge><Icon name="play" size={13} /> <span className="ml-1">Video</span></Badge>}</div>}</div>)}
	</div>;
}

export function MetaItem({ icon, label, value }: { icon: IconName; label: string; value: string }) {
	return <div className="flex items-center gap-3"><span className="text-neutral-400"><Icon name={icon} size={18} /></span><div><p className="text-xs text-neutral-400 dark:text-neutral-500">{label}</p><p className="mt-0.5 text-sm font-medium text-neutral-800 dark:text-neutral-200">{value}</p></div></div>;
}

export function InlineMap({ listing, mapStyleUrl }: { listing: Listing; mapStyleUrl?: string }) {
	const mapRef = useRef<HTMLDivElement>(null);
	useEffect(() => {
		if (!mapStyleUrl || !mapRef.current) return;
		let disposed = false;
		let map: import("maplibre-gl").Map | undefined;
		void import("maplibre-gl").then(({ Map, Marker }) => {
			if (disposed || !mapRef.current) return;
			map = new Map({ container: mapRef.current, style: mapStyleUrl, center: [listing.lng, listing.lat], zoom: 12 });
			new Marker({ color: "#171717" }).setLngLat([listing.lng, listing.lat]).addTo(map);
		});
		return () => { disposed = true; map?.remove(); };
	}, [listing.lat, listing.lng, mapStyleUrl]);
	return <div className="surface overflow-hidden"><div ref={mapRef} className={`relative h-52 overflow-hidden ${mapStyleUrl ? "bg-neutral-100 dark:bg-neutral-900" : "bg-[#e8e6df] dark:bg-neutral-800"}`} aria-label={mapStyleUrl ? `Map showing the approximate location of ${listing.location}` : undefined}>{!mapStyleUrl && <><div className="absolute inset-0 opacity-50" style={{ backgroundImage: "linear-gradient(25deg, transparent 46%, rgba(120,110,90,.32) 47%, transparent 48%), linear-gradient(110deg, transparent 45%, rgba(120,110,90,.22) 46%, transparent 47%), linear-gradient(8deg, transparent 70%, rgba(120,110,90,.22) 71%, transparent 72%)", backgroundSize: "80px 80px, 120px 120px, 150px 100px" }} /><div className="absolute left-[52%] top-[45%] h-4 w-4 rounded-full border-2 border-white bg-neutral-900 shadow-[0_0_0_6px_rgba(23,23,23,.15)] dark:bg-neutral-100" /></>}{!mapStyleUrl && <div className="absolute bottom-3 left-3 rounded-md bg-white/90 px-3 py-2 text-xs text-neutral-600 backdrop-blur-sm dark:bg-neutral-950/90 dark:text-neutral-300"><span className="font-medium">Approximate location</span><br />{listing.location}</div>}</div><div className="flex items-center justify-between gap-3 p-4"><div><p className="text-sm font-medium">{listing.address}</p><p className="mt-1 text-xs text-neutral-500">Exact address shared after a viewing request.</p></div><a href={`https://www.google.com/maps/search/?api=1&query=${listing.lat},${listing.lng}`} target="_blank" rel="noreferrer" className="secondary-button shrink-0">Open map <Icon name="external" size={14} /></a></div></div>;
}

export function EmptyState({ title, description, action }: { title: string; description: string; action?: React.ReactNode }) {
	return <div className="border-y border-neutral-200 py-12 text-center dark:border-neutral-800"><p className="text-sm font-medium">{title}</p><p className="mx-auto mt-2 max-w-sm text-sm text-neutral-400">{description}</p>{action && <div className="mt-5">{action}</div>}</div>;
}
