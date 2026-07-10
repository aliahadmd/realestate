import type { Category, Listing, TransactionMode } from "./listing-types";
export type { Category, Listing, MediaItem, Role, TransactionMode } from "./listing-types";

const image = (id: string, width = 1200) =>
	`https://images.unsplash.com/${id}?auto=format&fit=crop&w=${width}&q=85`;

export const listings: Listing[] = [
	{
		id: "listing-aurora",
		slug: "aurora-house-park",
		title: "Aurora House Park",
		category: "new_home",
		categoryLabel: "New home",
		transactionMode: "sale",
		location: "Westminster, London",
		address: "18 Vale Street, Westminster",
		price: 945000,
		priceLabel: "£945,000",
		area: 118,
		bedrooms: 3,
		bathrooms: 2,
		floor: "4th floor",
		yearBuilt: 2026,
		image: image("photo-1600607687920-4e2a09cf159d"),
		images: [
			image("photo-1600607687920-4e2a09cf159d"),
			image("photo-1600566753190-17f0baa2a6c3"),
			image("photo-1600585154340-be6161a56a0c"),
		],
		tags: ["On sale", "No agency fee", "Move-in ready"],
		features: ["Private balcony", "Concierge", "South-facing", "Underground parking"],
		description:
			"A light-filled three-bedroom residence with calm proportions, generous glazing, and a considered material palette. The home is part of a new garden-led community moments from the river.",
		owner: { name: "Mara Ellison", initials: "ME", agency: "Northline Homes", verified: true },
		community: {
			name: "Aurora House Park",
			slug: "aurora-house-park",
			overview: "A low-rise community with landscaped courtyards, a residents' lounge, and secure cycle storage.",
			advantage: "Seven minutes to the river walk and Westminster station.",
		},
		media: [
			{ kind: "floor_plan", url: image("photo-1560185008-b033106af5c3", 900), label: "3 bedroom floor plan" },
			{ kind: "building_layout", url: image("photo-1486406146926-c627a92ad1ab", 900), label: "Building layout" },
			{ kind: "video", url: "https://player.vimeo.com/video/76979871", label: "Walkthrough video" },
			{ kind: "3d", url: "https://my.matterport.com/show/?m=demo", label: "3D tour" },
		],
		lat: 51.4975,
		lng: -0.1357,
		featured: true,
	},
	{
		id: "listing-canopy",
		slug: "canopy-loft",
		title: "Canopy Loft",
		category: "second_hand",
		categoryLabel: "Second-hand",
		transactionMode: "sale",
		location: "Shoreditch, London",
		address: "42 Redchurch Street, Shoreditch",
		price: 735000,
		priceLabel: "£735,000",
		area: 86,
		bedrooms: 2,
		bathrooms: 2,
		floor: "Top floor",
		yearBuilt: 2018,
		image: image("photo-1600607688969-a5bfcd646154"),
		images: [image("photo-1600607688969-a5bfcd646154"), image("photo-1600210492486-724fe5c67fb0"), image("photo-1600566753086-00f18fb6b3ea")],
		tags: ["On sale", "Share of freehold"],
		features: ["Double-height living room", "Roof terrace", "Bike storage", "Oak flooring"],
		description:
			"A quiet loft apartment with a warm, tactile interior and a private roof terrace that opens over the rooftops of east London.",
		owner: { name: "Daniel Cho", initials: "DC", agency: "Field & Form", verified: true },
		community: { name: "Canopy Lofts", slug: "canopy-lofts", overview: "A converted warehouse community with a planted central courtyard.", advantage: "Independent cafés, studios, and Old Spitalfields Market are close by." },
		media: [{ kind: "floor_plan", url: image("photo-1560185007-cde436f6a4d0", 900), label: "Loft floor plan" }],
		lat: 51.5247,
		lng: -0.0735,
		featured: true,
	},
	{
		id: "listing-marlow",
		slug: "marlow-gardens",
		title: "Marlow Gardens",
		category: "rental",
		categoryLabel: "Rental",
		transactionMode: "lease",
		location: "Kensington, London",
		address: "7 Marlow Avenue, Kensington",
		price: 3850,
		priceLabel: "£3,850 / month",
		depositLabel: "Deposit: £4,442",
		area: 74,
		bedrooms: 2,
		bathrooms: 1,
		floor: "2nd floor",
		yearBuilt: 2011,
		image: image("photo-1600607687939-ce8a6c25118c"),
		images: [image("photo-1600607687939-ce8a6c25118c"), image("photo-1600566753051-7c7ad7cf1a4d"), image("photo-1600607687920-4e2a09cf159d")],
		tags: ["No agency fee", "Pets considered", "Available now"],
		features: ["Furnished", "Communal garden", "Lift", "Secure entry"],
		description:
			"A composed two-bedroom rental with leafy outlooks, generous built-in storage, and a bright kitchen opening into the living room.",
		owner: { name: "Ava Patel", initials: "AP", agency: "Marlow Residential", verified: true },
		community: { name: "Marlow Gardens", slug: "marlow-gardens", overview: "A quiet residential enclave with mature planting and a residents' garden.", advantage: "Close to parks, schools, and a direct westbound commute." },
		media: [{ kind: "floor_plan", url: image("photo-1560185127-6a8c1b3c2bb9", 900), label: "Apartment floor plan" }],
		lat: 51.499,
		lng: -0.192,
		featured: true,
	},
	{
		id: "listing-atelier",
		slug: "atelier-court",
		title: "Atelier Court Office",
		category: "commercial",
		categoryLabel: "Shop & office",
		transactionMode: "lease",
		location: "Clerkenwell, London",
		address: "11 Dallington Street, Clerkenwell",
		price: 6200,
		priceLabel: "£6,200 / month",
		depositLabel: "Deposit: 6 months",
		area: 132,
		bedrooms: 0,
		bathrooms: 2,
		floor: "Ground + mezzanine",
		yearBuilt: 2006,
		image: image("photo-1497366811353-6870744d04b2"),
		images: [image("photo-1497366811353-6870744d04b2"), image("photo-1497366754035-f200968a6e72"), image("photo-1497215842964-222b430dc094")],
		tags: ["High footfall", "Flexible lease", "No agency fee"],
		features: ["Street frontage", "Meeting room", "Kitchenette", "Air conditioning"],
		description: "A characterful office and studio space with a generous street presence, strong natural light, and flexible floor plates.",
		owner: { name: "Jon Bell", initials: "JB", agency: "Common Ground Commercial", verified: true },
		community: { name: "Atelier Court", slug: "atelier-court", overview: "A mixed-use courtyard of studios, makers, and independent operators.", advantage: "A short walk to Farringdon and the Elizabeth line." },
		media: [{ kind: "building_layout", url: image("photo-1497366216548-37526070297c", 900), label: "Floor layout" }],
		lat: 51.5247,
		lng: -0.102,
	},
	{
		id: "listing-ridge",
		slug: "ridgeway-house",
		title: "Ridgeway House",
		category: "new_home",
		categoryLabel: "New home",
		transactionMode: "sale",
		location: "Greenwich, London",
		address: "2 Ridgeway Road, Greenwich",
		price: 575000,
		priceLabel: "£575,000",
		area: 69,
		bedrooms: 2,
		bathrooms: 1,
		floor: "1st floor",
		yearBuilt: 2026,
		image: image("photo-1600585154526-990dced4db0d"),
		images: [image("photo-1600585154526-990dced4db0d"), image("photo-1600566753086-00f18fb6b3ea")],
		tags: ["On sale", "Help to buy", "Energy efficient"],
		features: ["Shared courtyard", "Heat pump", "Cycle store", "10-year warranty"],
		description: "A thoughtful two-bedroom home in a new low-energy development beside the park.",
		owner: { name: "Sofia Green", initials: "SG", agency: "Habitat Studio", verified: true },
		community: { name: "Ridgeway House", slug: "ridgeway-house", overview: "A new low-energy community with generous shared planting.", advantage: "Greenwich Park and the river are both within easy reach." },
		media: [{ kind: "floor_plan", url: image("photo-1560184897-ae75f418493e", 900), label: "Two bedroom floor plan" }],
		lat: 51.4769,
		lng: 0.0005,
	},
	{
		id: "listing-harbour",
		slug: "harbour-house",
		title: "Harbour House",
		category: "rental",
		categoryLabel: "Rental",
		transactionMode: "lease",
		location: "Wapping, London",
		address: "29 Wapping High Street, Wapping",
		price: 2750,
		priceLabel: "£2,750 / month",
		depositLabel: "Deposit: £3,173",
		area: 58,
		bedrooms: 1,
		bathrooms: 1,
		floor: "5th floor",
		yearBuilt: 1998,
		image: image("photo-1600210491892-03d54c0aaf87"),
		images: [image("photo-1600210491892-03d54c0aaf87"), image("photo-1600566753190-17f0baa2a6c3")],
		tags: ["Water view", "Furnished", "Available Aug 1"],
		features: ["River view", "24-hour porter", "Balcony", "Gym access"],
		description: "A calm one-bedroom rental with a long river outlook, warm timber details, and a private balcony.",
		owner: { name: "Theo Morgan", initials: "TM", agency: "Harbour Living", verified: true },
		community: { name: "Harbour House", slug: "harbour-house", overview: "A converted warehouse with a resident lounge and secure access.", advantage: "River walks and the City are both nearby." },
		media: [],
		lat: 51.505,
		lng: -0.061,
	},
];

