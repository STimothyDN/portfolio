<!-- Everything the logbook shares about one frame: when, with what, and where its roll has been. -->
<template>
	<div class="card">
		<section v-if="shot.y?.t" class="when">
			<p class="time">{{ clock(shot.y.t) }}</p>
			<p class="dim">{{ longDay(shot.y.t) }}<template v-if="shot.e?.pl"> · {{ shot.e.pl }}</template></p>
			<p v-if="into" class="dim">{{ into }}</p>
			<figure v-if="sun" class="sun">
				<svg viewBox="0 0 300 74" aria-hidden="true">
					<path d="M8 64 Q150 -48 292 64" class="arc" />
					<line x1="0" x2="300" y1="64" y2="64" class="ground" />
					<g :style="{ opacity: sun.up ? 1 : 0.45 }">
						<circle :cx="sun.x" :cy="sun.y" r="15" class="glow" />
						<circle :cx="sun.x" :cy="sun.y" r="6.5" class="disc" />
					</g>
				</svg>
				<div class="rise-set">
					<span><span class="sr-only">Sunrise </span>{{ minuteClock(shot.y.s![1]) }}</span>
					<span><span class="sr-only">Sunset </span>{{ minuteClock(shot.y.s![2]) }}</span>
				</div>
				<figcaption>{{ sunLine(shot.y.s!, shot.y.t) }}</figcaption>
			</figure>
		</section>

		<section>
			<dl class="kit">
				<div>
					<dt>Camera</dt>
					<dd>{{ shot.roll.cameraLabel }}<small v-if="shot.roll.story?.nickname">Nicknamed “{{ shot.roll.story.nickname }}”</small></dd>
				</div>
				<div v-if="lens.name || lens.settings">
					<dt>{{ lens.name ? 'Lens' : 'Settings' }}</dt>
					<dd>{{ lens.name ?? lens.settings }}<small v-if="lens.name && lens.settings">{{ lens.settings }}</small></dd>
				</div>
				<div>
					<dt>Film</dt>
					<dd>{{ shot.roll.stockLabel }}<small v-for="note in filmNotes(shot.roll)" :key="note">{{ note }}</small></dd>
				</div>
				<div v-if="!trip">
					<dt>Developed</dt>
					<dd>{{ longDate(shot.roll.developed) }}<small>{{ shot.roll.labLabel }}</small></dd>
				</div>
				<div v-if="shot.e?.pl && !shot.y?.t">
					<dt>Place</dt>
					<dd>{{ shot.e.pl }}</dd>
				</div>
			</dl>
		</section>

		<section v-if="shot.tone">
			<h3>Tones in the scan</h3>
			<div class="tone" aria-hidden="true"><i v-for="(v, k) in shot.tone" :key="k" :style="{ left: `${v * 100}%` }"></i></div>
			<p class="dim">{{ toneLine(shot.tone) }}</p>
		</section>

		<section v-if="trip">
			<h3>This roll’s trip</h3>
			<div v-if="trip.legs.length > 1" class="legs" aria-hidden="true">
				<i v-for="leg in trip.legs" :key="leg.name" :data-leg="leg.name" :title="`${leg.name}: ${leg.days} days`" :style="{ flexGrow: Math.max(leg.days, 1) }"></i>
			</div>
			<ol class="trip">
				<li v-for="stop in trip.stops" :key="stop.label">
					<span>{{ stop.label }}</span>
					<time :datetime="stop.on">{{ shortDate(stop.on) }}</time>
				</li>
			</ol>
		</section>

		<nav v-if="shot.links.length" class="links" aria-label="More from the logbook">
			<template v-for="link in shot.links" :key="link.label">
				<a v-if="link.href" :href="link.href" target="_blank" rel="noopener"><span>{{ link.label }}</span><span aria-hidden="true">↗</span></a>
				<button v-else type="button" @click="$emit('go', link)"><span>{{ link.label }}</span><span aria-hidden="true">→</span></button>
			</template>
		</nav>
	</div>
</template>

<script setup lang="ts">
import { computed } from 'vue';

import { clock, filmNotes, lensOf, longDate, longDay, minuteClock, shortDate, span, sunLine, toneLine, tripOf, type RollClock, type Shot, type ShotLink } from './shot';

const props = defineProps<{ shot: Shot; clockOf: RollClock | null }>();
defineEmits<{ go: [link: ShotLink] }>();

const lens = computed(() => lensOf(props.shot));
const trip = computed(() => tripOf(props.shot.roll, props.clockOf?.whole ? span(props.clockOf.last - props.clockOf.first) : undefined));

const into = computed(() => {
	const t = props.shot.y?.t;
	const c = props.clockOf;
	if (!t || !c?.whole) return '';
	return t === c.first ? 'The first frame of the roll' : `${span(t - c.first)} into the roll`;
});

