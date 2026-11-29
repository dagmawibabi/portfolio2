<script lang="ts">
	// One song, on its own page: the record, the player, every post about it, and where to go next.
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { ArrowLeft, ArrowRight, ArrowUpRight, Heart, Shuffle, Music2, Disc3, MessageCircle } from 'lucide-svelte';
	import RichText from '../../../components/channel_components/rich_text.svelte';
	import Sleeve from '../../../components/channel_components/songs/sleeve.svelte';
	import Record from '../../../components/channel_components/songs/record.svelte';
	import YtPlayer from '../../../components/channel_components/songs/yt_player.svelte';
	import {
		listenLinks,
		loved,
		fmtDur,
		KIND_LABEL,
		postText,
		playables,
		ink,
		artistKey,
		lastDate
	} from '../../../components/channel_components/songs/util';
	import { fmtDate, postUrl, relative, CHANNEL } from '$lib/channel';
	import type { Song } from '../+page.server';

	let { data } = $props();

	const song = $derived(data.song);
	const c = $derived(ink(song.key));
	const posts = $derived([...song.posts].reverse());
	const hearts = $derived(loved(song));
	const dur = $derived(fmtDur(song.dur));
	const videos = $derived(playables(song));
	const kinds = $derived([
		...song.kinds.filter((k) => k !== 'spiritual').map((k) => KIND_LABEL[k]),
		...(song.kinds.includes('spiritual') ? ['Worship'] : [])
	]);
	const span = $derived.by(() => {
		const a = new Date(song.posts[0].date);
		const b = new Date(lastDate(song));
		const days = Math.round((+b - +a) / 864e5);
		return days < 1 ? null : days < 60 ? `${days} days` : days < 730 ? `${Math.round(days / 30)} months` : `${Math.round(days / 365)} years`;
	});
	const description = $derived(
		(postText(posts.find((p) => postText(p).trim()) ?? posts[0]).trim().replace(/\s+/g, ' ').slice(0, 155)) ||
			`${song.title}${song.artist ? ` by ${song.artist}` : ''}, shared on t.me/${CHANNEL}.`
	);

	const mediaWord = (m: string | null) =>
		m === 'audio_file'
			? 'Posted the track'
			: m === 'voice_message'
				? 'Posted a clip of it'
				: m?.includes('video')
					? 'Posted the video'
					: m === 'photo'
						? 'Posted the cover'
						: 'Shared it';

	function shuffle() {
		let k = data.keys[Math.floor(Math.random() * data.keys.length)];
		if (k === song.key) k = data.next.key;
		goto(`/music/${encodeURIComponent(k)}`);
	}
	function onKey(e: KeyboardEvent) {
		const t = e.target as Element | null;
		if (t?.closest?.('input, textarea, select, iframe') || e.metaKey || e.ctrlKey || e.altKey) return;
		if (e.key === 'ArrowLeft') goto(`/music/${encodeURIComponent(data.prev.key)}`);
		else if (e.key === 'ArrowRight') goto(`/music/${encodeURIComponent(data.next.key)}`);
		else if (e.key.toLowerCase() === 's') shuffle();
	}
	const href = (s: Song) => `/music/${encodeURIComponent(s.key)}`;

	onMount(() => {
		const prev = document.body.style.background;
		document.body.style.background = '#0e0c0b';
		return () => (document.body.style.background = prev);
	});
</script>

<svelte:window onkeydown={onKey} />

