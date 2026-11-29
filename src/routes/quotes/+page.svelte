<script lang="ts">
	import { onMount, tick } from 'svelte';
	import { fade, fly } from 'svelte/transition';
	import { cubicOut } from 'svelte/easing';
	import SiteNav from '../../components/channel_components/site_nav.svelte';
	import { reveal, countUp } from '../../components/channel_components/motion';
	import { compact, fmtDate, postUrl } from '$lib/channel';
	import QuoteCard from '../../components/channel_components/quotes/quote_card.svelte';
	import FocusDialog from '../../components/channel_components/quotes/focus_dialog.svelte';
	import Segmented from '../../components/channel_components/quotes/segmented.svelte';
	import {
		type Quote,
		type QuoteCat,
		type Topic,
		CAT_LABEL,
		TOPIC_LABEL,
		credit,
		quoteText
	} from '../../components/channel_components/quotes/types';
	import { downloadQuote } from '../../components/channel_components/quotes/quote_image';

	let { data } = $props();
	const quotes = $derived(data.quotes as Quote[]);

	// ---------------------------------------------------------------- stats
	const mine = $derived(quotes.filter((q) => q.cat === 'mine'));
	const firstYear = $derived(quotes.at(-1)?.date.slice(0, 4) ?? '');
	const loves = $derived(quotes.reduce((a, q) => a + q.r, 0));
	const authors = $derived.by(() => {
		const m = new Map<string, { name: string; n: number; r: number }>();
		for (const q of quotes) {
			if (!q.by) continue;
			const e = m.get(q.by) ?? { name: q.by, n: 0, r: 0 };
			e.n++;
			e.r += q.r;
			m.set(q.by, e);
		}
		return [...m.values()];
	});
	const topAuthors = $derived(
		[...authors].filter((a) => a.name !== 'Dagmawi Babi').sort((a, b) => b.n - a.n || b.r - a.r).slice(0, 3)
	);
	const authorIndex = $derived.by(() => {
		const groups = new Map<string, typeof authors>();
		const sorted = [...authors].sort((a, b) =>
			a.name.replace(/^@/, '').localeCompare(b.name.replace(/^@/, ''), 'en', { sensitivity: 'base' })
		);
		for (const a of sorted) {
			const k = a.name.replace(/^@/, '')[0].toUpperCase();
			const letter = /[A-Z]/.test(k) ? k : '#';
			if (!groups.has(letter)) groups.set(letter, []);
			groups.get(letter)!.push(a);
		}
		return [...groups.entries()];
	});
	const attributed = $derived(quotes.filter((q) => q.by).length);

	// ---------------------------------------------------------------- hero rotator: most loved
	const featured = $derived(
		[...quotes]
			.filter((q) => q.text.length <= 170 && q.cat !== 'mine')
			.sort((a, b) => b.r - a.r)
			.slice(0, 7)
	);
	let fi = $state(0);
	let paused = $state(false);
	let heroHover = $state(false);
	let reduced = $state(false);
	const feat = $derived(featured[fi % Math.max(featured.length, 1)]);
	const ROTATE_MS = 7000;
	let rotTimer: ReturnType<typeof setTimeout> | undefined;
	function schedule() {
		clearTimeout(rotTimer);
		if (reduced || paused || heroHover || featured.length < 2) return;
		rotTimer = setTimeout(() => {
			fi = (fi + 1) % featured.length;
			schedule();
		}, ROTATE_MS);
	}
	$effect(() => {
		void fi;
		void paused;
		void heroHover;
		void reduced;
		schedule();
		return () => clearTimeout(rotTimer);
	});
	const featSize = $derived(
		!feat ? 'lg' : feat.text.length * (feat.lang === 'am' ? 1.6 : 1) < 70 ? 'xl' : feat.text.length < 120 ? 'lg' : 'md'
	);

	// ---------------------------------------------------------------- filters
	type Cat = 'all' | QuoteCat;
	type Sort = 'new' | 'loved' | 'random';
	let cat = $state<Cat>('all');
	let lang = $state<'all' | 'en' | 'am'>('all');
	let topic = $state<Topic | null>(null);
	let author = $state<string | null>(null);
	let query = $state('');
	let sort = $state<Sort>('new');
	let seed = $state(7);
	let limit = $state(24);
	const STEP = 24;

	const catOptions = $derived(
		(
			[
				{ v: 'all', label: 'All', count: quotes.length },
				...(['quote', 'mine', 'proverb', 'movie', 'yearbook'] as QuoteCat[]).map((c) => ({
					v: c,
					label: CAT_LABEL[c],
					count: quotes.filter((q) => q.cat === c).length
				}))
			] as { v: Cat; label: string; count: number }[]
		).filter((o) => o.count > 0)
	);
	const langOptions = [
		{ v: 'all' as const, label: 'All' },
		{ v: 'en' as const, label: 'EN' },
		{ v: 'am' as const, label: 'አማ', eth: true }
	];
	const sortOptions = [
		{ v: 'new' as const, label: 'Newest' },
		{ v: 'loved' as const, label: 'Most loved' },
		{ v: 'random' as const, label: 'Random' }
	];
	const topics = $derived(
		(Object.keys(TOPIC_LABEL) as Topic[])
			.map((t) => ({ t, n: quotes.filter((q) => q.topics?.includes(t)).length }))
			.filter((x) => x.n > 0)
	);

	function rng(s: number) {
		return () => {
			s |= 0;
			s = (s + 0x6d2b79f5) | 0;
			let t = Math.imul(s ^ (s >>> 15), 1 | s);
			t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
			return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
		};
	}

	const filtered = $derived.by(() => {
		const q = query.trim().toLowerCase();
		let list = quotes.filter(
			(x) =>
				(cat === 'all' || x.cat === cat) &&
				(lang === 'all' || x.lang === lang) &&
				(!topic || x.topics?.includes(topic)) &&
				(!author || x.by === author) &&
				(!q ||
					x.text.toLowerCase().includes(q) ||
					(x.by ?? '').toLowerCase().includes(q) ||
					(x.src ?? '').toLowerCase().includes(q))
		);
		if (sort === 'loved') list = [...list].sort((a, b) => b.r - a.r || b.id - a.id);
		else if (sort === 'random') {
			const r = rng(seed);
			list = list.map((x) => [r(), x] as const).sort((a, b) => a[0] - b[0]).map((p) => p[1]);
		}
		return list;
	});
	const visible = $derived(filtered.slice(0, limit));
	const anyFilter = $derived(cat !== 'all' || lang !== 'all' || !!topic || !!author || !!query.trim());

	// reset paging whenever the result set changes
	$effect(() => {
		void cat;
		void lang;
		void topic;
		void author;
		void query;
		void sort;
		void seed;
		limit = STEP;
	});

	function clearAll() {
		cat = 'all';
		lang = 'all';
		topic = null;
		author = null;
		query = '';
	}

	// ---------------------------------------------------------------- masonry, read across rows
	let ncols = $state(3);
	function measure() {
		const w = window.innerWidth;
		ncols = w < 700 ? 1 : w < 1100 ? 2 : 3;
	}
	function columnsOf<T>(items: T[], n: number) {
		const cols: T[][] = Array.from({ length: n }, () => []);
		items.forEach((it, i) => cols[i % n].push(it));
		return cols;
	}

	// ---------------------------------------------------------------- infinite scroll
	function sentinel(node: HTMLElement) {
		let raf = 0;
		const io = new IntersectionObserver(
			([e]) => {
				if (!e.isIntersecting || limit >= filtered.length) return;
				limit += STEP;
				// re-observe so a sentinel that is still in range after the new batch fires again
				cancelAnimationFrame(raf);
				raf = requestAnimationFrame(() => {
					io.unobserve(node);
					io.observe(node);
				});
			},
			{ rootMargin: '900px 0px' }
		);
		io.observe(node);
		return { destroy: () => (io.disconnect(), cancelAnimationFrame(raf)) };
	}

	// ---------------------------------------------------------------- focus view
	let focusList = $state<Quote[]>([]);
	let focusIndex = $state(0);
	let focusOpen = $state(false);
	function openFocus(q: Quote, list: Quote[] = filtered) {
		const i = list.findIndex((x) => x.id === q.id);
		focusList = i >= 0 ? list : [q, ...list];
		focusIndex = Math.max(0, i);
		focusOpen = true;
		paused = true;
	}
	function closeFocus() {
		focusOpen = false;
		paused = false;
		if (location.hash) history.replaceState(history.state, '', location.pathname + location.search);
	}
	$effect(() => {
		if (!focusOpen) return;
		const q = focusList[focusIndex];
		if (q) history.replaceState(history.state, '', `#q${q.id}`);
	});

	async function pickAuthor(name: string) {
		focusOpen = false;
		paused = false;
		clearAll();
		author = name;
		await tick();
		document.getElementById('wall')?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
	}

	function randomQuote() {
		const pool = filtered.length ? filtered : quotes;
		openFocus(pool[Math.floor(Math.random() * pool.length)], pool);
	}

	// ---------------------------------------------------------------- copy / save, with a toast
	let copiedId = $state<number | null>(null);
	let toast = $state<{ text: string; ok: boolean; key: number } | null>(null);
	let toastTimer: ReturnType<typeof setTimeout>;
	function say(text: string, ok = true) {
		toast = { text, ok, key: Date.now() };
		clearTimeout(toastTimer);
		toastTimer = setTimeout(() => ((toast = null), (copiedId = null)), 2000);
	}
	async function copy(q: Quote) {
		try {
			await navigator.clipboard.writeText(quoteText(q, postUrl(q.id).replace('https://', '')));
			copiedId = q.id;
			say('Copied to clipboard');
		} catch {
			say('Couldn’t copy — your browser blocked it', false);
		}
	}
	let saving = false;
	async function save(q: Quote) {
		if (saving) return;
		saving = true;
		try {
			const theme = document.documentElement.classList.contains('dark') ? 'ink' : 'paper';
			await downloadQuote(q, theme, { date: fmtDate(q.date), url: postUrl(q.id) });
			say(`Saved quote-${q.id}.png`);
		} catch {
			say('Couldn’t make the image', false);
		} finally {
			saving = false;
		}
	}

	// ---------------------------------------------------------------- keyboard + mount
	let searchEl: HTMLInputElement | undefined = $state();
	let stuck = $state(false);
	let barEl: HTMLDivElement | undefined = $state();

	function onKey(e: KeyboardEvent) {
		if (focusOpen) return;
		const t = e.target as HTMLElement;
		const typing = t?.tagName === 'INPUT' || t?.tagName === 'TEXTAREA' || t?.isContentEditable;
		if (e.metaKey || e.ctrlKey || e.altKey) return;
		if (e.key === '/' && !typing) {
			e.preventDefault();
			searchEl?.focus();
			searchEl?.select();
		} else if (e.key === 'Escape' && typing && t === searchEl) {
			query = '';
			searchEl?.blur();
		} else if (e.key.toLowerCase() === 'r' && !typing) {
			randomQuote();
		}
	}

	onMount(() => {
		reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
		measure();
		const onResize = () => measure();
		window.addEventListener('resize', onResize);

		// a hash like #q14551 opens that quote
		const m = location.hash.match(/^#q(\d+)$/);
		if (m) {
			const q = quotes.find((x) => x.id === +m[1]);
			if (q) openFocus(q, quotes);
		}

		// sticky toolbar gets a backdrop once it sticks
		let io: IntersectionObserver | undefined;
		if (barEl) {
			io = new IntersectionObserver(([e]) => (stuck = e.intersectionRatio < 1), {
				threshold: [1],
				rootMargin: '-1px 0px 0px 0px'
			});
			io.observe(barEl);
		}
		const onVis = () => (paused = document.hidden || focusOpen);
		document.addEventListener('visibilitychange', onVis);
		return () => {
			window.removeEventListener('resize', onResize);
			document.removeEventListener('visibilitychange', onVis);
			io?.disconnect();
			clearTimeout(rotTimer);
			clearTimeout(toastTimer);
		};
	});

	const headline = ['Words', 'worth'];
</script>

<svelte:window onkeydown={onKey} />

<svelte:head>
	<title>Quotes — {quotes.length} words worth keeping · Dagmawi Babi</title>
	<meta
		name="description"
		content="{quotes.length} quotes, proverbs and lines of his own shared on Dagmawi Babi's Telegram channel since {firstYear}: C.S. Lewis, Spurgeon, Bukowski and many more."
	/>
	<link rel="preconnect" href="https://fonts.googleapis.com" />
	<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin="anonymous" />
	<link
		rel="stylesheet"
		href="https://fonts.googleapis.com/css2?family=Instrument+Serif:ital@0;1&family=Inter+Tight:wght@400;500;600&family=JetBrains+Mono:wght@400;500&family=Noto+Serif+Ethiopic:wght@400;500&display=swap"
	/>
</svelte:head>

<div class="qt">
	<div class="wrap">
		<SiteNav />
	</div>

	<!-- ============================================================ MASTHEAD -->
	<header class="wrap mast">
		<p class="kicker enter" style="--i:0">
			<span class="live"></span>
			<a href="https://t.me/Dagmawi_Babi" target="_blank" rel="noopener noreferrer">t.me/Dagmawi_Babi</a>
			<span class="sep">/</span> quotes <span class="sep">·</span> since {firstYear}
		</p>
		<h1>
			{#each headline as w, i (w)}<span class="hw enter" style="--i:{i + 1}">{w}</span>{' '}{/each}<em
				class="hw enter"
				style="--i:3">keeping.</em
			>
		</h1>
		<div class="mast-foot">
			<p class="dek enter" style="--i:4">
				A wall of the lines Dagmawi has saved and shared on his channel — saints and skeptics,
				poets and proverbs, film characters and a dozen thoughts of his own. Pick one up, copy it,
				keep it.
			</p>
			<dl class="stats enter" style="--i:5">
				<div>
					<dt>Quotes</dt>
					<dd use:countUp={{ to: quotes.length }}>{quotes.length}</dd>
				</div>
				<div>
					<dt>Voices</dt>
					<dd use:countUp={{ to: authors.length }}>{authors.length}</dd>
				</div>
				<div>
					<dt>His own</dt>
					<dd use:countUp={{ to: mine.length }}>{mine.length}</dd>
				</div>
				<div>
					<dt>Reactions</dt>
					<dd use:countUp={{ to: loves, format: (n) => compact.format(Math.round(n)) }}>{compact.format(loves)}</dd>
				</div>
			</dl>
		</div>
	</header>

	<!-- ============================================================ FEATURED -->
	{#if feat}
		<section
			class="wrap feature-wrap"
			aria-roledescription="carousel"
			aria-label="Most loved quotes"
			onpointerenter={() => (heroHover = true)}
			onpointerleave={() => (heroHover = false)}
			onfocusin={() => (heroHover = true)}
			onfocusout={() => (heroHover = false)}
		>
			<div class="feature">
				<div class="f-head">
					<span class="f-label"
						><svg viewBox="0 0 16 16" width="11" height="11" aria-hidden="true"
							><path
								d="M8 14s-5.5-3.3-5.5-7.2A3 3 0 0 1 8 4.6a3 3 0 0 1 5.5 2.2C13.5 10.7 8 14 8 14Z"
								fill="currentColor"
							/></svg
						> Most loved</span
					>
					<div class="ticks" role="tablist" aria-label="Choose a featured quote">
						{#each featured as f, i (f.id)}
							<button
								role="tab"
								aria-selected={i === fi}
								aria-label="Quote {i + 1}"
								class="tickbtn"
								class:on={i === fi}
								class:done={i < fi}
								onclick={() => (fi = i)}
							>
								<span
									class="fill"
									class:run={i === fi && !reduced}
									class:hold={paused || heroHover}
									style="--dur:{ROTATE_MS}ms"
								></span>
							</button>
						{/each}
					</div>
				</div>

				<div class="f-stage">
					{#key feat.id}
						<figure
							class="f-quote {featSize}"
							class:eth={feat.lang === 'am'}
							in:fade={{ duration: reduced ? 0 : 700, delay: reduced ? 0 : 250 }}
							out:fade={{ duration: reduced ? 0 : 350 }}
						>
							<button class="f-open" onclick={() => openFocus(feat, featured)} aria-label="Read full screen">
								<span class="f-mark" aria-hidden="true">“</span>
								<blockquote>{feat.text}</blockquote>
							</button>
							<figcaption>
								{#if credit(feat)}
									<span class="f-dash" aria-hidden="true"></span>
									<span class="f-by">{credit(feat)}</span>
								{:else}
									<span class="f-dash" aria-hidden="true"></span>
									<span class="f-by anon">Unattributed</span>
								{/if}
								<span class="f-meta">
									<time datetime={feat.date}>{fmtDate(feat.date)}</time>
									<span class="sep">·</span>
									<span class="f-love">♥ {feat.r}</span>
									<span class="sep">·</span>
									<a href={postUrl(feat.id)} target="_blank" rel="noopener noreferrer"
										>t.me/Dagmawi_Babi/{feat.id} ↗</a
									>
								</span>
							</figcaption>
						</figure>
					{/key}
				</div>

				<div class="f-acts">
					<button class="btn" onclick={() => copy(feat)} class:done={copiedId === feat.id}>
						{copiedId === feat.id ? 'Copied' : 'Copy'}
					</button>
					<button class="btn" onclick={() => save(feat)}>Save image</button>
					<button class="btn solid" onclick={randomQuote}>
						<svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.4" aria-hidden="true"
							><path d="M2 4h2.5c3 0 4 8 7 8H14M2 12h2.5c1.2 0 2-1.3 2.7-3M14 4h-2.5c-1.2 0-2 1.3-2.7 3M12 2l2 2-2 2M12 10l2 2-2 2" /></svg
						>
						Random <kbd>R</kbd>
					</button>
				</div>
			</div>
		</section>
	{/if}

	<!-- ============================================================ HIS OWN WORDS -->
	{#if mine.length}
		<section class="own" aria-labelledby="own-h">
			<div class="wrap own-head">
				<h2 id="own-h" use:reveal>In his <em>own</em> words</h2>
				<p use:reveal={80}>
					{mine.length} lines Dagmawi wrote himself, tagged #BabiQuotes and #MyQuotes — from teenage rhymes in
					{mine.at(-1)?.date.slice(0, 4)} to {mine[0]?.date.slice(0, 4)}.
				</p>
			</div>
			<div class="own-rail" role="list">
				{#each mine as q, i (q.id)}
					<div class="own-item" role="listitem" use:reveal={Math.min(i, 6) * 60}>
						<button class="own-card" class:long={q.text.length > 160} onclick={() => openFocus(q, mine)}>
							<span class="own-mark" aria-hidden="true">“</span>
							<span class="own-text">{q.text}</span>
						</button>
						<p class="own-meta">
							<time datetime={q.date}>{fmtDate(q.date)}</time>
							<a href={postUrl(q.id)} target="_blank" rel="noopener noreferrer">t.me/Dagmawi_Babi/{q.id} ↗</a>
						</p>
					</div>
				{/each}
			</div>
		</section>
	{/if}

	<!-- ============================================================ VOICES INDEX -->
	<section class="wrap voices" aria-labelledby="voices-h">
		<div class="voices-head">
			<h2 id="voices-h" use:reveal>Index of voices</h2>
			<p use:reveal={60}>
				{attributed} of {quotes.length} quotes carry a name. The rest were passed along anonymously — which is how
				most good lines travel.
			</p>
		</div>
		<ol class="podium">
			{#each topAuthors as a, i (a.name)}
				<li use:reveal={i * 90}>
					<button onclick={() => pickAuthor(a.name)}>
						<span class="p-rank">{String(i + 1).padStart(2, '0')}</span>
						<span class="p-name">{a.name}</span>
						<span class="p-n">{a.n} quotes</span>
					</button>
				</li>
			{/each}
		</ol>
		<div class="index" use:reveal>
			{#each authorIndex as [letter, list] (letter)}
				<div class="ix-row">
					<span class="ix-letter">{letter}</span>
					<p class="ix-names">
						{#each list as a, i (a.name)}<button
								class="ix-name"
								class:self={a.name === 'Dagmawi Babi'}
								class:on={author === a.name}
								onclick={() => pickAuthor(a.name)}
								>{a.name}{#if a.n > 1}<sup>{a.n}</sup>{/if}</button
							>{#if i < list.length - 1}<span class="ix-sep" aria-hidden="true">/</span>{/if}{/each}
					</p>
				</div>
			{/each}
		</div>
	</section>

	<!-- ============================================================ THE WALL -->
	<div class="bar" class:stuck bind:this={barEl}>
		<div class="wrap bar-in">
			<div class="bar-row">
				<div class="scroller">
					<Segmented options={catOptions} bind:value={cat} label="Category" />
				</div>
				<div class="search">
					<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"
						><circle cx="11" cy="11" r="6.5" /><path d="m20 20-4-4" /></svg
					>
					<input
						bind:this={searchEl}
						bind:value={query}
						type="search"
						placeholder="Search words or names"
						aria-label="Search quotes"
						autocomplete="off"
						spellcheck="false"
					/>
					{#if query}
						<button class="x" onclick={() => ((query = ''), searchEl?.focus())} aria-label="Clear search">×</button>
					{:else}
						<kbd aria-hidden="true">/</kbd>
					{/if}
				</div>
			</div>
			<div class="bar-row second">
				<div class="scroller chips" role="group" aria-label="Topic">
					{#each topics as t (t.t)}
						<button
							class="chip"
							class:on={topic === t.t}
							aria-pressed={topic === t.t}
							onclick={() => (topic = topic === t.t ? null : t.t)}>{TOPIC_LABEL[t.t]} <span>{t.n}</span></button
						>
					{/each}
					{#if author}
						<button class="chip on author-chip" onclick={() => (author = null)} aria-label="Remove author filter {author}" in:fly={{ x: -8, duration: 250 }}>
							— {author} <span aria-hidden="true">×</span>
						</button>
					{/if}
				</div>
				<div class="bar-right">
					<Segmented options={langOptions} bind:value={lang} label="Language" size="sm" />
					<Segmented options={sortOptions} bind:value={sort} label="Sort" size="sm" />
					{#if sort === 'random'}
						<button class="icon" onclick={() => (seed = Math.floor(Math.random() * 1e9))} aria-label="Shuffle again" title="Shuffle again" in:fly={{ x: -6, duration: 250 }}>
							<svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.4" aria-hidden="true"
								><path d="M13.5 8a5.5 5.5 0 1 1-1.6-3.9M13.5 2.5v3h-3" /></svg
							>
						</button>
					{/if}
				</div>
			</div>
		</div>
	</div>

	<main class="wrap wall" id="wall">
		<p class="result" aria-live="polite">
			<span class="r-n">{filtered.length}</span>
			{filtered.length === 1 ? 'quote' : 'quotes'}
			{#if author}by <em>{author}</em>{/if}
			{#if query.trim()}matching “{query.trim()}”{/if}
			{#if anyFilter}<button class="link" onclick={clearAll}>Clear filters</button>{/if}
		</p>

		{#if filtered.length}
			<div class="cols" style="--n:{ncols}">
				{#each columnsOf(visible, ncols) as col, ci (ci)}
					<div class="col">
						{#each col as q (q.id)}
							<QuoteCard
								{q}
								delay={ci * 70}
								copied={copiedId === q.id}
								onopen={(x) => openFocus(x)}
								oncopy={copy}
								onsave={save}
								onauthor={pickAuthor}
							/>
						{/each}
					</div>
				{/each}
			</div>
			{#if limit < filtered.length}
				<div class="more" use:sentinel>
					<button class="btn" onclick={() => (limit += STEP)}>
						Show more <span class="muted">· {visible.length} of {filtered.length}</span>
					</button>
				</div>
			{:else if filtered.length > STEP}
				<p class="end">— that’s every one of them —</p>
			{/if}
		{:else}
			<div class="empty" in:fade={{ duration: 300 }}>
				<span class="e-mark" aria-hidden="true">“</span>
				<p class="e-title">Nothing’s been said about that — yet.</p>
				<p class="e-sub">Try another word, or clear the filters to see all {quotes.length}.</p>
				<button class="btn solid" onclick={clearAll}>Clear filters</button>
			</div>
		{/if}
	</main>

	<footer class="wrap foot">
		<p>
			Collected from <a href="https://t.me/Dagmawi_Babi" target="_blank" rel="noopener noreferrer">@Dagmawi_Babi</a> ·
			posts tagged #Quotes, #BabiQuotes, #MyQuotes, #Proverbs, #MovieQuotes, #Deep
		</p>
		<p class="keys"><kbd>/</kbd> search <kbd>R</kbd> random <kbd>←</kbd><kbd>→</kbd> browse <kbd>Esc</kbd> close</p>
	</footer>

	{#if focusOpen && focusList.length}
		<FocusDialog
			list={focusList}
			bind:index={focusIndex}
			copied={copiedId === focusList[focusIndex]?.id}
			onclose={closeFocus}
			oncopy={copy}
			onsave={save}
			onauthor={pickAuthor}
		/>
	{/if}

	{#if toast}
		{#key toast.key}
			<div class="toast" class:bad={!toast.ok} role="status" in:fly={{ y: 16, duration: 320, easing: cubicOut }} out:fade={{ duration: 200 }}>
				{#if toast.ok}
					<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"
						><circle cx="8" cy="8" r="7" fill="currentColor" opacity="0.18" /><path
							class="t-tick"
							d="m4.8 8.3 2.2 2.2 4.2-4.8"
							fill="none"
							stroke="currentColor"
							stroke-width="1.6"
						/></svg
					>
				{/if}
				{toast.text}
			</div>
		{/key}
	{/if}
</div>

<style>
	/* ------------------------------------------------------------ tokens */
	.qt {
		--bg: #f3efe6;
		--ink: #14130f;
		--ink-2: #3b3830;
		--muted: #7b766a;
		--line: rgb(20 19 15 / 0.1);
		--line-strong: rgb(20 19 15 / 0.2);
		--wash: rgb(20 19 15 / 0.05);
		--card-hover: rgb(255 255 255 / 0.5);
		--accent: #f2410f;
		--accent-wash: rgb(242 65 15 / 0.07);
		--glow: rgb(242 65 15 / 0.07);
		--ease: cubic-bezier(0.2, 0.8, 0.2, 1);
		--serif: 'Instrument Serif', 'Noto Serif Ethiopic', Georgia, serif;
		--eth: 'Noto Serif Ethiopic', 'Instrument Serif', serif;
		--sans: 'Inter Tight', ui-sans-serif, system-ui, sans-serif;
		--mono: 'JetBrains Mono', ui-monospace, monospace;
		min-height: 100vh;
		background: var(--bg);
		color: var(--ink);
		font-family: var(--sans);
		overflow-x: clip;
	}
	:global(.dark) .qt {
		--bg: #100f0c;
		--ink: #f1ece1;
		--ink-2: #d7d1c4;
		--muted: #8f897c;
		--line: rgb(241 236 225 / 0.09);
		--line-strong: rgb(241 236 225 / 0.2);
		--wash: rgb(241 236 225 / 0.06);
		--card-hover: rgb(241 236 225 / 0.025);
		--accent: #ff6a3d;
		--accent-wash: rgb(255 106 61 / 0.08);
		--glow: rgb(255 106 61 / 0.08);
	}
	.qt ::selection {
		background: var(--accent);
		color: #fff;
	}
	.wrap {
		width: min(1240px, 100% - 2 * clamp(16px, 4vw, 40px));
		margin-inline: auto;
	}
	.sep {
		opacity: 0.45;
	}
	kbd {
		font: 400 10px/1 var(--mono);
		padding: 3px 5px;
		border-radius: 4px;
		border: 1px solid var(--line-strong);
		color: var(--muted);
	}

	/* reveal-on-scroll (motion.ts) */
	.qt :global([data-reveal]) {
		opacity: 0;
		transform: translateY(18px);
		transition:
			opacity 0.8s var(--ease),
			transform 0.9s var(--ease);
		transition-delay: var(--reveal-delay, 0ms);
	}
	.qt :global([data-reveal][data-shown]) {
		opacity: 1;
		transform: none;
	}

	/* load-in for the masthead */
	.enter {
		animation: enter 0.9s var(--ease) both;
		animation-delay: calc(var(--i, 0) * 90ms + 80ms);
	}
	@keyframes enter {
		from {
			opacity: 0;
			transform: translateY(22px);
			filter: blur(6px);
		}
	}

	/* ------------------------------------------------------------ masthead */
	.mast {
		padding: clamp(40px, 8vw, 96px) 0 clamp(28px, 4vw, 48px);
	}
	.kicker {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 8px;
		font: 400 11px/1 var(--mono);
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: var(--muted);
	}
	.kicker a {
		color: var(--ink);
		text-decoration: none;
	}
	.kicker a:hover {
		color: var(--accent);
	}
	.live {
		width: 7px;
		height: 7px;
		border-radius: 50%;
		background: var(--accent);
		box-shadow: 0 0 0 0 var(--accent);
		animation: pulse 2.4s infinite;
	}
	@keyframes pulse {
		70% {
			box-shadow: 0 0 0 7px transparent;
		}
		100% {
			box-shadow: 0 0 0 0 transparent;
		}
	}
	h1 {
		margin-top: clamp(18px, 3vw, 30px);
		font: 400 clamp(64px, 14.5vw, 212px) / 0.86 var(--serif);
		letter-spacing: -0.035em;
	}
	.hw {
		display: inline-block;
	}
	h1 em {
		font-style: italic;
		color: var(--accent);
		padding-right: 0.06em;
	}
	.mast-foot {
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto;
		gap: 32px 56px;
		align-items: end;
		margin-top: clamp(26px, 4vw, 44px);
		padding-top: 22px;
		border-top: 1px solid var(--line-strong);
	}
	.dek {
		max-width: 52ch;
		font-size: 16px;
		line-height: 1.6;
		color: var(--ink-2);
	}
	.stats {
		display: grid;
		grid-template-columns: repeat(4, auto);
		gap: 0 clamp(18px, 3vw, 40px);
	}
	.stats dt {
		font: 400 10px/1 var(--mono);
		letter-spacing: 0.1em;
		text-transform: uppercase;
		color: var(--muted);
	}
	.stats dd {
		margin-top: 8px;
		font: 400 clamp(34px, 4vw, 52px) / 1 var(--serif);
		font-variant-numeric: tabular-nums;
	}
	@media (max-width: 820px) {
		.mast-foot {
			grid-template-columns: 1fr;
		}
		.stats {
			grid-template-columns: repeat(2, minmax(0, 1fr));
			gap: 18px;
		}
	}

	/* ------------------------------------------------------------ featured */
	.feature-wrap {
		padding-bottom: clamp(56px, 8vw, 104px);
	}
	.feature {
		position: relative;
		padding: clamp(20px, 3vw, 34px) clamp(20px, 4vw, 52px) clamp(20px, 3vw, 30px);
		border-radius: 18px;
		background: var(--ink);
		color: var(--bg);
		overflow: hidden;
		isolation: isolate;
	}
	.feature::before {
		content: '';
		position: absolute;
		inset: -40% -10% auto auto;
		width: 60%;
		aspect-ratio: 1;
		border-radius: 50%;
		background: radial-gradient(circle, color-mix(in oklab, var(--accent) 38%, transparent), transparent 65%);
		z-index: -1;
		filter: blur(10px);
		opacity: 0.55;
	}
	.f-head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 16px;
	}
	.f-label {
		display: inline-flex;
		align-items: center;
		gap: 7px;
		font: 400 11px/1 var(--mono);
		letter-spacing: 0.1em;
		text-transform: uppercase;
		color: var(--accent);
	}
	.ticks {
		display: flex;
		gap: 6px;
	}
	.tickbtn {
		position: relative;
		width: clamp(18px, 3vw, 36px);
		height: 18px;
		padding: 0;
		border: 0;
		background: none;
		cursor: pointer;
	}
	.tickbtn::before,
	.fill {
		content: '';
		position: absolute;
		left: 0;
		right: 0;
		top: 8px;
		height: 2px;
		border-radius: 2px;
	}
	.tickbtn::before {
		background: color-mix(in oklab, var(--bg) 22%, transparent);
	}
	.fill {
		background: var(--bg);
		transform-origin: left;
		transform: scaleX(0);
	}
	.tickbtn.done .fill,
	.tickbtn.on .fill {
		transform: scaleX(1);
	}
	.fill.run {
		animation: fillup var(--dur) linear both;
	}
	.fill.hold {
		animation-play-state: paused;
	}
	@keyframes fillup {
		from {
			transform: scaleX(0);
		}
		to {
			transform: scaleX(1);
		}
	}
	.tickbtn:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: 2px;
		border-radius: 3px;
	}
	.f-stage {
		display: grid;
		min-height: clamp(260px, 34vw, 400px);
		align-items: center;
		margin: clamp(16px, 3vw, 28px) 0;
	}
	.f-quote {
		grid-area: 1 / 1;
		margin: 0;
	}
	.f-open {
		position: relative;
		display: block;
		width: 100%;
		padding: 0;
		text-align: left;
		color: inherit;
		background: none;
		border: 0;
		cursor: zoom-in;
	}
	.f-open:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: 8px;
		border-radius: 6px;
	}
	.f-mark {
		display: block;
		height: 0.42em;
		font: 400 clamp(110px, 14vw, 190px) / 0.8 var(--serif);
		color: var(--accent);
	}
	.f-quote blockquote {
		margin: 0;
		max-width: 22ch;
		font-family: var(--serif);
		letter-spacing: -0.02em;
		white-space: pre-line;
		text-wrap: balance;
		overflow-wrap: anywhere;
	}
	.f-quote.xl blockquote {
		font-size: clamp(40px, 7vw, 100px);
		line-height: 0.98;
	}
	.f-quote.lg blockquote {
		max-width: 26ch;
		font-size: clamp(32px, 5.2vw, 74px);
		line-height: 1.02;
	}
	.f-quote.md blockquote {
		max-width: 32ch;
		font-size: clamp(27px, 3.8vw, 54px);
		line-height: 1.06;
	}
	.f-quote.eth blockquote {
		font-family: var(--eth);
		letter-spacing: 0;
		line-height: 1.4;
		font-size: clamp(28px, 4.4vw, 60px);
	}
	.f-quote figcaption {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 8px 12px;
		margin-top: clamp(18px, 2.5vw, 28px);
	}
	.f-dash {
		width: 32px;
		height: 2px;
		background: var(--accent);
		transform: translateY(-6px);
	}
	.f-by {
		font: italic 400 clamp(20px, 2vw, 28px) / 1.2 var(--serif);
	}
	.f-by.anon {
		opacity: 0.6;
	}
	.f-meta {
		display: inline-flex;
		flex-wrap: wrap;
		gap: 8px;
		margin-left: auto;
		font: 400 11px/1.4 var(--mono);
		color: color-mix(in oklab, var(--bg) 60%, transparent);
	}
	.f-meta a {
		color: inherit;
		text-decoration: none;
	}
	.f-meta a:hover {
		color: var(--accent);
	}
	.f-love {
		color: var(--accent);
	}
	.f-acts {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
		padding-top: 18px;
		border-top: 1px solid color-mix(in oklab, var(--bg) 14%, transparent);
	}
	.feature .btn {
		color: var(--bg);
		border-color: color-mix(in oklab, var(--bg) 25%, transparent);
	}
	.feature .btn:hover {
		background: color-mix(in oklab, var(--bg) 10%, transparent);
	}
	.feature .btn.solid {
		margin-left: auto;
		background: var(--bg);
		color: var(--ink);
		border-color: var(--bg);
	}
	.feature .btn.solid kbd {
		color: var(--muted);
	}
	.feature .btn.done {
		color: var(--accent);
		border-color: var(--accent);
	}
	@media (max-width: 560px) {
		.f-meta {
			margin-left: 0;
			width: 100%;
		}
		.feature .btn.solid {
			margin-left: 0;
		}
		.feature .btn kbd {
			display: none;
		}
	}

	/* ------------------------------------------------------------ buttons */
	.btn {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		height: 38px;
		padding: 0 16px;
		border-radius: 999px;
		border: 1px solid var(--line-strong);
		background: transparent;
		color: var(--ink);
		font: 500 13px/1 var(--sans);
		cursor: pointer;
		transition:
			transform 0.2s var(--ease),
			background-color 0.2s,
			border-color 0.2s,
			color 0.2s;
	}
	.btn:hover {
		background: var(--wash);
		transform: translateY(-1px);
	}
	.btn:active {
		transform: scale(0.95);
	}
	.btn.solid {
		background: var(--ink);
		color: var(--bg);
		border-color: var(--ink);
	}
	.btn:focus-visible,
	.chip:focus-visible,
	.icon:focus-visible,
	.link:focus-visible,
	.x:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: 2px;
	}
	.muted {
		color: var(--muted);
	}

	/* ------------------------------------------------------------ his own words */
	.own {
		padding: clamp(56px, 8vw, 100px) 0 clamp(48px, 7vw, 84px);
		background: var(--accent);
		color: #fff8f2;
		--own-ink: #fff8f2;
	}
	:global(.dark) .own {
		background: #1b0f0a;
		color: var(--ink);
		--own-ink: var(--ink);
	}
	.own-head {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 0.8fr);
		gap: 16px 48px;
		align-items: end;
	}
	.own h2,
	.voices h2 {
		font: 400 clamp(44px, 7vw, 96px) / 0.92 var(--serif);
		letter-spacing: -0.03em;
	}
	.own h2 em {
		font-style: italic;
	}
	:global(.dark) .own h2 em {
		color: var(--accent);
	}
	.own-head p {
		max-width: 46ch;
		font-size: 15px;
		line-height: 1.6;
		opacity: 0.85;
	}
	.own-rail {
		display: flex;
		gap: 16px;
		margin-top: clamp(28px, 4vw, 44px);
		padding: 4px max(clamp(16px, 4vw, 40px), (100% - 1240px) / 2) 18px;
		overflow-x: auto;
		scroll-snap-type: x mandatory;
		scroll-padding-inline: max(clamp(16px, 4vw, 40px), (100% - 1240px) / 2);
		scrollbar-width: thin;
		scrollbar-color: color-mix(in oklab, var(--own-ink) 40%, transparent) transparent;
	}
	.own-item {
		flex: 0 0 clamp(260px, 28vw, 340px);
		scroll-snap-align: start;
		display: flex;
		flex-direction: column;
	}
	.own-card {
		position: relative;
		flex: 1;
		min-height: 260px;
		padding: 22px 22px 24px;
		border-radius: 14px;
		border: 1px solid color-mix(in oklab, var(--own-ink) 28%, transparent);
		background: color-mix(in oklab, var(--own-ink) 7%, transparent);
		color: inherit;
		text-align: left;
		cursor: zoom-in;
		transition:
			transform 0.4s var(--ease),
			background-color 0.3s,
			border-color 0.3s;
	}
	.own-card:hover {
		transform: translateY(-4px) rotate(-0.4deg);
		background: color-mix(in oklab, var(--own-ink) 13%, transparent);
		border-color: color-mix(in oklab, var(--own-ink) 50%, transparent);
	}
	.own-card:active {
		transform: scale(0.98);
	}
	.own-card:focus-visible {
		outline: 2px solid var(--own-ink);
		outline-offset: 3px;
	}
	.own-mark {
		display: block;
		height: 0.45em;
		font: 400 92px/0.8 var(--serif);
		opacity: 0.6;
	}
	:global(.dark) .own-mark {
		color: var(--accent);
		opacity: 1;
	}
	.own-text {
		display: block;
		font: 400 26px/1.12 var(--serif);
		white-space: pre-line;
		text-wrap: pretty;
	}
	.own-card.long .own-text {
		font-size: 17px;
		line-height: 1.38;
		max-height: 15.5em;
		overflow: hidden;
		mask-image: linear-gradient(#000 75%, transparent);
	}
	.own-meta {
		display: flex;
		justify-content: space-between;
		gap: 10px;
		margin-top: 10px;
		padding: 0 4px;
		font: 400 10.5px/1.3 var(--mono);
		opacity: 0.8;
	}
	.own-meta a {
		color: inherit;
		text-decoration: none;
		white-space: nowrap;
	}
	.own-meta a:hover {
		text-decoration: underline;
	}
	@media (max-width: 760px) {
		.own-head {
			grid-template-columns: 1fr;
		}
	}

	/* ------------------------------------------------------------ voices */
	.voices {
		padding: clamp(64px, 9vw, 120px) 0 clamp(48px, 7vw, 88px);
	}
	.voices-head {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 0.8fr);
		gap: 16px 48px;
		align-items: end;
	}
	.voices-head p {
		max-width: 44ch;
		font-size: 15px;
		line-height: 1.6;
		color: var(--ink-2);
	}
	.podium {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 12px;
		margin: clamp(28px, 4vw, 44px) 0 0;
		padding: 0;
		list-style: none;
	}
	.podium button {
		display: grid;
		grid-template-columns: auto 1fr;
		grid-template-rows: auto auto;
		gap: 4px 14px;
		width: 100%;
		padding: 18px 20px;
		text-align: left;
		border: 1px solid var(--line-strong);
		border-radius: 14px;
		background: transparent;
		color: inherit;
		cursor: pointer;
		transition:
			transform 0.3s var(--ease),
			background-color 0.3s,
			border-color 0.3s;
	}
	.podium button:hover {
		transform: translateY(-3px);
		background: var(--card-hover);
		border-color: var(--accent);
	}
	.podium button:active {
		transform: scale(0.98);
	}
	.podium button:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: 2px;
	}
	.p-rank {
		grid-row: span 2;
		font: 400 44px/1 var(--serif);
		color: var(--accent);
	}
	.p-name {
		font: italic 400 26px/1.1 var(--serif);
	}
	.p-n {
		font: 400 10.5px/1 var(--mono);
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: var(--muted);
	}
	.index {
		margin-top: 28px;
		border-top: 1px solid var(--line-strong);
	}
	.ix-row {
		display: grid;
		grid-template-columns: 44px minmax(0, 1fr);
		gap: 12px;
		padding: 12px 0;
		border-bottom: 1px solid var(--line);
	}
	.ix-letter {
		font: 400 24px/1.1 var(--serif);
		color: var(--accent);
	}
	.ix-names {
		font: 400 19px/1.55 var(--serif);
		color: var(--ink-2);
	}
	.ix-name {
		font: inherit;
		color: inherit;
		background: none;
		border: 0;
		padding: 0;
		cursor: pointer;
		border-radius: 3px;
		transition: color 0.2s;
	}
	.ix-name:hover,
	.ix-name.on {
		color: var(--accent);
	}
	.ix-name.self {
		font-style: italic;
		color: var(--ink);
		background: var(--accent-wash);
		padding: 0 4px;
	}
	.ix-name:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: 1px;
	}
	.ix-name sup {
		font: 400 10px/0 var(--mono);
		margin-left: 2px;
		color: var(--accent);
	}
	.ix-sep {
		margin: 0 0.45em;
		color: var(--line-strong);
	}
	@media (max-width: 760px) {
		.voices-head {
			grid-template-columns: 1fr;
		}
		.podium {
			grid-template-columns: 1fr;
		}
	}

	/* ------------------------------------------------------------ toolbar */
	.bar {
		position: sticky;
		top: 0;
		z-index: 30;
		padding: 12px 0;
		border-bottom: 1px solid transparent;
		transition:
			background-color 0.3s,
			border-color 0.3s,
			backdrop-filter 0.3s;
	}
	.bar.stuck {
		background: color-mix(in oklab, var(--bg) 82%, transparent);
		backdrop-filter: blur(14px) saturate(1.2);
		-webkit-backdrop-filter: blur(14px) saturate(1.2);
		border-bottom-color: var(--line);
	}
	.bar-in {
		display: grid;
		gap: 10px;
	}
	.bar-row {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
		min-width: 0;
	}
	.scroller {
		min-width: 0;
		overflow-x: auto;
		scrollbar-width: none;
		margin: -4px;
		padding: 4px;
	}
	.scroller::-webkit-scrollbar {
		display: none;
	}
	.search {
		position: relative;
		display: flex;
		align-items: center;
		gap: 8px;
		flex: 0 1 300px;
		min-width: 0;
		height: 40px;
		padding: 0 10px 0 14px;
		border-radius: 999px;
		border: 1px solid var(--line-strong);
		background: var(--bg);
		color: var(--muted);
		transition:
			border-color 0.2s,
			box-shadow 0.2s;
	}
	.search:focus-within {
		border-color: var(--ink);
		box-shadow: 0 0 0 4px var(--accent-wash);
	}
	.search input {
		flex: 1;
		min-width: 0;
		height: 100%;
		border: 0;
		outline: none;
		background: none;
		color: var(--ink);
		font: 400 14px/1 var(--sans);
	}
	.search input::placeholder {
		color: var(--muted);
	}
	.search input::-webkit-search-cancel-button {
		display: none;
	}
	.x {
		display: grid;
		place-items: center;
		width: 24px;
		height: 24px;
		border-radius: 50%;
		border: 0;
		background: var(--wash);
		color: var(--ink);
		font-size: 16px;
		line-height: 1;
		cursor: pointer;
	}
	.chips {
		display: flex;
		gap: 6px;
	}
	.chip {
		display: inline-flex;
		align-items: baseline;
		gap: 6px;
		flex-shrink: 0;
		height: 30px;
		padding: 0 12px;
		border-radius: 999px;
		border: 1px solid var(--line);
		background: transparent;
		color: var(--ink-2);
		font: 500 12px/28px var(--sans);
		white-space: nowrap;
		cursor: pointer;
		transition:
			background-color 0.2s,
			color 0.2s,
			border-color 0.2s,
			transform 0.15s var(--ease);
	}
	.chip span {
		font: 400 10px/1 var(--mono);
		opacity: 0.55;
	}
	.chip:hover {
		border-color: var(--line-strong);
		color: var(--ink);
	}
	.chip:active {
		transform: scale(0.94);
	}
	.chip.on {
		background: var(--accent);
		border-color: var(--accent);
		color: #fff;
	}
	.chip.on span {
		opacity: 0.85;
	}
	.author-chip {
		font-family: var(--serif);
		font-style: italic;
		font-size: 14px;
	}
	.bar-right {
		display: flex;
		align-items: center;
		gap: 8px;
		flex-shrink: 0;
	}
	.icon {
		display: grid;
		place-items: center;
		width: 34px;
		height: 34px;
		border-radius: 50%;
		border: 1px solid var(--line-strong);
		background: transparent;
		color: var(--ink);
		cursor: pointer;
		transition: transform 0.5s var(--ease);
	}
	.icon:hover {
		transform: rotate(180deg);
	}
	@media (max-width: 860px) {
		.bar-row {
			flex-wrap: wrap;
		}
		.bar-row > .scroller {
			flex: 1 1 100%;
		}
		.search {
			flex: 1 1 100%;
		}
		.bar-right {
			flex-wrap: wrap;
		}
	}

	/* ------------------------------------------------------------ wall */
	.wall {
		padding: 20px 0 clamp(64px, 8vw, 110px);
	}
	.result {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 6px;
		margin-bottom: 18px;
		font: 400 12px/1.4 var(--mono);
		color: var(--muted);
	}
	.r-n {
		font: 400 22px/1 var(--serif);
		color: var(--ink);
	}
	.result em {
		font: italic 400 16px/1 var(--serif);
		color: var(--ink);
	}
	.link {
		margin-left: 6px;
		padding: 0;
		border: 0;
		background: none;
		color: var(--accent);
		font: inherit;
		text-decoration: underline;
		text-underline-offset: 3px;
		cursor: pointer;
	}
	.cols {
		display: grid;
		grid-template-columns: repeat(var(--n), minmax(0, 1fr));
		gap: 0 clamp(16px, 2.4vw, 36px);
		align-items: start;
	}
	.col {
		display: grid;
		gap: clamp(14px, 2vw, 26px);
		min-width: 0;
	}
	.more {
		display: flex;
		justify-content: center;
		margin-top: 40px;
	}
	.end {
		margin-top: 48px;
		text-align: center;
		font: italic 400 18px/1 var(--serif);
		color: var(--muted);
	}
	.empty {
		display: grid;
		justify-items: center;
		gap: 10px;
		padding: clamp(48px, 10vw, 120px) 16px;
		text-align: center;
	}
	.e-mark {
		height: 0.5em;
		font: 400 160px/0.8 var(--serif);
		color: var(--accent);
		animation: bob 3s ease-in-out infinite;
	}
	@keyframes bob {
		50% {
			transform: translateY(-8px) rotate(-4deg);
		}
	}
	.e-title {
		font: 400 clamp(28px, 4vw, 44px) / 1.05 var(--serif);
	}
	.e-sub {
		color: var(--muted);
		font-size: 14px;
		margin-bottom: 10px;
	}

	/* ------------------------------------------------------------ footer + toast */
	.foot {
		display: flex;
		flex-wrap: wrap;
		justify-content: space-between;
		gap: 14px;
		padding: 26px 0 40px;
		border-top: 1px solid var(--line-strong);
		font: 400 11px/1.6 var(--mono);
		color: var(--muted);
	}
	.foot a {
		color: var(--ink);
		text-decoration: none;
	}
	.foot a:hover {
		color: var(--accent);
	}
	.keys {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 6px;
	}
	.keys kbd + kbd {
		margin-left: -2px;
	}
	.toast {
		position: fixed;
		left: 50%;
		bottom: max(24px, env(safe-area-inset-bottom));
		z-index: 90;
		display: inline-flex;
		align-items: center;
		gap: 9px;
		translate: -50% 0;
		padding: 11px 16px 11px 13px;
		border-radius: 999px;
		background: var(--ink);
		color: var(--bg);
		font: 500 13px/1 var(--sans);
		white-space: nowrap;
		box-shadow: 0 12px 40px -12px rgb(0 0 0 / 0.45);
	}
	.toast svg {
		color: var(--accent);
	}
	.toast.bad {
		background: #7f1d1d;
		color: #fff;
	}
	.t-tick {
		stroke-dasharray: 12;
		stroke-dashoffset: 12;
		animation: tdraw 0.45s 0.12s var(--ease) forwards;
	}
	@keyframes tdraw {
		to {
			stroke-dashoffset: 0;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.enter,
		.live,
		.e-mark {
			animation: none;
		}
		.qt :global([data-reveal]) {
			opacity: 1;
			transform: none;
			transition: none;
		}
		.t-tick {
			animation: none;
			stroke-dashoffset: 0;
		}
		.own-card,
		.podium button,
		.btn,
		.icon {
			transition: none;
		}
	}
</style>
