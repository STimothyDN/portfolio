<!--
	The film desk's viewer: one frame at a time, its roll as a strip of film, and
	what the logbook knows about it. On a computer the card stands beside the
	print; on a phone it's a sheet under it, and the print shrinks to stay in
	view as the sheet comes up (plain scrolling, so it feels like the phone's own).
-->
<template>
	<!-- Client-only: see PhotoLightbox.vue on teleports and hydration. -->
	<Teleport v-if="mounted" to="body">
		<Transition name="box">
			<div
				v-if="isOpen && shot"
				ref="overlay"
				class="overlay"
				:class="{ bare, raised, swiping: dx !== 0 }"
				role="dialog"
				aria-modal="true"
				:aria-label="`${shot.roll.title}, frame ${shot.n}`"
				@scroll.passive="onScroll"
			>
				<div class="backdrop" aria-hidden="true">
					<Transition name="ambient">
						<div :key="shot.thumb" class="ambient" :style="{ backgroundImage: `url(${shot.thumb})` }"></div>
					</Transition>
				</div>

				<div class="stage">
					<div class="bar">
						<button v-if="comparable" type="button" class="pill compare" :aria-pressed="comparing" @click="comparing = !comparing">
							{{ comparing ? 'Hide lab scan' : 'Compare lab scan' }}
						</button>
						<span class="gap"></span>
						<button type="button" class="round info" :aria-pressed="!bare" aria-label="Show details" @click="bare = !bare">
							<svg viewBox="0 0 256 256" aria-hidden="true" v-html="icons.info"></svg>
						</button>
						<button ref="closeBtn" type="button" class="round" aria-label="Close" @click="close">
							<svg viewBox="0 0 256 256" aria-hidden="true" v-html="icons.close"></svg>
						</button>
					</div>

					<div
						class="prints"
						@click="onPrintsClick"
						@touchstart.passive="onTouchStart"
						@touchmove.passive="onTouchMove"
						@touchend="onTouchEnd"
						@touchcancel="onTouchEnd"
					>
						<div
							v-for="s in slides"
							:key="s.shot.key"
							class="slide"
							:class="{ now: s.off === 0 }"
							:style="{ '--off': s.off, '--dx': `${dx}px` }"
							:aria-hidden="s.off !== 0"
						>
							<div class="photo" :class="{ loaded: loaded.has(s.shot.full) }" :style="photoStyle(s.shot)">
								<div class="thumb" :style="{ backgroundImage: `url(${s.shot.thumb})`, filter: scanMode ? `${s.shot.negative} blur(20px)` : undefined }"></div>
								<img
									:src="s.shot.full"
									:alt="s.shot.caption || `Frame ${s.shot.n} of ${s.shot.roll.title}`"
									decoding="async"
									draggable="false"
									@load="loaded.add(s.shot.full)"
								/>
								<!-- Opened from a strip of negatives: a light bar scans the negative into the positive. -->
								<template v-if="scanMode && s.off === 0">
									<div class="scan-negative" :class="{ running: loaded.has(s.shot.full) }" aria-hidden="true">
										<img :src="s.shot.full" alt="" decoding="async" :style="{ filter: s.shot.negative }" />
									</div>
									<div class="scan-bar" :class="{ running: loaded.has(s.shot.full) }" aria-hidden="true"></div>
								</template>
								<!-- The lab's scan on the left of the cut, the edit on the right. -->
								<template v-if="s.off === 0 && comparing && comparable">
									<img class="lab" :class="{ ready: loaded.has(s.shot.labScan!) }" :src="s.shot.labScan" alt="" decoding="async" @load="loaded.add(s.shot.labScan!)" />
									<input
										v-model.number="cut"
										class="cut"
										type="range"
										min="0"
										max="100"
										step="0.5"
										aria-label="How much of the lab’s scan to show"
										:aria-valuetext="`${Math.round(cut)}% lab scan`"
										@pointerup="($event.target as HTMLInputElement).blur()"
									/>
									<span class="cut-line" aria-hidden="true"></span>
									<span class="tag left">Lab scan</span>
									<span class="tag right">My edit</span>
								</template>
							</div>
						</div>
					</div>

					<button type="button" class="round step back" :disabled="index === 0" aria-label="Previous frame" @click="go(index - 1)">
						<svg viewBox="0 0 256 256" aria-hidden="true" v-html="icons.caretLeft"></svg>
					</button>
					<button type="button" class="round step on" :disabled="index === list.length - 1" aria-label="Next frame" @click="go(index + 1)">
						<svg viewBox="0 0 256 256" aria-hidden="true" v-html="icons.caretRight"></svg>
					</button>

					<!-- The roll: a mark for each frame at the minute it was shot, over the film itself. -->
					<div class="film">
						<div v-if="clockOf" class="ticks" aria-hidden="true">
							<span>{{ clock(clockOf.first) }}</span>
							<span>{{ clock(clockOf.last) }}</span>
							<template v-for="(s, k) in reel" :key="s.key">
								<i v-if="s.y?.t" :class="{ now: k === reelAt }" :style="{ left: `${((s.y.t - clockOf.first) / (clockOf.last - clockOf.first)) * 100}%` }"></i>
							</template>
						</div>
						<div ref="strip" class="strip" :aria-label="`${shot.roll.title}, every frame`" role="group">
							<div class="celluloid">
								<button
									v-for="(s, k) in reel"
									:key="s.key"
									type="button"
									:aria-label="`Frame ${s.n}`"
									:aria-current="k === reelAt ? 'true' : undefined"
									@click="go(reelFrom + k)"
								>
									<img :src="s.thumb" alt="" loading="lazy" decoding="async" draggable="false" />
								</button>
							</div>
						</div>
					</div>
				</div>

				<aside class="side" aria-label="About this frame">
					<button type="button" class="grip" :aria-label="raised ? 'Lower the details' : 'Raise the details'" @click="toggleSheet"></button>
					<header>
						<h2>{{ shot.roll.title }}</h2>
						<p>
							Frame {{ shot.n }} of {{ shot.last }}<span v-if="shot.y?.t" class="glance"> · {{ clock(shot.y.t) }}</span>
						</p>
						<p v-if="shot.caption" class="caption">{{ shot.caption }}</p>
					</header>
					<div class="card-box">
						<FilmShotCard :shot="shot" :clock-of="clockOf" @go="follow" />
					</div>
				</aside>

				<div class="sr-only" aria-live="polite">Frame {{ shot.n }} of {{ shot.last }}, {{ shot.roll.title }}</div>
			</div>
		</Transition>
	</Teleport>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, shallowRef, watch } from 'vue';

