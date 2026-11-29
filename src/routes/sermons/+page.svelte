<script lang="ts">
	// /sermons: every sermon, testimony and teaching shared on the channel, newest first, grouped by year.
	import { onMount } from 'svelte';
	import { ArrowLeft, ArrowUpRight, Search, X, Send, Sun, Moon } from 'lucide-svelte';
	import { toggleMode } from 'mode-watcher';
	import Thumb from '../../components/channel_components/sermons/thumb.svelte';
	import Cross from '../../components/channel_components/sermons/cross.svelte';
	import { reveal } from '../../components/channel_components/motion';
	import {
		KIND_LABEL,
		fmtLen,
		noteText,
		sermonHref,
		type Kind,
		type Sermon
	} from '../../components/channel_components/sermons/util';
	import { fmtDate } from '$lib/channel';

	let { data } = $props();
	const all = $derived(data.sermons as Sermon[]);

	// ---------- numbers ----------
	const hours = $derived(Math.round(all.reduce((a, s) => a + (s.len ?? 0), 0) / 3600));
	const voices = $derived.by(() => {
		const m = new Map<string, number>();
		for (const s of all) if (s.speaker) m.set(s.speaker, (m.get(s.speaker) ?? 0) + 1);
		return [...m].map(([name, n]) => ({ name, n })).sort((a, b) => b.n - a.n || a.name.localeCompare(b.name));
	});
	const since = $derived(Math.min(...all.map((s) => +s.post.date.slice(0, 4))));

	// ---------- featured: the newest message with a picture and a few words about it ----------
	const featured = $derived(all.find((s) => s.yt && s.kind !== 'trailer' && noteText(s.post).length > 30) ?? all[0]);
	const featuredNote = $derived.by(() => {
		const t = noteText(featured.post, [featured.title]);
		return t.length > 280 ? t.slice(0, 280).replace(/\s+\S*$/, '') + '…' : t;
	});

	// ---------- filters ----------
	const KINDS: { v: 'all' | Kind; label: string }[] = [
		{ v: 'all', label: 'All' },
		{ v: 'sermon', label: 'Sermons' },
		{ v: 'testimony', label: 'Testimonies' },
		{ v: 'teaching', label: 'Teachings' }
	];
	let kind = $state<'all' | Kind>('all');
	let lang = $state<'all' | 'en' | 'am'>('all');
	let speaker = $state<string | null>(null);
	let query = $state('');

	const kindCount = (k: 'all' | Kind) => all.filter((s) => k === 'all' || s.kind === k).length;
	const list = $derived.by(() => {
		const q = query.trim().toLowerCase();
		return all.filter(
			(s) =>
				(kind === 'all' || s.kind === kind || (kind === 'teaching' && s.kind === 'trailer')) &&
				(lang === 'all' || s.lang === lang) &&
				(!speaker || s.speaker === speaker) &&
				(!q ||
					s.title.toLowerCase().includes(q) ||
					(s.speaker ?? '').toLowerCase().includes(q) ||
					(s.yt_title ?? '').toLowerCase().includes(q) ||
					(s.channel ?? '').toLowerCase().includes(q))
		);
	});
	const years = $derived.by(() => {
		const out: { year: string; items: Sermon[] }[] = [];
		for (const s of list) {
			const y = s.post.date.slice(0, 4);
			if (out.at(-1)?.year !== y) out.push({ year: y, items: [] });
			out.at(-1)!.items.push(s);
		}
		return out;
	});
	const filtering = $derived(kind !== 'all' || lang !== 'all' || !!speaker || !!query);
	function reset() {
		kind = 'all';
		lang = 'all';
		speaker = null;
		query = '';
	}
	function bySpeaker(name: string) {
		reset();
		speaker = name;
		document.getElementById('messages')?.scrollIntoView({ behavior: 'smooth' });
	}

	onMount(() => {
		const p = new URLSearchParams(location.search);
		if (p.get('speaker')) speaker = p.get('speaker');
	});
</script>

<svelte:head>
	<title>Sermons — Dagmawi Babi</title>
	<meta
		name="description"
		content="Sermons, testimonies and teachings Dagmawi Babi has listened to and shared on his Telegram channel, in English and Amharic, each playable on the page."
	/>
</svelte:head>

