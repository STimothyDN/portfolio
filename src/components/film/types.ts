import type { NegativeProfileKey } from './negative';

/** Facets the film desk can filter on. `roll` is driven by the roll strip. */
export type FacetKey = 'roll' | 'camera' | 'stock' | 'lab' | 'year';

/** The roll selector: film pulled out, rewound onto its shelf, or put away. */
export type RollsState = 'open' | 'closed' | 'away';

/** One choice in a filter list, with its count under the other active filters. */
export interface FacetOption {
	value: string;
	label: string;
	count: number;
	selected: boolean;
	/** Maker, for camera and film stock options (drives the brand buttons). */
	brand?: string;
}

/** One roll, as serialized from the film page into the FilmDesk island. */
export interface FilmRollData {
	id: string;
	title: string;
	/** Development date, YYYY-MM-DD. */
	developed: string;
	year: string;
	camera: string;
	cameraLabel: string;
	cameraBrand: string;
	stock: string;
	stockLabel: string;
	stockBrand: string;
	lab: string;
	labLabel: string;
	/** How the stock's negatives look (orange mask, contrast…); see negative.ts. */
	negative: NegativeProfileKey;
	description?: string;
	/** CDN folder holding the scans. */
	folder: string;
	count: number;
	/** A few favorite frames for the roll strip's mini contact sheet, with their exposures. */
	previews: { file: string; exposure: number }[];
	/** Linked roll code in shoot.dev.scan (e.g. "R-047"), for deep links to the shooting log. */
	labCode?: string;
	/** Rated ISO and explicit processing push/pull stops, when logged. */
	ratedIso?: number | null;
	boxIso?: number | null;
	devPush?: number | null;
}

/**
 * One scan, kept terse because every frame on every roll ships in the island's
 * props: r = roll index, f = filename, w/h = pixel size, p = priority (1–5),
 * n = frame number within the roll, x = exposure in stops (from the scan's
 * tone; sets its negative's density), c = optional caption.
 */
export interface FilmPhotoData {
	r: number;
	f: string;
	w?: number;
	h?: number;
	p: number;
	n: number;
	x: number;
	c?: string;
	/** What the shoot.dev.scan logbook shares for this frame (exposure, lens, place, note). */
	e?: PublicExposure;
}

/**
 * What the public lightbox gets for one frame, as shoot.dev.scan shares it (GET /v1/public/desk).
 * Short keys: it ships with every shared scan.
 */
export interface PublicExposure {
	/** "f/8" */
	a?: string;
	/** "1/125" */
	s?: string;
	/** lens name */
	l?: string;
	/** focal length, "50mm" */
	fl?: string;
	/** rated ISO */
	i?: number;
	/** the roll's public place */
	pl?: string;
	/** the frame's note, when notes are shared */
	nt?: string;
}