import { caretLeft, caretRight, close as closeIcon, info } from '../IconPaths';
import FilmShotCard from './FilmShotCard.vue';
import { clock, rollClock, type Shot, type ShotLink } from './shot';

const icons = { close: closeIcon, info, caretLeft, caretRight };

const mounted = ref(false);
const isOpen = ref(false);
const overlay = ref<HTMLElement | null>(null);
const strip = ref<HTMLElement | null>(null);
const closeBtn = ref<HTMLElement | null>(null);

// What's being looked through: a roll, or everything filed on the desk. Built lazily by
// the desk, so a list of hundreds only makes the frames that are shown.
const list = shallowRef<number[]>([]);
let make: (i: number) => Shot = () => {
	throw new Error('The film lightbox opened with no frames.');
};
const index = ref(0);
const shotAt = (k: number) => make(list.value[k]);
const shot = computed(() => (isOpen.value && list.value.length ? shotAt(index.value) : null));

const slides = computed(() =>
	[-1, 0, 1].flatMap((off) => {
		const k = index.value + off;
		return k >= 0 && k < list.value.length ? [{ off, shot: shotAt(k) }] : [];
	})
);

/* ── The roll this frame is on: its run of the list ─────────────────────── */

const reelFrom = computed(() => {
	let k = index.value;
	while (k > 0 && shotAt(k - 1).roll === shot.value?.roll) k--;
	return k;
});
const reelTo = computed(() => {
	let k = index.value;
	while (k < list.value.length - 1 && shotAt(k + 1).roll === shot.value?.roll) k++;
	return k;
});
// Stepping within a roll leaves both ends alone, so the strip isn't rebuilt at every frame.
const reel = computed(() => list.value.slice(reelFrom.value, reelTo.value + 1).map(make));
const reelAt = computed(() => index.value - reelFrom.value);
const clockOf = computed(() => rollClock(reel.value));

