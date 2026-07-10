import { type RouteConfig, index, layout, route } from "@react-router/dev/routes";

export default [
	layout("routes/shell.tsx", [
		index("routes/home.tsx"),
		route("search", "routes/search.tsx"),
		route("listing/:slug", "routes/listing.tsx"),
		route("community/:slug", "routes/community.tsx"),
		route("login", "routes/login.tsx"),
		route("favorites", "routes/favorites.tsx"),
		route("messages", "routes/messages.tsx"),
		route("bookings", "routes/bookings.tsx"),
		route("owner", "routes/owner.tsx"),
		route("admin", "routes/admin.tsx"),
	]),
] satisfies RouteConfig;
