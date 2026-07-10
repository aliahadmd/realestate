export type Role = "house_hunter" | "owner" | "admin";
export type Category = "new_home" | "second_hand" | "rental" | "commercial";
export type TransactionMode = "sale" | "lease";

export type MediaItem = {
	kind: "image" | "floor_plan" | "building_layout" | "video" | "3d";
	url: string;
	label: string;
};

export type Listing = {
	id: string;
	slug: string;
	title: string;
	category: Category;
	categoryLabel: string;
	transactionMode: TransactionMode;
	location: string;
	address: string;
	price: number;
	priceLabel: string;
	depositLabel?: string;
	area: number;
	bedrooms: number;
	bathrooms: number;
	floor: string;
	yearBuilt: number;
	image: string;
	images: string[];
	tags: string[];
	features: string[];
	description: string;
	owner: { name: string; initials: string; agency: string; verified: boolean };
	community: { name: string; slug: string; overview: string; advantage: string };
	media: MediaItem[];
	lat: number;
	lng: number;
	featured?: boolean;
};

export function formatMoney(value: number, mode: TransactionMode) {
	return new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP", maximumFractionDigits: 0 }).format(value) + (mode === "lease" ? " / month" : "");
}
