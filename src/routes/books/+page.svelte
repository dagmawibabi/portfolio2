<script lang="ts">
	import { onMount, tick } from 'svelte';
	import { ArrowLeft, ArrowUpRight, Search, X, Heart, Headphones, Send, ChevronDown, Shuffle, Sun, Moon } from 'lucide-svelte';
	import { toggleMode } from 'mode-watcher';
	import Cover from '../../components/channel_components/books/cover.svelte';
	import SpineShelf from '../../components/channel_components/books/spine_shelf.svelte';
	import RichText from '../../components/channel_components/rich_text.svelte';
	import { STATUS_LABEL, bookHref } from '../../components/channel_components/books/labels';
	import { goto } from '$app/navigation';
	import { reveal, countUp, spotlight } from '../../components/channel_components/motion';
	import { fmtDate, postUrl, relative } from '$lib/channel';
	import type { Book, BookPost, Status } from './+page.server';

	let { data } = $props();
	const books = $derived(data.books as Book[]);
	const notes = $derived(data.notes as BookPost[]);
	const byKey = $derived(new Map(books.map((b) => [b.key, b])));

	// ---------- helpers ----------
	const lastDate = (b: Book) => b.posts.at(-1)!.date;
	const firstDate = (b: Book) => b.posts[0].date;
	const textLen = (p: BookPost) => p.s.reduce((a, s) => a + s[1].length, 0);
	/** The post that says the most about a book. */
	const bestPost = (b: Book) => [...b.posts].sort((a, c) => textLen(c) - textLen(a))[0];
	const yearOf = (b: Book) => b.meta?.year ?? null;

	// ---------- stats ----------
	const comics = $derived(books.filter((b) => b.kind === 'comic').length);
	const audio = $derived(books.filter((b) => b.formats.includes('audio')).length);
	const finished = $derived(books.filter((b) => b.status === 'read'));
	const pagesRead = $derived(finished.reduce((a, b) => a + (b.meta?.pages ?? 0), 0));
	const postCount = $derived(books.reduce((a, b) => a + b.posts.length, 0) + notes.length);
	const since = $derived(Math.min(...books.map((b) => +firstDate(b).slice(0, 4))));

	// hero shelf: favourites and finished books first, spread out so colours mix
	const shelfBooks = $derived(
		[...books].sort((a, b) => Number(!!b.fav) - Number(!!a.fav) || (b.meta?.pages ?? 0) - (a.meta?.pages ?? 0))
	);

	// ---------- nightstand ----------
	const nightstand = $derived.by(() => {
		const reading = books.filter((b) => b.status === 'reading');
		const recent = finished.filter((b) => !b.own).slice(0, Math.max(2, 6 - reading.length));
		return [...reading, ...recent].sort((a, b) => lastDate(b).localeCompare(lastDate(a))).slice(0, 6);
	});
	const favourites = $derived(books.filter((b) => b.fav));

	// ---------- library ----------
	type Fmt = 'all' | 'book' | 'comic' | 'audio' | 'print';
	const FORMATS: { v: Fmt; label: string }[] = [
		{ v: 'all', label: 'Everything' },
		{ v: 'book', label: 'Books' },
		{ v: 'audio', label: 'Audiobooks' },
		{ v: 'comic', label: 'Comics' },
		{ v: 'print', label: 'On my shelf' }
	];
	const SORTS = [
		{ v: 'recent', label: 'Recently mentioned' },
		{ v: 'talked', label: 'Most written about' },
		{ v: 'title', label: 'Title A–Z' },
		{ v: 'author', label: 'Author A–Z' },
		{ v: 'year', label: 'Newest published' },
		{ v: 'oldest', label: 'Oldest published' }
	] as const;
	type Sort = (typeof SORTS)[number]['v'];

	let query = $state('');
	let fmt = $state<Fmt>('all');
	let shelf = $state('all');
	let decade = $state('all');
	let status = $state<'all' | Status>('all');
	let sort = $state<Sort>('recent');
	let limit = $state(24);

	const fmtCount = (f: Fmt) => books.filter((b) => matchFmt(b, f)).length;
	function matchFmt(b: Book, f: Fmt) {
		if (f === 'all') return true;
		if (f === 'book') return b.kind === 'book';
		if (f === 'comic') return b.kind === 'comic';
		return b.formats.includes(f);
	}
	const shelves = $derived(
		[...new Set(books.map((b) => b.shelf))]
			.map((s) => ({ s, n: books.filter((b) => b.shelf === s).length }))
			.sort((a, b) => b.n - a.n)
	);
	const decades = $derived(
		[...new Set(books.map((b) => yearOf(b) && Math.floor(yearOf(b)! / 10) * 10).filter(Boolean) as number[])].sort(
			(a, b) => b - a
		)
	);
	const decadeLabel = (d: number) =>
		d < 0 ? 'Antiquity' : d < 1900 ? `${Math.floor(d / 100) + 1}th century` : `${d}s`;
	const decadeKey = (y: number) => (y < 0 ? -1000 : y < 1900 ? Math.floor(y / 100) * 100 : Math.floor(y / 10) * 10);
	const decadeOptions = $derived([...new Set(decades.map((d) => decadeKey(d)))].sort((a, b) => b - a));

	const library = $derived.by(() => {
		const q = query.trim().toLowerCase();
		const out = books.filter(
			(b) =>
				matchFmt(b, fmt) &&
				(shelf === 'all' || b.shelf === shelf) &&
				(status === 'all' || b.status === status) &&
				(decade === 'all' || (yearOf(b) != null && decadeKey(yearOf(b)!) === +decade)) &&
				(!q ||
					b.title.toLowerCase().includes(q) ||
					(b.author ?? '').toLowerCase().includes(q) ||
					b.meta?.subjects.some((s) => s.toLowerCase().includes(q)) ||
					b.shelf.toLowerCase().includes(q))
		);
		const cmp: Record<Sort, (a: Book, b: Book) => number> = {
			recent: (a, b) => lastDate(b).localeCompare(lastDate(a)),
			talked: (a, b) => b.posts.length - a.posts.length || lastDate(b).localeCompare(lastDate(a)),
			title: (a, b) => a.title.localeCompare(b.title),
			author: (a, b) => (a.author ?? '~').split(' ').at(-1)!.localeCompare((b.author ?? '~').split(' ').at(-1)!),
			year: (a, b) => (yearOf(b) ?? -9999) - (yearOf(a) ?? -9999),
			oldest: (a, b) => (yearOf(a) ?? 9999) - (yearOf(b) ?? 9999)
		};
		return out.sort(cmp[sort]);
	});
	const shown = $derived(library.slice(0, limit));
	const filtering = $derived(fmt !== 'all' || shelf !== 'all' || decade !== 'all' || status !== 'all' || !!query);

	$effect(() => {
		void [fmt, shelf, decade, status, sort, query];
		limit = 24;
	});
	function resetFilters() {
		fmt = 'all';
		shelf = 'all';
		decade = 'all';
		status = 'all';
		query = '';
	}

	// sliding indicator under the active format tab
	let tabEls: Record<string, HTMLButtonElement> = $state({});
	let indicator = $state({ x: 0, w: 0 });
	function placeIndicator() {
		const el = tabEls[fmt];
		if (el) indicator = { x: el.offsetLeft, w: el.offsetWidth };
	}
	$effect(() => {
		void fmt;
		tick().then(placeIndicator);
	});

	// ---------- notes ----------
	let notesShown = $state(9);
	let expanded = $state<Record<number, boolean>>({});

	// ---------- navigation ----------
	const show = (b: Book) => goto(bookHref(b.key));
	function surprise() {
		const pool = books.filter((b) => b.status === 'read' && b.posts.some((p) => textLen(p) > 120));
		show(pool[Math.floor(Math.random() * pool.length)]);
	}
	function filterShelf(s: string) {
		resetFilters();
		shelf = s;
		document.getElementById('library')?.scrollIntoView({ behavior: 'smooth' });
	}

	// ---------- keyboard + infinite scroll ----------
	let searchEl: HTMLInputElement | undefined = $state();
	function onKey(e: KeyboardEvent) {
		const t = e.target as HTMLElement;
		if (e.key === '/' && !/input|textarea|select/i.test(t.tagName) && !t.isContentEditable) {
			e.preventDefault();
			searchEl?.focus();
			searchEl?.scrollIntoView({ behavior: 'smooth', block: 'center' });
		} else if (e.key === 'Escape' && t === searchEl && query) {
			query = '';
		}
	}

	let sentinel: HTMLDivElement | undefined = $state();
	onMount(() => {
		// old links opened a side sheet at /books#key: send them to the book's own page
		const key = decodeURIComponent(location.hash.slice(1));
		if (key && byKey.get(key)) goto(bookHref(key), { replaceState: true });
		// links from a book's page: /books?shelf=…, /books?q=…
		const params = new URLSearchParams(location.search);
		if (params.get('shelf')) shelf = params.get('shelf')!;
		if (params.get('q')) query = params.get('q')!;
		const io = new IntersectionObserver(
			(es) => {
				if (es[0].isIntersecting && limit < library.length) limit += 24;
			},
			{ rootMargin: '600px' }
		);
		if (sentinel) io.observe(sentinel);
		placeIndicator();
		addEventListener('resize', placeIndicator);
		document.fonts?.ready.then(placeIndicator);
		return () => {
			io.disconnect();
			removeEventListener('resize', placeIndicator);
		};
	});
