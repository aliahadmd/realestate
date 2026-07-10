import { Outlet } from "react-router";
import { SiteHeader } from "../components/real-estate";

export default function Shell() {
	return <><SiteHeader /><Outlet /></>;
}
