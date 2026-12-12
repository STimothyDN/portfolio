import type { FilmPhotoData, FrameStory, PublicExposure } from './types';

/**
 * One scan as shipped to the island: [roll index, filename, width, height,
 * priority, frame no., exposure, tone in hundredths (0 for none), caption?,
 * logbook details?, how it was made?].
 */
type PackedPhoto = [number, string, number, number, number, number, number, [number, number, number] | 0, string?, (PublicExposure | 0)?, FrameStory?];

/**
 * Island props are serialized with a type tag around every value and every
 * quote HTML-escaped, which made 600+ scan records as objects the bulk of the
 * film page. One JSON string of tuples costs about a quarter of that.
 */
export function packFilmPhotos(photos: FilmPhotoData[]): string {
	return JSON.stringify(
		photos.map((p): PackedPhoto => {
			const row: PackedPhoto = [p.r, p.f, p.w ?? 0, p.h ?? 0, p.p, p.n, p.x, p.t ? (p.t.map((v) => Math.round(v * 100)) as [number, number, number]) : 0];
			if (p.c || p.e || p.y) row.push(p.c ?? '');
			if (p.e || p.y) row.push(p.e ?? 0);
			if (p.y) row.push(p.y);
			return row;
		})
	);
}

export function unpackFilmPhotos(json: string): FilmPhotoData[] {
	return (JSON.parse(json) as PackedPhoto[]).map(([r, f, w, h, p, n, x, t, c, e, y]) => ({
		r,
		f,
		w: w || undefined,
		h: h || undefined,
		p,
		n,
		x,
		...(t ? { t: t.map((v) => v / 100) as [number, number, number] } : {}),
		...(c ? { c } : {}),
		...(e ? { e } : {}),
		...(y ? { y } : {}),
	}));
}
