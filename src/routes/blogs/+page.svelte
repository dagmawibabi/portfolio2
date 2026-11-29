<script lang="ts">
	import { onMount } from 'svelte';
	import { fade, fly, slide } from 'svelte/transition';
	import { Search, X, ArrowUp, ArrowRight, Check, ChevronDown } from 'lucide-svelte';
	import SiteNav from '../../components/channel_components/site_nav.svelte';
	import Story from '../../components/channel_components/blogs/story.svelte';
	import Cover from '../../components/channel_components/blogs/cover.svelte';
	import RichText from '../../components/channel_components/rich_text.svelte';
	import { reveal } from '../../components/channel_components/motion';
	import { CHANNEL, fmtDate, fmtMonth, postUrl } from '$lib/channel';
	import {
		TOPICS,
		byline,
		note,
		readMins,
		searchText,
		siteName,
		topicOf,
		type Blog,
		type Topic
	} from '../../components/channel_components/blogs/blogs';

	let { data } = $props();
	const all = $derived(data.entries as Blog[]);
	const haystack = $derived(new Map(all.map((b) => [b.id, searchText(b)])));

	// ---------- the edition ----------
	const voices = $derived(new Set(all.map((b) => byline(b).toLowerCase())).size);
	const hours = $derived(Math.round(all.reduce((a, b) => a + (b.links[0]?.w ?? 0), 0) / 230 / 60));
	const since = $derived(all.at(-1)?.date ?? '');
	const today = new Intl.DateTimeFormat('en', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }).format(new Date());

	// ---------- sections, search, order ----------
	let topic = $state<Topic | 'all'>('all');
	let onlyCommunity = $state(false);
	let query = $state('');
	type Sort = 'new' | 'old' | 'loved' | 'long';
	const SORTS: { id: Sort; label: string }[] = [
		{ id: 'new', label: 'Newest' },
		{ id: 'old', label: 'Oldest' },
		{ id: 'loved', label: 'Most reactions' },
		{ id: 'long', label: 'Longest read' }
	];
	let sort = $state<Sort>('new');
	let sortOpen = $state(false);

	const words = $derived(query.trim().toLowerCase().split(/\s+/).filter(Boolean));
	const passes = (b: Blog) => (!onlyCommunity || b.community) && words.every((w) => haystack.get(b.id)!.includes(w));
	const counts = $derived.by(() => {
		const m = new Map<string, number>();
		for (const b of all)
			if (passes(b)) {
				m.set(b.topic, (m.get(b.topic) ?? 0) + 1);
				m.set('all', (m.get('all') ?? 0) + 1);
			}
		return m;
	});
	// ---------- front page: made from whatever the section, Community and search let through ----------
	const pool = $derived(all.filter((b) => (topic === 'all' || b.topic === topic) && passes(b)));
	const byLove = $derived([...pool].sort((a, b) => b.r - a.r || b.date.localeCompare(a.date)));
	const lead = $derived(byLove.find((b) => b.links[0]?.img) ?? byLove[0]);
	// the community gets its own strip, unless the community is what you asked for
	const also = $derived(byLove.filter((b) => b.id !== lead?.id && (onlyCommunity || !b.community)).slice(0, 5));
	const community = $derived(
		onlyCommunity ? [] : pool.filter((b) => b.community && b.id !== lead?.id).sort((a, b) => b.date.localeCompare(a.date))
	);
	const communityTotal = $derived(all.filter((b) => b.community && passes({ ...b, community: true })).length);
	// what the front page renders: never undefined, so markup that updates in the same tick as the
	// front page closing (no matches) can't read a missing story; {#if lead} still decides if it shows
	const front = $derived(lead ?? all[0]);
	const leadNote = $derived(front ? note(front) : []);
	const leadKicker = $derived(
		query
			? `Most loved match for “${query.trim()}”`
			: onlyCommunity
				? 'Most loved · From the Community'
				: topic !== 'all'
					? `Most loved in ${topicOf(topic as Topic).label}`
					: `Most loved · ${lead ? topicOf(lead.topic).label : ''}`
	);

	const list = $derived.by(() => {
		const out = all.filter((b) => (topic === 'all' || b.topic === topic) && passes(b));
		const order: Record<Sort, (a: Blog, b: Blog) => number> = {
			new: (a, b) => b.date.localeCompare(a.date),
			old: (a, b) => a.date.localeCompare(b.date),
			loved: (a, b) => b.r - a.r || b.date.localeCompare(a.date),
			long: (a, b) => (readMins(b) ?? 0) - (readMins(a) ?? 0) || b.date.localeCompare(a.date)
		};
		return out.sort(order[sort]);
	});
	// by date the archive reads in yearly editions; other orders are one run
	const editions = $derived.by(() => {
		if (sort !== 'new' && sort !== 'old') return [{ key: 'all', label: '', items: list }];
		const m = new Map<string, Blog[]>();
		for (const b of list) m.set(b.date.slice(0, 4), [...(m.get(b.date.slice(0, 4)) ?? []), b]);
		return [...m.entries()].map(([y, items]) => ({ key: y, label: y, items }));
	});
	const filtering = $derived(topic !== 'all' || onlyCommunity || !!query);
	const sectionTitle = $derived(
		query ? `Results for “${query}”` : onlyCommunity ? 'From the Community' : topic !== 'all' ? topicOf(topic).label : 'The Archive'
	);
	function reset() {
		topic = 'all';
		onlyCommunity = false;
		query = '';
	}
	function pick(t: Topic | 'all') {
		topic = t;
		onlyCommunity = false;
		toFront();
	}
	function pickCommunity() {
		onlyCommunity = !onlyCommunity;
		topic = 'all';
		toFront();
	}

	// ---------- newspaper columns, filled across so the order reads left to right ----------
	let ncols = $state(3);
	function measure() {
		const w = innerWidth;
		ncols = w < 720 ? 1 : w < 1100 ? 2 : 3;
	}
	function columnsOf<T>(items: T[], n: number) {
		const cols: T[][] = Array.from({ length: n }, () => []);
		items.forEach((it, i) => cols[i % n].push(it));
		return cols;
	}

	// ---------- sticky section bar, progress, back to top ----------
	let stuck = $state(false);
	let progress = $state(0);
	let showTop = $state(false);
	let barMark: HTMLDivElement | undefined = $state();
	function onScroll() {
		const h = document.documentElement.scrollHeight - innerHeight;
		progress = h > 0 ? scrollY / h : 0;
		showTop = scrollY > innerHeight * 1.2;
	}
	/** After a section change, bring the (new) front page into view if you've scrolled past it. */
	function toFront() {
		requestAnimationFrame(() => {
			if (barMark && barMark.getBoundingClientRect().top < 0) barMark.scrollIntoView({ behavior: 'smooth' });
		});
	}

	// ---------- search box, keys, url ----------
	let searchOpen = $state(false);
	let searchEl: HTMLInputElement | undefined = $state();
	function openSearch() {
		searchOpen = true;
		setTimeout(() => searchEl?.focus(), 30);
	}
	function onKey(e: KeyboardEvent) {
		const typing = /input|textarea|select/i.test((e.target as HTMLElement).tagName);
		if (e.key === '/' && !typing) {
			e.preventDefault();
			openSearch();
		} else if (e.key === 'Escape') {
			if (sortOpen) sortOpen = false;
			else if (typing) {
				query = '';
				searchOpen = false;
				searchEl?.blur();
			}
		}
	}
	let ready = false;
	onMount(() => {
		measure();
		onScroll();
		const p = new URLSearchParams(location.search);
		query = p.get('q') ?? '';
		if (query) searchOpen = true;
		const t = p.get('section');
		if (TOPICS.some((x) => x.id === t)) topic = t as Topic;
		if (p.get('community')) onlyCommunity = true;
		const s = p.get('sort');
		if (SORTS.some((x) => x.id === s)) sort = s as Sort;
		ready = true;
		const io = new IntersectionObserver(([e]) => (stuck = !e.isIntersecting && e.boundingClientRect.top < 0));
		if (barMark) io.observe(barMark);
		return () => io.disconnect();
	});
	$effect(() => {
		const p = new URLSearchParams();
		if (query) p.set('q', query);
		if (topic !== 'all') p.set('section', topic);
		if (onlyCommunity) p.set('community', '1');
		if (sort !== 'new') p.set('sort', sort);
		if (ready) history.replaceState(history.state, '', p.size ? `?${p}` : location.pathname);
	});