<svelte:head>
	<title>{song.title}{song.artist ? ` — ${song.artist}` : ''} · Music · Dagmawi Babi</title>
	<meta name="description" content={description} />
	<meta property="og:title" content="{song.title}{song.artist ? ` — ${song.artist}` : ''}" />
	<meta property="og:description" content={description} />
	{#if song.art}<meta property="og:image" content={song.art} />{/if}
	<meta name="theme-color" content="#0e0c0b" />
	<link rel="preconnect" href="https://fonts.googleapis.com" />
	<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin="anonymous" />
	<link
		rel="stylesheet"
		href="https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght@0,9..144,400..700;1,9..144,400..600&family=Manrope:wght@400;500;600;700&family=Space+Mono:wght@400;700&display=swap"
	/>
</svelte:head>

<div class="room" style="--ink-bg:{c.bg};--ink-fg:{c.fg}">
	<div class="grain" aria-hidden="true"></div>
	<!-- the cover, blown up and blurred into the room's light -->
	<div class="aura" aria-hidden="true">
		{#if song.art}<img src={song.art} alt="" referrerpolicy="no-referrer" />{:else}<span></span>{/if}
	</div>

	<nav class="nav wrap">
		<a href="/music" class="back"><ArrowLeft size={16} /> The jukebox</a>
		<div class="flex items-center gap-1">
			<span class="pos">{data.position} / {data.total}</span>
			<a class="ib" href={href(data.prev)} aria-label="Previous song: {data.prev.title}" title="Previous (←)"><ArrowLeft size={17} /></a>
			<button class="ib" onclick={shuffle} aria-label="Random song" title="Shuffle (S)"><Shuffle size={15} /></button>
			<a class="ib" href={href(data.next)} aria-label="Next song: {data.next.title}" title="Next (→)"><ArrowRight size={17} /></a>
		</div>
	</nav>

	{#key song.key}
		<header class="hero wrap">
			<div class="art">
				<Record {song} class="rec" />
				<Sleeve {song} eager class="slv" />
			</div>

			<div class="copy">
				<p class="eyebrow">
					{#each kinds as k (k)}<span class="kind">{k}</span>{/each}
					{#if dur}<span>{dur}</span>{/if}
					{#if videos.length}<span class="live"><span class="dot"></span> Plays here</span>{/if}
				</p>
				<h1>{song.title}</h1>
				{#if song.artist}
					<a class="artist" href="/music?artist={encodeURIComponent(artistKey(song.artist))}#crates" title="Every song by {song.artist}">
						{song.artist}
					</a>
				{:else}
					<p class="artist dim">Unknown artist</p>
				{/if}
				{#if song.album || song.year}
					<p class="album">{song.album ?? ''}{#if song.album && song.year} · {/if}{song.year ?? ''}</p>
				{/if}

				<dl class="facts">
					<div><dt>First shared</dt><dd>{fmtDate(song.posts[0].date)}</dd></div>
					{#if song.posts.length > 1}<div><dt>Last shared</dt><dd>{fmtDate(lastDate(song))}</dd></div>{/if}
					<div><dt>Posts</dt><dd>{song.posts.length}{#if span}<small> over {span}</small>{/if}</dd></div>
					<div><dt>Reactions</dt><dd class="flex items-center gap-1.5"><Heart size={14} class="fill-current text-[var(--accent)]" />{hearts}</dd></div>
				</dl>

				<div class="listen">
					<span class="lbl"><Music2 size={14} /> Listen on</span>
					{#each listenLinks(song) as l (l.label)}
						<a href={l.href} target="_blank" rel="noopener noreferrer">{l.label} <ArrowUpRight size={13} /></a>
					{/each}
				</div>
			</div>
		</header>

		{#if videos.length}
			<section class="wrap sec stage">
				<div class="sec-head">
					<p class="num">01</p>
					<h2>Press play</h2>
					<p class="sub">
						{videos[0].found ? `The ${song.artist ? '' : 'closest '}version on YouTube.` : `Straight from the ${videos.length > 1 ? 'links' : 'link'} in the post.`}
					</p>
				</div>
				<div class="screen"><YtPlayer items={videos} title={song.title} /></div>
			</section>
		{/if}

		<section class="wrap sec">
			<div class="sec-head">
				<p class="num">{videos.length ? '02' : '01'}</p>
				<h2>On the channel</h2>
				<p class="sub">
					{song.posts.length === 1 ? 'The post' : `All ${song.posts.length} posts`} about it on t.me/{CHANNEL}, newest first.
				</p>
			</div>
			<ol class="timeline">
				{#each posts as p (p.id)}
					<li>
						<span class="node" aria-hidden="true"></span>
						<header>
							<time datetime={p.date}>{fmtDate(p.date)}</time>
							<span class="rel">{relative(p.date)}</span>
							{#if p.reactions}<span class="r"><Heart size={12} class="fill-current" /> {p.reactions}</span>{/if}
						</header>
						{#if postText(p).trim()}
							<RichText segments={p.segments} class="body" />
						{:else}
							<p class="body dim">
								{mediaWord(p.media)}{#if p.media === 'audio_file' && dur} · {dur}{/if}. The file lives on Telegram.
							</p>
						{/if}
						<a class="tg" href={postUrl(p.id)} target="_blank" rel="noopener noreferrer">
							<MessageCircle size={12} /> Open on Telegram · t.me/{CHANNEL}/{p.id} <ArrowUpRight size={12} />
						</a>
					</li>
				{/each}
			</ol>
		</section>

		{#if data.byArtist.length}
			<section class="wrap sec">
				<div class="sec-head row">
					<div>
						<h2>More by {song.artist}</h2>
						<p class="sub">{data.artistTotal} songs by them on the channel.</p>
					</div>
					{#if data.artistTotal > data.byArtist.length + 1}
						<a class="more" href="/music?artist={encodeURIComponent(artistKey(song.artist!))}#crates">See all <ArrowRight size={14} /></a>
					{/if}
				</div>
				<div class="shelf no-scrollbar">
					{#each data.byArtist as s (s.key)}
						<a class="lp" href={href(s)}>
							<span class="lp-art"><Record song={s} spinning={false} class="lp-rec" /><Sleeve song={s} class="lp-slv" /></span>
							<span class="lp-t">{s.title}</span>
							<span class="lp-a">{fmtDate(lastDate(s))}</span>
						</a>
					{/each}
				</div>
			</section>
		{/if}

		{#if data.nearby.length}
			<section class="wrap sec">
				<div class="sec-head">
					<h2>Shared around the same time</h2>
					<p class="sub">What else was spinning on the channel back then.</p>
				</div>
				<div class="shelf no-scrollbar">
					{#each data.nearby as s (s.key)}
						<a class="lp" href={href(s)}>
							<span class="lp-art"><Record song={s} spinning={false} class="lp-rec" /><Sleeve song={s} class="lp-slv" /></span>
							<span class="lp-t">{s.title}</span>
							<span class="lp-a">{s.artist ?? 'Unknown artist'}</span>
						</a>
					{/each}
				</div>
			</section>
		{/if}

		<nav class="wrap flip" aria-label="Neighbouring songs">
			<a href={href(data.prev)} class="fl">
				<Sleeve song={data.prev} class="fl-slv" />
				<span class="min-w-0">
					<small><ArrowLeft size={12} /> Previous</small>
					<strong>{data.prev.title}</strong>
					<span>{data.prev.artist ?? 'Unknown artist'}</span>
				</span>
			</a>
			<a href={href(data.next)} class="fl nx">
				<span class="min-w-0">
					<small>Next <ArrowRight size={12} /></small>
					<strong>{data.next.title}</strong>
					<span>{data.next.artist ?? 'Unknown artist'}</span>
				</span>
				<Sleeve song={data.next} class="fl-slv" />
			</a>
		</nav>
	{/key}

	<footer class="wrap foot">
		<a href="/music" class="cta ghost"><Disc3 size={15} /> Back to the jukebox</a>
		<p class="hint">← → to flip through · S for a random song</p>
	</footer>
</div>

<style>
	.room {
		--bg: #0e0c0b;
		--paper: #efe7da;
		--mute: #8b8075;
		--line: rgb(255 255 255 / 0.08);
		--accent: #ff6a3d;
		--ease: cubic-bezier(0.2, 0.8, 0.2, 1);
		position: relative;
		isolation: isolate;
		min-height: 100vh;
		background: var(--bg);
		color: var(--paper);
		font-family: 'Manrope', system-ui, sans-serif;
		overflow-x: clip;
		padding-bottom: 60px;
	}
	.grain {
		position: fixed;
		inset: 0;
		z-index: 40;
		pointer-events: none;
		opacity: 0.05;
		background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E");
	}
	.aura {
		position: absolute;
		inset: 0 0 auto;
		height: 900px;
		z-index: -1;
		overflow: hidden;
		pointer-events: none;
		mask-image: linear-gradient(#000 20%, transparent);
	}
	.aura img,
	.aura span {
		position: absolute;
		inset: -20%;
		width: 140%;
		height: 140%;
		object-fit: cover;
		filter: blur(90px) saturate(1.3);
		opacity: 0.32;
	}
	.aura span {
		display: block;
		background: radial-gradient(40% 50% at 30% 40%, var(--ink-bg), transparent), radial-gradient(40% 40% at 70% 30%, var(--ink-fg), transparent);
		opacity: 0.22;
	}
	.wrap {
		width: min(1180px, 92vw);
		margin-inline: auto;
	}

	/* nav */
	.nav {
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding: 22px 0;
	}
	.back {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		font-size: 14px;
		color: #cfc5b6;
		transition: color 0.2s, gap 0.25s var(--ease);
	}
	.back:hover {
		color: #fff;
		gap: 11px;
	}
	.pos {
		font-family: 'Space Mono', monospace;
		font-size: 11px;
		letter-spacing: 0.1em;
		color: var(--mute);
		margin-right: 8px;
	}
	.ib {
		display: grid;
		place-items: center;
		width: 38px;
		height: 38px;
		border-radius: 999px;
		color: #cfc5b6;
		border: 1px solid transparent;
		transition: background 0.2s, color 0.2s, transform 0.15s;
	}
	.ib:hover {
		background: rgb(255 255 255 / 0.07);
		color: #fff;
	}
	.ib:active {
		transform: scale(0.9);
	}

	/* hero */
	.hero {
		display: grid;
		grid-template-columns: minmax(0, 5fr) minmax(0, 6fr);
		gap: clamp(32px, 6vw, 90px);
		align-items: center;
		padding: clamp(20px, 5vw, 60px) 0 clamp(40px, 6vw, 80px);
	}
	.art {
		position: relative;
		width: min(100%, 440px);
		margin-right: 18%;
		animation: rise 0.7s var(--ease) both;
	}
	.art :global(.slv) {
		position: relative;
		z-index: 1;
		box-shadow:
			0 40px 80px -30px rgb(0 0 0 / 0.95),
			0 0 0 1px rgb(255 255 255 / 0.04);
	}
	.art :global(.rec) {
		position: absolute;
		top: 3%;
		left: 30%;
		width: 94%;
		animation: peek 1.1s 0.25s var(--ease) both;
	}
	.copy {
		min-width: 0;
		animation: rise 0.7s 0.1s var(--ease) both;
	}
	.eyebrow {
		display: flex;
		flex-wrap: wrap;
		gap: 6px 14px;
		align-items: center;
		font-family: 'Space Mono', monospace;
		font-size: 11px;
		letter-spacing: 0.1em;
		text-transform: uppercase;
		color: var(--mute);
		margin-bottom: 14px;
	}
	.kind {
		color: var(--accent);
	}
	.live {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		color: #e2d8c8;
	}
	.dot {
		width: 7px;
		height: 7px;
		border-radius: 999px;
		background: var(--accent);
		box-shadow: 0 0 0 4px rgb(255 106 61 / 0.18);
		animation: pulse 2s infinite;
	}
	h1 {
		font-family: 'Fraunces', Georgia, serif;
		font-size: clamp(44px, 7.5vw, 104px);
		font-weight: 600;
		line-height: 0.95;
		letter-spacing: -0.035em;
		overflow-wrap: anywhere;
		text-wrap: balance;
	}
	.artist {
		display: inline-block;
		margin-top: 16px;
		font-family: 'Fraunces', Georgia, serif;
		font-style: italic;
		font-size: clamp(20px, 2.4vw, 28px);
		color: #e2d8c8;
		text-decoration: underline;
		text-decoration-color: rgb(255 255 255 / 0.18);
		text-decoration-thickness: 1px;
		text-underline-offset: 6px;
		transition: color 0.2s, text-decoration-color 0.2s;
	}
	a.artist:hover {
		color: #fff;
		text-decoration-color: var(--accent);
	}
	.artist.dim {
		color: var(--mute);
		text-decoration: none;
	}
	.album {
		margin-top: 6px;
		font-size: 14px;
		color: var(--mute);
	}
	.facts {
		display: flex;
		flex-wrap: wrap;
		gap: 16px 36px;
		margin-top: 30px;
		padding-top: 22px;
		border-top: 1px solid var(--line);
	}
	.facts dt {
		font-family: 'Space Mono', monospace;
		font-size: 10px;
		text-transform: uppercase;
		letter-spacing: 0.12em;
		color: var(--mute);
	}
	.facts dd {
		margin-top: 4px;
		font-size: 16px;
		font-weight: 500;
	}
	.facts small {
		margin-left: 0.35em;
		color: var(--mute);
		font-weight: 400;
		font-size: 13px;
	}
	.listen {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 8px;
		margin-top: 28px;
	}
	.lbl {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		margin-right: 4px;
		font-size: 12px;
		color: var(--mute);
	}
	.listen a {
		display: inline-flex;
		align-items: center;
		gap: 4px;
		padding: 8px 14px;
		border-radius: 999px;
		font-size: 13px;
		border: 1px solid rgb(255 255 255 / 0.13);
		background: rgb(14 12 11 / 0.4);
		transition: border-color 0.2s, background 0.2s, transform 0.15s;
	}
	.listen a:hover {
		border-color: var(--accent);
		background: rgb(255 106 61 / 0.1);
	}
	.listen a:active {
		transform: scale(0.96);
	}

	/* sections */
	.sec {
		padding: clamp(36px, 5vw, 64px) 0;
		border-top: 1px solid var(--line);
	}
	.sec-head {
		display: grid;
		grid-template-columns: auto 1fr;
		column-gap: 18px;
		align-items: baseline;
		margin-bottom: 30px;
	}
	.sec-head.row {
		display: flex;
		justify-content: space-between;
		align-items: end;
		gap: 16px;
	}
	.sec-head:not(:has(.num)) {
		display: block;
	}
	.num {
		grid-row: span 2;
		font-family: 'Space Mono', monospace;
		font-size: 12px;
		color: var(--accent);
	}
	h2 {
		font-family: 'Fraunces', Georgia, serif;
		font-size: clamp(26px, 3.4vw, 40px);
		font-weight: 600;
		letter-spacing: -0.02em;
		line-height: 1.05;
	}
	.sub {
		margin-top: 6px;
		font-size: 14px;
		color: var(--mute);
	}
	.more {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		font-size: 13px;
		color: #cfc5b6;
		white-space: nowrap;
		transition: color 0.2s, gap 0.25s var(--ease);
	}
	.more:hover {
		color: var(--accent);
		gap: 9px;
	}
	.screen {
		max-width: 920px;
	}
	.screen :global(.player) {
		margin-top: 0;
	}

	/* timeline */
	.timeline {
		position: relative;
		display: grid;
		gap: 18px;
		max-width: 760px;
		padding-left: 30px;
	}
	.timeline::before {
		content: '';
		position: absolute;
		left: 6px;
		top: 10px;
		bottom: 10px;
		width: 1px;
		background: linear-gradient(var(--accent), var(--line) 30%);
	}
	.timeline li {
		position: relative;
		padding: 20px 24px 18px;
		border-radius: 16px;
		background: rgb(255 255 255 / 0.03);
		border: 1px solid rgb(255 255 255 / 0.06);
		transition: border-color 0.25s, background 0.25s;
	}
	.timeline li:hover {
		border-color: rgb(255 255 255 / 0.12);
		background: rgb(255 255 255 / 0.045);
	}
	.node {
		position: absolute;
		left: -29px;
		top: 26px;
		width: 11px;
		height: 11px;
		border-radius: 999px;
		background: var(--bg);
		border: 2px solid var(--accent);
	}
	.timeline header {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 4px 10px;
		margin-bottom: 10px;
		font-size: 13px;
		color: #cfc5b6;
	}
	.rel {
		color: #6f665c;
		font-size: 12px;
	}
	.r {
		display: inline-flex;
		align-items: center;
		gap: 4px;
		margin-left: auto;
		color: var(--accent);
		font-size: 12px;
	}
	.timeline :global(.body) {
		font-size: 16px;
		line-height: 1.7;
		color: #e9e0d2;
	}
	.dim {
		color: var(--mute) !important;
		font-style: italic;
	}
	.tg {
		display: inline-flex;
		align-items: center;
		gap: 5px;
		margin-top: 14px;
		font-family: 'Space Mono', monospace;
		font-size: 11px;
		color: var(--mute);
		transition: color 0.2s;
	}
	.tg:hover {
		color: var(--accent);
	}

	/* shelves */
	.shelf {
		display: flex;
		gap: 22px;
		overflow-x: auto;
		padding: 4px 0 14px;
		scroll-snap-type: x proximity;
	}
	.lp {
		flex: 0 0 auto;
		width: 170px;
		scroll-snap-align: start;
	}
	.lp-art {
		position: relative;
		display: block;
		margin-bottom: 12px;
	}
	.lp-art :global(.lp-slv) {
		position: relative;
		z-index: 1;
		transition: transform 0.4s var(--ease);
	}
	.lp-art :global(.lp-rec) {
		position: absolute;
		inset: 4%;
		width: 92%;
		transition: transform 0.55s var(--ease);
	}
	.lp:hover :global(.lp-slv),
	.lp:focus-visible :global(.lp-slv) {
		transform: translateX(-6%) rotate(-2deg);
	}
	.lp:hover :global(.lp-rec),
	.lp:focus-visible :global(.lp-rec) {
		transform: translateX(26%) rotate(40deg);
	}
	.lp-t,
	.lp-a {
		display: block;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.lp-t {
		font-weight: 600;
		font-size: 14px;
	}
	.lp-a {
		margin-top: 2px;
		font-size: 12.5px;
		color: var(--mute);
	}

	/* prev / next */
	.flip {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 16px;
		padding-top: 40px;
		border-top: 1px solid var(--line);
	}
	.fl {
		display: flex;
		align-items: center;
		gap: 16px;
		padding: 16px;
		border-radius: 18px;
		border: 1px solid var(--line);
		background: rgb(255 255 255 / 0.025);
		transition: border-color 0.25s, background 0.25s, transform 0.2s;
	}
	.fl:hover {
		border-color: rgb(255 106 61 / 0.5);
		background: rgb(255 106 61 / 0.05);
	}
	.fl:active {
		transform: scale(0.99);
	}
	.fl.nx {
		justify-content: flex-end;
		text-align: right;
	}
	.fl :global(.fl-slv) {
		width: 72px;
		flex-shrink: 0;
	}
	.fl small {
		display: inline-flex;
		align-items: center;
		gap: 4px;
		font-family: 'Space Mono', monospace;
		font-size: 10px;
		letter-spacing: 0.1em;
		text-transform: uppercase;
		color: var(--mute);
	}
	.fl strong,
	.fl span span,
	.fl > span > span {
		display: block;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.fl strong {
		margin-top: 4px;
		font-family: 'Fraunces', Georgia, serif;
		font-size: 20px;
		font-weight: 600;
	}
	.fl > span > span {
		font-size: 13px;
		color: var(--mute);
	}

	.foot {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 16px;
		padding-top: 40px;
	}
	.cta {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		padding: 12px 20px;
		border-radius: 999px;
		font-size: 14px;
		font-weight: 600;
		border: 1px solid rgb(255 255 255 / 0.16);
		transition: border-color 0.2s, background 0.2s, transform 0.15s;
	}
	.cta:hover {
		border-color: var(--accent);
		background: rgb(255 106 61 / 0.08);
	}
	.cta:active {
		transform: scale(0.97);
	}
	.hint {
		font-size: 12px;
		color: #5d554c;
	}
	@media (hover: none) {
		.hint {
			display: none;
		}
	}
	a:focus-visible,
	button:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: 3px;
	}

	@media (max-width: 820px) {
		.hero {
			grid-template-columns: 1fr;
		}
		.art {
			width: min(78%, 360px);
		}
		.pos {
			display: none;
		}
		.flip {
			grid-template-columns: 1fr;
		}
		.lp {
			width: 140px;
		}
	}

	@keyframes rise {
		from {
			opacity: 0;
			transform: translateY(14px);
		}
	}
	@keyframes peek {
		from {
			opacity: 0;
			transform: translateX(-30%) rotate(-50deg);
		}
	}
	@keyframes pulse {
		50% {
			box-shadow: 0 0 0 7px rgb(255 106 61 / 0);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.art,
		.copy,
		.art :global(.rec),
		.dot {
			animation: none;
		}
	}
</style>
