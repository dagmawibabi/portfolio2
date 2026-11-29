<script lang="ts">
	// One sermon, on its own page: the player, what I said about it, what the speaker's channel says,
	// and what to listen to next.
	import { goto } from '$app/navigation';
	import { ArrowLeft, ArrowRight, ArrowUpRight, Heart, Link2, Check, Send, Sun, Moon, Youtube } from 'lucide-svelte';
	import { toggleMode } from 'mode-watcher';
	import Player from '../../../components/channel_components/sermons/player.svelte';
	import Thumb from '../../../components/channel_components/sermons/thumb.svelte';
	import Cross from '../../../components/channel_components/sermons/cross.svelte';
	import RichText from '../../../components/channel_components/rich_text.svelte';
	import {
		KIND_LABEL,
		LANG_LABEL,
		fmtLen,
		noteText,
		sermonHref,
		tgUrl,
		ytWatch,
		type Sermon
	} from '../../../components/channel_components/sermons/util';
	import { compact, fmtDate, postUrl, relative } from '$lib/channel';

	let { data } = $props();
	const s = $derived(data.sermon as Sermon);

	const description = $derived(
		noteText(s.post).slice(0, 155) ||
			`${s.title}${s.speaker ? ` by ${s.speaker}` : ''}, shared on Dagmawi Babi's channel.`
	);
	const facts = $derived(
		[
			{ k: 'Kind', v: KIND_LABEL[s.kind] },
			fmtLen(s.len) ? { k: 'Length', v: fmtLen(s.len)! } : null,
			{ k: 'Language', v: LANG_LABEL[s.lang] },
			s.published ? { k: 'Published', v: fmtDate(s.published) } : null,
			s.views ? { k: 'Views', v: compact.format(s.views) } : null,
			{ k: 'Shared', v: fmtDate(s.post.date) }
		].filter(Boolean) as { k: string; v: string }[]
	);

	// the YouTube description, with its links made clickable
	let descOpen = $state(false);
	const descParts = $derived(
		(s.desc ?? '')
			.trim()
			.split(/(https?:\/\/[^\s)]+)/g)
			.map((t, i) => ({ t, link: i % 2 === 1 }))
	);
	const longDesc = $derived((s.desc ?? '').length > 420 || (s.desc ?? '').split('\n').length > 8);

	let copied = $state(false);
	async function share() {
		const url = location.href;
		if (navigator.share && matchMedia('(pointer: coarse)').matches) {
			try {
				await navigator.share({ title: s.title, url });
				return;
			} catch {
				/* fall through to copy */
			}
		}
		await navigator.clipboard?.writeText(url);
		copied = true;
		setTimeout(() => (copied = false), 1800);
	}

	function onKey(e: KeyboardEvent) {
		const t = e.target as HTMLElement;
		if (e.metaKey || e.ctrlKey || e.altKey || /input|textarea|select/i.test(t.tagName) || t.isContentEditable) return;
		if (e.key === 'ArrowLeft') goto(sermonHref(data.prev.key));
		else if (e.key === 'ArrowRight') goto(sermonHref(data.next.key));
		else if (e.key === 'Escape') goto('/sermons#messages');
	}
</script>

<svelte:window onkeydown={onKey} />