</script>

<svelte:window onkeydown={onKey} />

<svelte:head>
	<title>Books — Dagmawi Babi</title>
	<meta
		name="description"
		content="Dagmawi Babi's reading shelf: every book, audiobook and comic he has read, shared or written about on his Telegram channel, with his notes on each."
	/>
</svelte:head>

<!-- nav -->
<nav class="wrap nav">
	<a href="/" class="back"><ArrowLeft size={16} /> Dagmawi Babi</a>
	<div class="links">
		<a href="#nightstand">Nightstand</a>
		<a href="#library">Library</a>
		<a href="#notes">Notes</a>
	</div>
	<div class="nav-end">
		<a class="tg" href="https://t.me/Dagmawi_Babi" target="_blank" rel="noopener noreferrer"><Send size={13} /> Channel</a>
		<button class="theme" onclick={toggleMode} aria-label="Toggle dark mode">
			<span class="sun"><Sun size={15} /></span>
			<span class="moon"><Moon size={15} /></span>
		</button>
	</div>
</nav>

<!-- hero -->
<header class="wrap hero">
	<div class="hero-copy">
		<p class="kicker" use:reveal>The reading room · since {since}</p>
		<h1 use:reveal={80}>
			Books I've read, <em>loved,</em><br class="hidden sm:block" /> shared and argued with.
		</h1>
		<p class="lede" use:reveal={160}>
			Every book, audiobook and comic I've posted about on my Telegram channel, gathered onto one shelf, with
			the things I said about them. Pull a spine to open it.
		</p>
		<div class="cta-row" use:reveal={220}>
			<a href="#library" class="btn">Browse the library</a>
			<button class="btn ghost" onclick={surprise}><Shuffle size={15} /> Hand me one</button>
		</div>
	</div>

	<dl class="stats" use:reveal={260}>
		<div><dd use:countUp={{ to: books.length }}>{books.length}</dd><dt>titles on the shelf</dt></div>
		<div><dd use:countUp={{ to: finished.length }}>{finished.length}</dd><dt>finished &amp; reviewed</dt></div>
		<div>
			<dd use:countUp={{ to: pagesRead, format: (n) => Math.round(n).toLocaleString() }}>{pagesRead.toLocaleString()}</dd>
			<dt>pages, roughly</dt>
		</div>
		<div><dd use:countUp={{ to: audio }}>{audio}</dd><dt>with audiobooks</dt></div>
		<div><dd use:countUp={{ to: comics }}>{comics}</dd><dt>comics</dt></div>
		<div><dd use:countUp={{ to: postCount }}>{postCount}</dd><dt>posts about reading</dt></div>
	</dl>
