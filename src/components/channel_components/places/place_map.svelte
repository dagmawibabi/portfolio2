<script lang="ts" module>
	// Leaflet 1.9.4 from unpkg, loaded once per page view (no npm dependency).
	const LEAFLET_JS = {
		src: 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js',
		integrity: 'sha256-20nQCchB9co0qIjJZRGuk2/Z9VM+kNiyxNV1lvTlZBo='
	};
	const LEAFLET_CSS = {
		href: 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css',
		integrity: 'sha256-p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY='
	};
	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	type LeafletNS = any;
	let loading: Promise<LeafletNS> | null = null;

	function loadLeaflet(): Promise<LeafletNS> {
		// eslint-disable-next-line @typescript-eslint/no-explicit-any
		const w = window as any;
		if (w.L?.map) return Promise.resolve(w.L);
		loading ??= new Promise((resolve, reject) => {
			if (!document.querySelector(`link[href="${LEAFLET_CSS.href}"]`)) {
				const css = document.createElement('link');
				css.rel = 'stylesheet';
				css.href = LEAFLET_CSS.href;
				css.integrity = LEAFLET_CSS.integrity;
				css.crossOrigin = '';
				document.head.appendChild(css);
			}
			const s = document.createElement('script');
			s.src = LEAFLET_JS.src;
			s.integrity = LEAFLET_JS.integrity;
			s.crossOrigin = '';
			s.async = true;
			s.onload = () => (w.L?.map ? resolve(w.L) : reject(new Error('Leaflet missing')));
			s.onerror = () => {
				loading = null;
				s.remove();
				reject(new Error('Leaflet failed to load'));
			};
			document.head.appendChild(s);
		});
		return loading;
	}

	/** Bounds of the city view (Addis Ababa); far-away places are reached by selecting them. */
	export const CITY = { s: 8.84, n: 9.14, w: 38.64, e: 38.9 };
	export const inCity = (lat: number, lng: number) => lat > CITY.s && lat < CITY.n && lng > CITY.w && lng < CITY.e;
</script>