async function centerStrip(smooth: boolean) {
	await nextTick();
	const el = strip.value;
	const now = el?.querySelector<HTMLElement>('[aria-current]');
	if (!el || !now) return;
	const to = now.getBoundingClientRect().left - el.getBoundingClientRect().left + el.scrollLeft;
	el.scrollTo({ left: to - (el.clientWidth - now.offsetWidth) / 2, behavior: smooth && !calm() ? 'smooth' : 'instant' });
}

/* ── The print ──────────────────────────────────────────────────────────── */

const loaded = reactive(new Set<string>());
const scanMode = ref(false);
/** Just the photograph: no card, no strip. */
const bare = ref(false);
const comparing = ref(false);
const cut = ref(50);
const comparable = computed(() => !!shot.value?.labScan);

const photoStyle = (s: Shot) => ({ '--w': s.w ?? 3, '--h': s.h ?? 2, '--cut': `${cut.value}%` });

/* ── Opening, stepping, closing ─────────────────────────────────────────── */

const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
let back: HTMLElement | null = null;

function open(frames: number[], at: number, of: (i: number) => Shot, opts: { scan?: boolean } = {}) {
	if (!frames.length) return;
	if (!isOpen.value) back = document.activeElement as HTMLElement | null;
	make = of;
	list.value = frames;
	index.value = Math.max(0, at);
	scanMode.value = !!opts.scan && !calm();
	bare.value = false;
	isOpen.value = true;
	document.body.style.overflow = 'hidden';
	void centerStrip(false);
	void nextTick(() => {
		overlay.value?.scrollTo({ top: 0 });
		closeBtn.value?.focus({ preventScroll: true });
	});
}

function close() {
	if (!isOpen.value) return;
	isOpen.value = false;
	comparing.value = false;
	dx.value = 0;
	raised.value = false;
	document.body.style.overflow = '';
	if (back?.isConnected) back.focus({ preventScroll: true });
	back = null;
}

function go(k: number) {
	if (k < 0 || k >= list.value.length) return;
	index.value = k;
}

watch(index, () => void centerStrip(true));

/** A way onward from the card. Opening another roll keeps the viewer up; the rest leave it. */
function follow(link: ShotLink) {
	link.run?.();
}

/* ── The sheet (small screens): the overlay scrolls, the print makes room ── */

const raised = ref(false);
function onScroll() {
	const el = overlay.value;
	if (!el) return;
	el.style.setProperty('--up', `${Math.max(0, el.scrollTop)}px`);
	raised.value = el.scrollTop > 40;
}
function toggleSheet() {
	const el = overlay.value;
	if (!el) return;
	el.scrollTo({ top: raised.value ? 0 : el.clientHeight * 0.46, behavior: calm() ? 'instant' : 'smooth' });
}

/* ── Touch: swipe between frames, tap for the photograph alone ──────────── */

const dx = ref(0);
let start: { x: number; y: number; at: number } | null = null;
let axis: 'x' | 'y' | null = null;
let touched = false;

function onTouchStart(e: TouchEvent) {
	touched = true;
	axis = null;
	// Two fingers, or a page already pinched in: that's looking closer, not stepping.
	const zoomed = (window.visualViewport?.scale ?? 1) > 1.02;
	const onCut = (e.target as HTMLElement).classList.contains('cut');
	start = e.touches.length === 1 && !zoomed && !onCut ? { x: e.touches[0].clientX, y: e.touches[0].clientY, at: e.timeStamp } : null;
	if (!start) dx.value = 0;
}