<nav class="wrap nav">
	<a href="/" class="back"><ArrowLeft size={15} /> Dagmawi Babi</a>
	<div class="nav-end">
		<a class="pill" href="https://t.me/Dagmawi_Babi" target="_blank" rel="noopener noreferrer"><Send size={12} /> <span>Channel</span></a>
		<button class="theme" onclick={toggleMode} aria-label="Toggle dark mode">
			<span class="sun"><Sun size={14} /></span>
			<span class="moon"><Moon size={14} /></span>
		</button>
	</div>
</nav>

<header class="wrap hero">
	<div use:reveal><Cross size={26} class="cross" /></div>
	<p class="kicker" use:reveal={60}>Sermons · Testimonies · Teachings</p>
	<h1 use:reveal={120}>Sermons</h1>
	<p class="lede" use:reveal={180}>
		Messages I've listened to, learnt from and wanted others to hear, gathered from my channel. Press play on
		any of them, right here.
	</p>
	<figure class="verse" use:reveal={240}>
		<blockquote>So then faith cometh by hearing, and hearing by the word of God.</blockquote>
		<figcaption>Romans 10:17</figcaption>
	</figure>
	<p class="tally" use:reveal={300}>
		<span>{all.length} messages</span><i></i><span>{hours} hours of listening</span><i></i><span>{voices.length} voices</span><i></i><span>since {since}</span>
	</p>
</header>

