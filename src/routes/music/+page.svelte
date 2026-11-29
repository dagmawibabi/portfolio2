<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { ArrowLeft, ArrowUpRight, Search, X, Shuffle, Heart, SkipForward, Disc3, Quote, Play } from 'lucide-svelte';
	import RichText from '../../components/channel_components/rich_text.svelte';
	import Sleeve from '../../components/channel_components/songs/sleeve.svelte';
	import Record from '../../components/channel_components/songs/record.svelte';
	import { reveal, spotlight, countUp } from '../../components/channel_components/motion';
	import {
		loved,
		lastPost,
		lastDate,
		bestPost,
		postText,
		playables,
		artistKey,
		KIND_LABEL
	} from '../../components/channel_components/songs/util';
	import { fmtDate, postUrl, relative, compact, CHANNEL } from '$lib/channel';
	import type { Song, Note, Kind } from './+page.server';

	let { data } = $props();
	const songs = $derived(data.songs as Song[]);
	const notes = $derived(data.notes as Note[]);
	const byKey = $derived(new Map(songs.map((s) => [s.key, s])));

	// ---------- numbers ----------
	const yearOf = (s: Song) => +s.posts[0].date.slice(0, 4);
	const artists = $derived.by(() => {
		const m = new Map<string, { name: string; songs: Song[]; hearts: number }>();
		for (const s of songs) {
			if (!s.artist) continue;
			const k = artistKey(s.artist);
			const e = m.get(k) ?? { name: s.artist, songs: [], hearts: 0 };
			e.songs.push(s);
			e.hearts += loved(s);
			m.set(k, e);
		}
		return [...m.values()].sort((a, b) => b.songs.length - a.songs.length || b.hearts - a.hearts);
	});
	const topArtists = $derived(artists.slice(0, 10));
	const postCount = $derived(new Set([...songs.flatMap((s) => s.posts.map((p) => p.id)), ...notes.map((n) => n.id)]).size);
	const totalHearts = $derived(songs.reduce((a, s) => a + loved(s), 0));
	const firstYear = $derived(Math.min(...songs.map(yearOf)));
	const years = $derived.by(() => {
		const c = new Map<number, number>();
		for (const s of songs) c.set(yearOf(s), (c.get(yearOf(s)) ?? 0) + 1);
		return [...c.entries()].sort((a, b) => a[0] - b[0]).map(([y, n]) => ({ y, n }));
	});
	const maxYear = $derived(Math.max(...years.map((y) => y.n)));

	// ---------- hero: the record on the platter ----------
	const spinPool = $derived(songs.slice(0, 8));
	let heroIdx = $state(0);
	const nowSpinning = $derived(spinPool[heroIdx % spinPool.length]);
	let swapping = $state(false);
	function nextRecord() {
		swapping = true;
		setTimeout(() => {
			heroIdx = (heroIdx + 1) % spinPool.length;
			swapping = false;
		}, 380);
	}

	// ---------- most loved ----------
	const mostLoved = $derived([...songs].sort((a, b) => loved(b) - loved(a)).slice(0, 10));

	// ---------- lyrics ----------
	const lyricCards = $derived(
		songs
			.filter((s) => s.kinds.includes('lyrics'))
			.map((s) => {
				const p = bestPost(s);
				const lines = postText(p)
					.split('\n')
					.map((l) => l.trim())
					.filter((l) => l && !/^(•|https?:|t\.me)/.test(l) && !/ by /i.test(l))
					.map((l) => l.replace(/^["“«]+|["”»]+$/g, ''));
				return { s, p, text: lines.slice(0, 5).join('\n') };
			})
			.filter((c) => c.text.length > 30)
	);
	let lyricsShown = $state(6);

	// ---------- browse ----------
	type Tab = 'all' | 'play' | Kind;
	const TABS: { k: Tab; label: string }[] = [
		{ k: 'all', label: 'Everything' },
		{ k: 'play', label: 'Play here' },
		{ k: 'spiritual', label: 'Worship' },
		{ k: 'lyrics', label: 'Lyrics' },
		{ k: 'dedication', label: 'Dedications' },
		{ k: 'cover', label: 'Covers' },
		{ k: 'theme', label: 'Theme songs' }
	];
	const playable = $derived(new Set(songs.filter((s) => playables(s).length).map((s) => s.key)));
	const inTab = (s: Song, k: Tab) => k === 'all' || (k === 'play' ? playable.has(s.key) : s.kinds.includes(k));
	const tabCount = (k: Tab) => songs.filter((s) => inTab(s, k)).length;
	let tab = $state<Tab>('all');
	let artist = $state('');
	let year = $state('all');
	let sort = $state<'newest' | 'oldest' | 'loved' | 'az'>('newest');
	let query = $state('');
	let limit = $state(36);

	const hay = $derived(
		new Map(
			songs.map((s) => [
				s.key,
				[s.title, s.artist ?? '', s.album ?? '', ...s.posts.map(postText)].join(' ').toLowerCase()
			])
		)
	);
	const filtered = $derived.by(() => {
		const q = query.trim().toLowerCase();
		const out = songs.filter(
			(s) =>
				inTab(s, tab) &&
				(!artist || (s.artist && artistKey(s.artist) === artist)) &&
				(year === 'all' || yearOf(s) === +year) &&
				(!q || hay.get(s.key)!.includes(q))
		);
		const cmp = {
			newest: (a: Song, b: Song) => lastDate(b).localeCompare(lastDate(a)),
			oldest: (a: Song, b: Song) => a.posts[0].date.localeCompare(b.posts[0].date),
			loved: (a: Song, b: Song) => loved(b) - loved(a) || lastDate(b).localeCompare(lastDate(a)),
			az: (a: Song, b: Song) => a.title.localeCompare(b.title)
		}[sort];
		return out.sort(cmp);
	});
	const shown = $derived(filtered.slice(0, limit));
	const filtering = $derived(tab !== 'all' || !!artist || year !== 'all' || !!query.trim());
	$effect(() => {
		void [tab, artist, year, sort, query];
		limit = 36;
	});
	function reset() {
		tab = 'all';
		artist = '';
		year = 'all';
		query = '';
	}
	const toBrowse = () => document.getElementById('crates')?.scrollIntoView({ behavior: 'smooth' });
	function pickArtist(name: string) {
		reset();
		artist = artistKey(name);
		toBrowse();
	}
	function pickYear(y: number) {
		year = year === String(y) ? 'all' : String(y);
	}

	// animated tab indicator
	let tabsEl: HTMLDivElement | undefined = $state();
	let tabEls: HTMLButtonElement[] = $state([]);
	let ind = $state({ x: 0, w: 0 });
	function measure() {
		const el = tabEls[TABS.findIndex((t) => t.k === tab)];
		if (el) ind = { x: el.offsetLeft, w: el.offsetWidth };
	}
	$effect(() => {
		void tab;
		measure();
	});

	// ---------- songs open on their own page ----------
	const songHref = (s: Song) => `/music/${encodeURIComponent(s.key)}`;
	function shuffle() {
		const pool = filtered.length ? filtered : songs;
		goto(songHref(pool[Math.floor(Math.random() * pool.length)]));
	}

	// ---------- liner notes ----------
	let notesShown = $state(6);

	// ---------- keyboard ----------
	let searchEl: HTMLInputElement | undefined = $state();
	function onKey(e: KeyboardEvent) {
		const t = e.target as HTMLElement;
		if (e.key === '/' && !/input|textarea|select/i.test(t.tagName)) {
			e.preventDefault();
			searchEl?.focus({ preventScroll: true });
			searchEl?.scrollIntoView({ behavior: 'smooth', block: 'center' });
		} else if (e.key === 'Escape' && t === searchEl) {
			query = '';
			searchEl?.blur();
		}
	}

	let sentinel: HTMLDivElement | undefined = $state();
	onMount(() => {
		const prev = document.body.style.background;
		document.body.style.background = '#0e0c0b';
		// old links opened a song in a side sheet via #key; send them to the song's page
		const key = decodeURIComponent(location.hash.slice(1));
		if (key && byKey.has(key)) {
			goto(songHref(byKey.get(key)!), { replaceState: true });
			return;
		}
		// /music?artist=… (from a song page) opens the crates on that artist
		const a = new URLSearchParams(location.search).get('artist');
		if (a) {
			artist = a;
			requestAnimationFrame(toBrowse);
		}
		const io = new IntersectionObserver(
			(es) => {
				if (es[0].isIntersecting && limit < filtered.length) limit += 36;
			},
			{ rootMargin: '700px' }
		);
		if (sentinel) io.observe(sentinel);
		const ro = new ResizeObserver(measure);
		if (tabsEl) ro.observe(tabsEl);
		document.fonts?.ready.then(measure);
		return () => {
			io.disconnect();
			ro.disconnect();
			document.body.style.background = prev;
		};
	});