function onTouchMove(e: TouchEvent) {
	if (!start) return;
	const mx = e.touches[0].clientX - start.x;
	const my = e.touches[0].clientY - start.y;
	if (!axis && Math.hypot(mx, my) > 8) axis = Math.abs(mx) > Math.abs(my) ? 'x' : 'y';
	if (axis !== 'x') return;
	// Past either end the film pulls back.
	const end = (mx > 0 && index.value === 0) || (mx < 0 && index.value === list.value.length - 1);
	dx.value = end ? mx * 0.25 : mx;
}

function onTouchEnd(e: TouchEvent) {
	const moved = dx.value;
	const quick = start && e.timeStamp - start.at < 300;
	start = null;
	dx.value = 0;
	if (axis !== 'x' || e.type === 'touchcancel') return;
	if (Math.abs(moved) > (quick ? 30 : window.innerWidth * 0.25)) go(index.value + (moved < 0 ? 1 : -1));
}

function onPrintsClick(e: MouseEvent) {
	const target = e.target as HTMLElement;
	if (target.classList.contains('cut')) return;
	if (touched) {
		touched = false;
		// With the details up, a tap puts them down first.
		if (axis === null && raised.value) toggleSheet();
		else if (axis === null) bare.value = !bare.value;
		return;
	}
	if (!target.closest('.photo')) close();
}

/* ── Keys ───────────────────────────────────────────────────────────────── */

function trapFocus(e: KeyboardEvent) {
	const all = [...(overlay.value?.querySelectorAll<HTMLElement>('button, a[href], input') ?? [])].filter(
		(el) => !(el as HTMLButtonElement).disabled && el.getClientRects().length && getComputedStyle(el).visibility !== 'hidden'
	);
	if (!all.length) return;
	const inside = overlay.value!.contains(document.activeElement);
	const [from, to] = e.shiftKey ? [all[0], all[all.length - 1]] : [all[all.length - 1], all[0]];
	if (inside && document.activeElement !== from) return;
	e.preventDefault();
	to.focus();
}

function onKeydown(e: KeyboardEvent) {
	if (!isOpen.value) return;
	if (e.key === 'Tab') return trapFocus(e);
	if (e.metaKey || e.ctrlKey || e.altKey) return;
	const onCut = (e.target as HTMLElement).classList?.contains('cut');
	if (e.key === 'Escape') close();
	else if (e.key === 'ArrowLeft' && !onCut) go(index.value - 1);
	else if (e.key === 'ArrowRight' && !onCut) go(index.value + 1);
	else if (e.key === 'i') bare.value = !bare.value;
	else if (e.key === 'c' && comparable.value) comparing.value = !comparing.value;
	else return;
	e.preventDefault();
}

onMounted(() => {
	mounted.value = true;
	window.addEventListener('keydown', onKeydown);
});
onBeforeUnmount(() => {
	window.removeEventListener('keydown', onKeydown);
	if (isOpen.value) document.body.style.overflow = '';
});

defineExpose({ open, close });
</script>

<style scoped>
/*
 * Always a dark room, whatever the page's theme: fixed warm-black ink.
 * Small screens first: the overlay scrolls, with the stage stuck to its top and
 * the sheet coming up over it. --up is how far (onScroll).
 */
.overlay {
	--peek: calc(5.9rem + env(safe-area-inset-bottom));
	--film-h: 6.6rem;
	--lit: #f2c14e;
	position: fixed;
	inset: 0;
	z-index: 100000;
	overflow: hidden auto;
	overscroll-behavior: contain;
	scroll-snap-type: y proximity;
	scrollbar-width: none;
	background: #0c0b0a;
	color: #f3efe9;
	font-family: var(--font-body, Georgia, serif);
	-webkit-tap-highlight-color: transparent;
}

.overlay::-webkit-scrollbar,
.strip::-webkit-scrollbar {
	display: none;
}

button {
	color: inherit;
	font: inherit;
	cursor: pointer;
}

:focus-visible {
	outline: 2px solid var(--lit);
	outline-offset: 2px;
}