<script lang="ts">
	import { onMount } from 'svelte';
	import { Maximize2, Plus, Minus } from 'lucide-svelte';
	import { env } from '$env/dynamic/public';
	import type { Place } from '../../../routes/places/+page.server';
	import { pinned } from './kinds';

	let {
		places,
		visible,
		selected = null,
		hot = null,
		inset = 0,
		onselect,
		onhover
	}: {
		places: Place[];
		/** keys passing the current filters; the rest are dimmed */
		visible: Set<string>;
		selected?: string | null;
		hot?: string | null;
		/** px of the map covered on the right by the detail panel, so fly-tos stay in view */
		inset?: number;
		onselect: (key: string) => void;
		onhover: (key: string | null) => void;
	} = $props();

	const pins = $derived(places.filter(pinned));
	// static fallback (SSR / no script): pins projected into the city frame
	const fallbackPins = $derived(
		pins
			.filter((p) => inCity(p.lat!, p.lng!))
			.map((p) => ({
				key: p.key,
				x: ((p.lng! - CITY.w) / (CITY.e - CITY.w)) * 100,
				y: ((CITY.n - p.lat!) / (CITY.n - CITY.s)) * 100,
				approx: p.approx
			}))
	);

	let el: HTMLDivElement | undefined = $state();
	let status = $state<'idle' | 'ready' | 'error'>('idle');
	let L: LeafletNS = null;
	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	let map: any = null;
	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	let tiles: any = null;
	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	const markers = new Map<string, any>();

	const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
	const isDark = () => document.documentElement.classList.contains('dark');
	let osmFallback = $state(false);

	function setTiles() {
		if (!map) return;
		const style = isDark() ? 'dark_all' : 'light_all';
		if (tiles?.options.style === style) return;
		tiles?.remove();
		const osm = '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors';
		const key = env.PUBLIC_CARTO_KEY;
		if (key) {
			// CARTO's monochrome Positron / Dark Matter basemaps (key from PUBLIC_CARTO_KEY)
			osmFallback = false;
			tiles = L.tileLayer(`https://basemaps.cartocdn.com/${style}/{z}/{x}/{y}{r}.png?key=${encodeURIComponent(key)}`, {
				style,
				maxZoom: 20,
				attribution: `${osm} &copy; <a href="https://carto.com/attributions" target="_blank" rel="noopener">CARTO</a>`
			}).addTo(map);
		} else {
			// No key: OpenStreetMap's own tiles, made monochrome (and inverted in dark mode) in CSS.
			osmFallback = true;
			tiles = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
				style,
				maxZoom: 19,
				attribution: osm
			}).addTo(map);
		}
	}

	function cityBounds() {
		const ps = pins.filter((p) => inCity(p.lat!, p.lng!));
		return ps.length ? L.latLngBounds(ps.map((p) => [p.lat, p.lng])) : L.latLngBounds([CITY.s, CITY.w], [CITY.n, CITY.e]);
	}

	export function fitCity() {
		if (!map) return;
		map.flyToBounds(cityBounds(), {
			paddingTopLeft: [40, 40],
			paddingBottomRight: [40 + inset, 40],
			duration: reduced() ? 0 : 0.8,
			animate: !reduced()
		});
	}

	function init() {
		map = L.map(el, {
			zoomControl: false,
			attributionControl: true,
			minZoom: 4,
			maxZoom: 19,
			zoomSnap: 0.25,
			fadeAnimation: !reduced(),
			zoomAnimation: !reduced()
		});
		map.attributionControl.setPrefix(false);
		setTiles();
		map.fitBounds(cityBounds(), { padding: [32, 32] });

		for (const p of pins) {
			const icon = L.divIcon({
				className: `pl-pin${p.approx ? ' is-approx' : ''}`,
				html: '<span class="pl-pulse"></span><span class="pl-dot"></span>',
				iconSize: [28, 28],
				iconAnchor: [14, 14]
			});
			const m = L.marker([p.lat, p.lng], { icon, keyboard: true, alt: p.name, riseOnHover: true })
				.addTo(map)
				.bindTooltip(p.name + (p.approx ? ' · approx.' : ''), {
					direction: 'top',
					offset: [0, -12],
					className: 'pl-tip'
				});
			m.on('click', () => onselect(p.key));
			m.on('mouseover', () => onhover(p.key));
			m.on('mouseout', () => onhover(null));
			// keyboard: Leaflet focuses markers and turns Enter into a click
			const node = m.getElement();
			node?.setAttribute('aria-label', `${p.name}, ${p.posts.length} post${p.posts.length > 1 ? 's' : ''}`);
			markers.set(p.key, m);
		}
	}

	onMount(() => {
		let dead = false;
		const mo = new MutationObserver(setTiles);
		loadLeaflet()
			.then((lib) => {
				if (dead || !el) return;
				L = lib;
				init();
				status = 'ready';
				mo.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
			})
			.catch(() => (status = 'error'));
		const ro = new ResizeObserver(() => map?.invalidateSize());
		if (el) ro.observe(el);
		return () => {
			dead = true;
			mo.disconnect();
			ro.disconnect();
			map?.remove();
			map = null;
			markers.clear();
		};
	});

	// pin states: dimmed by filters, hot on hover, on when selected
	$effect(() => {
		if (status !== 'ready') return;
		for (const [key, m] of markers) {
			const node: HTMLElement | undefined = m.getElement();
			if (!node) continue;
			const isOn = key === selected;
			const isHot = key === hot;
			node.classList.toggle('is-dim', !visible.has(key) && !isOn);
			node.classList.toggle('is-hot', isHot);
			node.classList.toggle('is-on', isOn);
			m.setZIndexOffset(isOn ? 1000 : isHot ? 900 : 0);
			if (isHot && !isOn) m.openTooltip();
			else if (!isOn) m.closeTooltip();
		}
	});

	// fly to the selected place, keeping it clear of the detail panel
	$effect(() => {
		if (status !== 'ready' || !selected) return;
		const m = markers.get(selected);
		const p = pins.find((x) => x.key === selected);
		if (!m || !p) return;
		const zoom = p.kind === 'city' ? 12 : p.approx ? 14.5 : 16.5;
		const target = map.unproject(map.project([p.lat, p.lng], zoom).add([inset / 2, 0]), zoom);
		if (reduced()) map.setView(target, zoom, { animate: false });
		else map.flyTo(target, zoom, { duration: inCity(p.lat!, p.lng!) ? 0.9 : 1.6 });
		m.openTooltip();
	});

	const zoom = (d: number) => map?.setZoom(map.getZoom() + d);