</script>

<svelte:window onkeydown={onKey} />

<svelte:head>
	<title>Music — Dagmawi Babi</title>
	<meta
		name="description"
		content="The jukebox of Dagmawi Babi's Telegram channel: {songs.length} songs shared since {firstYear}, with the lyrics, dedications and thoughts posted about each."
	/>
	<meta name="theme-color" content="#0e0c0b" />
	<link rel="preconnect" href="https://fonts.googleapis.com" />
	<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin="anonymous" />
	<link
		rel="stylesheet"
		href="https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght@0,9..144,400..700;1,9..144,400..600&family=Manrope:wght@400;500;600;700&family=Space+Mono:wght@400;700&display=swap"
	/>
	<link rel="preconnect" href="https://is1-ssl.mzstatic.com" />
</svelte:head>

<div class="room">
	<div class="grain" aria-hidden="true"></div>

	<nav class="nav wrap">
		<a href="/" class="back"><ArrowLeft size={16} /> Dagmawi Babi</a>
		<div class="hidden items-center gap-6 md:flex">
			<a href="#loved">Most loved</a>
			<a href="#artists">Artists</a>
			<a href="#lyrics">Lyrics</a>
			<a href="#crates">Crates</a>
		</div>
		<button class="pill" onclick={shuffle}><Shuffle size={14} /> Shuffle</button>
	</nav>

	<!-- HERO -->
	<header class="hero wrap">
		<div class="hero-copy">
			<p class="eyebrow" use:reveal><span class="dot"></span> Now spinning on t.me/{CHANNEL}</p>
			<h1 use:reveal={80}>The<br /><em>jukebox</em></h1>
			<p class="lede" use:reveal={160}>
				Every song I've shared on my Telegram channel since {firstYear}: the ones I had on repeat, the lyrics I couldn't
				stop quoting, the worship that carried me and the dedications you sent in. Pull a record off the shelf.
			</p>
			<div class="ctas" use:reveal={240}>
				<a href="#crates" class="cta">Dig through the crates</a>
				<button class="cta ghost" onclick={shuffle}><Shuffle size={15} /> Play me something</button>
			</div>
			<dl class="stats" use:reveal={320}>
				<div><dd use:countUp={{ to: songs.length }}>{songs.length}</dd><dt>songs</dt></div>
				<div><dd use:countUp={{ to: artists.length }}>{artists.length}</dd><dt>artists</dt></div>
				<div><dd use:countUp={{ to: postCount }}>{postCount}</dd><dt>posts</dt></div>
				<div>
					<dd use:countUp={{ to: totalHearts, format: (n) => compact.format(Math.round(n)) }}>{compact.format(totalHearts)}</dd>
					<dt>reactions</dt>
				</div>
			</dl>
		</div>

		{#if nowSpinning}
			<div class="deck" use:reveal={120}>
				<div class="plinth" class:swapping>
					<a class="platter" href={songHref(nowSpinning)} aria-label="Open {nowSpinning.title}">
						<Record song={nowSpinning} class="hero-rec" />
					</a>
					<span class="arm" aria-hidden="true"><i></i></span>
					<span class="knob" aria-hidden="true"></span>
					<span class="rpm" aria-hidden="true">33⅓</span>
				</div>
				<div class="np">
					<div class="min-w-0">
						<p class="np-k">{heroIdx === 0 ? 'Latest on the channel' : `Recently shared · ${heroIdx + 1} of ${spinPool.length}`}</p>
						<a class="np-t" href={songHref(nowSpinning)}>{nowSpinning.title}</a>
						<p class="np-a">{nowSpinning.artist ?? 'Unknown artist'}</p>
						<p class="np-m">
							<time datetime={lastDate(nowSpinning)}>{fmtDate(lastDate(nowSpinning))} · {relative(lastDate(nowSpinning))}</time>
							<a href={postUrl(lastPost(nowSpinning).id)} target="_blank" rel="noopener noreferrer">t.me/{CHANNEL}/{lastPost(nowSpinning).id}</a>
						</p>
					</div>
					<button class="skip" onclick={nextRecord} aria-label="Next record" title="Next record"><SkipForward size={18} /></button>
				</div>
			</div>
		{/if}
	</header>

	<main>
		<!-- MOST LOVED -->
		<section id="loved" class="wrap sec">
			<div class="sec-head" use:reveal>
				<p class="num">01</p>
				<h2>Most loved</h2>
				<p class="sub">The songs that got the most reactions from the channel.</p>
			</div>
			<div class="shelf no-scrollbar">
				{#each mostLoved as s, i (s.key)}
					<article class="lp" use:reveal={i * 60}>
						<a class="lp-hit" href={songHref(s)} aria-label="Open {s.title}">
							<span class="lp-art">
								<Record song={s} spinning={false} class="lp-rec" />
								<Sleeve song={s} class="lp-slv" />
							</span>
							<span class="lp-rank">{i + 1}</span>
						</a>
						<h3 class="lp-t">{s.title}</h3>
						<p class="lp-a">{s.artist ?? 'Unknown artist'}</p>
						<p class="meta">
							<span class="heart"><Heart size={11} class="fill-current" /> {loved(s)}</span>
							<time datetime={lastDate(s)}>{fmtDate(lastDate(s))}</time>
						</p>
						<a class="tg" href={postUrl(bestPost(s).id)} target="_blank" rel="noopener noreferrer">t.me/{CHANNEL}/{bestPost(s).id} ↗</a>
					</article>
				{/each}
			</div>
		</section>

		<!-- ARTISTS + YEARS -->
		<section id="artists" class="wrap sec split">
			<div>
				<div class="sec-head" use:reveal>
					<p class="num">02</p>
					<h2>On repeat</h2>
					<p class="sub">The artists who show up the most. Pick one to open their crate.</p>
				</div>
				<ol class="board">
					{#each topArtists as a, i (a.name)}
						<li use:reveal={i * 40}>
							<button onclick={() => pickArtist(a.name)}>
								<span class="b-rank">{String(i + 1).padStart(2, '0')}</span>
								<span class="b-stack" aria-hidden="true">
									{#each a.songs.slice(0, 3) as s, j (s.key)}<span style="--j:{j}"><Sleeve song={s} /></span>{/each}
								</span>
								<span class="b-name">{a.name}</span>
								<span class="b-bar"><i style="width:{(a.songs.length / topArtists[0].songs.length) * 100}%"></i></span>
								<span class="b-n">{a.songs.length}</span>
							</button>
						</li>
					{/each}
				</ol>
			</div>
			<div>
				<div class="sec-head" use:reveal>
					<p class="num">03</p>
					<h2>By year</h2>
					<p class="sub">Songs by the year they first hit the channel. Tap a year to filter the crates.</p>
				</div>
				<div class="years" use:reveal={100} role="group" aria-label="Songs per year">
					{#each years as y (y.y)}
						<button
							class:on={year === String(y.y)}
							onclick={() => {
								pickYear(y.y);
								toBrowse();
							}}
							aria-label="{y.n} songs in {y.y}"
							aria-pressed={year === String(y.y)}
						>
							<span class="y-n">{y.n}</span>
							<span class="y-track"><span class="y-fill" style="height:{(y.n / maxYear) * 100}%"></span></span>
							<span class="y-y">’{String(y.y).slice(2)}</span>
						</button>
					{/each}
				</div>
			</div>
		</section>

		<!-- LYRICS -->
		{#if lyricCards.length}
			<section id="lyrics" class="wrap sec">
				<div class="sec-head" use:reveal>
					<p class="num">04</p>
					<h2>Lines I keep singing</h2>
					<p class="sub">Lyrics I couldn't keep to myself.</p>
				</div>
				<div class="lyrics">
					{#each lyricCards.slice(0, lyricsShown) as c, i (c.s.key)}
						<figure class="ly" use:reveal={(i % 3) * 80} use:spotlight>
							<Quote size={18} class="ly-q" />
							<blockquote>{c.text}</blockquote>
							<figcaption>
								<a href={songHref(c.s)}>
									<Sleeve song={c.s} class="w-9 shrink-0" />
									<span class="min-w-0 text-left">
										<span class="block truncate font-semibold">{c.s.title}</span>
										<span class="block truncate text-[#8b8075]">{c.s.artist ?? ''}</span>
									</span>
								</a>
								<span class="meta">
									<time datetime={c.p.date}>{fmtDate(c.p.date)}</time>
									<a href={postUrl(c.p.id)} target="_blank" rel="noopener noreferrer">t.me/{CHANNEL}/{c.p.id} ↗</a>
								</span>
							</figcaption>
						</figure>
					{/each}
				</div>
				{#if lyricsShown < lyricCards.length}
					<div class="more"><button class="cta ghost" onclick={() => (lyricsShown += 9)}>More lines ({lyricCards.length - lyricsShown})</button></div>
				{/if}
			</section>
		{/if}

		<!-- CRATES -->
		<section id="crates" class="wrap sec">
			<div class="sec-head" use:reveal>
				<p class="num">05</p>
				<h2>The crates</h2>
				<p class="sub">Every song, sleeve by sleeve. Press <kbd>/</kbd> to search.</p>
			</div>

			<div class="controls">
				<label class="search">
					<Search size={16} />
					<input bind:this={searchEl} bind:value={query} placeholder="Song, artist, album, a lyric…" aria-label="Search songs" />
					{#if query}<button onclick={() => (query = '')} aria-label="Clear search"><X size={14} /></button>{:else}<kbd>/</kbd>{/if}
				</label>
				<div class="tabs no-scrollbar" bind:this={tabsEl} role="tablist" aria-label="Kind of song">
					<span class="ind" style="transform:translateX({ind.x}px);width:{ind.w}px" aria-hidden="true"></span>
					{#each TABS as t, i (t.k)}
						<button
							bind:this={tabEls[i]}
							role="tab"
							aria-selected={tab === t.k}
							class:on={tab === t.k}
							onclick={() => (tab = t.k)}
						>
							{t.label} <small>{tabCount(t.k)}</small>
						</button>
					{/each}
				</div>
				<div class="selects">
					<select bind:value={artist} aria-label="Artist">
						<option value="">All artists</option>
						{#each artists as a (a.name)}<option value={artistKey(a.name)}>{a.name} ({a.songs.length})</option>{/each}
					</select>
					<select bind:value={year} aria-label="Year">
						<option value="all">All years</option>
						{#each [...years].reverse() as y (y.y)}<option value={String(y.y)}>{y.y}</option>{/each}
					</select>
					<select bind:value={sort} aria-label="Sort">
						<option value="newest">Newest</option>
						<option value="oldest">Oldest</option>
						<option value="loved">Most loved</option>
						<option value="az">A–Z</option>
					</select>
				</div>
			</div>

			<p class="count">
				<span>{filtered.length} {filtered.length === 1 ? 'song' : 'songs'}</span>
				{#if filtering}<button onclick={reset}>Clear filters</button>{/if}
				<button class="shuf" onclick={shuffle} disabled={!filtered.length}><Shuffle size={13} /> Shuffle these</button>
			</p>

			{#if shown.length}
				<div class="grid">
					{#each shown as s, i (s.key)}
						<article class="tile" use:reveal={(i % 6) * 40} use:spotlight>
							<a class="tile-hit" href={songHref(s)} aria-label="Open {s.title}{s.artist ? ` by ${s.artist}` : ''}">
								<span class="tile-art">
									<Record song={s} spinning={false} class="tile-rec" />
									<Sleeve song={s} class="tile-slv" />
									{#if playable.has(s.key)}<span class="tile-play" title="Playable here"><Play size={12} class="fill-current" /></span>{/if}
								</span>
								<span class="tile-t">{s.title}</span>
								<span class="tile-a">{s.artist ?? 'Unknown artist'}</span>
							</a>
							<p class="meta">
								<time datetime={lastDate(s)} title={relative(lastDate(s))}>{fmtDate(lastDate(s))}</time>
								{#if loved(s)}<span class="heart"><Heart size={10} class="fill-current" /> {loved(s)}</span>{/if}
							</p>
							<a class="tg" href={postUrl(lastPost(s).id)} target="_blank" rel="noopener noreferrer">t.me/{CHANNEL}/{lastPost(s).id} ↗</a>
						</article>
					{/each}
				</div>
				{#if limit < filtered.length}
					<div class="more"><button class="cta ghost" onclick={() => (limit += 36)}>Show more ({filtered.length - limit})</button></div>
				{/if}
			{:else}
				<div class="empty">
					<Disc3 size={40} strokeWidth={1.2} />
					<p>Nothing in this crate{query ? ` for “${query}”` : ''}.</p>
					<button class="cta ghost" onclick={reset}>Clear filters</button>
				</div>
			{/if}
			<div bind:this={sentinel} class="h-px"></div>
		</section>

		<!-- LINER NOTES -->
		{#if notes.length}
			<section id="notes" class="wrap sec">
				<div class="sec-head" use:reveal>
					<p class="num">06</p>
					<h2>Liner notes</h2>
					<p class="sub">Albums, playlists, challenges and music talk that isn't about a single song.</p>
				</div>
				<div class="notes">
					{#each notes.slice(0, notesShown) as n, i (n.id)}
						<article class="note" use:reveal={(i % 2) * 80}>
							<p class="meta">
								{#each n.kinds as k (k)}<span class="k">{KIND_LABEL[k]}</span>{/each}
								<time datetime={n.date}>{fmtDate(n.date)} · {relative(n.date)}</time>
								{#if n.reactions}<span class="heart"><Heart size={10} class="fill-current" /> {n.reactions}</span>{/if}
							</p>
							<div class="note-body"><RichText segments={n.segments} /></div>
							<a class="tg" href={postUrl(n.id)} target="_blank" rel="noopener noreferrer">t.me/{CHANNEL}/{n.id} <ArrowUpRight size={11} /></a>
						</article>
					{/each}
				</div>
				{#if notesShown < notes.length}
					<div class="more"><button class="cta ghost" onclick={() => (notesShown += 8)}>More notes ({notes.length - notesShown})</button></div>
				{/if}
			</section>
		{/if}

		<footer class="wrap credits">
			<Disc3 size={18} />
			<p>
				Songs, lyrics and words from <a href="https://t.me/{CHANNEL}" target="_blank" rel="noopener noreferrer">@{CHANNEL}</a> on Telegram.
				Cover art via the iTunes Search API; sleeves without one are set in type. Listen links are searches, so the
				first hit might be a cover.
			</p>
		</footer>
	</main>
</div>


<style>
	.room {
		--bg: #0e0c0b;
		--paper: #efe7da;
		--mute: #8b8075;
		--line: rgb(255 255 255 / 0.08);
		--accent: #ff6a3d;
		--brass: #d9b679;
		--ease: cubic-bezier(0.2, 0.8, 0.2, 1);
		position: relative;
		min-height: 100vh;
		background:
			radial-gradient(60rem 40rem at 85% -10%, rgb(255 106 61 / 0.09), transparent 60%),
			radial-gradient(50rem 30rem at -10% 30%, rgb(217 182 121 / 0.05), transparent 60%),
			var(--bg);
		color: var(--paper);
		font-family: 'Manrope', system-ui, sans-serif;
		overflow-x: clip;
	}
	.grain {
		position: fixed;
		inset: 0;
		z-index: 40;
		pointer-events: none;
		opacity: 0.05;
		background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E");
	}
	.wrap {
		width: min(1240px, 92vw);
		margin-inline: auto;
	}
	:global([data-reveal]) {
		opacity: 0;
		transform: translateY(16px);
		transition:
			opacity 0.8s var(--ease, ease),
			transform 0.9s var(--ease, ease);
		transition-delay: var(--reveal-delay, 0ms);
	}
	:global([data-reveal][data-shown]) {
		opacity: 1;
		transform: none;
	}
	a:focus-visible,
	button:focus-visible,
	select:focus-visible,
	input:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: 3px;
	}
	kbd {
		font-family: 'Space Mono', monospace;
		font-size: 11px;
		padding: 1px 6px;
		border-radius: 5px;
		border: 1px solid var(--line);
		color: var(--mute);
	}

	/* ---------- nav ---------- */
	.nav {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
		padding: 20px 0;
		position: relative;
		z-index: 5;
		font-size: 14px;
	}
	.nav a {
		color: #b8ad9e;
		transition: color 0.2s;
	}
	.nav a:hover {
		color: var(--paper);
	}
	.back {
		display: inline-flex;
		align-items: center;
		gap: 8px;
	}
	.back :global(svg) {
		transition: transform 0.25s var(--ease);
	}
	.back:hover :global(svg) {
		transform: translateX(-3px);
	}
	.pill {
		display: inline-flex;
		align-items: center;
		gap: 7px;
		padding: 7px 14px;
		border-radius: 999px;
		border: 1px solid rgb(255 255 255 / 0.14);
		font-size: 13px;
		transition: border-color 0.2s, color 0.2s, transform 0.15s;
	}
	.pill:hover {
		border-color: var(--accent);
		color: var(--accent);
	}
	.pill:active {
		transform: scale(0.95);
	}

	/* ---------- hero ---------- */
	.hero {
		display: grid;
		gap: clamp(40px, 6vw, 80px);
		align-items: center;
		padding: clamp(24px, 6vw, 70px) 0 clamp(60px, 9vw, 120px);
	}
	@media (min-width: 960px) {
		.hero {
			grid-template-columns: 1.05fr 1fr;
		}
	}
	.eyebrow {
		display: inline-flex;
		align-items: center;
		gap: 10px;
		font-family: 'Space Mono', monospace;
		font-size: 11.5px;
		letter-spacing: 0.1em;
		text-transform: uppercase;
		color: var(--mute);
	}
	.dot {
		width: 8px;
		height: 8px;
		border-radius: 50%;
		background: var(--accent);
		box-shadow: 0 0 0 4px rgb(255 106 61 / 0.18);
		animation: pulse 2s ease-in-out infinite;
	}
	@keyframes pulse {
		50% {
			box-shadow: 0 0 0 8px rgb(255 106 61 / 0);
		}
	}
	h1 {
		margin-top: 18px;
		font-family: 'Fraunces', Georgia, serif;
		font-weight: 500;
		font-size: clamp(64px, 13vw, 168px);
		line-height: 0.86;
		letter-spacing: -0.045em;
		font-variation-settings: 'opsz' 144;
	}
	h1 em {
		font-style: italic;
		font-weight: 400;
		color: var(--accent);
	}
	.lede {
		margin-top: 26px;
		max-width: 34rem;
		font-size: clamp(15px, 1.6vw, 17px);
		line-height: 1.7;
		color: #c3b8a8;
	}
	.ctas {
		display: flex;
		flex-wrap: wrap;
		gap: 12px;
		margin-top: 30px;
	}
	.cta {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		padding: 12px 20px;
		border-radius: 999px;
		background: var(--paper);
		color: #14110f;
		font-weight: 600;
		font-size: 14px;
		transition: transform 0.2s var(--ease), background 0.2s, box-shadow 0.3s;
	}
	.cta:hover {
		transform: translateY(-2px);
		box-shadow: 0 12px 30px -12px rgb(255 106 61 / 0.6);
		background: #fff;
	}
	.cta:active {
		transform: scale(0.97);
	}
	.cta.ghost {
		background: transparent;
		color: var(--paper);
		border: 1px solid rgb(255 255 255 / 0.16);
	}
	.cta.ghost:hover {
		border-color: var(--accent);
		box-shadow: none;
		background: rgb(255 106 61 / 0.08);
	}
	.stats {
		display: grid;
		grid-template-columns: repeat(4, auto);
		justify-content: start;
		gap: 10px clamp(20px, 4vw, 44px);
		margin-top: 44px;
		padding-top: 24px;
		border-top: 1px solid var(--line);
	}
	@media (max-width: 480px) {
		.stats {
			grid-template-columns: repeat(2, auto);
		}
	}
	.stats dd {
		font-family: 'Fraunces', serif;
		font-size: clamp(28px, 4vw, 40px);
		font-weight: 500;
		line-height: 1;
		font-variant-numeric: tabular-nums;
	}
	.stats dt {
		margin-top: 6px;
		font-family: 'Space Mono', monospace;
		font-size: 10.5px;
		text-transform: uppercase;
		letter-spacing: 0.12em;
		color: var(--mute);
	}

	/* turntable */
	.deck {
		width: min(520px, 100%);
		justify-self: center;
	}
	.plinth {
		position: relative;
		aspect-ratio: 1.12;
		border-radius: 22px;
		background:
			linear-gradient(145deg, rgb(255 255 255 / 0.06), transparent 40%),
			linear-gradient(#211c18, #171310);
		box-shadow:
			0 1px 0 rgb(255 255 255 / 0.08) inset,
			0 40px 80px -30px rgb(0 0 0 / 0.9),
			0 0 0 1px rgb(255 255 255 / 0.04);
	}
	.platter {
		position: absolute;
		left: 6%;
		top: 7%;
		width: 76%;
		aspect-ratio: 1;
		border-radius: 50%;
		background: radial-gradient(circle, #2a2522 0 60%, #1a1614 61%);
		padding: 2.4%;
		box-shadow: 0 0 0 1px rgb(255 255 255 / 0.05), 0 18px 40px -10px rgb(0 0 0 / 0.7);
		transition: transform 0.35s var(--ease);
	}
	.platter:active {
		transform: scale(0.985);
	}
	.platter :global(.hero-rec) {
		width: 100%;
		transition:
			transform 0.38s var(--ease),
			opacity 0.38s;
	}
	.swapping .platter :global(.hero-rec) {
		transform: translateX(-60%) rotate(-30deg);
		opacity: 0;
	}
	.platter:hover :global(.disc) {
		animation-duration: 2.2s;
	}
	.arm {
		position: absolute;
		right: 9%;
		top: 9%;
		width: 9%;
		aspect-ratio: 1;
		border-radius: 50%;
		background: radial-gradient(circle, #8f857a 0 30%, #3a332e 32% 100%);
		box-shadow: 0 6px 14px rgb(0 0 0 / 0.6);
		transform-origin: 50% 50%;
		transform: rotate(24deg);
		transition: transform 0.6s var(--ease);
	}
	.arm i {
		position: absolute;
		left: 50%;
		top: 50%;
		width: 5px;
		height: 520%;
		margin-left: -2.5px;
		border-radius: 3px;
		background: linear-gradient(90deg, #a69c90, #d8cfc3 50%, #8a8075);
		transform-origin: top center;
	}
	.arm i::after {
		content: '';
		position: absolute;
		bottom: -6px;
		left: -7px;
		width: 19px;
		height: 26px;
		border-radius: 4px;
		background: #26211d;
		box-shadow: 0 0 0 1px rgb(255 255 255 / 0.1);
		transform: rotate(-24deg);
	}
	.swapping .arm {
		transform: rotate(4deg);
	}
	.knob {
		position: absolute;
		right: 8%;
		bottom: 10%;
		width: 8%;
		aspect-ratio: 1;
		border-radius: 50%;
		background: conic-gradient(from 0deg, #3b3430, #6b625a, #3b3430, #6b625a, #3b3430);
		box-shadow: 0 4px 10px rgb(0 0 0 / 0.5);
	}
	.rpm {
		position: absolute;
		right: 7.5%;
		bottom: 22%;
		font-family: 'Space Mono', monospace;
		font-size: 10px;
		color: var(--accent);
		letter-spacing: 0.05em;
	}
	.np {
		display: flex;
		align-items: center;
		gap: 16px;
		margin-top: 22px;
		padding: 16px 18px;
		border-radius: 16px;
		background: rgb(255 255 255 / 0.03);
		border: 1px solid var(--line);
	}
	.np > div {
		flex: 1;
	}
	.np-k {
		font-family: 'Space Mono', monospace;
		font-size: 10.5px;
		letter-spacing: 0.1em;
		text-transform: uppercase;
		color: var(--accent);
	}
	.np-t {
		display: block;
		max-width: 100%;
		margin-top: 6px;
		font-family: 'Fraunces', serif;
		font-size: 22px;
		font-weight: 600;
		line-height: 1.1;
		text-align: left;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.np-t:hover {
		text-decoration: underline;
		text-decoration-color: var(--accent);
		text-underline-offset: 4px;
	}
	.np-a {
		color: #c3b8a8;
		font-size: 14px;
		margin-top: 2px;
	}
	.np-m {
		display: flex;
		flex-wrap: wrap;
		gap: 4px 12px;
		margin-top: 8px;
		font-size: 12px;
		color: var(--mute);
	}
	.np-m a {
		font-family: 'Space Mono', monospace;
		font-size: 11px;
	}
	.np-m a:hover {
		color: var(--accent);
	}
	.skip {
		flex-shrink: 0;
		display: grid;
		place-items: center;
		width: 46px;
		height: 46px;
		border-radius: 50%;
		background: var(--accent);
		color: #1a0f0a;
		transition: transform 0.2s var(--ease), box-shadow 0.3s;
	}
	.skip:hover {
		transform: scale(1.06);
		box-shadow: 0 0 0 6px rgb(255 106 61 / 0.15);
	}
	.skip:active {
		transform: scale(0.92);
	}

	/* ---------- sections ---------- */
	.sec {
		padding-block: clamp(48px, 7vw, 90px);
		border-top: 1px solid var(--line);
	}
	.sec-head {
		display: grid;
		grid-template-columns: auto 1fr;
		column-gap: 16px;
		align-items: baseline;
		margin-bottom: 30px;
	}
	.num {
		font-family: 'Space Mono', monospace;
		font-size: 12px;
		color: var(--accent);
	}
	.sec-head h2 {
		font-family: 'Fraunces', serif;
		font-weight: 500;
		font-size: clamp(34px, 5vw, 56px);
		letter-spacing: -0.03em;
		line-height: 1;
	}
	.sub {
		grid-column: 2;
		margin-top: 10px;
		color: var(--mute);
		font-size: 14.5px;
	}
	.meta {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 4px 10px;
		font-size: 12px;
		color: var(--mute);
	}
	.heart {
		display: inline-flex;
		align-items: center;
		gap: 3px;
		color: var(--accent);
	}
	.tg {
		display: inline-block;
		margin-top: 4px;
		font-family: 'Space Mono', monospace;
		font-size: 10.5px;
		color: #6f665c;
		transition: color 0.2s;
		max-width: 100%;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.tg:hover {
		color: var(--accent);
	}
	.more {
		margin-top: 36px;
		text-align: center;
	}

	/* most loved: sleeves on a shelf, the record slides out on hover */
	.shelf {
		display: grid;
		grid-auto-flow: column;
		grid-auto-columns: clamp(180px, 22vw, 240px);
		gap: clamp(24px, 3vw, 40px);
		overflow-x: auto;
		padding: 8px 4vw 16px 0;
		scroll-snap-type: x mandatory;
	}
	.lp {
		scroll-snap-align: start;
		min-width: 0;
	}
	.lp-hit {
		position: relative;
		display: block;
		width: 100%;
		padding-right: 18%;
		text-align: left;
	}
	.lp-art {
		position: relative;
		display: block;
	}
	.lp-art :global(.lp-slv) {
		position: relative;
		z-index: 1;
		transition: transform 0.45s var(--ease);
	}
	.lp-art :global(.lp-rec) {
		position: absolute;
		top: 3%;
		left: 4%;
		width: 94%;
		transition: transform 0.6s var(--ease);
	}
	.lp-hit:hover :global(.lp-rec),
	.lp-hit:focus-visible :global(.lp-rec) {
		transform: translateX(22%) rotate(120deg);
	}
	.lp-hit:hover :global(.lp-slv) {
		transform: translateY(-4px);
	}
	.lp-hit:active :global(.lp-slv) {
		transform: scale(0.97);
	}
	.lp-rank {
		position: absolute;
		z-index: 2;
		left: -6px;
		bottom: -16px;
		font-family: 'Fraunces', serif;
		font-style: italic;
		font-size: 64px;
		line-height: 1;
		color: var(--paper);
		text-shadow: 0 4px 20px rgb(0 0 0 / 0.7);
		pointer-events: none;
	}
	.lp-t {
		margin-top: 24px;
		font-family: 'Fraunces', serif;
		font-size: 18px;
		font-weight: 600;
		line-height: 1.15;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.lp-a {
		margin: 2px 0 8px;
		font-size: 13px;
		color: #b8ad9e;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	/* artists + years */
	.split {
		display: grid;
		gap: clamp(48px, 6vw, 80px);
	}
	@media (min-width: 960px) {
		.split {
			grid-template-columns: 1.3fr 1fr;
		}
	}
	.board {
		display: grid;
		gap: 2px;
	}
	.board button {
		display: grid;
		grid-template-columns: 26px 54px minmax(0, 1fr) minmax(40px, 30%) 28px;
		align-items: center;
		gap: 12px;
		width: 100%;
		padding: 10px 10px;
		border-radius: 12px;
		text-align: left;
		transition: background 0.2s;
	}
	.board button:hover {
		background: rgb(255 255 255 / 0.04);
	}
	.board button:active {
		transform: scale(0.99);
	}
	.b-rank {
		font-family: 'Space Mono', monospace;
		font-size: 11px;
		color: var(--mute);
	}
	.b-stack {
		position: relative;
		height: 38px;
	}
	.b-stack span {
		position: absolute;
		top: 0;
		width: 38px;
		left: calc(var(--j) * 8px);
		z-index: calc(3 - var(--j));
		transition: transform 0.35s var(--ease);
	}
	.board button:hover .b-stack span {
		transform: translateX(calc(var(--j) * 5px)) rotate(calc(var(--j) * 4deg));
	}
	.b-name {
		font-weight: 600;
		font-size: 15px;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.b-bar {
		height: 4px;
		border-radius: 4px;
		background: rgb(255 255 255 / 0.06);
		overflow: hidden;
	}
	.b-bar i {
		display: block;
		height: 100%;
		border-radius: inherit;
		background: linear-gradient(90deg, var(--brass), var(--accent));
		transform-origin: left;
		transition: filter 0.2s;
	}
	.board button:hover .b-bar i {
		filter: brightness(1.2);
	}
	.b-n {
		text-align: right;
		font-family: 'Fraunces', serif;
		font-size: 17px;
		font-variant-numeric: tabular-nums;
	}
	@media (max-width: 520px) {
		.board button {
			grid-template-columns: 22px 46px minmax(0, 1fr) 26px;
		}
		.b-bar {
			display: none;
		}
	}
	.years {
		display: flex;
		align-items: stretch;
		gap: clamp(4px, 1vw, 10px);
		height: 260px;
	}
	.years button {
		flex: 1;
		min-width: 0;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 8px;
		padding: 6px 0;
		border-radius: 10px;
		transition: background 0.2s;
	}
	.years button:hover {
		background: rgb(255 255 255 / 0.04);
	}
	.y-n {
		font-size: 11px;
		color: var(--mute);
		font-variant-numeric: tabular-nums;
	}
	.y-track {
		flex: 1;
		width: min(100%, 26px);
		display: flex;
		align-items: flex-end;
		border-radius: 6px;
		background: rgb(255 255 255 / 0.04);
		overflow: hidden;
	}
	.y-fill {
		width: 100%;
		border-radius: 6px;
		background: rgb(239 231 218 / 0.35);
		transition:
			background 0.25s,
			height 0.6s var(--ease);
	}
	.years button:hover .y-fill {
		background: rgb(239 231 218 / 0.6);
	}
	.years button.on .y-fill {
		background: var(--accent);
	}
	.years button.on .y-n,
	.years button.on .y-y {
		color: var(--accent);
	}
	.y-y {
		font-family: 'Space Mono', monospace;
		font-size: 11px;
		color: #b8ad9e;
	}

	/* lyrics */
	.lyrics {
		display: grid;
		gap: 16px;
		grid-template-columns: repeat(auto-fill, minmax(min(100%, 320px), 1fr));
	}
	.ly {
		position: relative;
		display: flex;
		flex-direction: column;
		gap: 18px;
		padding: 24px;
		border-radius: 18px;
		background:
			radial-gradient(420px circle at var(--mx, -999px) var(--my, -999px), rgb(255 106 61 / 0.08), transparent 45%),
			rgb(255 255 255 / 0.03);
		border: 1px solid var(--line);
		transition: border-color 0.3s, transform 0.3s var(--ease);
	}
	.ly:hover {
		border-color: rgb(255 255 255 / 0.14);
		transform: translateY(-3px);
	}
	.ly :global(.ly-q) {
		color: var(--accent);
	}
	blockquote {
		flex: 1;
		font-family: 'Fraunces', serif;
		font-style: italic;
		font-size: 18px;
		line-height: 1.5;
		white-space: pre-line;
		color: #ece3d4;
		overflow-wrap: anywhere;
		display: -webkit-box;
		-webkit-line-clamp: 7;
		line-clamp: 7;
		-webkit-box-orient: vertical;
		overflow: hidden;
	}
	figcaption {
		display: grid;
		gap: 8px;
		padding-top: 14px;
		border-top: 1px solid var(--line);
		font-size: 13px;
	}
	figcaption a {
		display: flex;
		align-items: center;
		gap: 10px;
		min-width: 0;
		border-radius: 8px;
	}
	figcaption a:hover .font-semibold {
		text-decoration: underline;
		text-underline-offset: 3px;
	}
	figcaption .meta a {
		font-family: 'Space Mono', monospace;
		font-size: 10.5px;
	}
	figcaption .meta a:hover {
		color: var(--accent);
	}

	/* crates */
	.controls {
		display: grid;
		gap: 14px;
		margin-bottom: 18px;
	}
	@media (min-width: 1024px) {
		.controls {
			grid-template-columns: minmax(260px, 1fr) auto;
		}
		.selects {
			grid-column: 1 / -1;
		}
	}
	.search {
		display: flex;
		align-items: center;
		gap: 10px;
		padding: 0 14px;
		height: 46px;
		border-radius: 999px;
		background: rgb(255 255 255 / 0.04);
		border: 1px solid var(--line);
		color: var(--mute);
		transition: border-color 0.2s, background 0.2s;
	}
	.search:focus-within {
		border-color: rgb(255 106 61 / 0.6);
		background: rgb(255 255 255 / 0.06);
	}
	.search input {
		flex: 1;
		min-width: 0;
		background: transparent;
		border: 0;
		outline: none;
		color: var(--paper);
		font-size: 15px;
	}
	.search input::placeholder {
		color: #6f665c;
	}
	.search input:focus-visible {
		outline: none;
	}
	.search button {
		display: grid;
		place-items: center;
		width: 26px;
		height: 26px;
		border-radius: 50%;
	}
	.search button:hover {
		background: rgb(255 255 255 / 0.08);
		color: var(--paper);
	}
	.tabs {
		position: relative;
		display: flex;
		gap: 2px;
		padding: 4px;
		border-radius: 999px;
		background: rgb(255 255 255 / 0.04);
		border: 1px solid var(--line);
		overflow-x: auto;
		max-width: 100%;
	}
	.ind {
		position: absolute;
		top: 4px;
		bottom: 4px;
		left: 0;
		border-radius: 999px;
		background: var(--paper);
		transition:
			transform 0.4s var(--ease),
			width 0.4s var(--ease);
	}
	.tabs button {
		position: relative;
		z-index: 1;
		flex-shrink: 0;
		padding: 8px 14px;
		border-radius: 999px;
		font-size: 13px;
		font-weight: 500;
		color: #b8ad9e;
		white-space: nowrap;
		transition: color 0.25s;
	}
	.tabs button:hover {
		color: var(--paper);
	}
	.tabs button.on {
		color: #14110f;
	}
	.tabs small {
		font-size: 10.5px;
		opacity: 0.6;
		margin-left: 2px;
	}
	.selects {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
	}
	select {
		appearance: none;
		max-width: 100%;
		height: 38px;
		padding: 0 34px 0 14px;
		border-radius: 999px;
		background:
			url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='10' height='6'%3E%3Cpath d='M1 1l4 4 4-4' stroke='%238b8075' fill='none' stroke-width='1.5'/%3E%3C/svg%3E") no-repeat right 14px center,
			rgb(255 255 255 / 0.04);
		border: 1px solid var(--line);
		color: var(--paper);
		font-size: 13px;
		cursor: pointer;
		transition: border-color 0.2s;
	}
	select:hover {
		border-color: rgb(255 255 255 / 0.2);
	}
	select option {
		background: #1a1614;
	}
	.count {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 8px 16px;
		margin-bottom: 22px;
		font-size: 13px;
		color: var(--mute);
	}
	.count button {
		color: var(--paper);
		text-decoration: underline;
		text-underline-offset: 3px;
		text-decoration-color: rgb(255 255 255 / 0.25);
	}
	.count button:hover {
		text-decoration-color: var(--accent);
	}
	.count .shuf {
		margin-left: auto;
		display: inline-flex;
		align-items: center;
		gap: 6px;
		text-decoration: none;
	}
	.count .shuf:hover {
		color: var(--accent);
	}
	.count .shuf:disabled {
		opacity: 0.4;
	}
	.grid {
		display: grid;
		gap: clamp(20px, 2.4vw, 30px) clamp(14px, 2vw, 24px);
		grid-template-columns: repeat(auto-fill, minmax(min(46%, 168px), 1fr));
	}
	.tile {
		position: relative;
		min-width: 0;
		padding: 10px 10px 12px;
		margin: -10px;
		border-radius: 14px;
		background: radial-gradient(260px circle at var(--mx, -999px) var(--my, -999px), rgb(255 255 255 / 0.05), transparent 60%);
	}
	.tile-hit {
		display: block;
		width: 100%;
		text-align: left;
	}
	.tile-art {
		position: relative;
		display: block;
		margin-bottom: 12px;
	}
	.tile-art :global(.tile-slv) {
		position: relative;
		z-index: 1;
		transition:
			transform 0.4s var(--ease),
			box-shadow 0.4s;
	}
	.tile-play {
		position: absolute;
		z-index: 2;
		right: 8px;
		bottom: 8px;
		display: grid;
		place-items: center;
		width: 28px;
		height: 28px;
		padding-left: 2px;
		border-radius: 999px;
		background: var(--accent, #ff6a3d);
		color: #1a1412;
		box-shadow: 0 6px 16px -6px rgb(0 0 0 / 0.8);
	}
	.tile-art :global(.tile-rec) {
		position: absolute;
		inset: 4%;
		width: 92%;
		transition: transform 0.55s var(--ease);
	}
	.tile-hit:hover :global(.tile-slv),
	.tile-hit:focus-visible :global(.tile-slv) {
		transform: translateY(-6px);
		box-shadow: 0 22px 40px -16px rgb(0 0 0 / 0.9);
	}
	.tile-hit:hover :global(.tile-rec),
	.tile-hit:focus-visible :global(.tile-rec) {
		transform: translateY(-24%) rotate(90deg);
	}
	.tile-hit:active :global(.tile-slv) {
		transform: translateY(-2px) scale(0.97);
	}
	.tile-t {
		display: block;
		font-weight: 600;
		font-size: 14.5px;
		line-height: 1.25;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.tile-a {
		display: block;
		margin: 2px 0 6px;
		font-size: 13px;
		color: #b8ad9e;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.empty {
		display: grid;
		justify-items: center;
		gap: 14px;
		padding: 80px 0;
		color: var(--mute);
		text-align: center;
	}

	/* liner notes */
	.notes {
		display: grid;
		gap: 16px;
		grid-template-columns: repeat(auto-fill, minmax(min(100%, 420px), 1fr));
	}
	.note {
		padding: 22px;
		border-radius: 16px;
		border: 1px solid var(--line);
		background: rgb(255 255 255 / 0.02);
		min-width: 0;
		transition: border-color 0.3s;
	}
	.note:hover {
		border-color: rgb(255 255 255 / 0.14);
	}
	.note .k {
		color: var(--accent);
		font-family: 'Space Mono', monospace;
		font-size: 10.5px;
		text-transform: uppercase;
		letter-spacing: 0.08em;
	}
	.note-body {
		margin: 12px 0 6px;
		font-size: 14.5px;
		line-height: 1.65;
		color: #ddd3c3;
		display: -webkit-box;
		-webkit-line-clamp: 9;
		line-clamp: 9;
		-webkit-box-orient: vertical;
		overflow: hidden;
	}

	.credits {
		display: flex;
		gap: 14px;
		align-items: flex-start;
		padding: 40px 0 70px;
		border-top: 1px solid var(--line);
		color: var(--mute);
		font-size: 13px;
		line-height: 1.6;
	}
	.credits :global(svg) {
		flex-shrink: 0;
		margin-top: 2px;
		color: var(--accent);
	}
	.credits a {
		color: var(--paper);
		text-decoration: underline;
		text-underline-offset: 3px;
		text-decoration-color: rgb(255 255 255 / 0.25);
	}

	@media (prefers-reduced-motion: reduce) {
		:global([data-reveal]) {
			opacity: 1;
			transform: none;
			transition: none;
		}
		.dot {
			animation: none;
		}
		.ind,
		.lp-art :global(.lp-rec),
		.tile-art :global(.tile-rec),
		.platter :global(.hero-rec),
		.arm {
			transition: none;
		}
	}
</style>