.backdrop {
	position: fixed;
	inset: 0;
	overflow: hidden;
	pointer-events: none;
}

.ambient {
	position: absolute;
	inset: -10%;
	background-position: center;
	background-size: cover;
	filter: blur(64px) saturate(1.2) brightness(0.36);
	transform: scale(1.1);
}

/* ── Stage ── */

.stage {
	position: sticky;
	top: 0;
	height: calc(100% - var(--peek));
	/* The frames either side wait just out of view. */
	overflow-x: clip;
	scroll-snap-align: start;
	transition: height 0.35s cubic-bezier(0.32, 0.72, 0, 1);
}

.bar {
	position: absolute;
	z-index: 3;
	inset: calc(0.6rem + env(safe-area-inset-top)) 0.9rem auto;
	display: flex;
	align-items: center;
	gap: 0.6rem;
	pointer-events: none;
}

.bar > * {
	pointer-events: auto;
}

.gap {
	flex: 1;
	pointer-events: none;
}

.pill,
.round {
	display: inline-flex;
	align-items: center;
	justify-content: center;
	height: 2.75rem;
	padding: 0;
	border: 1px solid rgba(255, 255, 255, 0.16);
	border-radius: 99px;
	background: rgba(20, 18, 16, 0.5);
	backdrop-filter: blur(14px) saturate(1.4);
	-webkit-backdrop-filter: blur(14px) saturate(1.4);
	transition: opacity 0.3s ease, background 0.2s ease, border-color 0.2s ease;
}

.pill {
	padding-inline: 1.1rem;
	font-size: 0.9375rem;
}

.round {
	width: 2.75rem;
}

.round svg {
	width: 1.25rem;
	height: 1.25rem;
	fill: currentColor;
	stroke: currentColor;
}

.pill[aria-pressed='true'],
.info[aria-pressed='true'] {
	background: rgba(243, 239, 233, 0.92);
	border-color: transparent;
	color: #17130f;
}

/* On a phone a tap on the photograph does this. */
.info,
.step {
	display: none;
}

.prints {
	position: absolute;
	inset: calc(4rem + env(safe-area-inset-top)) 0 max(var(--film-h), min(var(--up, 0px), 46svh) + 0.9rem);
	container-type: size;
	touch-action: pan-y pinch-zoom;
	transition: inset 0.35s cubic-bezier(0.32, 0.72, 0, 1);
}

/* The sheet moves the print itself: no easing on top of the finger. */
.overlay:not(.bare) .prints {
	transition: none;
}

.slide {
	position: absolute;
	inset: 0;
	display: grid;
	place-items: center;
	transform: translateX(calc(var(--off) * (100% + 1rem) + var(--dx)));
	transition: transform 0.36s cubic-bezier(0.22, 1, 0.36, 1);
}

.swiping .slide {
	transition: none;
}

.photo {
	position: relative;
	overflow: hidden;
	width: min(100cqw, 100cqh * var(--w) / var(--h));
	aspect-ratio: var(--w) / var(--h);
	background: #17130f;
	box-shadow: 0 8px 24px rgba(0, 0, 0, 0.45), 0 28px 70px rgba(0, 0, 0, 0.5);
	user-select: none;
	-webkit-user-select: none;
}

.photo img,
.thumb {
	position: absolute;
	inset: 0;
	width: 100%;
	height: 100%;
	object-fit: cover;
}

.photo > img {
	opacity: 0;
	transition: opacity 0.4s ease;
}

.photo.loaded > img:not(.lab),
.photo > .lab.ready {
	opacity: 1;
}

.thumb {
	background-position: center;
	background-size: cover;
	filter: blur(16px);
	transform: scale(1.05);
}

/* ── Lab scan against the edit ── */

.photo > .lab {
	clip-path: inset(0 calc(100% - var(--cut)) 0 0);
}

.cut {
	position: absolute;
	inset: 0;
	width: 100%;
	height: 100%;
	margin: 0;
	opacity: 0;
	appearance: none;
	-webkit-appearance: none;
	cursor: ew-resize;
	touch-action: pan-y;
}

