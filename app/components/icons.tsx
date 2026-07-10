import type { SVGProps } from "react";

export type IconName =
	| "search"
	| "heart"
	| "share"
	| "arrow"
	| "chevron"
	| "map"
	| "menu"
	| "close"
	| "sun"
	| "moon"
	| "bed"
	| "bath"
	| "area"
	| "calendar"
	| "message"
	| "check"
	| "shield"
	| "building"
	| "grid"
	| "list"
	| "play"
	| "camera"
	| "plus"
	| "external";

export function Icon({ name, size = 18, ...props }: SVGProps<SVGSVGElement> & { name: IconName; size?: number }) {
	const common = { width: size, height: size, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, ...props };
	const paths: Record<IconName, React.ReactNode> = {
		search: <><circle cx="11" cy="11" r="6.5" /><path d="m16 16 4 4" /></>,
		heart: <path d="M20.8 8.7c0 5.2-8.8 10-8.8 10s-8.8-4.8-8.8-10A4.5 4.5 0 0 1 12 6.2a4.5 4.5 0 0 1 8.8 2.5Z" />,
		share: <><circle cx="18" cy="5" r="2.3" /><circle cx="6" cy="12" r="2.3" /><circle cx="18" cy="19" r="2.3" /><path d="m8 11 7.8-4.6M8 13l7.8 4.6" /></>,
		arrow: <><path d="M5 12h13" /><path d="m13 6 6 6-6 6" /></>,
		chevron: <path d="m9 18 6-6-6-6" />,
		map: <><path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3Z" /><path d="M9 3v15M15 6v15" /></>,
		menu: <><path d="M4 7h16M4 12h16M4 17h16" /></>,
		close: <><path d="m6 6 12 12M18 6 6 18" /></>,
		sun: <><circle cx="12" cy="12" r="3.5" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></>,
		moon: <path d="M20.5 14.5A8.5 8.5 0 0 1 9.5 3.5 8.5 8.5 0 1 0 20.5 14.5Z" />,
		bed: <><path d="M3 18v-8M3 15h18M21 18v-6a3 3 0 0 0-3-3H9v6" /><path d="M7 12V9" /></>,
		bath: <><path d="M4 12h16M5 12v4a3 3 0 0 0 3 3h8a3 3 0 0 0 3-3v-4" /><path d="M6 12V6a2 2 0 0 1 3.7-1M4 19v2M20 19v2" /></>,
		area: <><rect x="4" y="4" width="16" height="16" rx="1" /><path d="M9 4v3M15 4v3M9 17v3M15 17v3M4 9h3M4 15h3M17 9h3M17 15h3" /></>,
		calendar: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M16 3v4M8 3v4M3 10h18" /></>,
		message: <><path d="M20 11.5a7.5 7.5 0 0 1-8 7.5 8.5 8.5 0 0 1-4-.9L4 20l1.4-3.3A7.4 7.4 0 0 1 4 11.5 7.5 7.5 0 0 1 12 4a7.5 7.5 0 0 1 8 7.5Z" /></>,
		check: <path d="m5 12 4 4L19 6" />,
		shield: <><path d="M12 3 20 6v5c0 5-3.4 8.3-8 10-4.6-1.7-8-5-8-10V6Z" /><path d="m8.5 12 2.2 2.2 4.8-5" /></>,
		building: <><path d="M4 21V4l8-2 8 2v17M4 8h16M8 12h2M14 12h2M8 16h2M14 16h2M10 21v-3h4v3" /></>,
		grid: <><rect x="4" y="4" width="6" height="6" /><rect x="14" y="4" width="6" height="6" /><rect x="4" y="14" width="6" height="6" /><rect x="14" y="14" width="6" height="6" /></>,
		list: <><path d="M8 6h12M8 12h12M8 18h12" /><path d="M4 6h.01M4 12h.01M4 18h.01" /></>,
		play: <path d="m9 6 9 6-9 6Z" fill="currentColor" stroke="none" />,
		camera: <><path d="M4 8h3l1.5-2h7L17 8h3v10H4Z" /><circle cx="12" cy="13" r="3" /></>,
		plus: <><path d="M12 5v14M5 12h14" /></>,
		external: <><path d="M14 5h5v5M19 5l-8 8" /><path d="M19 14v4a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1h4" /></>,
	};
	return <svg aria-hidden="true" {...common}>{paths[name]}</svg>;
}
