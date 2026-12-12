/** One frame as the film lightbox shows it, and the words for what the logbook knows about it. */
import type { FilmRollData, FrameStory, PublicExposure } from './types';

export interface Shot {
	key: string;
	full: string;
	thumb: string;
	/** The lab's own scan, when this one is an edit of it. */
	labScan?: string;
	w?: number;
	h?: number;
	/** CSS filter that turns the scan back into its negative. */
	negative: string;
	caption?: string;
	/** Frame number on the film, and the last one scanned. */
	n: number;
	last: number;
	/** Black point, key and white point of the scan, 0–1. */
	tone?: [number, number, number];
	e?: PublicExposure;
	y?: FrameStory;
	roll: FilmRollData;
	links: ShotLink[];
}

/** A way onward from the card: another roll, a filter on the desk, or the logbook. */
export interface ShotLink {
	label: string;
	href?: string;
	run?: () => void;
}

/* ── Time: frame times are the local clock read as if UTC ──────────────── */

const at = (t: number, opts: Intl.DateTimeFormatOptions) => new Date(t * 1000).toLocaleString('en-US', { ...opts, timeZone: 'UTC' });
export const clock = (t: number) => at(t, { hour: 'numeric', minute: '2-digit' });
export const longDay = (t: number) => at(t, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
/** "Nov 14" from YYYY-MM-DD. */
export const shortDate = (iso: string) => at(Date.parse(`${iso}T00:00:00Z`) / 1000, { month: 'short', day: 'numeric' });
export const longDate = (iso: string) => at(Date.parse(`${iso}T00:00:00Z`) / 1000, { month: 'long', day: 'numeric', year: 'numeric' });
/** Minutes after midnight as a clock: 409 → "6:49 AM". */
export const minuteClock = (m: number) => clock(m * 60);

/** "31 minutes", "2 hours 5 minutes", "40 seconds". */
export function span(seconds: number): string {
	const unit = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;
	if (seconds < 60) return unit(seconds, 'second');
	const minutes = Math.round(seconds / 60);
	if (minutes < 60) return unit(minutes, 'minute');
	const rest = minutes % 60;
	return `${unit(Math.floor(minutes / 60), 'hour')}${rest ? ` ${unit(rest, 'minute')}` : ''}`;
}

export interface RollClock {
	first: number;
	last: number;
	/** Every scan on the roll has its time (give or take a frame the app missed). */
	whole: boolean;
}

/** When a roll was shot, if most of its frames were logged as they were taken, in one day. */
export function rollClock(shots: { y?: FrameStory }[]): RollClock | null {
	const times = shots.flatMap((s) => (s.y?.t ? [s.y.t] : []));
	if (times.length < 2 || times.length < shots.length / 2) return null;
	const first = Math.min(...times);
	const last = Math.max(...times);
	return last > first && last - first < 86_400 ? { first, last, whole: times.length >= shots.length * 0.9 } : null;
}

/** What the sun was doing, in words. */
export function sunLine([up, rise, set]: [number, number, number], t: number): string {
	const minute = Math.floor((t % 86_400) / 60);
	const morning = minute < (rise + set) / 2;
	if (up < -6) return 'After dark';
	if (up < 0) return morning ? 'First light, before sunrise' : 'Dusk, after sunset';
	if (up <= 6) return `Golden hour, sun ${up}° up`;
	return up < 20 ? `Low ${morning ? 'morning' : 'afternoon'} sun, ${up}° up` : `Sun ${up}° up`;
}

/* ── Film and kit ───────────────────────────────────────────────────────── */

const THIRDS: Record<string, string> = { '0.3': '⅓', '0.5': '½', '0.7': '⅔' };
/** 0.7 → "⅔ stop", 1.3 → "1⅓ stops". */
export function stops(n: number): string {
	const abs = Math.abs(n);
	const whole = Math.floor(abs + 0.05);
	const part = THIRDS[(abs - whole).toFixed(1)] ?? '';
	return `${whole || !part ? whole : ''}${part} ${abs > 1 ? 'stops' : 'stop'}`;
}

/** How the film was exposed and developed, when it wasn't by the box. */
export function filmNotes(roll: FilmRollData): string[] {
	const out: string[] = [];
	if (roll.ratedIso && roll.boxIso && roll.ratedIso !== roll.boxIso) out.push(`Shot at ISO ${roll.ratedIso}`);
	if (roll.story?.comp) out.push(`${roll.story.comp > 0 ? 'Overexposed' : 'Underexposed'} ${stops(roll.story.comp)} on purpose`);
	if (roll.devPush) out.push(`${roll.devPush > 0 ? 'Pushed' : 'Pulled'} ${stops(roll.devPush)} at the lab`);
	return out;
}

/** The lens and how it was set: [name, settings], either of which may be missing. */
export function lensOf(shot: Shot): { name?: string; settings: string } {
	const name = shot.y?.l ?? shot.e?.l ?? shot.roll.story?.lens;
	// A prime's focal length is already in its name.
	const prime = !!name && !/\d\s*-\s*\d+\s*mm/i.test(name);
	const focal = prime ? undefined : (shot.e?.fl ?? (shot.y?.fl ? `${shot.y.fl}mm` : undefined));
	const settings = [focal && name ? `At ${focal}` : focal, shot.e?.a, shot.e?.s, shot.y?.fh ? 'flash' : undefined].filter(Boolean).join(', ');
	return { name, settings };
}

export function toneLine([black, key, white]: [number, number, number]): string {
	const overall = key > 0.5 ? 'A bright frame' : key < 0.28 ? 'A dark frame' : 'An even exposure';
	return `${overall}, from ${black < 0.05 ? 'full black' : 'soft black'} to ${white > 0.95 ? 'clean white' : 'held highlights'}`;
}

/* ── The roll's trip ────────────────────────────────────────────────────── */

export interface Trip {
	stops: { label: string; on: string }[];
	/** Days between the main stops, for the bar. */
	legs: { name: string; days: number }[];
}

const daysBetween = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000);

/** From storage to negatives at home; null for rolls the logbook only met at the lab. */
export function tripOf(roll: FilmRollData, shotIn?: string): Trip | null {
	const d = roll.story?.dates;
	if (!d || (!d.camera && !d.shot)) return null;
	const list: Trip['stops'] = [];
	const add = (label: string, on?: string) => on && list.push({ label, on });
	add('Into storage', d.storage);
	if (d.camera !== d.shot) add('Loaded', d.camera);
	add(shotIn ? `Shot in ${shotIn}` : 'Shot', d.shot);
	if (d.lab !== d.scanned) add(`To ${roll.labLabel}`, d.lab);
	add(d.lab === d.scanned ? `Developed and scanned at ${roll.labLabel}` : 'Scanned', d.scanned);
	add('Negatives home', d.negatives);
	const marks = ([['Stored', d.storage], ['In the camera', d.camera], ['At the lab', d.shot], ['Waiting for negatives', d.scanned], ['', d.negatives]] as const).filter((m) => m[1]);
	const legs = marks.slice(0, -1).map(([name, on], i) => ({ name, days: daysBetween(on!, marks[i + 1][1]!) }));
	return { stops: list, legs };
}