/* A hair-wide thumb, so the cut is exactly where the pointer is. */
.cut::-webkit-slider-thumb {
	-webkit-appearance: none;
	width: 1px;
	height: 100vh;
}

.cut::-moz-range-thumb {
	width: 1px;
	height: 100vh;
	border: 0;
}

.cut-line {
	position: absolute;
	inset: 0 auto 0 var(--cut);
	width: 2px;
	margin-left: -1px;
	background: #fff;
	box-shadow: 0 0 8px rgba(0, 0, 0, 0.5);
	pointer-events: none;
}

.cut-line::after {
	content: '‹ ›';
	position: absolute;
	top: 50%;
	left: 50%;
	display: grid;
	place-items: center;
	width: 2.4rem;
	height: 2.4rem;
	padding-bottom: 0.15rem;
	border-radius: 50%;
	background: #fff;
	box-shadow: 0 2px 10px rgba(0, 0, 0, 0.5);
	color: #17130f;
	font: 600 1.1rem/1 system-ui, sans-serif;
	translate: -50% -50%;
}

.cut:focus-visible + .cut-line::after {
	outline: 3px solid var(--lit);
}

.tag {
	position: absolute;
	bottom: 0.6rem;
	padding: 0.15rem 0.65rem;
	border-radius: 99px;
	background: rgba(0, 0, 0, 0.62);
	font-size: 0.875rem;
	pointer-events: none;
}

.left {
	left: 0.6rem;
}

.right {
	right: 0.6rem;
}

/* ── The strip ── */

.film {
	position: absolute;
	inset: auto 0 0;
	transition: opacity 0.3s ease, visibility 0.3s;
}

.ticks {
	position: relative;
	display: flex;
	justify-content: space-between;
	align-items: flex-start;
	height: 1.75rem;
	margin: 0 1rem 0.3rem;
	border-bottom: 1px solid rgba(255, 255, 255, 0.22);
	color: #c4bdb4;
	font-size: 0.8125rem;
	line-height: 1;
}

.ticks i {
	position: absolute;
	bottom: 0;
	width: 1px;
	height: 0.5rem;
	background: rgba(255, 255, 255, 0.5);
}

.ticks .now {
	z-index: 1;
	width: 3px;
	height: 0.95rem;
	margin-left: -1px;
	border-radius: 2px 2px 0 0;
	background: var(--lit);
}

.strip {
	overflow-x: auto;
	overscroll-behavior-x: contain;
	scrollbar-width: none;
	background: #1a110a;
}

.celluloid {
	--hole: linear-gradient(90deg, transparent 0.4rem, rgba(243, 230, 208, 0.72) 0.4rem 0.85rem, transparent 0.85rem);
	display: flex;
	gap: 0.35rem;
	width: max-content;
	min-width: 100%;
	padding: 0.75rem 50vw;
	background: var(--hole) 0 0.22rem / 1.25rem 0.34rem repeat-x, var(--hole) 0 calc(100% - 0.22rem) / 1.25rem 0.34rem repeat-x;
}

.celluloid button {
	flex: none;
	width: 4.1rem;
	height: 2.73rem;
	padding: 0;
	border: 0;
	border-radius: 1px;
	overflow: hidden;
	background: #2b2019;
	opacity: 0.58;
	transition: opacity 0.2s ease;
}

.celluloid img {
	display: block;
	width: 100%;
	height: 100%;
	object-fit: cover;
}

.celluloid [aria-current] {
	opacity: 1;
	outline: 2px solid var(--lit);
	outline-offset: 0;
}

/* ── The card: a sheet here ── */

.side {
	position: relative;
	z-index: 2;
	min-height: calc(46svh + var(--peek));
	padding: 0 1.25rem calc(1.5rem + env(safe-area-inset-bottom));
	border-radius: 1.1rem 1.1rem 0 0;
	background: rgba(19, 17, 15, 0.94);
	backdrop-filter: blur(24px);
	-webkit-backdrop-filter: blur(24px);
	box-shadow: 0 -1px 0 rgba(255, 255, 255, 0.12), 0 -18px 40px rgba(0, 0, 0, 0.35);
	transition: transform 0.35s cubic-bezier(0.32, 0.72, 0, 1), visibility 0.35s;
}

