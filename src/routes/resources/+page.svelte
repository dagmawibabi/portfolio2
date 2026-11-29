<script lang="ts">
	import { onMount, tick } from 'svelte';
	import { Search, X, ArrowUpRight, ArrowDown, ArrowUpDown, ChevronDown, Check } from 'lucide-svelte';
	import { fly } from 'svelte/transition';
	import SiteNav from '../../components/channel_components/site_nav.svelte';
	import Entry from '../../components/channel_components/resources/entry.svelte';
	import { countUp } from '../../components/channel_components/motion';
	import { CHANNEL, fmtMonth, postUrl } from '$lib/channel';
	import {
		KINDS,
		TOPIC_ORDER,
		TOPIC_BLURB,
		kindOf,
		searchText,
		type Kind,
		type Resource
	} from '../../components/channel_components/resources/resources';

	let { data } = $props();
	const all = $derived(data.resources as Resource[]);

	// stable catalogue numbers: № 001 is the oldest entry
	const numberOf = $derived(
		new Map([...all].sort((a, b) => a.date.localeCompare(b.date) || a.id - b.id).map((r, i) => [r.id, i + 1]))
	);
	const kinds = $derived(new Map(all.map((r) => [r.id, kindOf(r)])));
	const haystack = $derived(new Map(all.map((r) => [r.id, searchText(r)])));

	// ---------- stats ----------
	const linkCount = $derived(all.reduce((a, r) => a + r.links.length, 0));
	const domains = $derived(new Set(all.flatMap((r) => r.links.map((l) => l.h.replace(/^(www|m)\./, '')))).size);
	const newest = $derived(all.reduce((a, r) => (r.date > a ? r.date : a), ''));
	const oldest = $derived(all.reduce((a, r) => (r.date < a ? r.date : a), '9999'));

	// ---------- filters ----------
	type View = 'topic' | 'az' | 'latest';
	const VIEWS: { id: View; label: string }[] = [
		{ id: 'topic', label: 'By topic' },
		{ id: 'az', label: 'A–Z' },
		{ id: 'latest', label: 'Latest' }
	];
	let view = $state<View>('topic');
	type Sort = 'new' | 'old' | 'loved' | 'az';
	const SORTS: { id: Sort; label: string }[] = [
		{ id: 'new', label: 'Newest' },
		{ id: 'old', label: 'Oldest' },
		{ id: 'loved', label: 'Most reactions' },
		{ id: 'az', label: 'A–Z' }
	];
	let sort = $state<Sort>('new');
	let sortOpen = $state(false);
	/** switching arrangement resets the order to the one that suits it */
	function setView(v: View) {
		view = v;
		sort = v === 'az' ? 'az' : 'new';
	}
	let kind = $state<Kind | 'all'>('all');
	let query = $state('');
	const viewIndex = $derived(VIEWS.findIndex((v) => v.id === view));

	const matches = $derived.by(() => {
		const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
		return all.filter(
			(r) =>
				(kind === 'all' || kinds.get(r.id) === kind) &&
				(!words.length || words.every((w) => haystack.get(r.id)!.includes(w)))
		);
	});
	// kind counts follow the search, so the chips tell you where results are
	const kindCounts = $derived.by(() => {
		const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
		const m = new Map<string, number>();
		for (const r of all) {
			if (words.length && !words.every((w) => haystack.get(r.id)!.includes(w))) continue;
			const k = kinds.get(r.id)!;
			m.set(k, (m.get(k) ?? 0) + 1);
			m.set('all', (m.get('all') ?? 0) + 1);
		}
		return m;
	});

	type Group = { id: string; label: string; blurb?: string; items: Resource[] };
	const newestFirst = (a: Resource, b: Resource) => b.date.localeCompare(a.date) || b.id - a.id;
	const byTitle = (a: Resource, b: Resource) => a.title.localeCompare(b.title, 'en', { sensitivity: 'base' });
	const ORDER: Record<Sort, (a: Resource, b: Resource) => number> = {
		new: newestFirst,
		old: (a, b) => -newestFirst(a, b),
		loved: (a, b) => b.r - a.r || newestFirst(a, b),
		az: byTitle
	};
	const groups = $derived.by((): Group[] => {
		const order = ORDER[sort];
		if (view === 'topic') {
			return TOPIC_ORDER.map((t) => ({
				id: `t-${t}`,
				label: t,
				blurb: TOPIC_BLURB[t],
				items: matches.filter((r) => (r.topics[0] ?? 'Fun') === t).sort(order)
			})).filter((g) => g.items.length);
		}
		if (view === 'az') {
			const m = new Map<string, Resource[]>();
			for (const r of matches) {
				const c = r.title.trim()[0]?.toUpperCase() ?? '#';
				const key = /[A-Z]/.test(c) ? c : '#';
				m.set(key, [...(m.get(key) ?? []), r]);
			}
			return [...m.entries()]
				.sort((a, b) => (a[0] === '#' ? 1 : b[0] === '#' ? -1 : a[0].localeCompare(b[0])))
				.map(([k, items]) => ({ id: `l-${k}`, label: k === '#' ? '0–9' : k, items: items.sort(order) }));
		}
		const m = new Map<string, Resource[]>();
		for (const r of matches) m.set(r.date.slice(0, 4), [...(m.get(r.date.slice(0, 4)) ?? []), r]);
		return [...m.entries()]
			.sort((a, b) => (sort === 'old' ? a[0].localeCompare(b[0]) : b[0].localeCompare(a[0])))
			.map(([y, items]) => ({ id: `y-${y}`, label: y, items: items.sort(order) }));
	});

	// ---------- expanded rows ----------
	let openIds = $state(new Set<number>());
	function toggle(id: number) {
		const s = new Set(openIds);
		if (s.has(id)) s.delete(id);
		else s.add(id);
		openIds = s;
	}

	// ---------- contents scrollspy ----------
	let activeGroup = $state('');
	let tocEl: HTMLElement | undefined = $state();
	let indicator = $state({ top: 0, height: 0 });
	$effect(() => {
		void groups;
		let io: IntersectionObserver | undefined;
		tick().then(() => {
			const heads = [...document.querySelectorAll<HTMLElement>('[data-group]')];
			activeGroup = heads[0]?.dataset.group ?? '';
			io = new IntersectionObserver(
				(es) => {
					const vis = es.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
					if (vis[0]) activeGroup = (vis[0].target as HTMLElement).dataset.group!;
				},
				{ rootMargin: '-20% 0px -70% 0px' }
			);
			heads.forEach((h) => io!.observe(h));
		});
		return () => io?.disconnect();
	});
	$effect(() => {
		void activeGroup;
		const el = tocEl?.querySelector<HTMLElement>(`[data-toc="${activeGroup}"]`);
		const box = tocEl?.parentElement;
		if (el && box)
			indicator = { top: el.getBoundingClientRect().top - box.getBoundingClientRect().top, height: el.offsetHeight };
	});
	function jump(id: string) {
		document.querySelector(`[data-group="${id}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
	}

	// ---------- keyboard ----------
	let searchEl: HTMLInputElement | undefined = $state();
	const rows = () => [...document.querySelectorAll<HTMLButtonElement>('[data-row]')];
	function focusedResource() {
		const id = Number((document.activeElement as HTMLElement)?.closest('[data-id]')?.getAttribute('data-id'));
		return all.find((r) => r.id === id);
	}
	function onKey(e: KeyboardEvent) {
		const t = e.target as HTMLElement;
		const typing = /input|textarea|select/i.test(t.tagName);
		if (e.key === '/' && !typing) {
			e.preventDefault();
			searchEl?.focus();
			return;
		}
		if (e.key === 'Escape') {
			if (sortOpen) sortOpen = false;
			else if (typing) {
				query = '';
				searchEl?.blur();
			} else openIds = new Set();
			return;
		}
		if (typing && e.key === 'ArrowDown') {
			e.preventDefault();
			rows()[0]?.focus();
			return;
		}
		if (typing || e.metaKey || e.ctrlKey || e.altKey) return;
		const list = rows();
		const i = list.indexOf(document.activeElement as HTMLButtonElement);
		if (e.key === 'j' || (e.key === 'ArrowDown' && i >= 0)) {
			e.preventDefault();
			list[Math.min(list.length - 1, i + 1)]?.focus();
		} else if (e.key === 'k' || (e.key === 'ArrowUp' && i >= 0)) {
			e.preventDefault();
			if (i <= 0) searchEl?.focus();
			else list[i - 1]?.focus();
		} else if (e.key === 'o' && i >= 0) {
			const r = focusedResource();
			if (r) window.open(r.links[0]?.u ?? postUrl(r.id), '_blank', 'noopener');
		} else if (e.key === 'c' && i >= 0) {
			const r = focusedResource();
			if (r) navigator.clipboard?.writeText(r.links[0]?.u ?? postUrl(r.id));
		}
	}

	// keep ?q= and ?kind= deep links in step with the filters
	let ready = false;
	onMount(() => {
		const p = new URLSearchParams(location.search);
		query = p.get('q') ?? '';
		const k = p.get('kind');
		if (k && KINDS.some((x) => x.id === k)) kind = k as Kind;
		const v = p.get('view');
		if (v === 'az' || v === 'latest') setView(v);
		const s = p.get('sort');
		if (SORTS.some((x) => x.id === s)) sort = s as Sort;
		ready = true;
	});
	$effect(() => {
		const p = new URLSearchParams();
		if (query) p.set('q', query);
		if (kind !== 'all') p.set('kind', kind);
		if (view !== 'topic') p.set('view', view);
		if (sort !== (view === 'az' ? 'az' : 'new')) p.set('sort', sort);
		if (ready) history.replaceState(history.state, '', p.size ? `?${p}` : location.pathname);
	});
	function reset() {
		query = '';
		kind = 'all';
	}
</script>

<svelte:window
	onkeydown={onKey}
	onclick={(e) => sortOpen && !(e.target as HTMLElement).closest('.sort') && (sortOpen = false)}
/>

<svelte:head>
	<title>Resources — an index · Dagmawi Babi</title>
	<meta
		name="description"
		content="An index of {all.length} tools, sites, repos, talks and reads Dagmawi Babi has shared on Telegram since {oldest.slice(0, 4)} — each with his notes and a link back to the post."
	/>
	<link rel="preconnect" href="https://fonts.googleapis.com" />
	<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin="anonymous" />
	<link
		rel="stylesheet"
		href="https://fonts.googleapis.com/css2?family=Geist:wght@300;400;500;600&family=Geist+Mono:wght@400;500&display=swap"
	/>
</svelte:head>

<div class="ix">
	<div class="wrap">
		<SiteNav />
	</div>

	<!-- masthead -->
	<header class="wrap mast">
		<p class="eyebrow rise" style="--i:0">
			<span>Index</span><span class="rule"></span><span>{fmtMonth(oldest)} — {fmtMonth(newest)}</span>
		</p>
		<h1 class="rise" style="--i:1">
			Resources<sup class="mono" use:countUp={{ to: all.length }}>{all.length}</sup>
		</h1>
		<div class="mast-foot">
			<p class="lede rise" style="--i:2">
				Tools, sites, repos, talks and reads I've shared on my channel, catalogued. Each entry keeps what I said
				about it and links back to the original post.
			</p>
			<dl class="figures rise" style="--i:3">
				<div><dt>Entries</dt><dd use:countUp={{ to: all.length }}>{all.length}</dd></div>
				<div><dt>Links</dt><dd use:countUp={{ to: linkCount }}>{linkCount}</dd></div>
				<div><dt>Domains</dt><dd use:countUp={{ to: domains }}>{domains}</dd></div>
				<div><dt>Topics</dt><dd>{TOPIC_ORDER.length}</dd></div>
			</dl>
		</div>
	</header>

	<!-- toolbar -->
	<div class="bar">
		<div class="wrap bar-in">
			<label class="search">
				<Search size={16} class="s-ico" />
				<input
					bind:this={searchEl}
					bind:value={query}
					type="search"
					placeholder="Search {all.length} entries, sites and notes"
					aria-label="Search resources"
					autocomplete="off"
				/>
				<span class="mono count">{matches.length}</span>
				{#if query}
					<button class="clear" onclick={() => (query = '')} aria-label="Clear search"><X size={14} /></button>
				{:else}
					<kbd>/</kbd>
				{/if}
			</label>
			<div class="seg" role="tablist" aria-label="Arrange by" style="--n:{VIEWS.length}; --i:{viewIndex}">
				<span class="seg-pill" aria-hidden="true"></span>
				{#each VIEWS as v (v.id)}
					<button role="tab" aria-selected={view === v.id} class:on={view === v.id} onclick={() => setView(v.id)}
						>{v.label}</button
					>
				{/each}
			</div>
			<div class="sort" class:open={sortOpen}>
				<button
					class="sort-btn"
					class:active={sort !== (view === 'az' ? 'az' : 'new')}
					aria-label="Sort: {SORTS.find((s) => s.id === sort)?.label}"
					aria-haspopup="listbox"
					aria-expanded={sortOpen}
					onclick={() => (sortOpen = !sortOpen)}
				>
					<ArrowUpDown size={14} />
					<span class="sort-k">Sort</span>
					<span class="sort-v">{SORTS.find((s) => s.id === sort)?.label}</span>
					<ChevronDown size={14} class="chev" />
				</button>
				{#if sortOpen}
					<ul class="sort-menu" role="listbox" aria-label="Sort entries" transition:fly={{ y: -6, duration: 180 }}>
						{#each SORTS as s, i (s.id)}
							<li>
								<button
									role="option"
									aria-selected={sort === s.id}
									class:on={sort === s.id}
									style="--i:{i}"
									onclick={() => ((sort = s.id), (sortOpen = false))}
								>
									<span>{s.label}</span>
									{#if sort === s.id}<Check size={14} />{/if}
								</button>
							</li>
						{/each}
					</ul>
				{/if}
			</div>
		</div>
		<div class="wrap">
			<div class="kinds no-scrollbar" role="group" aria-label="Filter by type">
				{#each [{ id: 'all', label: 'Everything' }, ...KINDS] as k (k.id)}
					{@const n = kindCounts.get(k.id) ?? 0}
					<button
						class="kind"
						class:on={kind === k.id}
						disabled={!n && kind !== k.id}
						onclick={() => (kind = k.id as Kind | 'all')}
					>
						{k.label}<span class="mono">{n}</span>
					</button>
				{/each}
			</div>
		</div>
	</div>

	<!-- body -->
	<div class="wrap body">
		<nav class="toc" aria-label="Contents">
			<p class="toc-h mono">Contents</p>
			{#if view !== 'az'}
				<span class="toc-ind" style="transform:translateY({indicator.top}px); height:{indicator.height}px" aria-hidden="true"
				></span>
			{/if}
			<ol bind:this={tocEl} class:letters={view === 'az'}>
				{#each groups as g, gi (g.id)}
					<li>
						<button data-toc={g.id} class:on={activeGroup === g.id} onclick={() => jump(g.id)}>
							{#if view !== 'az'}<span class="mono toc-n">{String(gi + 1).padStart(2, '0')}</span>{/if}
							<span class="toc-l">{g.label}</span>
							{#if view !== 'az'}<span class="mono toc-c">{g.items.length}</span>{/if}
						</button>
					</li>
				{/each}
			</ol>
			<p class="keys mono">
				<span><kbd>/</kbd> search</span>
				<span><kbd>j</kbd><kbd>k</kbd> move</span>
				<span><kbd>↵</kbd> expand</span>
				<span><kbd>o</kbd> open · <kbd>c</kbd> copy</span>
			</p>
		</nav>

		<main class="list">
			{#each groups as g, gi (g.id)}
				<section class="group" data-group={g.id} style="--d:{Math.min(gi, 6) * 60}ms">
					<header class="g-head">
						<span class="g-no mono">{view === 'az' ? '' : String(gi + 1).padStart(2, '0')}</span>
						<h2 class:letter={view === 'az'}>{g.label}</h2>
						{#if g.blurb}<p class="g-blurb">{g.blurb}</p>{/if}
						<span class="g-count mono">{g.items.length} {g.items.length === 1 ? 'entry' : 'entries'}</span>
					</header>
					<div class="g-cols mono" aria-hidden="true">
						<span>№</span><span></span><span>Entry</span><span>Type</span><span class="r">{sort === 'loved' ? 'Reactions' : 'Added'}</span><span></span>
					</div>
					{#each g.items as r (r.id)}
						<Entry
							{r}
							no={numberOf.get(r.id) ?? 0}
							open={openIds.has(r.id)}
							{query}
							videos={data.videos}
							loves={sort === 'loved'}
							ontoggle={() => toggle(r.id)}
						/>
					{/each}
				</section>
			{:else}
				<div class="empty">
					<p class="mono">0 entries</p>
					<p>Nothing in the index matches “{query}”{kind !== 'all' ? ' in this type' : ''}.</p>
					<button onclick={reset}>Clear filters</button>
				</div>
			{/each}

			<footer class="colophon">
				<p>Know something that belongs in here?</p>
				<a href="https://t.me/{CHANNEL}" target="_blank" rel="noopener noreferrer"
					>Send it on Telegram <ArrowUpRight size={15} /></a
				>
				<button class="top" onclick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
					>Back to top <ArrowDown size={14} style="transform:rotate(180deg)" /></button
				>
			</footer>
		</main>
	</div>
</div>

<style>
	.ix {
		--x-bg: #fafaf9;
		--x-ink: #0a0a0a;
		--x-muted: #5f5f5f;
		--x-faint: #9a9a9a;
		--x-line: rgb(0 0 0 / 0.08);
		--x-line-strong: rgb(0 0 0 / 0.22);
		--x-surface: #ffffff;
		--x-wash: rgb(0 0 0 / 0.035);
		--x-tile: #f0f0ef;
		--x-ease: cubic-bezier(0.2, 0.8, 0.2, 1);
		min-height: 100vh;
		background: var(--x-bg);
		color: var(--x-ink);
		font-family: 'Geist', ui-sans-serif, system-ui, sans-serif;
		-webkit-font-smoothing: antialiased;
		overflow-x: clip;
	}
	:global(.dark) .ix {
		--x-bg: #0a0a0a;
		--x-ink: #f4f4f3;
		--x-muted: #a1a1a1;
		--x-faint: #636363;
		--x-line: rgb(255 255 255 / 0.08);
		--x-line-strong: rgb(255 255 255 / 0.24);
		--x-surface: #111111;
		--x-wash: rgb(255 255 255 / 0.045);
		--x-tile: #1b1b1b;
	}
	.ix ::selection {
		background: var(--x-ink);
		color: var(--x-bg);
	}
	.mono {
		font-family: 'Geist Mono', ui-monospace, monospace;
	}
	.wrap {
		width: min(1200px, 92vw);
		margin-inline: auto;
	}
	button:focus-visible,
	a:focus-visible {
		outline: 2px solid var(--x-ink);
		outline-offset: 2px;
	}
	kbd {
		display: inline-grid;
		place-items: center;
		min-width: 20px;
		height: 20px;
		padding: 0 5px;
		border-radius: 5px;
		border: 1px solid var(--x-line-strong);
		border-bottom-width: 2px;
		font-family: 'Geist Mono', ui-monospace, monospace;
		font-size: 11px;
		color: var(--x-muted);
		background: var(--x-surface);
	}

	/* ---------- masthead ---------- */
	.rise {
		animation: rise 0.9s var(--x-ease) both;
		animation-delay: calc(var(--i) * 90ms + 60ms);
	}
	@keyframes rise {
		from {
			opacity: 0;
			transform: translateY(12px);
		}
	}
	.mast {
		padding: clamp(40px, 8vw, 96px) 0 clamp(28px, 4vw, 44px);
	}
	.eyebrow {
		display: flex;
		align-items: center;
		gap: 12px;
		font-family: 'Geist Mono', ui-monospace, monospace;
		font-size: 11px;
		letter-spacing: 0.14em;
		text-transform: uppercase;
		color: var(--x-muted);
	}
	.rule {
		width: 48px;
		height: 1px;
		background: var(--x-line-strong);
	}
	h1 {
		margin-top: 18px;
		font-size: clamp(64px, 13vw, 176px);
		font-weight: 500;
		line-height: 0.85;
		letter-spacing: -0.065em;
	}
	h1 sup {
		top: -1.6em;
		margin-left: 0.12em;
		font-size: clamp(14px, 1.6vw, 20px);
		font-weight: 400;
		letter-spacing: 0;
		color: var(--x-muted);
		vertical-align: super;
	}
	.mast-foot {
		display: grid;
		gap: 28px;
		margin-top: clamp(28px, 4vw, 48px);
		padding-top: 22px;
		border-top: 1px solid var(--x-ink);
	}
	@media (min-width: 900px) {
		.mast-foot {
			grid-template-columns: 1fr auto;
			align-items: end;
		}
	}
	.lede {
		max-width: 46ch;
		font-size: 16px;
		line-height: 1.6;
		color: var(--x-muted);
	}
	.figures {
		display: grid;
		grid-template-columns: repeat(4, auto);
		gap: 0;
	}
	.figures div {
		padding: 0 clamp(14px, 2.4vw, 32px);
		border-left: 1px solid var(--x-line);
	}
	.figures div:first-child {
		padding-left: 0;
		border-left: 0;
	}
	.figures dt {
		font-family: 'Geist Mono', ui-monospace, monospace;
		font-size: 10px;
		letter-spacing: 0.14em;
		text-transform: uppercase;
		color: var(--x-faint);
	}
	.figures dd {
		margin-top: 6px;
		font-size: clamp(26px, 3vw, 38px);
		font-weight: 500;
		letter-spacing: -0.04em;
		font-variant-numeric: tabular-nums;
	}

	/* ---------- toolbar ---------- */
	.bar {
		position: sticky;
		top: 0;
		z-index: 20;
		padding: 12px 0 0;
		background: color-mix(in oklab, var(--x-bg) 86%, transparent);
		backdrop-filter: blur(14px) saturate(1.2);
		border-bottom: 1px solid var(--x-line);
	}
	.bar-in {
		display: flex;
		flex-wrap: wrap;
		gap: 10px;
	}
	.search {
		position: relative;
		flex: 1 1 320px;
		display: flex;
		align-items: center;
		gap: 10px;
		height: 44px;
		padding: 0 12px 0 14px;
		border-radius: 12px;
		border: 1px solid var(--x-line-strong);
		background: var(--x-surface);
		transition:
			border-color 0.2s,
			box-shadow 0.2s;
	}
	.search:focus-within {
		border-color: var(--x-ink);
		box-shadow: 0 0 0 4px var(--x-wash);
	}
	.search :global(.s-ico) {
		flex: none;
		color: var(--x-faint);
	}
	.search input {
		flex: 1;
		min-width: 0;
		background: none;
		outline: none;
		font-size: 14.5px;
	}
	.search input::-webkit-search-cancel-button {
		display: none;
	}
	.count {
		font-size: 11px;
		color: var(--x-faint);
		font-variant-numeric: tabular-nums;
	}
	.clear {
		display: grid;
		place-items: center;
		width: 22px;
		height: 22px;
		border-radius: 6px;
		color: var(--x-muted);
	}
	.clear:hover {
		background: var(--x-wash);
		color: var(--x-ink);
	}
	.seg {
		position: relative;
		display: grid;
		grid-template-columns: repeat(var(--n), 1fr);
		height: 44px;
		padding: 4px;
		border-radius: 12px;
		border: 1px solid var(--x-line);
		background: var(--x-tile);
	}
	.seg-pill {
		position: absolute;
		top: 4px;
		bottom: 4px;
		left: 4px;
		width: calc((100% - 8px) / var(--n));
		border-radius: 8px;
		background: var(--x-surface);
		box-shadow:
			0 1px 2px rgb(0 0 0 / 0.08),
			inset 0 0 0 1px var(--x-line);
		transform: translateX(calc(var(--i) * 100%));
		transition: transform 0.45s var(--x-ease);
	}
	.seg button {
		position: relative;
		padding: 0 14px;
		font-size: 13px;
		color: var(--x-muted);
		white-space: nowrap;
		transition: color 0.2s;
	}
	.seg button.on {
		color: var(--x-ink);
		font-weight: 500;
	}
	.sort {
		position: relative;
	}
	.sort-btn {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		height: 44px;
		padding: 0 14px;
		border-radius: 12px;
		border: 1px solid var(--x-line);
		background: var(--x-surface);
		font-size: 13px;
		color: var(--x-muted);
		white-space: nowrap;
		transition:
			border-color 0.2s,
			transform 0.15s;
	}
	.sort-btn:hover,
	.open .sort-btn {
		border-color: var(--x-line-strong);
		color: var(--x-ink);
	}
	.sort-btn:active {
		transform: scale(0.97);
	}
	.sort-k {
		color: var(--x-faint);
	}
	.sort-v {
		color: var(--x-ink);
		font-weight: 500;
	}
	.sort-btn :global(.chev) {
		transition: transform 0.3s var(--x-ease);
	}
	.open .sort-btn :global(.chev) {
		transform: rotate(180deg);
	}
	.sort-menu {
		position: absolute;
		right: 0;
		top: calc(100% + 6px);
		z-index: 30;
		min-width: 190px;
		padding: 5px;
		border-radius: 12px;
		border: 1px solid var(--x-line-strong);
		background: var(--x-surface);
		box-shadow: 0 16px 40px -12px rgb(0 0 0 / 0.25);
	}
	.sort-menu button {
		display: flex;
		align-items: center;
		justify-content: space-between;
		width: 100%;
		padding: 9px 10px;
		border-radius: 8px;
		font-size: 13px;
		color: var(--x-muted);
		text-align: left;
		animation: rise 0.3s var(--x-ease) both;
		animation-delay: calc(var(--i) * 30ms);
		transition:
			background 0.15s,
			color 0.15s;
	}
	.sort-menu button:hover,
	.sort-menu button:focus-visible {
		background: var(--x-wash);
		color: var(--x-ink);
		outline: none;
	}
	.sort-menu button.on {
		color: var(--x-ink);
		font-weight: 500;
	}
	/* phones: the sort shrinks to an icon button beside the view switch, keeping the bar to two rows */
	@media (max-width: 760px) {
		.sort {
			flex: none;
		}
		.sort-btn {
			width: 44px;
			padding: 0;
			justify-content: center;
		}
		.sort-k,
		.sort-v,
		.sort-btn :global(.chev) {
			display: none;
		}
		.sort.open .sort-btn,
		.sort-btn.active {
			border-color: var(--x-ink);
		}
	}
	.kinds {
		display: flex;
		gap: 4px;
		overflow-x: auto;
		padding: 10px 0 12px;
	}
	.kind {
		flex: none;
		display: inline-flex;
		align-items: center;
		gap: 7px;
		height: 30px;
		padding: 0 11px;
		border-radius: 999px;
		font-size: 13px;
		color: var(--x-muted);
		transition:
			background 0.2s,
			color 0.2s,
			transform 0.15s;
	}
	.kind span {
		font-size: 10.5px;
		color: var(--x-faint);
		font-variant-numeric: tabular-nums;
		transition: color 0.2s;
	}
	.kind:hover:not(:disabled) {
		background: var(--x-wash);
		color: var(--x-ink);
	}
	.kind:active:not(:disabled) {
		transform: scale(0.96);
	}
	.kind.on {
		background: var(--x-ink);
		color: var(--x-bg);
	}
	.kind.on span {
		color: color-mix(in oklab, var(--x-bg) 60%, transparent);
	}
	.kind:disabled {
		opacity: 0.35;
		cursor: default;
	}

	/* ---------- body ---------- */
	.body {
		display: grid;
		gap: 40px;
		padding: 28px 0 120px;
	}
	@media (min-width: 1024px) {
		.body {
			grid-template-columns: 200px minmax(0, 1fr);
			gap: 56px;
		}
	}
	.toc {
		display: none;
	}
	@media (min-width: 1024px) {
		.toc {
			display: block;
			position: sticky;
			top: 140px;
			align-self: start;
		}
	}
	.toc-h {
		margin-bottom: 12px;
		font-size: 10px;
		letter-spacing: 0.16em;
		text-transform: uppercase;
		color: var(--x-faint);
	}
	/* the indicator and the buttons share .toc as their offset parent */
	.toc ol {
		border-left: 1px solid var(--x-line);
	}
	.toc-ind {
		position: absolute;
		left: 0;
		top: 0;
		width: 2px;
		background: var(--x-ink);
		transition:
			transform 0.45s var(--x-ease),
			height 0.45s var(--x-ease);
	}
	.toc li button {
		display: flex;
		align-items: baseline;
		gap: 10px;
		width: 100%;
		padding: 7px 0 7px 14px;
		text-align: left;
		font-size: 14px;
		color: var(--x-muted);
		transition:
			color 0.2s,
			transform 0.25s var(--x-ease);
	}
	.toc li button:hover {
		color: var(--x-ink);
		transform: translateX(3px);
	}
	.toc li button.on {
		color: var(--x-ink);
		font-weight: 500;
	}
	.toc-n,
	.toc-c {
		font-size: 10.5px;
		color: var(--x-faint);
	}
	.toc-l {
		flex: 1;
	}
	.toc ol.letters {
		display: grid;
		grid-template-columns: repeat(5, 1fr);
		border-left: 0;
	}
	/* the label normally stretches to push the count right; letters sit centred instead */
	.letters .toc-l {
		flex: none;
	}
	.letters li button {
		justify-content: center;
		padding: 6px 0;
		border-radius: 6px;
		font-family: 'Geist Mono', ui-monospace, monospace;
		font-size: 13px;
	}
	.letters li button.on {
		background: var(--x-ink);
		color: var(--x-bg);
		transform: none;
	}
	.keys {
		display: grid;
		gap: 8px;
		margin-top: 28px;
		padding-top: 18px;
		border-top: 1px solid var(--x-line);
		font-size: 11px;
		color: var(--x-faint);
	}
	.keys kbd {
		margin-right: 3px;
		min-width: 18px;
		height: 18px;
		font-size: 10px;
	}

	/* ---------- groups ---------- */
	.group {
		scroll-margin-top: 140px;
		margin-bottom: 56px;
		animation: rise 0.7s var(--x-ease) both;
		animation-delay: var(--d);
	}
	.g-head {
		display: grid;
		grid-template-columns: auto 1fr auto;
		align-items: baseline;
		column-gap: 16px;
		padding-top: 14px;
		border-top: 1px solid var(--x-ink);
	}
	.g-no {
		font-size: 12px;
		color: var(--x-faint);
	}
	.g-head h2 {
		font-size: clamp(28px, 3.4vw, 40px);
		font-weight: 500;
		letter-spacing: -0.045em;
		line-height: 1;
	}
	.g-head h2.letter {
		font-size: clamp(40px, 5vw, 60px);
	}
	.g-blurb {
		grid-column: 2;
		grid-row: 2;
		margin-top: 8px;
		font-size: 14px;
		color: var(--x-muted);
	}
	.g-count {
		grid-column: 3;
		grid-row: 1;
		font-size: 11px;
		color: var(--x-faint);
		white-space: nowrap;
	}
	.g-cols {
		display: grid;
		grid-template-columns: 34px 22px minmax(0, 1fr) 96px 92px 20px;
		gap: 14px;
		margin-top: 22px;
		padding: 0 10px 8px 6px;
		border-bottom: 1px solid var(--x-line);
		font-size: 10px;
		letter-spacing: 0.14em;
		text-transform: uppercase;
		color: var(--x-faint);
	}
	.g-cols .r {
		text-align: right;
	}
	@media (max-width: 760px) {
		.g-cols {
			display: none;
		}
		.g-head {
			grid-template-columns: auto 1fr;
		}
		.g-count {
			grid-column: 1 / -1;
			grid-row: 3;
			margin-top: 6px;
		}
		.g-blurb {
			grid-column: 1 / -1;
		}
		.group :global(.entry:first-of-type) {
			margin-top: 12px;
			border-top: 1px solid var(--x-line);
		}
		.figures {
			grid-template-columns: repeat(2, 1fr);
			row-gap: 18px;
		}
		.figures div:nth-child(3) {
			padding-left: 0;
			border-left: 0;
		}
		/* row 1: search; row 2: view switch + sort icon */
		.search {
			flex: 1 1 100%;
		}
		.seg {
			flex: 1 1 0;
			min-width: 0;
		}
	}
	.empty {
		padding: 80px 0;
		border-top: 1px solid var(--x-ink);
		text-align: center;
		color: var(--x-muted);
	}
	.empty .mono {
		font-size: 11px;
		letter-spacing: 0.14em;
		text-transform: uppercase;
		color: var(--x-faint);
		margin-bottom: 10px;
	}
	.empty button {
		margin-top: 16px;
		padding: 8px 16px;
		border-radius: 999px;
		border: 1px solid var(--x-line-strong);
		font-size: 13px;
		transition: border-color 0.2s;
	}
	.empty button:hover {
		border-color: var(--x-ink);
	}

	.colophon {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 10px 18px;
		margin-top: 40px;
		padding-top: 20px;
		border-top: 1px solid var(--x-ink);
		font-size: 14px;
		color: var(--x-muted);
	}
	.colophon a {
		display: inline-flex;
		align-items: center;
		gap: 4px;
		color: var(--x-ink);
		font-weight: 500;
		background: linear-gradient(currentColor, currentColor) 0 100% / 0 1px no-repeat;
		transition: background-size 0.35s var(--x-ease);
	}
	.colophon a:hover {
		background-size: 100% 1px;
	}
	.top {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		margin-left: auto;
		font-size: 13px;
		color: var(--x-faint);
		transition: color 0.2s;
	}
	.top:hover {
		color: var(--x-ink);
	}
	@media (prefers-reduced-motion: reduce) {
		.rise,
		.group {
			animation: none;
		}
		.seg-pill,
		.toc-ind,
		.toc li button {
			transition: none;
		}
	}
</style>