</script>

<svelte:window
	onscroll={onScroll}
	onresize={measure}
	onkeydown={onKey}
	onclick={(e) => sortOpen && !(e.target as HTMLElement).closest('.arrange') && (sortOpen = false)}
/>

<svelte:head>
	<title>The Reading List · Dagmawi Babi</title>
	<meta
		name="description"
		content="{all.length} essays, articles and newsletters by other people — and by our community — that Dagmawi Babi shared on Telegram, each with his note on why it's worth your time."
	/>
	<link rel="preconnect" href="https://fonts.googleapis.com" />
	<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin="anonymous" />
	<link
		rel="stylesheet"
		href="https://fonts.googleapis.com/css2?family=UnifrakturMaguntia&family=Playfair+Display:ital,wght@0,700;0,900;1,700&family=Source+Serif+4:ital,opsz,wght@0,8..60,400;0,8..60,600;1,8..60,400&family=Libre+Franklin:wght@400;600;700&display=swap"
	/>
</svelte:head>

<div class="np">
	<div class="progress" style="transform:scaleX({progress})" aria-hidden="true"></div>
	<button class="to-top" class:show={showTop} onclick={() => scrollTo({ top: 0, behavior: 'smooth' })} aria-label="Back to top" tabindex={showTop ? 0 : -1}
		><ArrowUp size={16} /></button
	>

	<div class="wrap">
		<SiteNav />
	</div>

	<!-- masthead -->
	<header class="wrap masthead">
		<div class="topline rise" style="--i:0">
			<span>Vol. {new Date().getFullYear()} · No. {all.length}</span>
			<span class="hide-sm">{today}</span>
			<span>Free edition</span>
		</div>
		<div class="plate">
			<div class="ear rise" style="--i:2">
				<p class="ear-quote">“All the writing fit to share.”</p>
				<p class="ear-small">Picked by Dagmawi Babi</p>
			</div>
			<h1 class="nameplate rise" style="--i:1">The Reading List</h1>
			<div class="ear right rise" style="--i:2">
				<p><strong>{all.length}</strong> stories · <strong>{voices}</strong> writers</p>
				<p class="ear-small">{hours} hours of reading · since {fmtMonth(since)}</p>
			</div>
		</div>
	</header>

	<!-- section bar (sticks, and grows a small nameplate once it does) -->
	<div bind:this={barMark} class="bar-mark" aria-hidden="true"></div>
	<nav class="sections" class:stuck aria-label="Sections">
		<div class="wrap sections-in">
			<button class="mini-plate" onclick={() => scrollTo({ top: 0, behavior: 'smooth' })} tabindex={stuck ? 0 : -1} aria-hidden={!stuck}
				>The Reading List</button
			>
			<div class="sec-list no-scrollbar">
				<button class:on={topic === 'all' && !onlyCommunity} onclick={() => pick('all')}>Front Page</button>
				{#each TOPICS as t (t.id)}
					{@const n = counts.get(t.id) ?? 0}
					<button class:on={topic === t.id} disabled={!n && topic !== t.id} onclick={() => pick(t.id)}>{t.label}</button>
				{/each}
				<button class:on={onlyCommunity} onclick={pickCommunity}>Community</button>
			</div>
			<div class="tools">
				{#if searchOpen}
					<label class="search" transition:fly={{ x: 12, duration: 200 }}>
						<Search size={14} />
						<input bind:this={searchEl} bind:value={query} type="search" placeholder="Search the archive" aria-label="Search the archive" onblur={() => !query && (searchOpen = false)} />
						{#if query}<button onclick={() => (query = '')} aria-label="Clear search"><X size={13} /></button>{/if}
					</label>
				{:else}
					<button class="icon" onclick={openSearch} aria-label="Search (/)" title="Search (/)"><Search size={15} /></button>
				{/if}
				<div class="arrange">
					<button class="arr-btn" aria-haspopup="listbox" aria-expanded={sortOpen} onclick={() => (sortOpen = !sortOpen)}>
						<span class="hide-sm">Arrange:</span> {SORTS.find((s) => s.id === sort)?.label}
						<ChevronDown size={13} class="chev" />
					</button>
					{#if sortOpen}
						<ul class="menu" role="listbox" aria-label="Arrange stories" transition:fly={{ y: -6, duration: 160 }}>
							{#each SORTS as s, i (s.id)}
								<li>
									<button role="option" aria-selected={sort === s.id} class:on={sort === s.id} style="--i:{i}" onclick={() => ((sort = s.id), (sortOpen = false))}>
										{s.label}{#if sort === s.id}<Check size={13} />{/if}
									</button>
								</li>
							{/each}
						</ul>
					{/if}
				</div>
			</div>
		</div>
	</nav>

	<!-- front page: follows the section, Community and search -->
	{#if lead}
		{@const mins = readMins(front)}
		<section class="wrap front" in:slide={{ duration: 300 }}>
			{#key front.id}
			<article class="lead" in:fade={{ duration: 260 }}>
				<p class="kicker">{leadKicker}</p>
				<h2 class="lead-hed">
					<a href={front.links[0]?.u ?? postUrl(front.id)} target="_blank" rel="noopener noreferrer"><span class="ul">{front.title}</span></a>
				</h2>
				{#if front.links[0]?.d}<p class="lead-dek">{front.links[0].d}</p>{/if}
				<p class="lead-by">By <strong>{byline(front)}</strong> · {siteName(front)} · {fmtDate(front.date)}{#if mins}{` · ${mins} min read`}{/if}</p>
				<div class="lead-grid">
					<figure>
						<a class="lead-pic" href={front.links[0]?.u ?? postUrl(front.id)} target="_blank" rel="noopener noreferrer" tabindex="-1" aria-hidden="true">
							<Cover b={front} eager class="h-full w-full" />
						</a>
						<figcaption>{siteName(front)} · ♥ {front.r} on the channel</figcaption>
					</figure>
					{#if leadNote.length}
						<div class="lead-copy" class:dropcap={/^[A-Za-z]/.test(leadNote[0]?.[1]?.trimStart() ?? '')}>
							<RichText segments={leadNote} />
							<a class="jump" href={postUrl(front.id)} target="_blank" rel="noopener noreferrer">Read the post on Telegram <ArrowRight size={13} /></a>
						</div>
					{/if}
				</div>
			</article>
			{/key}

			<aside class="rail">
				<div class="inside">
					<h2 class="rail-h">Inside</h2>
					<ul>
						{#each TOPICS as t (t.id)}
							{@const n = counts.get(t.id) ?? 0}
							<li>
								<button class:on={topic === t.id} disabled={!n && topic !== t.id} onclick={() => pick(topic === t.id ? 'all' : t.id)}>
									<span>{t.label}</span><span class="leader" aria-hidden="true"></span><span class="pg">{n}</span>
								</button>
							</li>
						{/each}
						<li>
							<button class:on={onlyCommunity} onclick={pickCommunity}>
								<span>Community</span><span class="leader" aria-hidden="true"></span><span class="pg">{communityTotal}</span>
							</button>
						</li>
					</ul>
				</div>

				{#if also.length}
				<h2 class="rail-h">{filtering ? 'Also here' : 'Also worth your time'}</h2>
				<ol class="briefs">
					{#each also as b, i (b.id)}
						<li>
							<a href={b.links[0]?.u ?? postUrl(b.id)} target="_blank" rel="noopener noreferrer">
								<span class="num">{i + 1}</span>
								<span class="brief">
									<span class="brief-sec">{topicOf(b.topic).label}</span>
									<span class="brief-hed ul">{b.title}</span>
									<span class="brief-by">{byline(b)}{#if readMins(b)}{` · ${readMins(b)} min`}{/if}</span>
								</span>
							</a>
						</li>
					{/each}
				</ol>
				{/if}
			</aside>

			<!-- community strip -->
			{#if community.length}
			<div class="strip">
				<div class="strip-head">
					<h2>From the Community</h2>
					<button onclick={pickCommunity}>All {communityTotal} stories <ArrowRight size={13} /></button>
				</div>
				<div class="strip-cols">
					{#each community.slice(0, 4) as b (b.id)}
						<a class="strip-item" href={b.links[0]?.u ?? postUrl(b.id)} target="_blank" rel="noopener noreferrer">
							<span class="strip-by">{byline(b)}</span>
							<span class="strip-hed ul">{b.title}</span>
							<span class="strip-date">{fmtDate(b.date)}</span>
						</a>
					{/each}
				</div>
			</div>
			{/if}
		</section>
	{/if}

	<!-- the archive -->
	<section id="archive" class="wrap archive">
		<div class="arch-head">
			<h2>{sectionTitle}</h2>
			<p>
				{list.length} {list.length === 1 ? 'story' : 'stories'}{#if list.length}{@const mins = Math.round(list.reduce((a, b) => a + (b.links[0]?.w ?? 0), 0) / 230)}{` · about ${mins < 90 ? `${Math.max(1, mins)} minutes` : `${Math.round(mins / 60)} hours`} of reading`}{/if}
				{#if filtering}<button onclick={reset}>Back to the front page</button>{/if}
			</p>
		</div>

		{#each editions as ed (ed.key)}
			{#if ed.label}
				<h3 class="edition"><span>The {ed.label} Edition</span><small>{ed.items.length} stories</small></h3>
			{/if}
			<div class="cols" style="--n:{ncols}">
				{#each columnsOf(ed.items, ncols) as col, ci (ci)}
					<div class="col">
						{#each col as b (b.id)}
							<div use:reveal><Story {b} {query} /></div>
						{/each}
					</div>
				{/each}
			</div>
		{:else}
			<div class="empty">
				<p class="empty-h">Nothing in print</p>
				<p>No story matches that. Try another word or section.</p>
				<button onclick={reset}>Back to the front page</button>
			</div>
		{/each}

		<footer class="colophon">
			<p class="nameplate small">The Reading List</p>
			<p>Wrote something worth printing? <a href="https://t.me/{CHANNEL}" target="_blank" rel="noopener noreferrer">Send it on Telegram</a>.</p>
		</footer>
	</section>
</div>

<style>
	.np {
		--b-bg: #f4f0e6;
		--b-ink: #141210;
		--b-muted: #4f4b44;
		--b-faint: #8a857a;
		--b-line: rgb(20 18 16 / 0.16);
		--b-line-strong: rgb(20 18 16 / 0.4);
		--b-tile: #e9e3d4;
		--b-red: #a8241b;
		--b-ease: cubic-bezier(0.2, 0.8, 0.2, 1);
		min-height: 100vh;
		background: var(--b-bg);
		color: var(--b-ink);
		font-family: 'Source Serif 4', Georgia, serif;
		-webkit-font-smoothing: antialiased;
		overflow-x: clip;
	}
	:global(.dark) .np {
		--b-bg: #131210;
		--b-ink: #ece6d8;
		--b-muted: #b5ae9e;
		--b-faint: #7d776b;
		--b-line: rgb(236 230 216 / 0.14);
		--b-line-strong: rgb(236 230 216 / 0.36);
		--b-tile: #1e1c18;
		--b-red: #e06352;
	}
	.np ::selection {
		background: var(--b-ink);
		color: var(--b-bg);
	}
	.wrap {
		width: min(1200px, 92vw);
		margin-inline: auto;
	}
	a:focus-visible,
	button:focus-visible {
		outline: 2px solid var(--b-red);
		outline-offset: 2px;
	}
	/* shared underline that draws in on hover */
	.ul {
		background: linear-gradient(currentColor, currentColor) 0 100% / 0 1.5px no-repeat;
		transition: background-size 0.5s var(--b-ease);
	}
	a:hover .ul,
	a:focus-visible .ul {
		background-size: 100% 1.5px;
	}
	:global([data-reveal]) {
		opacity: 0;
		transform: translateY(12px);
		transition:
			opacity 0.7s var(--b-ease, ease),
			transform 0.8s var(--b-ease, ease);
		transition-delay: var(--reveal-delay, 0ms);
	}
	:global([data-reveal][data-shown]) {
		opacity: 1;
		transform: none;
	}
	.rise {
		animation: rise 0.9s var(--b-ease) both;
		animation-delay: calc(var(--i) * 110ms + 60ms);
	}
	@keyframes rise {
		from {
			opacity: 0;
			transform: translateY(10px);
		}
	}
	@media (max-width: 720px) {
		.hide-sm {
			display: none;
		}
	}

	/* ---------- masthead ---------- */
	.masthead {
		padding-top: clamp(10px, 2vw, 22px);
	}
	.topline {
		display: flex;
		justify-content: space-between;
		gap: 12px;
		padding: 7px 0;
		border-top: 1px solid var(--b-ink);
		border-bottom: 1px solid var(--b-ink);
		font-family: 'Libre Franklin', sans-serif;
		font-size: 10.5px;
		font-weight: 600;
		letter-spacing: 0.14em;
		text-transform: uppercase;
	}
	.plate {
		display: grid;
		grid-template-columns: 1fr auto 1fr;
		align-items: center;
		gap: 24px;
		padding: clamp(14px, 2.4vw, 28px) 0 clamp(10px, 1.6vw, 18px);
		border-bottom: 4px double var(--b-ink);
	}
	.nameplate {
		font-family: 'UnifrakturMaguntia', 'Playfair Display', serif;
		font-size: clamp(46px, 8.4vw, 118px);
		font-weight: 400;
		line-height: 1;
		text-align: center;
		white-space: nowrap;
	}
	.ear {
		max-width: 190px;
		padding: 10px 12px;
		border: 1px solid var(--b-ink);
		font-family: 'Source Serif 4', Georgia, serif;
		font-size: 13px;
		line-height: 1.35;
		text-align: center;
	}
	.ear.right {
		justify-self: end;
	}
	.ear-quote {
		font-style: italic;
	}
	.ear-small {
		margin-top: 4px;
		font-family: 'Libre Franklin', sans-serif;
		font-size: 9.5px;
		letter-spacing: 0.12em;
		text-transform: uppercase;
		color: var(--b-muted);
	}
	@media (max-width: 860px) {
		.plate {
			grid-template-columns: 1fr;
			justify-items: center;
		}
		.ear {
			display: none;
		}
	}

	/* ---------- section bar ---------- */
	.bar-mark {
		height: 1px;
	}
	.sections {
		position: sticky;
		top: 0;
		z-index: 30;
		border-bottom: 1px solid var(--b-ink);
		background: var(--b-bg);
		transition: box-shadow 0.3s;
	}
	.sections.stuck {
		box-shadow: 0 6px 18px -14px rgb(0 0 0 / 0.5);
	}
	.sections-in {
		display: flex;
		align-items: center;
		gap: 10px;
		height: 46px;
	}
	.mini-plate {
		flex: none;
		max-width: 0;
		overflow: hidden;
		white-space: nowrap;
		font-family: 'UnifrakturMaguntia', serif;
		font-size: 22px;
		opacity: 0;
		transition:
			max-width 0.45s var(--b-ease),
			opacity 0.3s,
			margin 0.45s var(--b-ease);
	}
	.stuck .mini-plate {
		max-width: 220px;
		margin-right: 8px;
		opacity: 1;
	}
	.sec-list {
		flex: 1;
		display: flex;
		align-items: center;
		overflow-x: auto;
		min-width: 0;
	}
	/* phones: sections get their own scrolling row, search and arrange sit under it */
	@media (max-width: 720px) {
		.sections-in {
			flex-wrap: wrap;
			height: auto;
			gap: 0;
			padding: 4px 0;
		}
		.stuck .mini-plate {
			max-width: 100%;
			margin: 2px 0;
			flex-basis: 100%;
			text-align: center;
		}
		.sec-list {
			flex-basis: 100%;
			mask-image: linear-gradient(90deg, black 85%, transparent);
		}
		.sec-list button:first-child {
			padding-left: 0;
		}
		.sec-list button:first-child::after {
			left: 0;
		}
		.arrange {
			margin-left: auto;
		}
		.tools {
			flex-basis: 100%;
			justify-content: space-between;
			border-top: 1px solid var(--b-line);
			padding-top: 2px;
		}
		.search {
			flex: 1;
			width: auto;
		}
		.archive {
			scroll-margin-top: 110px;
		}
	}
	.sec-list button {
		position: relative;
		flex: none;
		padding: 6px 12px;
		font-family: 'Libre Franklin', sans-serif;
		font-size: 12px;
		font-weight: 600;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: var(--b-muted);
		transition: color 0.2s;
	}
	.sec-list button + button {
		border-left: 1px solid var(--b-line);
	}
	.sec-list button::after {
		content: '';
		position: absolute;
		left: 12px;
		right: 12px;
		bottom: 0;
		height: 2px;
		background: var(--b-red);
		transform: scaleX(0);
		transition: transform 0.35s var(--b-ease);
	}
	.sec-list button:hover:not(:disabled) {
		color: var(--b-ink);
	}
	.sec-list button.on {
		color: var(--b-red);
	}
	.sec-list button.on::after {
		transform: scaleX(1);
	}
	.sec-list button:disabled {
		opacity: 0.35;
		cursor: default;
	}
	.tools {
		flex: none;
		display: flex;
		align-items: center;
		gap: 6px;
	}
	.icon {
		display: grid;
		place-items: center;
		width: 32px;
		height: 32px;
		color: var(--b-muted);
		transition: color 0.2s;
	}
	.icon:hover {
		color: var(--b-ink);
	}
	.search {
		display: flex;
		align-items: center;
		gap: 8px;
		width: min(240px, 46vw);
		height: 32px;
		padding: 0 8px;
		border-bottom: 1px solid var(--b-ink);
	}
	.search input {
		flex: 1;
		min-width: 0;
		background: none;
		outline: none;
		font-family: 'Source Serif 4', Georgia, serif;
		font-size: 14px;
		font-style: italic;
	}
	.search input::-webkit-search-cancel-button {
		display: none;
	}
	.arrange {
		position: relative;
	}
	.arr-btn {
		display: inline-flex;
		align-items: center;
		gap: 5px;
		height: 32px;
		padding: 0 4px 0 10px;
		border-left: 1px solid var(--b-line);
		font-family: 'Libre Franklin', sans-serif;
		font-size: 11.5px;
		font-weight: 600;
		letter-spacing: 0.06em;
		text-transform: uppercase;
		white-space: nowrap;
	}
	.arr-btn :global(.chev) {
		transition: transform 0.3s var(--b-ease);
	}
	[aria-expanded='true'] :global(.chev) {
		transform: rotate(180deg);
	}
	.menu {
		position: absolute;
		right: 0;
		top: calc(100% + 8px);
		z-index: 40;
		min-width: 180px;
		padding: 4px;
		border: 1px solid var(--b-ink);
		background: var(--b-bg);
		box-shadow: 4px 4px 0 var(--b-ink);
	}
	.menu button {
		display: flex;
		align-items: center;
		justify-content: space-between;
		width: 100%;
		padding: 8px 10px;
		font-family: 'Source Serif 4', Georgia, serif;
		font-size: 14px;
		animation: rise 0.25s var(--b-ease) both;
		animation-delay: calc(var(--i) * 30ms);
	}
	.menu button:hover,
	.menu button.on {
		background: var(--b-tile);
	}
	.menu button.on {
		color: var(--b-red);
	}

	/* ---------- front page ---------- */
	.front {
		display: grid;
		gap: 28px;
		padding-top: 26px;
	}
	@media (min-width: 1000px) {
		.front {
			grid-template-columns: minmax(0, 1fr) 300px;
			column-gap: 0;
		}
		.lead {
			padding-right: 28px;
			border-right: 1px solid var(--b-line-strong);
		}
		.rail {
			padding-left: 28px;
		}
		.strip {
			grid-column: 1 / -1;
		}
	}
	.kicker,
	.rail-h,
	.brief-sec {
		font-family: 'Libre Franklin', sans-serif;
		font-size: 10.5px;
		font-weight: 700;
		letter-spacing: 0.16em;
		text-transform: uppercase;
		color: var(--b-red);
	}
	.lead-hed {
		margin-top: 10px;
		font-family: 'Playfair Display', Georgia, serif;
		font-size: clamp(36px, 5.4vw, 70px);
		font-weight: 900;
		line-height: 1.02;
		letter-spacing: -0.015em;
		text-wrap: balance;
	}
	.lead-dek {
		margin-top: 14px;
		font-size: clamp(18px, 1.7vw, 22px);
		font-style: italic;
		line-height: 1.4;
		color: var(--b-muted);
	}
	.lead-by {
		margin-top: 14px;
		padding-bottom: 14px;
		border-bottom: 1px solid var(--b-line);
		font-family: 'Libre Franklin', sans-serif;
		font-size: 12px;
		color: var(--b-muted);
	}
	.lead-by strong {
		color: var(--b-ink);
		font-weight: 600;
	}
	.lead-grid {
		display: grid;
		gap: 22px;
		margin-top: 18px;
	}
	@media (min-width: 760px) {
		.lead-grid {
			grid-template-columns: 1.35fr 1fr;
		}
	}
	.lead-pic {
		display: block;
		aspect-ratio: 4 / 3;
		overflow: hidden;
	}
	.lead-pic :global(.cover) {
		height: 100%;
	}
	.lead-pic :global(img) {
		transition: transform 0.8s var(--b-ease);
	}
	.lead:hover .lead-pic :global(img) {
		transform: scale(1.035);
	}
	figcaption {
		margin-top: 6px;
		font-family: 'Libre Franklin', sans-serif;
		font-size: 10.5px;
		color: var(--b-faint);
	}
	.lead-copy {
		font-size: 16.5px;
		line-height: 1.65;
		text-wrap: pretty;
	}
	.lead-copy.dropcap :global(p::first-letter) {
		float: left;
		margin: 7px 8px 0 0;
		font-family: 'Playfair Display', Georgia, serif;
		font-size: 64px;
		font-weight: 900;
		line-height: 0.75;
	}
	.jump {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		margin-top: 12px;
		font-style: italic;
		color: var(--b-red);
	}
	.jump :global(svg) {
		transition: transform 0.3s var(--b-ease);
	}
	.jump:hover :global(svg) {
		transform: translateX(4px);
	}

	.rail-h {
		padding-bottom: 8px;
		margin-bottom: 4px;
		border-bottom: 2px solid var(--b-ink);
		color: var(--b-ink);
	}
	.inside {
		margin-bottom: 28px;
		padding: 14px 16px;
		border: 1px solid var(--b-ink);
	}
	.inside .rail-h {
		text-align: center;
		border-bottom-width: 1px;
	}
	.inside button {
		display: flex;
		align-items: baseline;
		gap: 6px;
		width: 100%;
		padding: 6px 0;
		font-size: 15px;
		text-align: left;
		transition: color 0.2s;
	}
	/* dotted leaders between a section and its count, like a contents page */
	.leader {
		flex: 1;
		border-bottom: 1px dotted var(--b-line-strong);
		transform: translateY(-4px);
	}
	.pg {
		font-family: 'Libre Franklin', sans-serif;
		font-size: 12px;
		font-weight: 600;
	}
	.inside button:hover {
		color: var(--b-red);
	}
	.inside button.on {
		color: var(--b-red);
		font-weight: 600;
	}
	.inside button:disabled {
		opacity: 0.35;
		cursor: default;
	}
	.inside button:disabled:hover {
		color: inherit;
	}
	.briefs li + li {
		border-top: 1px solid var(--b-line);
	}
	.briefs a {
		display: flex;
		gap: 12px;
		padding: 14px 0;
	}
	.num {
		font-family: 'Playfair Display', Georgia, serif;
		font-size: 30px;
		font-weight: 900;
		line-height: 0.9;
		color: var(--b-line-strong);
		transition: color 0.25s;
	}
	.briefs a:hover .num {
		color: var(--b-red);
	}
	.brief {
		display: grid;
		gap: 4px;
	}
	.brief-hed {
		width: fit-content;
		font-family: 'Playfair Display', Georgia, serif;
		font-size: 18px;
		font-weight: 700;
		line-height: 1.2;
	}
	.brief-by {
		font-family: 'Libre Franklin', sans-serif;
		font-size: 11px;
		color: var(--b-faint);
	}

	.strip {
		padding-top: 18px;
		border-top: 4px double var(--b-ink);
	}
	.strip-head {
		display: flex;
		align-items: baseline;
		justify-content: space-between;
		gap: 12px;
		margin-bottom: 14px;
	}
	.strip-head h2 {
		font-family: 'Playfair Display', Georgia, serif;
		font-size: 26px;
		font-weight: 900;
		font-style: italic;
	}
	.strip-head button {
		display: inline-flex;
		align-items: center;
		gap: 5px;
		font-style: italic;
		color: var(--b-red);
	}
	.strip-head button :global(svg) {
		transition: transform 0.3s var(--b-ease);
	}
	.strip-head button:hover :global(svg) {
		transform: translateX(4px);
	}
	.strip-cols {
		display: grid;
		grid-template-columns: repeat(4, 1fr);
	}
	.strip-item {
		display: grid;
		align-content: start;
		gap: 6px;
		padding: 4px 18px 6px;
	}
	.strip-item:first-child {
		padding-left: 0;
	}
	.strip-item + .strip-item {
		border-left: 1px solid var(--b-line);
	}
	.strip-by {
		font-family: 'Libre Franklin', sans-serif;
		font-size: 10.5px;
		font-weight: 700;
		letter-spacing: 0.1em;
		text-transform: uppercase;
		color: var(--b-red);
	}
	.strip-hed {
		width: fit-content;
		font-family: 'Playfair Display', Georgia, serif;
		font-size: 19px;
		font-weight: 700;
		line-height: 1.2;
	}
	.strip-date {
		font-family: 'Libre Franklin', sans-serif;
		font-size: 11px;
		color: var(--b-faint);
	}
	@media (max-width: 900px) {
		.strip-cols {
			grid-template-columns: 1fr 1fr;
			row-gap: 16px;
		}
		.strip-item:nth-child(3) {
			padding-left: 0;
			border-left: 0;
		}
	}
	@media (max-width: 560px) {
		.strip-cols {
			grid-template-columns: 1fr;
		}
		.strip-item {
			padding: 10px 0 !important;
			border-left: 0 !important;
			border-top: 1px solid var(--b-line);
		}
	}

	/* ---------- archive ---------- */
	.archive {
		padding: 44px 0 120px;
		scroll-margin-top: 46px;
	}
	.arch-head {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		justify-content: space-between;
		gap: 8px 16px;
		padding-top: 14px;
		border-top: 4px double var(--b-ink);
	}
	.arch-head h2 {
		font-family: 'Playfair Display', Georgia, serif;
		font-size: clamp(30px, 4vw, 48px);
		font-weight: 900;
		letter-spacing: -0.01em;
	}
	.arch-head p {
		font-family: 'Libre Franklin', sans-serif;
		font-size: 12px;
		color: var(--b-muted);
	}
	.arch-head button {
		margin-left: 10px;
		font-family: 'Source Serif 4', Georgia, serif;
		font-size: 14px;
		font-style: italic;
		color: var(--b-red);
	}
	.edition {
		display: flex;
		align-items: center;
		gap: 14px;
		margin: 34px 0 4px;
		font-family: 'Playfair Display', Georgia, serif;
		font-size: 20px;
		font-style: italic;
		font-weight: 700;
	}
	/* ruled on both sides, like a newspaper section divider */
	.edition::before,
	.edition::after {
		content: '';
		flex: 1;
		height: 1px;
		background: var(--b-ink);
	}
	.edition small {
		order: 3;
		font-family: 'Libre Franklin', sans-serif;
		font-size: 10.5px;
		font-style: normal;
		font-weight: 600;
		letter-spacing: 0.12em;
		text-transform: uppercase;
		color: var(--b-faint);
	}
	.edition::after {
		order: 4;
	}
	.cols {
		display: grid;
		grid-template-columns: repeat(var(--n), minmax(0, 1fr));
	}
	.col {
		min-width: 0;
		padding: 0 22px;
	}
	.col:first-child {
		padding-left: 0;
	}
	.col:last-child {
		padding-right: 0;
	}
	.col + .col {
		border-left: 1px solid var(--b-line);
	}
	.empty {
		padding: 80px 0;
		text-align: center;
	}
	.empty-h {
		font-family: 'Playfair Display', Georgia, serif;
		font-size: 30px;
		font-weight: 900;
		font-style: italic;
		margin-bottom: 8px;
	}
	.empty button {
		margin-top: 14px;
		font-style: italic;
		color: var(--b-red);
		text-decoration: underline;
		text-underline-offset: 3px;
	}
	.colophon {
		margin-top: 60px;
		padding-top: 20px;
		border-top: 4px double var(--b-ink);
		text-align: center;
		font-size: 15px;
		font-style: italic;
		color: var(--b-muted);
	}
	.colophon a {
		color: var(--b-red);
		text-decoration: underline;
		text-underline-offset: 3px;
	}
	.nameplate.small {
		font-size: 34px;
		font-style: normal;
		color: var(--b-ink);
		margin-bottom: 6px;
	}

	/* ---------- progress + back to top ---------- */
	.progress {
		position: fixed;
		inset: 0 0 auto 0;
		z-index: 60;
		height: 2px;
		background: var(--b-red);
		transform-origin: left;
		pointer-events: none;
	}
	.to-top {
		position: fixed;
		right: clamp(14px, 3vw, 32px);
		bottom: clamp(14px, 3vw, 32px);
		z-index: 40;
		display: grid;
		place-items: center;
		width: 44px;
		height: 44px;
		border: 1px solid var(--b-ink);
		background: var(--b-bg);
		box-shadow: 3px 3px 0 var(--b-ink);
		opacity: 0;
		transform: translateY(14px);
		pointer-events: none;
		transition:
			opacity 0.3s,
			transform 0.4s cubic-bezier(0.34, 1.56, 0.64, 1),
			box-shadow 0.2s;
	}
	.to-top.show {
		opacity: 1;
		transform: none;
		pointer-events: auto;
	}
	.to-top:hover {
		transform: translate(-1px, -1px);
		box-shadow: 4px 4px 0 var(--b-ink);
	}
	.to-top:active {
		transform: translate(2px, 2px);
		box-shadow: 1px 1px 0 var(--b-ink);
	}
	@media (prefers-reduced-motion: reduce) {
		.rise,
		.menu button {
			animation: none;
		}
		:global([data-reveal]) {
			opacity: 1;
			transform: none;
		}
		.mini-plate,
		.to-top {
			transition: none;
		}
	}
</style>
