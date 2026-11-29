<script lang="ts">
	import { onMount, tick } from 'svelte';
	import { Search, X, ArrowUpRight, Map as MapIcon, ChevronDown, Navigation, RotateCcw } from 'lucide-svelte';
	import SiteNav from '../../components/channel_components/site_nav.svelte';
	import PlaceMap from '../../components/channel_components/places/place_map.svelte';
	import PlaceCard from '../../components/channel_components/places/place_card.svelte';
	import PlacePanel from '../../components/channel_components/places/place_panel.svelte';
	import { kindOf, pinned } from '../../components/channel_components/places/kinds';
	import { reveal, countUp } from '../../components/channel_components/motion';
	import { fmtMonth } from '$lib/channel';
	import type { Place } from './+page.server';

	let { data } = $props();
	const places = $derived(data.places as Place[]);

	// ---------- stats ----------
	const allPosts = $derived(places.flatMap((p) => p.posts));
	const postCount = $derived(new Set(allPosts.map((p) => p.id)).size);
	const firstDate = $derived(allPosts.reduce((a, p) => (p.date < a ? p.date : a), '9999'));
	const areas = $derived([...new Set(places.map((p) => p.area).filter((a): a is string => !!a))].sort());
	const pinnedCount = $derived(places.filter(pinned).length);
	const latest = $derived([...places].sort((a, b) => (a.posts[0].date < b.posts[0].date ? 1 : -1))[0]);

	// ---------- filters ----------
	let query = $state('');
	let kind = $state('all');
	let area = $state('all');
	let sort = $state<'most' | 'new' | 'az'>('most');
	const SORTS = [
		{ v: 'most', label: 'Most posted' },
		{ v: 'new', label: 'Newest' },
		{ v: 'az', label: 'A–Z' }
	] as const;
	const sortIndex = $derived(SORTS.findIndex((s) => s.v === sort));

	const kinds = $derived.by(() => {
		const m = new Map<string, number>();
		for (const p of places) m.set(p.kind, (m.get(p.kind) ?? 0) + 1);
		return [...m.entries()].sort((a, b) => b[1] - a[1]).map(([k, n]) => ({ k, n }));
	});

	const searchable = $derived(
		places.map((p) =>
			[p.name, p.kind, kindOf(p.kind).label, p.area ?? '', p.city, p.note ?? '', ...p.posts.map((x) => x.segments.map((s) => s[1]).join(''))]
				.join(' ')
				.toLowerCase()
		)
	);
	const filtered = $derived.by(() => {
		const q = query.trim().toLowerCase();
		const out = places.filter(
			(p, i) =>
				(kind === 'all' || p.kind === kind) &&
				(area === 'all' || p.area === area) &&
				(!q || q.split(/\s+/).every((w) => searchable[i].includes(w)))
		);
		if (sort === 'most') out.sort((a, b) => b.posts.length - a.posts.length || (a.posts[0].date < b.posts[0].date ? 1 : -1));
		if (sort === 'new') out.sort((a, b) => (a.posts[0].date < b.posts[0].date ? 1 : -1));
		if (sort === 'az') out.sort((a, b) => a.name.localeCompare(b.name));
		return out;
	});
	const visible = $derived(new Set(filtered.map((p) => p.key)));
	const active = $derived(!!query || kind !== 'all' || area !== 'all');

	function reset() {
		query = '';
		kind = 'all';
		area = 'all';
	}

	// ---------- selection ----------
	let selected = $state<string | null>(null);
	let hot = $state<string | null>(null);
	const current = $derived(places.find((p) => p.key === selected) ?? null);
	const position = $derived(current ? filtered.findIndex((p) => p.key === current.key) : -1);

	function select(key: string) {
		selected = key;
		hot = null;
		const u = new URL(location.href);
		u.searchParams.set('place', key);
		history.replaceState(history.state, '', u);
		// keep the card in view when the pick came from the map
		document.querySelector(`[data-key="${key}"]`)?.scrollIntoView({ block: 'nearest', behavior: reduced() ? 'auto' : 'smooth' });
	}
	async function close() {
		const was = selected;
		selected = null;
		const u = new URL(location.href);
		u.searchParams.delete('place');
		history.replaceState(history.state, '', u);
		await tick();
		if (was) (document.querySelector(`[data-key="${was}"]`) as HTMLElement | null)?.focus({ preventScroll: true });
	}
	function step(d: 1 | -1) {
		if (!filtered.length) return;
		const i = position < 0 ? 0 : (position + d + filtered.length) % filtered.length;
		select(filtered[i].key);
	}

	// ---------- layout ----------
	let desktop = $state(true);
	let mapOpen = $state(true);
	let panelWidth = $state(0);
	const inset = $derived(desktop && current ? panelWidth : 0);
	const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

	let searchEl: HTMLInputElement | undefined = $state();
	function onKey(e: KeyboardEvent) {
		const t = e.target as HTMLElement;
		const typing = /input|textarea|select/i.test(t.tagName);
		if (e.key === '/' && !typing) {
			e.preventDefault();
			searchEl?.focus();
			if (!desktop) searchEl?.scrollIntoView({ behavior: 'smooth', block: 'center' });
		} else if (e.key === 'Escape') {
			if (t === searchEl && query) query = '';
			else if (current) close();
			else if (t === searchEl) searchEl?.blur();
		} else if (current && !typing && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) {
			e.preventDefault();
			step(e.key === 'ArrowRight' ? 1 : -1);
		}
	}

	onMount(() => {
		const mq = matchMedia('(min-width: 1024px)');
		const sync = () => (desktop = mq.matches);
		sync();
		mq.addEventListener('change', sync);
		const k = new URLSearchParams(location.search).get('place');
		if (k && places.some((p) => p.key === k)) requestAnimationFrame(() => select(k));
		return () => mq.removeEventListener('change', sync);
	});

	const headline = ['A', 'map', 'of', 'the', 'places', 'I', 'keep'];