/* Where the sheet rests when raised (the print above, the details below): this far up from the stage's end. */
.side {
	scroll-snap-align: start;
	scroll-margin-top: calc(54svh - var(--peek));
}

/* The whole top of the sheet is the handle. */
.grip {
	position: absolute;
	inset: 0 0 auto;
	z-index: 1;
	height: 5.9rem;
	padding: 0;
	border: 0;
	background: none;
}

.grip::before {
	content: '';
	position: absolute;
	top: 0.5rem;
	left: 50%;
	width: 2.25rem;
	height: 4px;
	border-radius: 2px;
	background: rgba(255, 255, 255, 0.26);
	translate: -50% 0;
}

header {
	padding-top: 1.35rem;
	padding-bottom: 1.1rem;
}

h2 {
	margin: 0;
	color: inherit;
	font-family: var(--font-brand, Georgia, serif);
	font-size: 1.1875rem;
	font-weight: 500;
	line-height: 1.25;
	display: -webkit-box;
	-webkit-box-orient: vertical;
	-webkit-line-clamp: 1;
	line-clamp: 1;
	overflow: hidden;
}

header p {
	margin: 0.25rem 0 0;
	color: #aba49b;
	font-size: 0.9375rem;
	line-height: 1.4;
}

/* Raised, there's room for a long title. */
.raised h2 {
	-webkit-line-clamp: none;
	line-clamp: none;
}

/* …and the card says the time larger right below. */
.glance {
	transition: opacity 0.25s ease;
}

.raised .glance {
	opacity: 0;
}

header .caption {
	margin-top: 0.6rem;
	color: rgba(243, 239, 233, 0.86);
	font-size: 1.0625rem;
	font-style: italic;
}

.card-box {
	container: card / inline-size;
}

/* ── The photograph alone ── */

.bare {
	overflow: hidden;
}

.bare .stage {
	height: 100%;
}

.bare .prints {
	inset-block: 0;
}

.bare .film,
.bare .side {
	opacity: 0;
	visibility: hidden;
}

.bare .side {
	opacity: 1;
	transform: translateY(40%);
}

.bare .bar .pill {
	opacity: 0;
	pointer-events: none;
}

/* ── A computer, or a tablet on its side: the card stands beside the print ── */

@media (min-width: 60rem), (orientation: landscape) and (min-width: 40rem) {
	.overlay {
		--film-h: 9rem;
		--rail: clamp(17rem, 27vw, 23rem);
		display: grid;
		grid-template: minmax(0, 1fr) / minmax(0, 1fr) var(--rail);
		overflow: hidden;
		transition: grid-template-columns 0.35s cubic-bezier(0.32, 0.72, 0, 1);
	}

	.stage {
		position: relative;
		height: auto;
	}

	.bar {
		inset: 1rem 1.25rem auto;
	}

	.info,
	.step {
		display: inline-flex;
	}

	.prints {
		inset: 4.75rem 4.75rem calc(var(--film-h) + 0.5rem);
	}

	.overlay:not(.bare) .prints {
		transition: inset 0.35s cubic-bezier(0.32, 0.72, 0, 1);
	}

	/* A short step and a fade rather than a whole screen's slide. */
	.slide {
		transform: translateX(calc(var(--off) * 2rem + var(--dx)));
		opacity: 0;
		pointer-events: none;
		transition: transform 0.32s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.26s ease;
	}

	.slide.now {
		opacity: 1;
		pointer-events: auto;
	}

	.step {
		position: absolute;
		z-index: 2;
		top: calc((100% - var(--film-h) + 4.25rem) / 2);
		translate: 0 -50%;
	}

	.step:disabled {
		opacity: 0.25;
		cursor: default;
	}

	.back {
		left: 1rem;
	}

	.on {
		right: 1rem;
	}

	.ticks {
		margin-inline: 1.25rem;
	}

	.celluloid {
		padding-block: 0.95rem;
	}

	.celluloid button {
		width: 5.6rem;
		height: 3.73rem;
	}

	.side {
		min-height: 0;
		overflow-y: auto;
		overscroll-behavior: contain;
		padding: 1.4rem 1.6rem 2rem;
		border-radius: 0;
		border-left: 1px solid rgba(255, 255, 255, 0.12);
		background: rgba(15, 13, 12, 0.84);
		box-shadow: none;
		scrollbar-width: thin;
		scrollbar-color: rgba(255, 255, 255, 0.2) transparent;
	}

	.grip,
	.glance {
		display: none;
	}

	header {
		padding-top: 0;
	}

	h2 {
		display: block;
		overflow: visible;
		font-size: 1.375rem;
	}

	.bare {
		grid-template-columns: minmax(0, 1fr) 0rem;
	}

	.bare .prints {
		inset: 1rem 4.75rem;
	}

	.bare .side {
		transform: translateX(2rem);
		width: var(--rail);
	}

	.bare .step {
		top: 50%;
	}
}