</script>

<div class="pm" class:ready={status === 'ready'} class:osm={osmFallback}>
	<!-- static fallback, replaced by the live map once Leaflet loads -->
	<div class="fallback" aria-hidden="true">
		<div class="grid"></div>
		{#each fallbackPins as p (p.key)}
			<span
				class="fpin"
				class:approx={p.approx}
				class:dim={!visible.has(p.key)}
				class:on={p.key === selected || p.key === hot}
				style="left:{p.x}%; top:{p.y}%"
			></span>
		{/each}
		<span class="flabel">
			{#if status === 'error'}Map tiles couldn’t load — the list still works.{:else}Loading map…{/if}
		</span>
	</div>

	<div bind:this={el} class="leaf" role="application" aria-label="Map of places" aria-hidden={status !== 'ready'}></div>

	{#if status === 'ready'}
		<div class="ctrls">
			<button type="button" onclick={() => zoom(1)} aria-label="Zoom in"><Plus size={15} /></button>
			<button type="button" onclick={() => zoom(-1)} aria-label="Zoom out"><Minus size={15} /></button>
			<button type="button" onclick={fitCity} aria-label="Show the whole city" title="Whole city"><Maximize2 size={14} /></button>
		</div>
	{/if}
</div>

<style>
	.pm {
		position: relative;
		width: 100%;
		height: 100%;
		overflow: hidden;
		background: var(--map-bg);
		isolation: isolate;
	}
	.leaf {
		position: absolute;
		inset: 0;
		opacity: 0;
		transition: opacity 0.6s var(--ease);
		background: transparent;
		font: inherit;
		z-index: 1;
	}
	.ready .leaf {
		opacity: 1;
	}
	.fallback {
		position: absolute;
		inset: 0;
		transition: opacity 0.6s var(--ease);
	}
	.ready .fallback {
		opacity: 0;
		pointer-events: none;
	}
	.grid {
		position: absolute;
		inset: 0;
		background-image:
			linear-gradient(var(--line) 1px, transparent 1px),
			linear-gradient(90deg, var(--line) 1px, transparent 1px);
		background-size: 48px 48px;
		mask-image: radial-gradient(ellipse at center, black 40%, transparent 85%);
	}
	.fpin {
		position: absolute;
		width: 9px;
		height: 9px;
		margin: -4.5px 0 0 -4.5px;
		border-radius: 50%;
		background: var(--accent);
		box-shadow: 0 0 0 3px color-mix(in oklab, var(--accent) 20%, transparent);
		transition:
			opacity 0.3s,
			transform 0.3s var(--ease);
	}
	.fpin.approx {
		background: transparent;
		border: 1.5px dashed var(--accent);
		box-shadow: none;
	}
	.fpin.dim {
		opacity: 0.2;
	}
	.fpin.on {
		transform: scale(1.8);
	}
	.flabel {
		position: absolute;
		left: 50%;
		bottom: 18px;
		transform: translateX(-50%);
		font-family: 'JetBrains Mono', ui-monospace, monospace;
		font-size: 11px;
		letter-spacing: 0.04em;
		color: var(--muted);
		white-space: nowrap;
		padding: 5px 10px;
		border-radius: 999px;
		background: var(--surface);
		border: 1px solid var(--line);
	}
	.ctrls {
		position: absolute;
		z-index: 500;
		left: 14px;
		bottom: 14px;
		display: flex;
		flex-direction: column;
		border-radius: 12px;
		overflow: hidden;
		background: var(--surface);
		border: 1px solid var(--line);
		box-shadow: 0 6px 24px -12px rgb(0 0 0 / 0.35);
	}
	.ctrls button {
		display: grid;
		place-items: center;
		width: 34px;
		height: 34px;
		color: var(--ink);
		transition:
			background 0.2s,
			transform 0.15s;
	}
	.ctrls button + button {
		border-top: 1px solid var(--line);
	}
	.ctrls button:hover {
		background: var(--wash);
	}
	.ctrls button:active {
		transform: scale(0.9);
	}
	.ctrls button:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: -2px;
	}

	/* ---------- Leaflet internals (rendered outside Svelte's scope) ---------- */
	.pm :global(.leaflet-container) {
		background: var(--map-bg);
		font-family: inherit;
	}
	/* only the keyless OpenStreetMap fallback needs to be made monochrome */
	.pm.osm :global(.leaflet-tile-pane) {
		filter: grayscale(1) contrast(0.92) brightness(1.04);
	}
	:global(.dark) .pm.osm :global(.leaflet-tile-pane) {
		filter: grayscale(1) invert(1) brightness(0.82) contrast(0.88);
	}
	.pm :global(.leaflet-control-attribution) {
		background: color-mix(in oklab, var(--surface) 80%, transparent);
		backdrop-filter: blur(6px);
		color: var(--muted);
		font-size: 10px;
		border-top-left-radius: 8px;
		padding: 2px 8px;
	}
	.pm :global(.leaflet-control-attribution a) {
		color: var(--ink);
	}
	.pm :global(.pl-pin) {
		background: none;
		border: 0;
		display: grid;
		place-items: center;
		cursor: pointer;
		transition: opacity 0.35s var(--ease);
	}
	.pm :global(.pl-pin:focus-visible) {
		outline: none;
	}
	.pm :global(.pl-pin:focus-visible .pl-dot) {
		box-shadow:
			0 0 0 3px var(--surface),
			0 0 0 5px var(--accent);
	}
	.pm :global(.pl-dot) {
		grid-area: 1 / 1;
		width: 12px;
		height: 12px;
		border-radius: 50%;
		background: var(--accent);
		box-shadow:
			0 0 0 2.5px var(--surface),
			0 2px 8px rgb(0 0 0 / 0.35);
		transition:
			transform 0.35s cubic-bezier(0.34, 1.56, 0.64, 1),
			background 0.25s;
	}
	.pm :global(.pl-pin.is-approx .pl-dot) {
		background: var(--surface);
		border: 2px dashed var(--accent);
		box-shadow: 0 2px 8px rgb(0 0 0 / 0.25);
	}
	.pm :global(.pl-pulse) {
		grid-area: 1 / 1;
		width: 28px;
		height: 28px;
		border-radius: 50%;
		background: color-mix(in oklab, var(--accent) 35%, transparent);
		transform: scale(0.3);
		opacity: 0;
	}
	.pm :global(.pl-pin:hover .pl-dot),
	.pm :global(.pl-pin.is-hot .pl-dot) {
		transform: scale(1.35);
	}
	.pm :global(.pl-pin.is-hot .pl-pulse),
	.pm :global(.pl-pin.is-on .pl-pulse) {
		animation: pl-pulse 1.6s cubic-bezier(0.2, 0.8, 0.2, 1) infinite;
	}
	.pm :global(.pl-pin.is-on .pl-dot) {
		transform: scale(1.55);
		background: var(--ink);
		box-shadow:
			0 0 0 3px var(--accent),
			0 4px 14px rgb(0 0 0 / 0.4);
	}
	.pm :global(.pl-pin.is-dim) {
		opacity: 0.18;
	}
	@keyframes -global-pl-pulse {
		0% {
			transform: scale(0.3);
			opacity: 0.9;
		}
		100% {
			transform: scale(1.6);
			opacity: 0;
		}
	}
	.pm :global(.pl-tip) {
		background: var(--ink);
		color: var(--bg);
		border: 0;
		border-radius: 8px;
		padding: 4px 9px;
		font-size: 12px;
		font-weight: 500;
		box-shadow: 0 8px 24px -8px rgb(0 0 0 / 0.5);
	}
	.pm :global(.pl-tip.leaflet-tooltip-top::before) {
		border-top-color: var(--ink);
	}
	@media (prefers-reduced-motion: reduce) {
		.pm :global(.pl-pin.is-hot .pl-pulse),
		.pm :global(.pl-pin.is-on .pl-pulse) {
			animation: none;
			opacity: 0.6;
			transform: scale(1.1);
		}
		.pm :global(.pl-dot) {
			transition: none;
		}
	}
</style>