export const categories = [
	{ value: "all", label: "All properties", count: listings.length },
	{ value: "new_home", label: "New homes", count: listings.filter((l) => l.category === "new_home").length },
	{ value: "second_hand", label: "Second-hand", count: listings.filter((l) => l.category === "second_hand").length },
	{ value: "rental", label: "Rental", count: listings.filter((l) => l.category === "rental").length },
	{ value: "commercial", label: "Shop & office", count: listings.filter((l) => l.category === "commercial").length },
];

export function getListing(slug: string | undefined) {
	return listings.find((listing) => listing.slug === slug);
}

export function searchListings(params: URLSearchParams) {
	const query = (params.get("q") ?? "").trim().toLowerCase();
	const category = params.get("category") ?? "all";
	const mode = params.get("mode") ?? "all";
	const minPrice = Number(params.get("minPrice") ?? 0);
	const maxPrice = Number(params.get("maxPrice") ?? 0);

	return listings.filter((listing) => {
		const haystack = `${listing.title} ${listing.location} ${listing.address} ${listing.categoryLabel} ${listing.features.join(" ")}`.toLowerCase();
		return (
			(!query || haystack.includes(query)) &&
			(category === "all" || listing.category === category) &&
			(mode === "all" || listing.transactionMode === mode) &&
			(!minPrice || listing.price >= minPrice) &&
			(!maxPrice || listing.price <= maxPrice)
		);
	});
}

export { formatMoney } from "./listing-types";