/** The sun's place on the day's arc (the path in the SVG, as a curve); below the ground before sunrise and after sunset. */
const sun = computed(() => {
	const { t, s } = props.shot.y ?? {};
	if (!t || !s) return null;
	const [up, rise, set] = s;
	const raw = ((t % 86_400) / 60 - rise) / (set - rise || 1);
	const p = Math.min(1, Math.max(0, raw));
	return { x: 8 + 284 * p, y: up < 0 ? 70 : 64 - 224 * p * (1 - p), up: up >= 0 };
});
</script>

<style scoped>
.card {
	display: grid;
	color: #f3efe9;
	font-family: var(--font-body, Georgia, serif);
	font-size: 1rem;
	line-height: 1.4;
}

section {
	padding-block: 1.1rem;
	border-top: 1px solid rgba(255, 255, 255, 0.12);
}

p,
dl,
dd,
ol,
figure {
	margin: 0;
}

.dim,
dt,
h3,
small,
figcaption,
.rise-set,
.trip time {
	color: #aba49b;
	font-size: 0.9375rem;
}

h3 {
	margin: 0;
	font-family: inherit;
	font-weight: 400;
	line-height: inherit;
}

.time {
	margin-bottom: 0.35rem;
	font-family: var(--font-brand, Georgia, serif);
	font-size: 2.75rem;
	line-height: 1;
	letter-spacing: -0.01em;
}

.sun {
	margin-top: 0.6rem;
}

.sun svg {
	display: block;
	width: 100%;
	overflow: visible;
}

.arc {
	fill: none;
	stroke: rgba(255, 255, 255, 0.3);
	stroke-width: 1.5;
	stroke-dasharray: 2 5;
}

.ground {
	stroke: rgba(255, 255, 255, 0.28);
}

.glow {
	fill: rgba(242, 193, 78, 0.2);
}

.disc {
	fill: #f2c14e;
}

.rise-set {
	display: flex;
	justify-content: space-between;
	margin-top: 0.15rem;
}

figcaption {
	margin-top: 0.15rem;
	color: #f3efe9;
}

.kit {
	display: grid;
	gap: 0.8rem 1.25rem;
}

dd {
	font-size: 1.0625rem;
	line-height: 1.3;
	overflow-wrap: anywhere;
}

small {
	display: block;
}

.tone {
	position: relative;
	height: 0.6rem;
	margin: 0.6rem 0 0.5rem;
	border: 1px solid rgba(255, 255, 255, 0.16);
	border-radius: 99px;
	background: linear-gradient(90deg, #000, #fff);
}

.tone i {
	position: absolute;
	top: -0.3rem;
	bottom: -0.3rem;
	width: 2px;
	margin-left: -1px;
	background: #f2c14e;
	box-shadow: 0 0 0 1px rgba(0, 0, 0, 0.45);
}

.legs {
	display: flex;
	gap: 3px;
	margin: 0.6rem 0 0.5rem;
}

.legs i {
	flex-basis: 0.3rem;
	height: 0.6rem;
	border-radius: 2px;
	background: #5b7fa6;
}

.legs [data-leg='In the camera'] {
	background: #f2c14e;
}

.legs [data-leg='At the lab'] {
	background: #d8694a;
}

.legs [data-leg='Waiting for negatives'] {
	background: #8a9a5b;
}

.trip {
	padding: 0;
	list-style: none;
}

.trip li {
	display: flex;
	justify-content: space-between;
	gap: 1rem;
	padding-block: 0.2rem;
}

.trip time {
	flex: none;
}

.links {
	border-top: 1px solid rgba(255, 255, 255, 0.12);
}

.links > * {
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 1rem;
	width: 100%;
	min-height: 2.875rem;
	padding: 0.4rem 0;
	border: 0;
	border-bottom: 1px solid rgba(255, 255, 255, 0.12);
	background: none;
	color: inherit;
	font: inherit;
	text-align: left;
	text-decoration: none;
	cursor: pointer;
}

.links > *:hover {
	color: #f2c14e;
}

.links > *:focus-visible {
	outline: 2px solid #f2c14e;
	outline-offset: 2px;
}

/* Wide enough for pairs (a phone's sheet, a tablet's): kit reads across. */
@container card (min-width: 20rem) {
	.kit {
		grid-template-columns: repeat(2, minmax(0, 1fr));
	}
}

@container card (min-width: 40rem) {
	.card {
		grid-template-columns: repeat(2, minmax(0, 1fr));
		column-gap: 2.5rem;
		align-items: start;
	}

	.links {
		grid-column: 1 / -1;
	}
}

.sr-only {
	position: absolute;
	width: 1px;
	height: 1px;
	overflow: hidden;
	clip-path: inset(50%);
	white-space: nowrap;
}
</style>