<!-- featured -->
<section class="wrap featured" aria-label="Most recent">
	<a class="feat" href={sermonHref(featured.key)} use:reveal>
		<div class="feat-media"><Thumb s={featured} eager size="max" /></div>
		<div class="feat-copy">
			<p class="meta">Most recent · {KIND_LABEL[featured.kind]}{fmtLen(featured.len) ? ` · ${fmtLen(featured.len)}` : ''}</p>
			<h2 class:am={featured.lang === 'am'}>{featured.title}</h2>
			{#if featured.speaker}<p class="by">{featured.speaker}</p>{/if}
			{#if featuredNote}<p class="note">“{featuredNote}”</p>{/if}
			<span class="go">Listen <ArrowUpRight size={14} /></span>
		</div>
	</a>
</section>

<!-- list -->
<section id="messages" class="wrap list">
	<div class="bar">
		<div class="tabs" role="tablist" aria-label="Kind">
			{#each KINDS as k (k.v)}
				<button role="tab" aria-selected={kind === k.v} class:on={kind === k.v} onclick={() => (kind = k.v)}>
					{k.label}<sup>{kindCount(k.v) + (k.v === 'teaching' ? kindCount('trailer') : 0)}</sup>
				</button>
			{/each}
		</div>
		<div class="bar-end">
			<div class="langs" role="group" aria-label="Language">
				<button class:on={lang === 'all'} onclick={() => (lang = 'all')}>Any</button>
				<button class:on={lang === 'en'} onclick={() => (lang = 'en')}>English</button>
				<button class:on={lang === 'am'} onclick={() => (lang = 'am')} lang="am">አማርኛ</button>
			</div>
			<label class="search">
				<Search size={14} />
				<input bind:value={query} placeholder="Search" aria-label="Search sermons" />
				{#if query}<button onclick={() => (query = '')} aria-label="Clear search"><X size={13} /></button>{/if}
			</label>
		</div>
	</div>

	{#if filtering}
		<p class="state" aria-live="polite">
			{list.length} {list.length === 1 ? 'message' : 'messages'}
			{#if speaker}<span class="chip">by {speaker} <button onclick={() => (speaker = null)} aria-label="Remove speaker filter"><X size={11} /></button></span>{/if}
			<button class="clear" onclick={reset}>Clear</button>
		</p>
	{/if}

	{#each years as y (y.year)}
		<div class="year">
			<h3 class="yr"><span>{y.year}</span></h3>
			<div class="grid">
				{#each y.items as s, i (s.key)}
					<a class="card" href={sermonHref(s.key)} use:reveal={(i % 3) * 70}>
						<Thumb {s} />
						<p class="meta">
							{KIND_LABEL[s.kind]}{fmtLen(s.len) ? ` · ${fmtLen(s.len)}` : ''}{s.lang === 'am' ? ' · Amharic' : ''}
						</p>
						<h4 class:am={s.lang === 'am'} class:untitled={s.untitled}>{s.title}</h4>
						<p class="by">{s.speaker ?? (s.untitled ? `Shared ${fmtDate(s.post.date)}` : s.channel ?? '')}</p>
					</a>
				{/each}
			</div>
		</div>
	{:else}
		<div class="empty">
			<Cross size={22} />
			<p>Nothing here yet.</p>
			<button class="clear" onclick={reset}>Show everything</button>
		</div>
	{/each}
</section>

<!-- voices -->
<section class="wrap voices" aria-labelledby="voices-h">
	<div class="v-head" use:reveal>
		<Cross size={18} />
		<h2 id="voices-h">Voices</h2>
		<p>The preachers, teachers and witnesses on this page.</p>
	</div>
	<ul class="index">
		{#each voices as v (v.name)}
			<li>
				<button onclick={() => bySpeaker(v.name)}>
					<span class="nm">{v.name}</span>
					<span class="dots" aria-hidden="true"></span>
					<span class="n">{v.n}</span>
				</button>
			</li>
		{/each}
	</ul>
</section>

<footer class="wrap colophon">
	<Cross size={20} />
	<p class="sdg">Soli Deo Gloria</p>
	<p class="src">
		Shared on <a href="https://t.me/Dagmawi_Babi" target="_blank" rel="noopener noreferrer">@Dagmawi_Babi</a>. Videos play from
		YouTube and Telegram; every message belongs to its speaker.
	</p>
</footer>

<style>
	.wrap {
		width: min(1180px, 90vw);
		margin-inline: auto;
	}
	.am {
		font-family: 'Noto Serif Ethiopic', var(--display);
		font-weight: 400;
		letter-spacing: 0;
	}

	/* nav */
	.nav {
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding: 22px 0;
		font: 400 12.5px/1 var(--sans);
		letter-spacing: 0.02em;
	}
	.back {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		color: var(--mute);
		transition:
			color 0.2s,
			gap 0.25s;
	}
	.back:hover {
		color: var(--ink);
		gap: 10px;
	}
	.nav-end {
		display: flex;
		align-items: center;
		gap: 8px;
	}
	.pill {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		height: 30px;
		padding: 0 12px;
		border: 1px solid var(--line);
		border-radius: 999px;
		color: var(--ink-2);
		transition:
			border-color 0.2s,
			color 0.2s;
	}
	.pill:hover {
		border-color: var(--ink);
		color: var(--ink);
	}
	.theme {
		display: grid;
		place-items: center;
		width: 30px;
		height: 30px;
		border: 1px solid var(--line);
		border-radius: 999px;
		overflow: hidden;
		transition: border-color 0.2s;
	}
	.theme:hover {
		border-color: var(--ink);
	}
	.theme span {
		grid-area: 1 / 1;
		display: grid;
		transition:
			transform 0.5s var(--ease),
			opacity 0.3s;
	}
	.theme .moon {
		transform: translateY(120%);
		opacity: 0;
	}
	:global(.dark) .theme .sun {
		transform: translateY(-120%);
		opacity: 0;
	}
	:global(.dark) .theme .moon {
		transform: none;
		opacity: 1;
	}

	/* hero */
	.hero {
		display: flex;
		flex-direction: column;
		align-items: center;
		text-align: center;
		padding: clamp(40px, 9vw, 110px) 0 clamp(48px, 7vw, 80px);
	}
	.hero :global(.cross) {
		color: var(--ink);
	}
	.kicker {
		margin-top: 26px;
		font: 500 10.5px/1 var(--sans);
		letter-spacing: 0.32em;
		text-transform: uppercase;
		color: var(--mute);
	}
	h1 {
		margin-top: 18px;
		font-family: var(--display);
		font-weight: 300;
		font-size: clamp(64px, 13vw, 168px);
		line-height: 0.9;
		letter-spacing: -0.03em;
	}
	.lede {
		margin-top: 26px;
		max-width: 46ch;
		font-size: clamp(17px, 1.7vw, 20px);
		line-height: 1.6;
		color: var(--ink-2);
	}
	.verse {
		margin-top: 38px;
		padding-top: 30px;
		border-top: 1px solid var(--line);
		width: min(520px, 100%);
	}
	.verse blockquote {
		font-family: var(--display);
		font-style: italic;
		font-size: clamp(20px, 2.3vw, 26px);
		line-height: 1.4;
		color: var(--ink);
	}
	.verse figcaption {
		margin-top: 12px;
		font: 500 10px/1 var(--sans);
		letter-spacing: 0.28em;
		text-transform: uppercase;
		color: var(--mute);
	}
	.tally {
		margin-top: 40px;
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		align-items: center;
		gap: 10px 16px;
		font: 400 12px/1 var(--sans);
		letter-spacing: 0.04em;
		color: var(--mute);
		font-variant-numeric: tabular-nums;
	}
	.tally i {
		width: 3px;
		height: 3px;
		border-radius: 50%;
		background: var(--faint);
	}

	/* featured */
	.featured {
		padding-bottom: clamp(56px, 8vw, 100px);
	}
	.feat {
		display: grid;
		gap: clamp(22px, 4vw, 56px);
		align-items: center;
		padding-top: clamp(28px, 4vw, 44px);
		border-top: 1px solid var(--ink);
	}
	@media (min-width: 860px) {
		.feat {
			grid-template-columns: 1.35fr 1fr;
		}
	}
	.feat-media {
		box-shadow: 0 40px 70px -50px var(--shadow);
	}
	.feat h2 {
		margin-top: 14px;
		font-family: var(--display);
		font-weight: 400;
		font-size: clamp(34px, 4.4vw, 56px);
		line-height: 1.02;
		letter-spacing: -0.015em;
	}
	.feat h2.am {
		font-size: clamp(28px, 3.4vw, 42px);
		line-height: 1.25;
	}
	.feat .by {
		margin-top: 10px;
		font-style: italic;
		font-size: 19px;
		color: var(--mute);
	}
	.feat .note {
		margin-top: 20px;
		font-size: 17px;
		line-height: 1.6;
		color: var(--ink-2);
		max-width: 46ch;
	}
	.go {
		margin-top: 24px;
		display: inline-flex;
		align-items: center;
		gap: 6px;
		padding-bottom: 3px;
		border-bottom: 1px solid var(--ink);
		font: 500 11px/1 var(--sans);
		letter-spacing: 0.22em;
		text-transform: uppercase;
		transition: gap 0.25s;
	}
	.feat:hover .go {
		gap: 10px;
	}
	.meta {
		font: 500 10px/1.4 var(--sans);
		letter-spacing: 0.18em;
		text-transform: uppercase;
		color: var(--mute);
	}

	/* list */
	.list {
		scroll-margin-top: 12px;
	}
	.bar {
		position: sticky;
		top: 0;
		z-index: 5;
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 12px 24px;
		padding: 14px 0;
		background: color-mix(in oklab, var(--bg) 88%, transparent);
		backdrop-filter: blur(10px);
		border-block: 1px solid var(--line);
	}
	.tabs {
		display: flex;
		flex-wrap: wrap;
		gap: 4px 22px;
	}
	.tabs button {
		position: relative;
		padding: 4px 0;
		font-family: var(--display);
		font-size: 21px;
		color: var(--mute);
		transition: color 0.2s;
	}
	.tabs button::after {
		content: '';
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 1px;
		background: var(--ink);
		transform: scaleX(0);
		transition: transform 0.4s var(--ease);
	}
	.tabs button:hover,
	.tabs button.on {
		color: var(--ink);
	}
	.tabs button.on::after {
		transform: scaleX(1);
	}
	.tabs sup {
		margin-left: 3px;
		font: 400 10px/1 var(--sans);
		color: var(--faint);
	}
	.bar-end {
		display: flex;
		align-items: center;
		gap: 18px;
	}
	.langs {
		display: flex;
		border: 1px solid var(--line);
		border-radius: 999px;
		padding: 2px;
	}
	.langs button {
		padding: 5px 11px;
		border-radius: 999px;
		font: 400 12px/1 var(--sans);
		color: var(--mute);
		transition:
			background 0.25s,
			color 0.25s;
	}
	.langs button[lang='am'] {
		font-family: 'Noto Serif Ethiopic', var(--sans);
	}
	.langs button:hover {
		color: var(--ink);
	}
	.langs button.on {
		background: var(--ink);
		color: var(--bg);
	}
	.search {
		display: flex;
		align-items: center;
		gap: 8px;
		width: 170px;
		padding: 6px 0;
		border-bottom: 1px solid var(--line-strong);
		color: var(--mute);
		transition: border-color 0.2s;
	}
	.search:focus-within {
		border-color: var(--ink);
	}
	.search input {
		flex: 1;
		min-width: 0;
		border: 0;
		outline: none;
		background: transparent;
		font: 400 13px/1 var(--sans);
		color: var(--ink);
	}
	.search input::placeholder {
		color: var(--faint);
	}
	.search input:focus-visible {
		outline: none;
	}
	@media (max-width: 720px) {
		.bar-end {
			width: 100%;
			justify-content: space-between;
		}
		.search {
			width: 140px;
		}
	}
	.state {
		margin-top: 18px;
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 10px;
		font: 400 12.5px/1 var(--sans);
		color: var(--mute);
	}
	.chip {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		padding: 5px 6px 5px 11px;
		border-radius: 999px;
		background: var(--ink);
		color: var(--bg);
	}
	.clear {
		font: 400 12.5px/1 var(--sans);
		color: var(--ink);
		text-decoration: underline;
		text-underline-offset: 3px;
		text-decoration-color: var(--line-strong);
	}
	.year {
		display: grid;
		gap: 12px 40px;
		padding-top: clamp(40px, 6vw, 64px);
	}
	@media (min-width: 980px) {
		.year {
			grid-template-columns: 120px 1fr;
		}
	}
	.yr {
		font-family: var(--display);
		font-weight: 300;
		font-size: clamp(36px, 4vw, 48px);
		line-height: 1;
		color: var(--faint);
		font-variant-numeric: oldstyle-nums;
	}
	@media (min-width: 980px) {
		.yr span {
			position: sticky;
			top: 90px;
		}
		.yr {
			align-self: stretch;
		}
	}
	.grid {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(250px, 1fr));
		gap: 40px 28px;
	}
	.card {
		display: flex;
		flex-direction: column;
		min-width: 0;
	}
	.card .meta {
		margin-top: 16px;
	}
	.card h4 {
		margin-top: 8px;
		font-family: var(--display);
		font-weight: 500;
		font-size: 24px;
		line-height: 1.1;
		letter-spacing: -0.005em;
		transition: opacity 0.2s;
	}
	.card h4.am {
		font-size: 19px;
		line-height: 1.4;
		font-weight: 500;
	}
	.card h4.untitled {
		font-style: italic;
		font-weight: 400;
	}
	.card .by {
		margin-top: 4px;
		font-style: italic;
		font-size: 15.5px;
		color: var(--mute);
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.card:hover h4 {
		opacity: 0.7;
	}
	.empty {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 14px;
		padding: 90px 0;
		color: var(--mute);
		font-style: italic;
		font-size: 19px;
	}

	/* voices */
	.voices {
		margin-top: clamp(80px, 11vw, 140px);
		padding-top: clamp(48px, 6vw, 72px);
		border-top: 1px solid var(--line);
	}
	.v-head {
		display: flex;
		flex-direction: column;
		align-items: center;
		text-align: center;
		gap: 14px;
	}
	.v-head h2 {
		font-family: var(--display);
		font-weight: 300;
		font-size: clamp(44px, 6vw, 72px);
		line-height: 1;
	}
	.v-head p {
		font-style: italic;
		color: var(--mute);
		font-size: 17px;
	}
	.index {
		margin-top: 44px;
		columns: 3 260px;
		column-gap: 48px;
	}
	.index li {
		break-inside: avoid;
	}
	.index button {
		display: flex;
		align-items: baseline;
		gap: 8px;
		width: 100%;
		padding: 9px 0;
		text-align: left;
		font-size: 18px;
		transition: color 0.2s;
	}
	.nm {
		font-family: var(--serif);
	}
	.dots {
		flex: 1;
		border-bottom: 1px dotted var(--line-strong);
		transform: translateY(-4px);
	}
	.n {
		font: 400 12px/1 var(--sans);
		color: var(--mute);
		font-variant-numeric: tabular-nums;
	}
	.index button:hover .nm {
		font-style: italic;
	}

	/* footer */
	.colophon {
		margin-top: clamp(80px, 11vw, 130px);
		padding: 48px 0 70px;
		border-top: 1px solid var(--line);
		display: flex;
		flex-direction: column;
		align-items: center;
		text-align: center;
		gap: 14px;
		color: var(--mute);
	}
	.sdg {
		font-family: var(--display);
		font-style: italic;
		font-size: 24px;
		color: var(--ink);
	}
	.src {
		max-width: 52ch;
		font-size: 14.5px;
		line-height: 1.6;
	}
	.src a {
		color: var(--ink);
		text-decoration: underline;
		text-underline-offset: 3px;
		text-decoration-color: var(--line-strong);
	}
</style>