</script>

<svelte:window onkeydown={onKey} />

<svelte:head>
	<title>Places — Dagmawi Babi</title>
	<meta
		name="description"
		content="{places.length} cafés, restaurants, museums, churches and corners of Addis Ababa that Dagmawi Babi has posted about on Telegram — on a map, with his notes."
	/>
	<link rel="preconnect" href="https://fonts.googleapis.com" />
	<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin="anonymous" />
	<link
		rel="stylesheet"
		href="https://fonts.googleapis.com/css2?family=Instrument+Serif:ital@0;1&family=JetBrains+Mono:wght@400;500&display=swap"
	/>
	<link rel="preconnect" href="https://unpkg.com" crossorigin="anonymous" />
	<link rel="preconnect" href="https://a.basemaps.cartocdn.com" crossorigin="anonymous" />
</svelte:head>

<div class="places min-h-screen">
	<div class="mx-auto w-[92%] max-w-[1400px]">
		<SiteNav />
	</div>

	<!-- HERO -->
	<header class="relative overflow-hidden">
		<div class="contours" aria-hidden="true">
			<svg viewBox="0 0 800 400" preserveAspectRatio="xMidYMid slice">
				{#each [0, 1, 2, 3, 4, 5, 6, 7] as i (i)}
					<ellipse cx="620" cy="80" rx={60 + i * 52} ry={34 + i * 30} transform="rotate(-14 620 80)" style="--i:{i}" />
				{/each}
			</svg>
		</div>
		<div class="relative mx-auto w-[92%] max-w-[1400px] pt-12 pb-10 md:pt-20 md:pb-14">
			<a href="https://t.me/Dagmawi_Babi" target="_blank" rel="noopener noreferrer" class="pill enter" style="--i:0">
				<span class="dot"></span>
				<span>#Places</span>
				<span class="sep"></span>
				<span class="muted">since {fmtMonth(firstDate)}</span>
				<ArrowUpRight size={12} class="arr" />
			</a>

			<h1 class="title">
				{#each headline as w, i (i)}<span class="word"><span style="--i:{i}">{w}</span></span>{' '}{/each}<span class="word"
					><em style="--i:{headline.length}">going back to.</em></span
				>
			</h1>

			<div class="mt-8 grid gap-10 lg:grid-cols-[1fr_auto] lg:items-end">
				<p class="lede enter" style="--i:8">
					Cafés with good lasagna, rainy afternoons at Zoma, churches, rooftops and the odd go-kart track — every spot
					I’ve posted about on the channel, pinned where it is and told in my own words. Mostly Addis Ababa, a little
					beyond.
				</p>
				<dl class="stats enter" style="--i:9">
					<div>
						<dd use:countUp={{ to: places.length }}>{places.length}</dd>
						<dt>Places</dt>
					</div>
					<div>
						<dd use:countUp={{ to: areas.length }}>{areas.length}</dd>
						<dt>Neighbourhoods</dt>
					</div>
					<div>
						<dd use:countUp={{ to: postCount }}>{postCount}</dd>
						<dt>Posts</dt>
					</div>
					<div>
						<dd use:countUp={{ to: pinnedCount }}>{pinnedCount}</dd>
						<dt>On the map</dt>
					</div>
				</dl>
			</div>
			{#if latest}
				<button class="latest enter" style="--i:10" onclick={() => select(latest.key)}>
					<Navigation size={12} class="nav-ic" />
					<span class="muted">Latest</span>
					<span>{latest.name}</span>
					<span class="muted">· {fmtMonth(latest.posts[0].date)}</span>
				</button>
			{/if}
		</div>
	</header>

	<!-- SPLIT: list + map -->
	<main class="split mx-auto w-[92%] max-w-[1400px] pb-28" class:map-closed={!mapOpen}>
		<section class="listcol" aria-label="Places">
			<div class="toolbar">
				<label class="search">
					<Search size={15} class="icon" />
					<input bind:this={searchEl} bind:value={query} placeholder="Search places, dishes, neighbourhoods" aria-label="Search places" />
					{#if query}
						<button class="clear" onclick={() => (query = '')} aria-label="Clear search"><X size={14} /></button>
					{:else}
						<kbd>/</kbd>
					{/if}
				</label>

				<div class="row2">
					<div class="seg" style="--n:{SORTS.length}; --at:{sortIndex}" role="radiogroup" aria-label="Sort">
						<span class="thumb" aria-hidden="true"></span>
						{#each SORTS as s (s.v)}
							<button role="radio" aria-checked={sort === s.v} class:on={sort === s.v} onclick={() => (sort = s.v)}>{s.label}</button>
						{/each}
					</div>
					<label class="select">
						<span class="sr-only">Neighbourhood</span>
						<select bind:value={area}>
							<option value="all">All areas</option>
							{#each areas as a (a)}<option value={a}>{a}</option>{/each}
						</select>
						<ChevronDown size={14} class="chev" />
					</label>
				</div>

				<div class="chips no-scrollbar" role="group" aria-label="Kind of place">
					<button class="chip" class:on={kind === 'all'} aria-pressed={kind === 'all'} onclick={() => (kind = 'all')}>
						All <span class="n">{places.length}</span>
					</button>
					{#each kinds as k (k.k)}
						{@const K = kindOf(k.k)}
						<button class="chip" class:on={kind === k.k} aria-pressed={kind === k.k} onclick={() => (kind = kind === k.k ? 'all' : k.k)}>
							<K.icon size={12} />{K.plural} <span class="n">{k.n}</span>
						</button>
					{/each}
				</div>
			</div>

			<div class="status" aria-live="polite">
				<span><b>{filtered.length}</b> of {places.length} places</span>
				{#if active}
					<button class="reset" onclick={reset}><RotateCcw size={12} /> Reset</button>
				{/if}
			</div>

			{#if filtered.length}
				<ul class="cards">
					{#each filtered as p, i (p.key)}
						<li use:reveal={Math.min(i, 6) * 45}>
							<PlaceCard
								place={p}
								index={i}
								selected={p.key === selected}
								hot={p.key === hot}
								onselect={select}
								onhover={(k) => (hot = k)}
							/>
						</li>
					{/each}
				</ul>
			{:else}
				<div class="empty">
					<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="26" r="9" /><path d="M32 54s-18-14-18-28a18 18 0 0 1 36 0c0 14-18 28-18 28z" /></svg>
					<p class="t">Nowhere like that yet.</p>
					<p class="muted">Try another word, kind or neighbourhood.</p>
					<button class="reset big" onclick={reset}><RotateCcw size={13} /> Clear filters</button>
				</div>
			{/if}
		</section>

		<aside class="mapcol" aria-label="Map">
			<div class="frame">
				<div class="mapwrap" class:shut={!mapOpen && !desktop}>
					<PlaceMap {places} {visible} {selected} {hot} {inset} onselect={select} onhover={(k) => (hot = k)} />
					<div class="legend" class:aside={!!current} aria-hidden="true">
						<span><i class="lg exact"></i>Exact</span>
						<span><i class="lg approx"></i>Neighbourhood</span>
					</div>
				</div>
				<button class="maptoggle" onclick={() => (mapOpen = !mapOpen)} aria-expanded={mapOpen}>
					<MapIcon size={14} />
					{mapOpen ? 'Hide map' : 'Show map'}
				</button>

				{#if current}
					<button class="backdrop" aria-label="Close place" onclick={close} tabindex="-1"></button>
					<div class="panelwrap" bind:offsetWidth={panelWidth}>
						<PlacePanel place={current} position={position + 1 || 1} total={filtered.length || 1} onclose={close} onstep={step} />
					</div>
				{/if}
			</div>
		</aside>
	</main>

	<footer class="mx-auto w-[92%] max-w-[1400px] pb-14 foot">
		<p>
			Pins come from links I shared and <a href="https://nominatim.openstreetmap.org" target="_blank" rel="noopener noreferrer">OpenStreetMap Nominatim</a>;
			dashed ones mark the neighbourhood, not the door. Map tiles © OpenStreetMap contributors, © CARTO.
		</p>
		<p class="keys"><kbd>/</kbd> search · <kbd>←</kbd><kbd>→</kbd> step · <kbd>Esc</kbd> close</p>
	</footer>
</div>

<style>
	.places {
		--bg: #f5f4f0;
		--ink: #121212;
		--muted: #6e6c66;
		--line: rgb(0 0 0 / 0.08);
		--line-strong: rgb(0 0 0 / 0.2);
		--surface: #ffffff;
		--wash: #eceae4;
		--accent: #e4572e;
		--map-bg: #f0efea;
		--ease: cubic-bezier(0.2, 0.8, 0.2, 1);
		background: var(--bg);
		color: var(--ink);
		overflow-x: clip;
	}
	:global(.dark) .places {
		--bg: #0a0a0a;
		--ink: #f4f3ef;
		--muted: #8c8a84;
		--line: rgb(255 255 255 / 0.08);
		--line-strong: rgb(255 255 255 / 0.22);
		--surface: #121212;
		--wash: #1b1b1b;
		--accent: #ff7a4d;
		--map-bg: #0e0e0e;
	}
	.muted {
		color: var(--muted);
	}

	/* reveal-on-scroll (set up by the `reveal` action) */
	:global([data-reveal]) {
		opacity: 0;
		transform: translateY(14px);
		transition:
			opacity 0.7s var(--ease, ease),
			transform 0.8s var(--ease, ease);
		transition-delay: var(--reveal-delay, 0ms);
	}
	:global([data-reveal][data-shown]) {
		opacity: 1;
		transform: none;
	}

	/* ---------- hero ---------- */
	.contours {
		position: absolute;
		inset: 0;
		pointer-events: none;
		mask-image: radial-gradient(ellipse 70% 90% at 80% 10%, black, transparent 75%);
	}
	.contours svg {
		width: 100%;
		height: 100%;
	}
	.contours ellipse {
		fill: none;
		stroke: var(--line-strong);
		stroke-width: 1;
		stroke-dasharray: 2 5;
		opacity: 0.7;
		transform-box: fill-box;
		transform-origin: center;
		animation: ring 1.4s var(--ease) both;
		animation-delay: calc(var(--i) * 90ms);
	}
	.contours ellipse:first-child {
		stroke: var(--accent);
		stroke-dasharray: none;
	}
	@keyframes ring {
		from {
			opacity: 0;
			scale: 0.85;
		}
	}
	.enter {
		animation: rise 0.9s var(--ease) both;
		animation-delay: calc(var(--i) * 60ms + 80ms);
	}
	@keyframes rise {
		from {
			opacity: 0;
			transform: translateY(12px);
			filter: blur(4px);
		}
	}
	.pill {
		display: inline-flex;
		align-items: center;
		gap: 10px;
		padding: 6px 12px 6px 10px;
		border-radius: 999px;
		border: 1px solid var(--line);
		background: var(--surface);
		font-size: 12px;
		font-family: 'JetBrains Mono', ui-monospace, monospace;
		transition:
			border-color 0.25s,
			transform 0.2s;
	}
	.pill:hover {
		border-color: var(--line-strong);
	}
	.pill:active {
		transform: scale(0.97);
	}
	.pill .dot {
		width: 7px;
		height: 7px;
		border-radius: 50%;
		background: var(--accent);
		box-shadow: 0 0 0 0 color-mix(in oklab, var(--accent) 60%, transparent);
		animation: beacon 2.2s infinite;
	}
	@keyframes beacon {
		70% {
			box-shadow: 0 0 0 8px transparent;
		}
		100% {
			box-shadow: 0 0 0 0 transparent;
		}
	}
	.pill .sep {
		width: 1px;
		height: 12px;
		background: var(--line-strong);
	}
	.pill :global(.arr) {
		transition: transform 0.25s var(--ease);
	}
	.pill:hover :global(.arr) {
		transform: translate(2px, -2px);
	}
	.title {
		margin-top: 28px;
		max-width: 15ch;
		font-family: 'Instrument Serif', Georgia, serif;
		font-weight: 400;
		font-size: clamp(46px, 8.4vw, 120px);
		line-height: 0.92;
		letter-spacing: -0.025em;
	}
	.word {
		display: inline-block;
		overflow: hidden;
		vertical-align: top;
		padding-bottom: 0.1em;
		margin-bottom: -0.1em;
	}
	.word > span,
	.word > em {
		display: inline-block;
		animation: up 1s var(--ease) both;
		animation-delay: calc(var(--i) * 55ms + 120ms);
	}
	.word > em {
		color: var(--accent);
		padding-right: 0.05em;
	}
	@keyframes up {
		from {
			transform: translateY(105%);
		}
	}
	.lede {
		max-width: 36rem;
		font-size: 15.5px;
		line-height: 1.65;
		color: var(--muted);
	}
	.stats {
		display: grid;
		grid-template-columns: repeat(4, auto);
		gap: 0;
		border-top: 1px solid var(--line);
	}
	.stats div {
		padding: 14px 26px 0 0;
		min-width: 0;
	}
	.stats div + div {
		padding-left: 22px;
		border-left: 1px solid var(--line);
	}
	.stats dd {
		font-family: 'Instrument Serif', Georgia, serif;
		font-size: clamp(36px, 4.4vw, 54px);
		line-height: 1;
		font-variant-numeric: tabular-nums;
	}
	.stats dt {
		margin-top: 6px;
		font-family: 'JetBrains Mono', ui-monospace, monospace;
		font-size: 10.5px;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: var(--muted);
	}
	.latest {
		margin-top: 28px;
		display: inline-flex;
		align-items: center;
		gap: 8px;
		max-width: 100%;
		font-size: 13px;
		padding: 7px 14px;
		border-radius: 999px;
		border: 1px dashed var(--line-strong);
		transition:
			border-color 0.25s,
			background 0.25s,
			transform 0.2s;
	}
	.latest > span {
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.latest:hover {
		border-color: var(--accent);
		background: var(--surface);
	}
	.latest:active {
		transform: scale(0.97);
	}
	.latest :global(.nav-ic) {
		color: var(--accent);
		flex: none;
		transition: transform 0.4s var(--ease);
	}
	.latest:hover :global(.nav-ic) {
		transform: rotate(45deg);
	}

	/* ---------- split ---------- */
	.split {
		display: grid;
		gap: 28px;
		grid-template-columns: minmax(0, 1fr);
	}
	@media (min-width: 1024px) {
		.split {
			grid-template-columns: minmax(360px, 440px) minmax(0, 1fr);
			align-items: start;
		}
	}
	.listcol {
		min-width: 0;
		order: 2;
	}
	.mapcol {
		order: 1;
		min-width: 0;
		position: sticky;
		top: 0;
		z-index: 20;
		margin: 0 -4.35%;
	}
	@media (min-width: 1024px) {
		.listcol {
			order: 1;
		}
		.mapcol {
			order: 2;
			top: 16px;
			margin: 0;
		}
	}
	.frame {
		position: relative;
	}
	.mapwrap {
		position: relative;
		height: 36vh;
		min-height: 220px;
		border-bottom: 1px solid var(--line);
		overflow: hidden;
		transition:
			height 0.5s var(--ease),
			min-height 0.5s var(--ease);
	}
	.mapwrap.shut {
		height: 0;
		min-height: 0;
	}
	@media (min-width: 1024px) {
		.mapwrap {
			height: calc(100vh - 32px);
			min-height: 520px;
			border: 1px solid var(--line);
			border-radius: 22px;
		}
	}
	.legend {
		position: absolute;
		z-index: 500;
		right: 12px;
		top: 12px;
		display: flex;
		gap: 12px;
		padding: 6px 10px;
		border-radius: 999px;
		background: color-mix(in oklab, var(--surface) 85%, transparent);
		backdrop-filter: blur(8px);
		border: 1px solid var(--line);
		font-family: 'JetBrains Mono', ui-monospace, monospace;
		font-size: 10px;
		color: var(--muted);
	}
	/* a place is open: the panel takes the top-right corner (desktop) or the screen (mobile) */
	.legend.aside {
		opacity: 0;
		pointer-events: none;
	}
	@media (min-width: 1024px) {
		.legend {
			transition:
				right 0.45s var(--ease),
				opacity 0.3s;
		}
		.legend.aside {
			opacity: 1;
			right: calc(min(420px, 48%) + 22px);
		}
	}
	.legend span {
		display: inline-flex;
		align-items: center;
		gap: 6px;
	}
	.lg {
		width: 9px;
		height: 9px;
		border-radius: 50%;
	}
	.lg.exact {
		background: var(--accent);
	}
	.lg.approx {
		border: 1.5px dashed var(--accent);
	}
	.maptoggle {
		position: absolute;
		z-index: 600;
		left: 50%;
		bottom: -16px;
		transform: translateX(-50%);
		display: inline-flex;
		align-items: center;
		gap: 6px;
		padding: 6px 12px;
		border-radius: 999px;
		font-size: 12px;
		font-weight: 500;
		background: var(--ink);
		color: var(--bg);
		box-shadow: 0 8px 20px -10px rgb(0 0 0 / 0.5);
		transition: transform 0.2s var(--ease);
	}
	.maptoggle:active {
		transform: translateX(-50%) scale(0.95);
	}
	.map-closed .maptoggle {
		bottom: auto;
		top: 8px;
	}
	@media (min-width: 1024px) {
		.maptoggle {
			display: none;
		}
	}

	/* detail panel: overlay on the map (desktop), bottom sheet (mobile) */
	.panelwrap {
		position: fixed;
		z-index: 60;
		left: 0;
		right: 0;
		bottom: 0;
		height: min(78vh, 720px);
		border-radius: 22px 22px 0 0;
		overflow: hidden;
		border: 1px solid var(--line);
		box-shadow: 0 -20px 60px -20px rgb(0 0 0 / 0.45);
		animation: sheet 0.45s var(--ease) both;
	}
	.backdrop {
		position: fixed;
		inset: 0;
		z-index: 55;
		background: rgb(0 0 0 / 0.35);
		animation: fade 0.3s both;
		cursor: default;
	}
	@keyframes sheet {
		from {
			transform: translateY(100%);
		}
	}
	@keyframes fade {
		from {
			opacity: 0;
		}
	}
	@media (min-width: 1024px) {
		.backdrop {
			display: none;
		}
		.panelwrap {
			position: absolute;
			left: auto;
			top: 10px;
			right: 10px;
			bottom: 10px;
			width: min(420px, 48%);
			height: auto;
			border-radius: 16px;
			box-shadow: 0 20px 60px -24px rgb(0 0 0 / 0.5);
			animation-name: slide;
		}
		@keyframes slide {
			from {
				opacity: 0;
				transform: translateX(24px);
			}
		}
	}

	/* ---------- toolbar ---------- */
	.toolbar {
		display: flex;
		flex-direction: column;
		gap: 10px;
		padding-top: 6px;
	}
	.search {
		position: relative;
		display: flex;
		align-items: center;
		height: 44px;
		border-radius: 14px;
		border: 1px solid var(--line);
		background: var(--surface);
		transition:
			border-color 0.2s,
			box-shadow 0.2s;
	}
	.search:focus-within {
		border-color: var(--line-strong);
		box-shadow: 0 0 0 4px color-mix(in oklab, var(--accent) 14%, transparent);
	}
	.search :global(.icon) {
		position: absolute;
		left: 14px;
		color: var(--muted);
	}
	.search input {
		flex: 1;
		min-width: 0;
		height: 100%;
		padding: 0 40px 0 38px;
		background: transparent;
		font-size: 14px;
		outline: none;
		color: var(--ink);
	}
	.search input::placeholder {
		color: var(--muted);
	}
	kbd {
		font-family: 'JetBrains Mono', ui-monospace, monospace;
		font-size: 11px;
		min-width: 20px;
		padding: 1px 6px;
		border-radius: 6px;
		border: 1px solid var(--line-strong);
		color: var(--muted);
		text-align: center;
	}
	.search kbd {
		position: absolute;
		right: 12px;
	}
	.clear {
		position: absolute;
		right: 8px;
		display: grid;
		place-items: center;
		width: 28px;
		height: 28px;
		border-radius: 8px;
		color: var(--muted);
	}
	.clear:hover {
		background: var(--wash);
		color: var(--ink);
	}
	.row2 {
		display: flex;
		gap: 8px;
		min-width: 0;
	}
	.seg {
		position: relative;
		flex: 1;
		display: grid;
		grid-template-columns: repeat(var(--n), 1fr);
		padding: 3px;
		border-radius: 12px;
		background: var(--wash);
		min-width: 0;
	}
	.seg .thumb {
		position: absolute;
		top: 3px;
		bottom: 3px;
		left: 3px;
		width: calc((100% - 6px) / var(--n));
		border-radius: 9px;
		background: var(--surface);
		box-shadow: 0 1px 3px rgb(0 0 0 / 0.12);
		transform: translateX(calc(var(--at) * 100%));
		transition: transform 0.4s cubic-bezier(0.34, 1.3, 0.64, 1);
	}
	.seg button {
		position: relative;
		z-index: 1;
		padding: 7px 4px;
		font-size: 12px;
		font-weight: 500;
		color: var(--muted);
		white-space: nowrap;
		transition: color 0.2s;
	}
	.seg button.on {
		color: var(--ink);
	}
	.select {
		position: relative;
		display: flex;
		align-items: center;
		flex: none;
		max-width: 42%;
	}
	.select select {
		appearance: none;
		height: 100%;
		max-width: 100%;
		padding: 0 30px 0 12px;
		border-radius: 12px;
		border: 1px solid var(--line);
		background: var(--surface);
		color: var(--ink);
		font-size: 12px;
		font-weight: 500;
		cursor: pointer;
		text-overflow: ellipsis;
	}
	.select :global(.chev) {
		position: absolute;
		right: 10px;
		pointer-events: none;
		color: var(--muted);
	}
	.chips {
		display: flex;
		gap: 6px;
		overflow-x: auto;
		padding: 2px 0 4px;
		mask-image: linear-gradient(90deg, black 90%, transparent);
	}
	.chip {
		flex: none;
		display: inline-flex;
		align-items: center;
		gap: 6px;
		padding: 6px 11px;
		border-radius: 999px;
		border: 1px solid var(--line);
		background: var(--surface);
		font-size: 12px;
		white-space: nowrap;
		transition:
			background 0.2s,
			color 0.2s,
			border-color 0.2s,
			transform 0.15s;
	}
	.chip:hover {
		border-color: var(--line-strong);
	}
	.chip:active {
		transform: scale(0.94);
	}
	.chip .n {
		font-family: 'JetBrains Mono', ui-monospace, monospace;
		font-size: 10px;
		color: var(--muted);
	}
	.chip.on {
		background: var(--ink);
		color: var(--bg);
		border-color: var(--ink);
	}
	.chip.on .n {
		color: color-mix(in oklab, var(--bg) 65%, transparent);
	}
	.seg button:focus-visible,
	.chip:focus-visible,
	.select select:focus-visible,
	.reset:focus-visible,
	.latest:focus-visible,
	.pill:focus-visible,
	.maptoggle:focus-visible,
	.clear:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: 2px;
	}
	.status {
		display: flex;
		align-items: center;
		justify-content: space-between;
		margin: 14px 2px 12px;
		font-family: 'JetBrains Mono', ui-monospace, monospace;
		font-size: 11px;
		color: var(--muted);
		min-height: 24px;
	}
	.status b {
		color: var(--ink);
		font-weight: 500;
	}
	.reset {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		padding: 3px 10px;
		border-radius: 999px;
		border: 1px solid var(--line-strong);
		font-size: 11px;
		color: var(--ink);
		transition:
			background 0.2s,
			transform 0.15s;
	}
	.reset:hover {
		background: var(--surface);
	}
	.reset:active {
		transform: scale(0.95);
	}
	.reset.big {
		margin-top: 16px;
		padding: 7px 14px;
		font-size: 12px;
	}
	.cards {
		display: flex;
		flex-direction: column;
		gap: 10px;
	}
	.empty {
		display: flex;
		flex-direction: column;
		align-items: center;
		text-align: center;
		padding: 56px 20px;
		border: 1px dashed var(--line-strong);
		border-radius: 18px;
		font-size: 13px;
	}
	.empty svg {
		width: 52px;
		height: 52px;
		fill: none;
		stroke: var(--accent);
		stroke-width: 1.5;
		stroke-dasharray: 3 3;
		margin-bottom: 14px;
		animation: bob 3s ease-in-out infinite;
	}
	@keyframes bob {
		50% {
			transform: translateY(-5px);
		}
	}
	.empty .t {
		font-family: 'Instrument Serif', Georgia, serif;
		font-size: 26px;
		margin-bottom: 4px;
	}

	.foot {
		display: flex;
		flex-wrap: wrap;
		justify-content: space-between;
		gap: 12px 24px;
		border-top: 1px solid var(--line);
		padding-top: 20px;
		font-size: 12px;
		color: var(--muted);
	}
	.foot p {
		max-width: 60ch;
	}
	.foot a {
		text-decoration: underline;
		text-underline-offset: 3px;
		text-decoration-color: var(--line-strong);
	}
	.foot a:hover {
		color: var(--ink);
	}
	.keys {
		display: none;
		gap: 4px;
		align-items: center;
	}
	@media (min-width: 1024px) {
		.keys {
			display: flex;
		}
	}

	@media (max-width: 640px) {
		.stats {
			grid-template-columns: repeat(2, 1fr);
			row-gap: 14px;
		}
		.stats div:nth-child(3) {
			padding-left: 0;
			border-left: 0;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.enter,
		.word > span,
		.word > em,
		.contours ellipse,
		.pill .dot,
		.empty svg,
		.panelwrap,
		.backdrop {
			animation: none;
		}
		.seg .thumb,
		.mapwrap {
			transition: none;
		}
		:global([data-reveal]) {
			opacity: 1;
			transform: none;
			transition: none;
		}
	}
</style>