</header>

<section class="wrap shelf-wrap" aria-label="Bookshelf">
	<SpineShelf books={shelfBooks} href={(b) => bookHref(b.key)} />
	<p class="shelf-hint">
		<span class="ribbon" aria-hidden="true"></span> ribbon = a favourite · spine width follows page count
	</p>
</section>

<main>
	<!-- nightstand -->
	<section id="nightstand" class="wrap sec">
		<div class="head" use:reveal>
			<p class="kicker rule">On the nightstand</p>
			<h2>Currently &amp; recently read</h2>
		</div>
		<div class="stand">
			{#each nightstand as b, i (b.key)}
				{@const p = b.status === 'reading' ? b.posts.at(-1)! : bestPost(b)}
				<div use:reveal={i * 70}>
					<div
						class="read-card"
						use:spotlight
						role="link"
						tabindex="0"
						aria-label="Open {b.title}"
						onclick={(e) => !(e.target as HTMLElement).closest('a') && show(b)}
						onkeydown={(e) => {
							if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) {
								e.preventDefault();
								show(b);
							}
						}}
					>
						<div class="rc-cover"><Cover book={b} /></div>
						<div class="min-w-0 flex-1">
							<p class="rc-status {b.status}">{STATUS_LABEL[b.status]}{b.status === 'reading' ? ' now' : ''}</p>
							<h3>{b.title}</h3>
							{#if b.author}<p class="rc-by">{b.author}</p>{/if}
							{#if p.s.length}<div class="rc-quote"><RichText segments={p.s} /></div>{/if}
							<p class="meta-line">
								<time datetime={p.date}>{fmtDate(p.date)}</time>
								<a href={postUrl(p.id)} target="_blank" rel="noopener noreferrer">t.me/Dagmawi_Babi/{p.id} ↗</a>
							</p>
						</div>
					</div>
				</div>
			{/each}
		</div>
	</section>

	<!-- favourites -->
	{#if favourites.length}
		<section class="favs">
			<div class="wrap">
				<div class="head" use:reveal>
					<p class="kicker rule light">Face out</p>
					<h2>The ones I keep going back to</h2>
				</div>
				<div class="fav-row no-scrollbar">
					{#each favourites as b, i (b.key)}
						<a class="fav" href={bookHref(b.key)} style="--r:{(i % 2 ? 1 : -1) * (1.5 + (i % 3))}deg" use:reveal={i * 60}>
							<Cover book={b} />
							<span class="fav-t">{b.title}</span>
							<span class="fav-a">{b.author ?? ''}</span>
						</a>
					{/each}
				</div>
			</div>
		</section>
	{/if}

	<!-- library -->
	<section id="library" class="wrap sec">
		<div class="head lib-head" use:reveal>
			<div>
				<p class="kicker rule">The catalogue</p>
				<h2>Library</h2>
			</div>
			<label class="search">
				<Search size={16} />
				<input bind:this={searchEl} bind:value={query} placeholder="Title, author, subject…" aria-label="Search books" />
				{#if query}
					<button onclick={() => (query = '')} aria-label="Clear search"><X size={14} /></button>
				{:else}
					<kbd>/</kbd>
				{/if}
			</label>
		</div>

		<div class="tabs no-scrollbar" role="tablist" aria-label="Format">
			<span class="ind" style="transform:translateX({indicator.x}px); width:{indicator.w}px" aria-hidden="true"></span>
			{#each FORMATS as f (f.v)}
				<button
					role="tab"
					aria-selected={fmt === f.v}
					class:on={fmt === f.v}
					bind:this={tabEls[f.v]}
					onclick={() => (fmt = f.v)}
				>
					{f.label} <small>{fmtCount(f.v)}</small>
				</button>
			{/each}
		</div>

		<div class="selects">
			<label class="sel"><span>Shelf</span>
				<select bind:value={shelf}>
					<option value="all">All shelves</option>
					{#each shelves as s (s.s)}<option value={s.s}>{s.s} ({s.n})</option>{/each}
				</select>
				<ChevronDown size={14} />
			</label>
			<label class="sel"><span>Published</span>
				<select bind:value={decade}>
					<option value="all">Any time</option>
					{#each decadeOptions as d (d)}<option value={String(d)}>{decadeLabel(d)}</option>{/each}
				</select>
				<ChevronDown size={14} />
			</label>
			<label class="sel"><span>Status</span>
				<select bind:value={status}>
					<option value="all">Any</option>
					{#each Object.entries(STATUS_LABEL) as [v, l] (v)}<option value={v}>{l}</option>{/each}
				</select>
				<ChevronDown size={14} />
			</label>
			<label class="sel"><span>Sort</span>
				<select bind:value={sort}>
					{#each SORTS as s (s.v)}<option value={s.v}>{s.label}</option>{/each}
				</select>
				<ChevronDown size={14} />
			</label>
		</div>

		<p class="count" aria-live="polite">
			{library.length} {library.length === 1 ? 'title' : 'titles'}
			{#if filtering}<button onclick={resetFilters}>Clear filters</button>{/if}
		</p>

		{#if shown.length}
			<div class="grid">
				{#each shown as b (b.key)}
					<a class="tile" href={bookHref(b.key)} use:spotlight>
						<span class="tile-cover">
							<Cover book={b} />
							<span class="tile-flags">
								{#if b.fav}<Heart size={11} />{/if}
								{#if b.formats.includes('audio')}<Headphones size={11} />{/if}
							</span>
						</span>
						<span class="tile-t">{b.title}</span>
						<span class="tile-a">{b.author ?? '—'}</span>
						<span class="tile-m">
							<span class="st {b.status}">{STATUS_LABEL[b.status]}</span>
							<span>{relative(lastDate(b))}</span>
						</span>
					</a>
				{/each}
			</div>
			{#if limit < library.length}
				<div class="more"><button class="btn ghost" onclick={() => (limit += 24)}>Show more ({library.length - limit})</button></div>
			{/if}
		{:else}
			<div class="empty">
				<p class="empty-t">Nothing on that shelf.</p>
				<p>No book matches {query ? `“${query}”` : 'those filters'}.</p>
				<button class="btn ghost" onclick={resetFilters}>Clear filters</button>
			</div>
		{/if}
		<div bind:this={sentinel} class="h-px"></div>

		<div class="shelf-chips" use:reveal>
			<span>Jump to a shelf:</span>
			{#each shelves as s (s.s)}
				<button onclick={() => filterShelf(s.s)}>{s.s}</button>
			{/each}
		</div>
	</section>

	<!-- notes -->
	{#if notes.length}
		<section id="notes" class="wrap sec">
			<div class="head" use:reveal>
				<p class="kicker rule">Marginalia</p>
				<h2>Notes on reading</h2>
				<p class="sub">Thoughts about reading itself, the authors, the apps and the books whose titles never made it into the post.</p>
			</div>
			<div class="notes">
				{#each notes.slice(0, notesShown) as n, i (n.id)}
					{@const long = textLen(n) > 420}
					<article class="note" use:reveal={(i % 3) * 60}>
						<p class="note-date">
							<time datetime={n.date}>{fmtDate(n.date)}</time> · {relative(n.date)}
						</p>
						<div class="note-body" class:clamp={long && !expanded[n.id]}>
							<RichText segments={n.s} />
						</div>
						{#if long}
							<button class="note-more" onclick={() => (expanded[n.id] = !expanded[n.id])} aria-expanded={!!expanded[n.id]}>
								{expanded[n.id] ? 'Show less' : 'Read the rest'}
							</button>
						{/if}
						<p class="note-foot">
							<a href={postUrl(n.id)} target="_blank" rel="noopener noreferrer">t.me/Dagmawi_Babi/{n.id} <ArrowUpRight size={12} /></a>
							{#if n.r}<span><Heart size={11} /> {n.r}</span>{/if}
						</p>
					</article>
				{/each}
			</div>
			{#if notesShown < notes.length}
				<div class="more"><button class="btn ghost" onclick={() => (notesShown += 9)}>More notes ({notes.length - notesShown})</button></div>
			{/if}
		</section>
	{/if}

	<footer class="wrap colophon">
		<span class="fleuron" aria-hidden="true">❦</span>
		<p>
			Words from <a href="https://t.me/Dagmawi_Babi" target="_blank" rel="noopener noreferrer">@Dagmawi_Babi</a> on Telegram.
			Covers, years, page counts and subjects from
			<a href="https://openlibrary.org" target="_blank" rel="noopener noreferrer">Open Library</a>; books it doesn't know get a
			cloth cover instead.
		</p>
	</footer>
</main>


<style>
	.wrap {
		width: min(1200px, 92vw);
		margin-inline: auto;
	}
	.kicker {
		font-family: 'IBM Plex Mono', ui-monospace, monospace;
		font-size: 11px;
		letter-spacing: 0.16em;
		text-transform: uppercase;
		color: var(--accent);
	}
	.kicker.light {
		color: #e6b8a8;
	}
	.kicker.rule {
		display: flex;
		align-items: center;
		gap: 12px;
	}
	.kicker.rule::before {
		content: '\2767';
		font-size: 15px;
		letter-spacing: 0;
		line-height: 1;
	}
	.kicker.rule::after {
		content: '';
		flex: 1;
		height: 1px;
		background: linear-gradient(90deg, currentColor, transparent);
		opacity: 0.35;
	}
	h1,
	h2,
	h3 {
		font-family: 'Fraunces', Georgia, serif;
		letter-spacing: -0.02em;
	}

	/* nav */
	.nav {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
		padding: 20px 0;
		font-family: 'IBM Plex Mono', ui-monospace, monospace;
		font-size: 13px;
	}
	.back {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		color: var(--mute);
		transition:
			color 0.15s,
			gap 0.2s;
	}
	.back:hover {
		color: var(--ink);
		gap: 10px;
	}
	.links {
		display: none;
		gap: 26px;
		color: var(--mute);
	}
	.links a {
		position: relative;
	}
	.links a::after {
		content: '';
		position: absolute;
		left: 0;
		right: 0;
		bottom: -3px;
		height: 1px;
		background: var(--accent);
		transform: scaleX(0);
		transform-origin: left;
		transition: transform 0.25s;
	}
	.links a:hover {
		color: var(--ink);
	}
	.links a:hover::after {
		transform: scaleX(1);
	}
	@media (min-width: 760px) {
		.links {
			display: flex;
		}
	}
	.nav-end {
		display: flex;
		align-items: center;
		gap: 8px;
	}
	.theme {
		position: relative;
		display: grid;
		place-items: center;
		width: 32px;
		height: 32px;
		border: 1px solid var(--line);
		border-radius: 999px;
		color: var(--ink);
		overflow: hidden;
		transition:
			border-color 0.2s,
			background 0.2s,
			transform 0.15s;
	}
	.theme:hover {
		border-color: var(--line-strong);
		background: var(--accent-soft);
	}
	.theme:active {
		transform: scale(0.92);
	}
	.theme span {
		grid-area: 1 / 1;
		display: grid;
		transition:
			transform 0.45s cubic-bezier(0.2, 0.8, 0.2, 1),
			opacity 0.3s;
	}
	.theme .moon {
		transform: translateY(120%) rotate(-60deg);
		opacity: 0;
	}
	:global(.dark) .theme .sun {
		transform: translateY(-120%) rotate(60deg);
		opacity: 0;
	}
	:global(.dark) .theme .moon {
		transform: none;
		opacity: 1;
	}
	.tg {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		padding: 6px 12px;
		border: 1px solid var(--line);
		border-radius: 999px;
		transition:
			background 0.2s,
			color 0.2s,
			transform 0.15s;
	}
	.tg:hover {
		background: var(--ink);
		color: var(--paper);
	}
	.tg:active {
		transform: scale(0.96);
	}

	/* hero */
	.hero {
		display: grid;
		gap: 40px;
		padding: clamp(28px, 7vw, 80px) 0 36px;
		align-items: end;
	}
	@media (min-width: 980px) {
		.hero {
			grid-template-columns: 1.5fr 1fr;
		}
	}
	h1 {
		margin-top: 18px;
		font-weight: 400;
		font-size: clamp(40px, 7.4vw, 92px);
		line-height: 0.98;
		letter-spacing: -0.035em;
		font-variation-settings: 'opsz' 144;
	}
	h1 em {
		font-style: italic;
		color: var(--accent);
	}
	.lede {
		margin-top: 22px;
		max-width: 56ch;
		font-size: clamp(16px, 1.6vw, 19px);
		line-height: 1.6;
		color: var(--ink-2);
	}
	.cta-row {
		margin-top: 28px;
		display: flex;
		flex-wrap: wrap;
		gap: 10px;
	}
	.btn {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		padding: 11px 20px;
		border-radius: 999px;
		background: var(--ink);
		color: var(--paper);
		font-family: 'IBM Plex Mono', ui-monospace, monospace;
		font-size: 13px;
		transition:
			transform 0.2s,
			box-shadow 0.2s,
			background 0.2s;
	}
	.btn:hover {
		transform: translateY(-2px);
		box-shadow: 0 12px 22px -12px var(--shadow);
	}
	.btn:active {
		transform: scale(0.96);
	}
	.btn.ghost {
		background: transparent;
		color: var(--ink);
		border: 1px solid var(--line);
	}
	.btn.ghost:hover {
		border-color: var(--ink);
		background: var(--accent-soft);
	}
	.stats {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		border-top: 1px solid var(--ink);
	}
	.stats div {
		padding: 16px 12px 16px 0;
		border-bottom: 1px solid var(--line);
	}
	.stats div:first-child dd,
	.stats div:hover dd {
		color: var(--accent);
	}
	.stats div:first-child dd {
		font-style: italic;
	}
	.stats dd {
		transition: color 0.2s;
		font-family: 'Fraunces', Georgia, serif;
		font-size: clamp(28px, 4vw, 42px);
		line-height: 1;
		font-variant-numeric: tabular-nums;
	}
	.stats dt {
		margin-top: 6px;
		font-family: 'IBM Plex Mono', ui-monospace, monospace;
		font-size: 10.5px;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: var(--mute);
	}
	.shelf-wrap {
		padding-bottom: 12px;
	}
	.shelf-hint {
		margin-top: 12px;
		display: flex;
		align-items: center;
		gap: 8px;
		font-family: 'IBM Plex Mono', ui-monospace, monospace;
		font-size: 11px;
		color: var(--mute);
	}
	.ribbon {
		width: 6px;
		height: 14px;
		background: var(--accent);
		clip-path: polygon(0 0, 100% 0, 100% 100%, 50% 75%, 0 100%);
	}

	/* sections */
	.sec {
		padding: clamp(56px, 9vw, 110px) 0 0;
	}
	.head {
		margin-bottom: 30px;
	}
	.head h2 {
		margin-top: 8px;
		font-weight: 400;
		font-size: clamp(32px, 5vw, 56px);
		line-height: 1;
	}
	.sub {
		margin-top: 12px;
		max-width: 60ch;
		color: var(--mute);
		line-height: 1.55;
	}

	/* nightstand */
	.stand {
		display: grid;
		gap: 16px;
	}
	@media (min-width: 860px) {
		.stand {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
	}
	.read-card {
		position: relative;
		display: flex;
		gap: 20px;
		height: 100%;
		padding: 20px;
		border: 1px solid var(--line);
		border-radius: 16px;
		background: var(--card);
		cursor: pointer;
		overflow: hidden;
		transition:
			transform 0.3s cubic-bezier(0.2, 0.8, 0.2, 1),
			box-shadow 0.3s,
			border-color 0.3s;
	}
	.read-card::before {
		content: '';
		position: absolute;
		inset: 0;
		pointer-events: none;
		opacity: 0;
		transition: opacity 0.3s;
		background: radial-gradient(360px circle at var(--mx, 50%) var(--my, 50%), var(--glow), transparent 70%);
	}
	.read-card::after {
		/* an oversized quotation mark set behind the excerpt */
		content: '\201C';
		position: absolute;
		right: 18px;
		top: -18px;
		font-family: 'Fraunces', Georgia, serif;
		font-size: 190px;
		line-height: 1;
		color: var(--accent);
		opacity: 0.07;
		pointer-events: none;
		transition:
			opacity 0.3s,
			transform 0.5s cubic-bezier(0.2, 0.8, 0.2, 1);
	}
	.read-card:hover::after {
		opacity: 0.14;
		transform: translateY(-6px);
	}
	.read-card:hover {
		transform: translateY(-3px);
		border-color: var(--line-strong);
		box-shadow: 0 22px 40px -26px var(--shadow);
	}
	.read-card:hover::before {
		opacity: 1;
	}
	.read-card:active {
		transform: scale(0.99);
	}
	.rc-cover {
		width: 96px;
		flex-shrink: 0;
		transition: transform 0.35s cubic-bezier(0.2, 0.8, 0.2, 1);
	}
	.read-card:hover .rc-cover {
		transform: rotate(-3deg) translateY(-2px);
	}
	.rc-status {
		font-family: 'IBM Plex Mono', ui-monospace, monospace;
		font-size: 10.5px;
		letter-spacing: 0.12em;
		text-transform: uppercase;
		color: var(--mute);
	}
	.rc-status.reading {
		color: var(--sage);
	}
	.rc-status.reading::before {
		content: '';
		display: inline-block;
		width: 6px;
		height: 6px;
		margin-right: 6px;
		border-radius: 50%;
		background: currentColor;
		vertical-align: 1px;
		animation: pulse 2s infinite;
	}
	@keyframes pulse {
		50% {
			opacity: 0.25;
		}
	}
	.read-card h3 {
		margin-top: 6px;
		font-size: 22px;
		font-weight: 600;
		line-height: 1.1;
	}
	.rc-by {
		margin-top: 2px;
		font-style: italic;
		color: var(--mute);
	}
	.rc-quote {
		margin-top: 10px;
		font-size: 15px;
		line-height: 1.55;
		color: var(--ink-2);
		display: -webkit-box;
		-webkit-line-clamp: 4;
		line-clamp: 4;
		-webkit-box-orient: vertical;
		overflow: hidden;
	}
	.meta-line {
		margin-top: 12px;
		display: flex;
		flex-wrap: wrap;
		gap: 4px 14px;
		font-family: 'IBM Plex Mono', ui-monospace, monospace;
		font-size: 11.5px;
		color: var(--mute);
	}
	.meta-line a:hover {
		color: var(--accent);
	}

	/* favourites */
	.favs {
		margin-top: clamp(56px, 9vw, 110px);
		position: relative;
		padding: clamp(52px, 7vw, 88px) 0;
		background:
			var(--grain),
			radial-gradient(70% 90% at 50% -10%, var(--lamp), transparent 70%),
			var(--band);
		color: var(--band-ink);
		border-block: 1px solid var(--line);
	}
	.fav-row {
		display: flex;
		gap: clamp(18px, 3vw, 36px);
		overflow-x: auto;
		padding: 16px 6px 12px;
		scroll-snap-type: x proximity;
	}
	.fav {
		flex: 0 0 clamp(120px, 15vw, 170px);
		text-align: left;
		scroll-snap-align: start;
	}
	.fav :global(.cover) {
		transform: rotate(var(--r));
		transition: transform 0.4s cubic-bezier(0.2, 0.8, 0.2, 1);
		box-shadow:
			0 24px 34px -18px rgb(0 0 0 / 0.85),
			0 0 0 1px rgb(255 255 255 / 0.05);
	}
	.fav:hover :global(.cover),
	.fav:focus-visible :global(.cover) {
		transform: rotate(0deg) translateY(-8px) scale(1.03);
	}
	.fav:active :global(.cover) {
		transform: scale(0.97);
	}
	.fav-t {
		display: block;
		margin-top: 16px;
		font-family: 'Fraunces', Georgia, serif;
		font-size: 16px;
		line-height: 1.15;
	}
	.fav-a {
		display: block;
		margin-top: 3px;
		font-size: 13px;
		font-style: italic;
		color: var(--band-mute);
	}

	/* library */
	.lib-head {
		display: flex;
		flex-wrap: wrap;
		align-items: flex-end;
		justify-content: space-between;
		gap: 18px;
	}
	.search {
		display: flex;
		align-items: center;
		gap: 10px;
		width: min(100%, 360px);
		padding: 10px 14px;
		border: 1px solid var(--line);
		border-radius: 999px;
		background: var(--card);
		color: var(--mute);
		transition:
			border-color 0.2s,
			box-shadow 0.2s;
	}
	.search:focus-within {
		border-color: var(--ink);
		box-shadow: 0 0 0 4px var(--accent-soft);
	}
	.search input {
		flex: 1;
		min-width: 0;
		background: transparent;
		border: 0;
		outline: none;
		color: var(--ink);
		font: inherit;
		font-size: 15px;
	}
	.search input:focus-visible {
		outline: none;
	}
	kbd {
		font-family: 'IBM Plex Mono', ui-monospace, monospace;
		font-size: 11px;
		padding: 1px 7px;
		border: 1px solid var(--line);
		border-bottom-width: 2px;
		border-radius: 5px;
	}
	.tabs {
		position: relative;
		display: flex;
		gap: 2px;
		overflow-x: auto;
		border-bottom: 1px solid var(--line);
	}
	.tabs button {
		position: relative;
		z-index: 1;
		flex-shrink: 0;
		padding: 10px 14px 12px;
		font-family: 'IBM Plex Mono', ui-monospace, monospace;
		font-size: 13px;
		color: var(--mute);
		transition: color 0.2s;
	}
	.tabs button:hover,
	.tabs button.on {
		color: var(--ink);
	}
	.tabs small {
		font-size: 10.5px;
		opacity: 0.6;
	}
	.ind {
		position: absolute;
		left: 0;
		bottom: -1px;
		height: 2px;
		background: var(--accent);
		transition:
			transform 0.35s cubic-bezier(0.2, 0.8, 0.2, 1),
			width 0.35s cubic-bezier(0.2, 0.8, 0.2, 1);
	}
	.selects {
		margin-top: 18px;
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 10px;
	}
	@media (min-width: 860px) {
		.selects {
			grid-template-columns: repeat(4, minmax(0, 1fr));
		}
	}
	.sel {
		position: relative;
		display: flex;
		flex-direction: column;
		padding: 7px 34px 7px 12px;
		border: 1px solid var(--line);
		border-radius: 10px;
		background: var(--card);
		transition:
			border-color 0.2s,
			box-shadow 0.2s;
	}
	.sel:hover,
	.sel:focus-within {
		border-color: var(--line-strong);
	}
	.sel:focus-within {
		box-shadow: 0 0 0 4px var(--accent-soft);
	}
	.sel option {
		background: var(--card-solid);
		color: var(--ink);
	}
	.sel span {
		font-family: 'IBM Plex Mono', ui-monospace, monospace;
		font-size: 9.5px;
		letter-spacing: 0.12em;
		text-transform: uppercase;
		color: var(--mute);
	}
	.sel select {
		appearance: none;
		background: transparent;
		border: 0;
		outline: none;
		font: inherit;
		font-size: 14.5px;
		color: var(--ink);
		cursor: pointer;
		width: 100%;
		min-width: 0;
		text-overflow: ellipsis;
	}
	.sel :global(svg) {
		position: absolute;
		right: 12px;
		top: 50%;
		transform: translateY(-50%);
		color: var(--mute);
		pointer-events: none;
	}
	.count {
		margin: 22px 0 18px;
		font-family: 'IBM Plex Mono', ui-monospace, monospace;
		font-size: 12px;
		color: var(--mute);
	}
	.count button {
		margin-left: 10px;
		color: var(--accent);
		text-decoration: underline;
		text-underline-offset: 3px;
	}
	.grid {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
		gap: 34px 22px;
	}
	@media (max-width: 520px) {
		.grid {
			grid-template-columns: repeat(2, minmax(0, 1fr));
			gap: 26px 16px;
		}
	}
	.tile {
		position: relative;
		display: flex;
		flex-direction: column;
		text-align: left;
		min-width: 0;
		padding: 8px;
		margin: -8px;
		border-radius: 10px;
		transition: background 0.25s;
	}
	.tile::before {
		content: '';
		position: absolute;
		inset: 0;
		border-radius: inherit;
		pointer-events: none;
		opacity: 0;
		transition: opacity 0.3s;
		background: radial-gradient(220px circle at var(--mx, 50%) var(--my, 30%), var(--glow), transparent 70%);
	}
	.tile:hover::before {
		opacity: 1;
	}
	.tile-cover {
		position: relative;
		display: block;
		transition: transform 0.35s cubic-bezier(0.2, 0.8, 0.2, 1);
	}
	.tile:hover .tile-cover,
	.tile:focus-visible .tile-cover {
		transform: translateY(-6px) rotate(-1deg);
	}
	.tile:active .tile-cover {
		transform: scale(0.97);
	}
	.tile-cover :global(.cover) {
		transition: box-shadow 0.35s;
	}
	.tile:hover .tile-cover :global(.cover) {
		box-shadow: 0 24px 32px -18px var(--shadow);
	}
	.tile-flags {
		position: absolute;
		top: 6px;
		right: 6px;
		display: flex;
		gap: 4px;
	}
	.tile-flags :global(svg) {
		box-sizing: content-box;
		padding: 4px;
		border-radius: 999px;
		background: color-mix(in oklab, var(--paper) 88%, transparent);
		backdrop-filter: blur(4px);
		color: var(--accent);
	}
	.tile-t {
		margin-top: 12px;
		font-family: 'Fraunces', Georgia, serif;
		font-weight: 600;
		font-size: 15.5px;
		line-height: 1.15;
		display: -webkit-box;
		-webkit-line-clamp: 2;
		line-clamp: 2;
		-webkit-box-orient: vertical;
		overflow: hidden;
	}
	.tile-a {
		margin-top: 3px;
		font-style: italic;
		font-size: 13.5px;
		color: var(--mute);
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.tile-m {
		margin-top: 6px;
		display: flex;
		flex-wrap: wrap;
		gap: 2px 8px;
		font-family: 'IBM Plex Mono', ui-monospace, monospace;
		font-size: 10.5px;
		color: var(--mute);
	}
	.st {
		text-transform: uppercase;
		letter-spacing: 0.08em;
	}
	.st.reading {
		color: var(--sage);
	}
	.st.read {
		color: var(--ink);
	}
	.st.gave-up {
		text-decoration: line-through;
	}
	.more {
		margin-top: 40px;
		text-align: center;
	}
	.empty {
		padding: 70px 20px;
		text-align: center;
		border: 1px dashed var(--line);
		border-radius: 14px;
		color: var(--mute);
	}
	.empty-t {
		font-family: 'Fraunces', Georgia, serif;
		font-style: italic;
		font-size: 26px;
		color: var(--ink);
	}
	.empty .btn {
		margin-top: 18px;
	}
	.shelf-chips {
		margin-top: 48px;
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 8px;
		font-family: 'IBM Plex Mono', ui-monospace, monospace;
		font-size: 12px;
		color: var(--mute);
	}
	.shelf-chips button {
		padding: 5px 12px;
		border: 1px solid var(--line);
		border-radius: 999px;
		color: var(--ink);
		transition:
			background 0.2s,
			color 0.2s,
			transform 0.15s;
	}
	.shelf-chips button:hover {
		background: var(--ink);
		color: var(--paper);
	}
	.shelf-chips button:active {
		transform: scale(0.95);
	}

	/* notes */
	.notes {
		columns: 3 300px;
		column-gap: 20px;
	}
	.note {
		break-inside: avoid;
		margin-bottom: 20px;
		padding: 22px 22px 18px;
		background: var(--card-solid);
		border: 1px solid var(--line);
		border-radius: 4px 4px 4px 16px;
		box-shadow: 0 1px 0 rgb(31 26 20 / 0.04);
		position: relative;
		transition:
			transform 0.3s cubic-bezier(0.2, 0.8, 0.2, 1),
			box-shadow 0.3s,
			border-color 0.3s;
	}
	.note:hover {
		transform: translateY(-2px);
		border-color: var(--line-strong);
		box-shadow: 0 18px 30px -24px var(--shadow);
	}
	.note::before {
		/* a margin rule, like a notebook page */
		content: '';
		position: absolute;
		top: 0;
		bottom: 0;
		left: 12px;
		width: 1px;
		background: var(--accent);
		opacity: 0.25;
	}
	.note-date {
		font-family: 'IBM Plex Mono', ui-monospace, monospace;
		font-size: 11px;
		letter-spacing: 0.04em;
		color: var(--mute);
	}
	.note-body {
		margin-top: 10px;
		font-size: 15.5px;
		line-height: 1.6;
		overflow-wrap: anywhere;
	}
	.note-body.clamp {
		max-height: 15.5em;
		overflow: hidden;
		mask-image: linear-gradient(#000 70%, transparent);
	}
	.note-more {
		margin-top: 6px;
		font-family: 'IBM Plex Mono', ui-monospace, monospace;
		font-size: 12px;
		color: var(--accent);
		text-decoration: underline;
		text-underline-offset: 3px;
	}
	.note-foot {
		margin-top: 12px;
		display: flex;
		justify-content: space-between;
		gap: 10px;
		font-family: 'IBM Plex Mono', ui-monospace, monospace;
		font-size: 11.5px;
		color: var(--mute);
	}
	.note-foot a,
	.note-foot span {
		display: inline-flex;
		align-items: center;
		gap: 4px;
	}
	.note-foot a:hover {
		color: var(--accent);
	}

	.colophon {
		margin-top: clamp(70px, 10vw, 120px);
		padding: 36px 0 60px;
		border-top: 1px solid var(--line);
		display: flex;
		gap: 16px;
		align-items: flex-start;
		color: var(--mute);
		font-size: 14px;
		line-height: 1.6;
	}
	.colophon a {
		color: var(--ink);
		text-decoration: underline;
		text-underline-offset: 3px;
		text-decoration-color: var(--line);
	}
	.colophon a:hover {
		text-decoration-color: var(--accent);
	}
	.fleuron {
		font-size: 22px;
		color: var(--accent);
		line-height: 1;
	}

	@media (max-width: 520px) {
		.read-card {
			padding: 16px;
			gap: 14px;
		}
		.rc-cover {
			width: 76px;
		}
		.stats {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
	}
</style>