@media (hover: hover) {
	.round:hover:not(:disabled),
	.pill:hover {
		border-color: rgba(255, 255, 255, 0.36);
	}

	.celluloid button:hover {
		opacity: 0.9;
	}
}

/* A phone on its side: the print needs the height more than the strip does. */
@media (orientation: landscape) and (max-height: 32rem) {
	.film {
		display: none;
	}

	.prints {
		inset: 3.8rem 4.25rem 0.75rem;
	}

	.bar {
		inset: 0.6rem 0.75rem auto;
	}

	.step {
		top: 50%;
	}

	.back {
		left: 0.75rem;
	}

	.on {
		right: 0.75rem;
	}
}

/* ── Scanning a negative into the positive ── */

.scan-negative {
	position: absolute;
	inset: 0;
	opacity: 0;
	pointer-events: none;
}

.scan-negative.running {
	opacity: 1;
	animation: scan-reveal 1.9s 0.35s cubic-bezier(0.5, 0, 0.25, 1) forwards;
}

@keyframes scan-reveal {
	from {
		clip-path: inset(0);
	}
	to {
		clip-path: inset(100% 0 0 0);
	}
}

.scan-bar {
	position: absolute;
	inset: 0 -1% auto;
	height: 3px;
	opacity: 0;
	background: linear-gradient(90deg, transparent, rgba(255, 250, 236, 0.95) 12% 88%, transparent);
	box-shadow: 0 0 14px 4px rgba(255, 238, 205, 0.55), 0 0 48px 10px rgba(255, 226, 180, 0.25);
	pointer-events: none;
}

.scan-bar.running {
	animation: scan-bar 1.9s 0.35s cubic-bezier(0.5, 0, 0.25, 1) forwards;
}

@keyframes scan-bar {
	0% {
		top: 0;
		opacity: 1;
	}
	94% {
		opacity: 1;
	}
	100% {
		top: 100%;
		opacity: 0;
	}
}

/* ── Coming and going ── */

.box-enter-active,
.box-leave-active {
	transition: opacity 0.28s ease;
}

.box-enter-from,
.box-leave-to {
	opacity: 0;
}

.box-enter-active .prints {
	animation: settle 0.45s cubic-bezier(0.22, 1, 0.36, 1);
}

@keyframes settle {
	from {
		transform: scale(0.97) translateY(10px);
	}
}

.ambient-enter-active,
.ambient-leave-active {
	transition: opacity 0.7s ease;
}

.ambient-enter-from,
.ambient-leave-to {
	opacity: 0;
}

.sr-only {
	position: absolute;
	width: 1px;
	height: 1px;
	overflow: hidden;
	clip-path: inset(50%);
	white-space: nowrap;
}

@media (prefers-reduced-motion: reduce) {
	.overlay,
	.overlay * {
		transition: none !important;
		animation: none !important;
	}
}
</style>