<svelte:head>
	<title>{s.title}{s.speaker ? ` — ${s.speaker}` : ''} · Sermons · Dagmawi Babi</title>
	<meta name="description" content={description} />
	<meta property="og:title" content="{s.title}{s.speaker ? ` — ${s.speaker}` : ''}" />
	<meta property="og:description" content={description} />
	{#if s.yt}<meta property="og:image" content="https://i.ytimg.com/vi/{s.yt}/hqdefault.jpg" />{/if}
</svelte:head>

<nav class="wrap nav">
	<a href="/sermons" class="back"><ArrowLeft size={15} /> <span>All sermons</span></a>
	<p class="pos">{data.position} / {data.total}</p>
	<div class="nav-end">
		<a class="pill" href="https://t.me/Dagmawi_Babi" target="_blank" rel="noopener noreferrer"><Send size={12} /> <span>Channel</span></a>
		<button class="theme" onclick={toggleMode} aria-label="Toggle dark mode">
			<span class="sun"><Sun size={14} /></span>
			<span class="moon"><Moon size={14} /></span>
		</button>
	</div>
</nav>

{#key s.key}
	<header class="wrap head">
		<Cross size={22} />
		<p class="kicker">
			{KIND_LABEL[s.kind]}{fmtLen(s.len) ? ` · ${fmtLen(s.len)}` : ''} · {LANG_LABEL[s.lang]}
		</p>
		<h1 class:am={s.lang === 'am' && /[ሀ-፿]/.test(s.title)} class:untitled={s.untitled}>{s.title}</h1>
		{#if s.speaker}
			<p class="by">
				<a href="/sermons?speaker={encodeURIComponent(s.speaker)}#messages">{s.speaker}</a>
			</p>
		{/if}
		{#if s.yt_title && s.yt_title !== s.title}
			<p class="orig" title="Title on YouTube">{s.yt_title}</p>
		{/if}
	</header>

	<section class="stage" aria-label="Player">
		<div class="stage-in" class:narrow={!s.yt}>
			<Player {s} />
		</div>
	</section>

	<div class="wrap actions">
		{#if s.yt}
			<a class="act" href={ytWatch(s.yt)} target="_blank" rel="noopener noreferrer"
				><Youtube size={15} /> Watch on YouTube <ArrowUpRight size={12} /></a
			>
		{:else if s.tg}
			<a class="act" href={tgUrl(s.tg)} target="_blank" rel="noopener noreferrer"
				><Send size={14} /> Open on Telegram <ArrowUpRight size={12} /></a
			>
		{/if}
		<a class="act" href={postUrl(s.post.id)} target="_blank" rel="noopener noreferrer"
			>The post <ArrowUpRight size={12} /></a
		>
		<button class="act" onclick={share}>
			{#if copied}<Check size={14} /> Link copied{:else}<Link2 size={14} /> Share{/if}
		</button>
	</div>

	<div class="wrap body">
		<!-- what I said -->
		<section class="said" aria-labelledby="said-h">
			<h2 id="said-h" class="label">Why I shared it</h2>
			{#if s.post.s.length}
				<div class="post"><RichText segments={s.post.s} /></div>
			{:else}
				<p class="post quiet">Shared without a note.</p>
			{/if}
			<p class="post-foot">
				<time datetime={s.post.date}>{fmtDate(s.post.date)}</time>
				<span>{relative(s.post.date)}</span>
				{#if s.post.r}<span class="r"><Heart size={11} /> {s.post.r}</span>{/if}
				<a href={postUrl(s.post.id)} target="_blank" rel="noopener noreferrer">t.me/Dagmawi_Babi/{s.post.id}</a>
			</p>

			{#if data.siblings.length}
				<div class="siblings">
					<h3 class="label">Shared in the same post</h3>
					<ul>
						{#each data.siblings as o (o.key)}
							<li>
								<a href={sermonHref(o.key)}>
									<span class="sb-t" class:am={o.lang === 'am'}>{o.title}</span>
									<span class="sb-m">{o.speaker ?? ''}{o.speaker && fmtLen(o.len) ? ' · ' : ''}{fmtLen(o.len) ?? ''}</span>
								</a>
							</li>
						{/each}
					</ul>
				</div>
			{/if}
		</section>

		<!-- facts + description -->
		<aside class="about" aria-labelledby="about-h">
			<h2 id="about-h" class="label">About this message</h2>
			<dl class="facts">
				{#each facts as f (f.k)}
					<div><dt>{f.k}</dt><dd>{f.v}</dd></div>
				{/each}
				{#if s.channel}
					<div><dt>Channel</dt><dd>{s.channel}</dd></div>
				{/if}
			</dl>
			{#if s.desc?.trim()}
				<div class="desc" class:clamp={longDesc && !descOpen}>
					{#each descParts as p, i (i)}{#if p.link}<a href={p.t} target="_blank" rel="noopener noreferrer nofollow">{p.t.replace(/^https?:\/\/(www\.)?/, '').slice(0, 42)}</a>{:else}{p.t}{/if}{/each}
				</div>
				{#if longDesc}
					<button class="more-btn" onclick={() => (descOpen = !descOpen)} aria-expanded={descOpen}>
						{descOpen ? 'Show less' : 'Read the description'}
					</button>
				{/if}
				<p class="desc-src">From the video's description on YouTube.</p>
			{/if}
		</aside>
	</div>
{/key}

{#if data.bySpeaker.length}
	<section class="wrap rail">
		<div class="rail-head">
			<h2>More from {s.speaker}</h2>
			<a href="/sermons?speaker={encodeURIComponent(s.speaker ?? '')}#messages">All {data.bySpeaker.length + 1} <ArrowRight size={13} /></a>
		</div>
		<div class="row">
			{#each data.bySpeaker.slice(0, 6) as o (o.key)}
				<a class="card" href={sermonHref(o.key)}>
					<Thumb s={o} />
					<span class="c-t" class:am={o.lang === 'am'}>{o.title}</span>
					<span class="c-m">{KIND_LABEL[o.kind]}{fmtLen(o.len) ? ` · ${fmtLen(o.len)}` : ''}</span>
				</a>
			{/each}
		</div>
	</section>
{/if}

{#if data.more.length}
	<section class="wrap rail">
		<div class="rail-head">
			<h2>Listen next</h2>
		</div>
		<div class="row">
			{#each data.more as o (o.key)}
				<a class="card" href={sermonHref(o.key)}>
					<Thumb s={o} />
					<span class="c-t" class:am={o.lang === 'am'}>{o.title}</span>
					<span class="c-m">{o.speaker ?? KIND_LABEL[o.kind]}{fmtLen(o.len) ? ` · ${fmtLen(o.len)}` : ''}</span>
				</a>
			{/each}
		</div>
	</section>
{/if}

<nav class="wrap pager" aria-label="More sermons">
	<a class="pg" href={sermonHref(data.prev.key)}>
		<span class="pg-k"><ArrowLeft size={12} /> Newer</span>
		<span class="pg-t" class:am={data.prev.lang === 'am'}>{data.prev.title}</span>
		<span class="pg-a">{data.prev.speaker ?? ''}</span>
	</a>
	<a class="pg next" href={sermonHref(data.next.key)}>
		<span class="pg-k">Older <ArrowRight size={12} /></span>
		<span class="pg-t" class:am={data.next.lang === 'am'}>{data.next.title}</span>
		<span class="pg-a">{data.next.speaker ?? ''}</span>
	</a>
</nav>

<footer class="wrap colophon">
	<Cross size={18} />
	<p class="sdg">Soli Deo Gloria</p>
	<p class="src"><kbd>←</kbd> <kbd>→</kbd> newer and older · <kbd>Esc</kbd> back to all sermons</p>
</footer>

<style>
	.wrap {
		width: min(1180px, 90vw);
		margin-inline: auto;
	}
	.am {
		font-family: 'Noto Serif Ethiopic', var(--display);
		letter-spacing: 0;
	}
	.label {
		font: 500 10px/1 var(--sans);
		letter-spacing: 0.28em;
		text-transform: uppercase;
		color: var(--mute);
	}

	/* nav */
	.nav {
		display: grid;
		grid-template-columns: 1fr auto 1fr;
		align-items: center;
		padding: 22px 0;
		font: 400 12.5px/1 var(--sans);
	}
	.back {
		justify-self: start;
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
	.pos {
		font-size: 11px;
		letter-spacing: 0.2em;
		color: var(--faint);
		font-variant-numeric: tabular-nums;
	}
	.nav-end {
		justify-self: end;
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
		transition: border-color 0.2s;
	}
	.pill:hover {
		border-color: var(--ink);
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
	@media (max-width: 560px) {
		.pos,
		.pill span {
			display: none;
		}
		.nav {
			grid-template-columns: 1fr auto;
		}
	}

	/* header */
	.head {
		display: flex;
		flex-direction: column;
		align-items: center;
		text-align: center;
		padding: clamp(28px, 6vw, 70px) 0 clamp(30px, 4vw, 48px);
		animation: rise 0.9s var(--ease) both;
	}
	@keyframes rise {
		from {
			opacity: 0;
			transform: translateY(10px);
		}
	}
	.kicker {
		margin-top: 20px;
		font: 500 10.5px/1 var(--sans);
		letter-spacing: 0.3em;
		text-transform: uppercase;
		color: var(--mute);
	}
	h1 {
		margin-top: 18px;
		max-width: 18ch;
		font-family: var(--display);
		font-weight: 400;
		font-size: clamp(40px, 7vw, 92px);
		line-height: 0.98;
		letter-spacing: -0.02em;
		text-wrap: balance;
	}
	h1.am {
		max-width: 22ch;
		font-weight: 300;
		font-size: clamp(32px, 5vw, 64px);
		line-height: 1.25;
	}
	h1.untitled {
		font-style: italic;
		font-weight: 300;
	}
	.by {
		margin-top: 16px;
		font-style: italic;
		font-size: clamp(19px, 2vw, 23px);
		color: var(--mute);
	}
	.by a {
		color: var(--ink-2);
		text-decoration: underline;
		text-underline-offset: 5px;
		text-decoration-color: var(--line-strong);
		text-decoration-thickness: 1px;
		transition: text-decoration-color 0.2s;
	}
	.by a:hover {
		text-decoration-color: var(--ink);
	}
	.orig {
		margin-top: 12px;
		max-width: 60ch;
		font: 400 12px/1.5 var(--sans);
		color: var(--faint);
	}

	/* player */
	.stage {
		width: min(1080px, 94vw);
		margin-inline: auto;
		animation: rise 1s 0.1s var(--ease) both;
	}
	.stage-in.narrow {
		max-width: 560px;
		margin-inline: auto;
	}
	.actions {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 8px;
		padding-top: 22px;
	}
	.act {
		display: inline-flex;
		align-items: center;
		gap: 7px;
		height: 36px;
		padding: 0 16px;
		border: 1px solid var(--line);
		border-radius: 999px;
		font: 400 12.5px/1 var(--sans);
		color: var(--ink-2);
		transition:
			border-color 0.2s,
			background 0.2s,
			color 0.2s;
	}
	.act:first-child {
		background: var(--ink);
		border-color: var(--ink);
		color: var(--bg);
	}
	.act:hover {
		border-color: var(--ink);
		color: var(--ink);
	}
	.act:first-child:hover {
		color: var(--bg);
		opacity: 0.88;
	}
	.act:active {
		transform: scale(0.97);
	}

	/* body */
	.body {
		display: grid;
		gap: 56px;
		padding-top: clamp(56px, 8vw, 96px);
	}
	@media (min-width: 900px) {
		.body {
			grid-template-columns: 1.4fr 1fr;
			gap: 80px;
		}
	}
	.post {
		margin-top: 20px;
		font-size: clamp(19px, 1.7vw, 22px);
		line-height: 1.6;
		color: var(--ink);
		overflow-wrap: anywhere;
	}
	.post.quiet {
		font-style: italic;
		color: var(--mute);
	}
	.post :global(a) {
		text-decoration: underline;
		text-underline-offset: 3px;
		text-decoration-color: var(--line-strong);
	}
	.post :global(a:hover) {
		text-decoration-color: var(--ink);
	}
	.post-foot {
		margin-top: 18px;
		display: flex;
		flex-wrap: wrap;
		gap: 6px 16px;
		font: 400 12px/1.4 var(--sans);
		color: var(--mute);
	}
	.post-foot a:hover {
		color: var(--ink);
	}
	.r {
		display: inline-flex;
		align-items: center;
		gap: 4px;
	}
	.siblings {
		margin-top: 44px;
		padding-top: 26px;
		border-top: 1px solid var(--line);
	}
	.siblings ul {
		margin-top: 10px;
	}
	.siblings a {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		justify-content: space-between;
		gap: 4px 16px;
		padding: 12px 0;
		border-bottom: 1px solid var(--line);
		transition: padding 0.3s var(--ease);
	}
	.siblings a:hover {
		padding-left: 8px;
	}
	.sb-t {
		font-family: var(--display);
		font-size: 21px;
		font-weight: 500;
	}
	.sb-t.am {
		font-size: 17px;
		font-weight: 400;
	}
	.sb-m {
		font: 400 12px/1 var(--sans);
		color: var(--mute);
	}
	.facts {
		margin-top: 20px;
		display: grid;
		grid-template-columns: 1fr 1fr;
		border-top: 1px solid var(--line);
	}
	.facts div {
		padding: 14px 0;
		border-bottom: 1px solid var(--line);
	}
	.facts dt {
		font: 400 10px/1 var(--sans);
		letter-spacing: 0.2em;
		text-transform: uppercase;
		color: var(--faint);
	}
	.facts dd {
		margin-top: 6px;
		font-size: 17px;
	}
	.desc {
		margin-top: 22px;
		white-space: pre-line;
		font-size: 15.5px;
		line-height: 1.6;
		color: var(--ink-2);
		overflow-wrap: anywhere;
	}
	.desc.clamp {
		max-height: 12em;
		overflow: hidden;
		mask-image: linear-gradient(#000 60%, transparent);
	}
	.desc a {
		text-decoration: underline;
		text-underline-offset: 3px;
		text-decoration-color: var(--line-strong);
	}
	.more-btn {
		margin-top: 8px;
		font: 400 12.5px/1 var(--sans);
		text-decoration: underline;
		text-underline-offset: 3px;
	}
	.desc-src {
		margin-top: 14px;
		font: 400 11px/1.4 var(--sans);
		color: var(--faint);
	}

	/* rails */
	.rail {
		padding-top: clamp(64px, 9vw, 110px);
	}
	.rail-head {
		display: flex;
		align-items: baseline;
		justify-content: space-between;
		gap: 16px;
		padding-bottom: 20px;
		border-bottom: 1px solid var(--line);
		margin-bottom: 26px;
	}
	.rail-head h2 {
		font-family: var(--display);
		font-weight: 300;
		font-size: clamp(30px, 3.6vw, 44px);
		line-height: 1;
	}
	.rail-head a {
		display: inline-flex;
		align-items: center;
		gap: 5px;
		font: 400 12px/1 var(--sans);
		color: var(--mute);
		transition:
			gap 0.25s,
			color 0.2s;
	}
	.rail-head a:hover {
		gap: 9px;
		color: var(--ink);
	}
	.row {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
		gap: 32px 26px;
	}
	.card {
		display: flex;
		flex-direction: column;
		min-width: 0;
	}
	.c-t {
		margin-top: 14px;
		font-family: var(--display);
		font-weight: 500;
		font-size: 22px;
		line-height: 1.12;
		transition: opacity 0.2s;
	}
	.c-t.am {
		font-size: 17.5px;
		line-height: 1.4;
		font-weight: 400;
	}
	.c-m {
		margin-top: 6px;
		font: 400 11.5px/1.3 var(--sans);
		color: var(--mute);
	}
	.card:hover .c-t {
		opacity: 0.7;
	}

	/* pager */
	.pager {
		margin-top: clamp(72px, 10vw, 120px);
		display: grid;
		grid-template-columns: 1fr 1fr;
		border-block: 1px solid var(--line);
	}
	.pg {
		display: flex;
		flex-direction: column;
		gap: 8px;
		padding: 28px 24px 28px 0;
		min-width: 0;
		transition: background 0.3s;
	}
	.pg.next {
		align-items: flex-end;
		text-align: right;
		padding: 28px 0 28px 24px;
		border-left: 1px solid var(--line);
	}
	.pg-k {
		display: inline-flex;
		align-items: center;
		gap: 5px;
		font: 500 10px/1 var(--sans);
		letter-spacing: 0.24em;
		text-transform: uppercase;
		color: var(--mute);
	}
	.pg-t {
		font-family: var(--display);
		font-size: clamp(20px, 2.4vw, 28px);
		line-height: 1.15;
		max-width: 100%;
		display: -webkit-box;
		-webkit-line-clamp: 2;
		line-clamp: 2;
		-webkit-box-orient: vertical;
		overflow: hidden;
		transition: opacity 0.2s;
	}
	.pg-t.am {
		font-size: clamp(16px, 1.8vw, 20px);
		line-height: 1.4;
	}
	.pg-a {
		font-style: italic;
		color: var(--mute);
	}
	.pg:hover .pg-t {
		opacity: 0.7;
	}

	.colophon {
		padding: 56px 0 70px;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 12px;
		color: var(--mute);
		text-align: center;
	}
	.sdg {
		font-family: var(--display);
		font-style: italic;
		font-size: 22px;
		color: var(--ink);
	}
	.src {
		font: 400 11.5px/1.6 var(--sans);
	}
	kbd {
		font: 400 10.5px/1 var(--sans);
		padding: 2px 6px;
		border: 1px solid var(--line-strong);
		border-bottom-width: 2px;
		border-radius: 4px;
	}
</style>
