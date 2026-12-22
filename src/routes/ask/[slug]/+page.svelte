<script lang="ts">
	import { ArrowLeft, ArrowRight, ArrowUpRight, Check, Link2, Lock, Search, Send, Share2, Twitter, X } from 'lucide-svelte';
	import { Toaster } from 'svelte-sonner';
	import { afterNavigate, invalidateAll } from '$app/navigation';
	import SiteNav from '../../../components/channel_components/site_nav.svelte';
	import { reveal, countUp } from '../../../components/channel_components/motion';
	import Composer from '../Composer.svelte';
	import MyQuestions from '../MyQuestions.svelte';
	import QACard from '../QACard.svelte';
	import ShareDialog from '../ShareDialog.svelte';
	import RoomShareDialog from '../RoomShareDialog.svelte';
	import { live } from '$lib/ask/live';
	import type { ShareQA } from '$lib/ask/share-card';
	import { roomMessage, roomUrl as urlOf, type ShareRoom } from '$lib/ask/room-card';
	import type { MyQuestion } from '$lib/ask/shared';
	import type { RoomItem } from './+page.server';

	let { data } = $props();
	const room = $derived(data.room);
	// live rooms refresh themselves; past sessions never change
	live(() => !data.room.past && invalidateAll());

	let sent = $state(0);
	let tab = $state<'all' | 'yours' | null>(null);
	let query = $state('');
	let filter = $state<'all' | 'answered' | 'waiting'>('all');
	let sort = $state<'new' | 'old'>('new');
	let mine = $state({ asked: 0, answered: 0 });
	let copied = $state(false);

	// public rooms open on everyone's questions, private ones on yours
	const view = $derived(tab ?? (room.public ? 'all' : 'yours'));
	const roomUrl = $derived(urlOf(room.slug));
	const ogImage = $derived(`${roomUrl}/og.png`);

	const items = $derived.by(() => {
		const t = query.trim().toLowerCase();
		const out = data.items.filter(
			(x) =>
				(filter === 'all' || (filter === 'answered' ? !!x.answer : !x.answer)) &&
				(!t || (x.questions.join(' ') + ' ' + (x.answer ?? '')).toLowerCase().includes(t))
		);
		// live rooms come newest-first, past sessions in posting order
		const newestFirst = room.past ? [...out].reverse() : out;
		return sort === 'new' ? newestFirst : [...newestFirst].reverse();
	});

	let shareOpen = $state(false);
	let shareQA = $state<ShareQA | null>(null);
	function shareItem(x: RoomItem) {
		if (!x.answer) return;
		shareQA = { id: x.id, questions: x.questions, answer: x.answer, date: x.date, session: room.name, number: x.number };
		shareOpen = true;
	}
	function shareMine(q: MyQuestion) {
		if (!q.answer) return;
		shareQA = { id: q.id, questions: [q.text], answer: q.answer, date: q.createdAt, session: room.name, number: null };
		shareOpen = true;
	}

	async function copyRoom() {
		await navigator.clipboard.writeText(roomUrl);
		copied = true;
		setTimeout(() => (copied = false), 1600);
	}
	let roomShareOpen = $state(false);
	const shareRoom = $derived<ShareRoom>({
		slug: room.slug,
		name: room.name,
		date: room.date,
		open: room.open,
		public: room.public,
		past: room.past
	});
	const message = $derived(roomMessage(shareRoom));

	// hopping from one open room to another keeps this component, so start its view over
	afterNavigate(({ from, to }) => {
		if (from?.params?.slug === to?.params?.slug) return;
		tab = null;
		query = '';
		filter = 'all';
	});

	function onsent() {
		sent++;
		tab = 'yours';
	}

	const pad = (n: number) => String(n).padStart(2, '0');
	const longDate = (s: string | null) =>
		s ? new Intl.DateTimeFormat('en', { day: '2-digit', month: 'short', year: 'numeric' }).format(new Date(s)) : '';
	const statusText = $derived(room.past ? 'Archived session' : room.open ? 'Taking questions' : 'Closed for new questions');
</script>

<svelte:head>
	<title>{room.name} · Ask Dagmawi Babi anonymously</title>
	<meta name="description" content={room.past ? `${data.stats.answered} answered questions from an AMA on Telegram.` : 'Ask Dagmawi Babi anything, anonymously.'} />
	<link rel="canonical" href={roomUrl} />
	<meta property="og:title" content={room.name} />
	<meta property="og:description" content={room.open ? 'Ask me anything, anonymously.' : 'Asked anonymously, answered by Dagmawi Babi.'} />
	<meta property="og:url" content={roomUrl} />
	<meta property="og:image" content={ogImage} />
	<meta property="og:image:width" content="1200" />
	<meta property="og:image:height" content="630" />
	<meta name="twitter:card" content="summary_large_image" />
	<meta name="twitter:image" content={ogImage} />
</svelte:head>

<div class="shell">
	<SiteNav />
</div>

<div class="shell frame">
	<nav class="crumbs">
		<a href="/ask" class="back"><span class="arr l"><ArrowLeft size={13} /></span> Ask</a>
		<span class="path">Ask / {room.past ? 'Archive' : 'Rooms'} / {room.slug}</span>
	</nav>

	<!-- HERO -->
	<header class="hero">
		<div>
			<p class="kicker" class:live={room.open}><span class="led"></span>{statusText}</p>
			<h1><span class="line"><span>{room.name}</span></span></h1>
			{#if room.past && room.prompt && room.prompt.split('\n').slice(1).join(' ').trim()}
				<p class="lede" use:reveal={120}>{room.prompt.split('\n').slice(1).join(' ').trim()}</p>
			{/if}
		</div>
		<dl class="spec" use:reveal={120}>
			<div><dt>Asked</dt><dd use:countUp={{ to: data.stats.asked }}>{data.stats.asked}</dd></div>
			<div><dt>Answered</dt><dd use:countUp={{ to: data.stats.answered }}>{data.stats.answered}</dd></div>
			<div><dt>Answers</dt><dd class="small">{room.public ? 'Public' : 'Private'}</dd></div>
			{#if room.date}<div><dt>{room.past ? 'Held' : 'Opened'}</dt><dd class="small">{longDate(room.date)}</dd></div>{/if}
		</dl>
	</header>

	{#if data.others.length}
		<nav class="others" aria-label="Other open rooms">
			<span class="led" aria-hidden="true"></span>
			<span class="lbl">Also open</span>
			{#each data.others as o (o.slug)}
				<a href="/ask/{o.slug}" data-sveltekit-preload-data="hover"><span>{o.name}</span> <ArrowRight size={13} /></a>
			{/each}
		</nav>
	{/if}

	<div class="layout">
		<!-- SIDE PANEL -->
		<aside class="side">
			<section class="panel">
				<h2>Share this room</h2>
				<div class="link">
					<span>{roomUrl.replace(/^https?:\/\/(www\.)?/, '')}</span>
					<button onclick={copyRoom} aria-label="Copy room link">
						{#if copied}<Check size={14} />{:else}<Link2 size={14} />{/if}
					</button>
				</div>
				<div class="row">
					<button class="btn" onclick={() => (roomShareOpen = true)}><Share2 size={13} /> Share card</button>
					<a class="btn icon" href="https://t.me/share/url?url={encodeURIComponent(roomUrl)}&text={encodeURIComponent(message)}" target="_blank" rel="noopener noreferrer" aria-label="Share on Telegram"><Send size={14} /></a>
					<a class="btn icon" href="https://x.com/intent/post?text={encodeURIComponent(message)}&url={encodeURIComponent(roomUrl)}" target="_blank" rel="noopener noreferrer" aria-label="Share on X"><Twitter size={14} /></a>
				</div>
				{#if room.source}
					<a class="src" href={room.source} target="_blank" rel="noreferrer noopener">Original Telegram post <span class="arr"><ArrowUpRight size={12} /></span></a>
				{/if}
			</section>

			{#if !room.past}
				<section class="panel">
					<h2>You, here</h2>
					<div class="mini-stats">
						<button onclick={() => (tab = 'yours')}><b>{pad(mine.asked)}</b><span>asked</span></button>
						<button onclick={() => (tab = 'yours')}><b class:ok={mine.answered > 0}>{pad(mine.answered)}</b><span>answered</span></button>
					</div>
					<p class="fine">
						Only this browser knows these are yours. {mine.asked ? '' : 'Ask something and it’ll show up here with my answer.'}
					</p>
				</section>

				<section class="panel">
					<h2>Anonymous by design</h2>
					<ul class="facts">
						<li>No account, cookie or IP stored</li>
						<li>A fresh key for every question</li>
						<li>Times rounded to 10 minutes</li>
					</ul>
					<a class="src" href="/ask#protocol">How it works <span class="arr"><ArrowUpRight size={12} /></span></a>
				</section>
			{/if}
		</aside>

		<!-- MAIN -->
		<main class="main">
			{#if !room.past}
				<div class="compose" use:reveal>
					{#if room.open}
						{#key room.slug}<Composer room={{ slug: room.slug, name: room.name, open: room.open }} {onsent} />{/key}
					{:else}
						<div class="closed"><Lock size={15} /> This room isn’t taking new questions. {room.public ? 'You can still read everything below.' : ''}</div>
					{/if}
				</div>
			{/if}

			<div class="toolbar">
				<div class="tabs" role="tablist">
					<button role="tab" aria-selected={view === 'all'} class:on={view === 'all'} onclick={() => (tab = 'all')}>
						{room.past ? 'Questions' : 'Everyone'} <span>{pad(room.public ? data.items.length : 0)}</span>
					</button>
					{#if !room.past}
						<button role="tab" aria-selected={view === 'yours'} class:on={view === 'yours'} onclick={() => (tab = 'yours')}>
							Yours <span>{pad(mine.asked)}</span>
						</button>
					{/if}
					<span class="bar" style:--x={view === 'yours' ? 1 : 0} aria-hidden="true"></span>
				</div>
				<div class="tools">
					<label class="search" class:active={!!query}>
						<Search size={13} />
						<input type="search" placeholder="Search" bind:value={query} />
						{#if query}<button class="clear" aria-label="Clear search" onclick={() => (query = '')}><X size={12} /></button>{/if}
					</label>
					{#if !room.past}
						<div class="seg">
							{#each [['all', 'All'], ['answered', 'Answered'], ['waiting', 'Waiting']] as [v, l] (v)}
								<button class:on={filter === v} onclick={() => (filter = v as typeof filter)}>{l}</button>
							{/each}
						</div>
					{/if}
					<div class="seg">
						<button class:on={sort === 'new'} onclick={() => (sort = 'new')}>Newest</button>
						<button class:on={sort === 'old'} onclick={() => (sort = 'old')}>Oldest</button>
					</div>
				</div>
			</div>

			<div class="feed" hidden={view !== 'all'}>
				{#if !room.public}
					<div class="locked">
						<Lock size={16} />
						<div>
							<p>Questions in this room are private for now.</p>
							<p class="fine">Your own questions and my answers to them are under <button class="inline" onclick={() => (tab = 'yours')}>Yours</button>.</p>
						</div>
					</div>
				{:else if !items.length}
					<p class="fine">{query || filter !== 'all' ? 'Nothing matches.' : 'No questions yet. Be the first.'}</p>
				{:else}
					<div class="cards">
						{#each items as x, i (x.id)}
							<div use:reveal={(i % 2) * 60}>
								<QACard
									questions={x.questions}
									answer={x.answer}
									href={x.source}
									label={x.number ? `Q.${pad(x.number)}` : null}
									permalink={x.answer ? `/ask/q/${x.id}` : null}
									onshare={x.answer ? () => shareItem(x) : null}
								/>
							</div>
						{/each}
					</div>
				{/if}
			</div>

			{#if !room.past}
				<div class="feed" hidden={view !== 'yours'}>
					<MyQuestions
						room={room.slug}
						refresh={sent}
						{query}
						{filter}
						{sort}
						onshare={room.public ? shareMine : null}
						oncount={(c) => (mine = c)}
					/>
				</div>
			{/if}
		</main>
	</div>

	<footer class="foot">
		<span>dagmawibabi.com/ask/{room.slug}</span>
		<span>No logs · No trackers · No accounts</span>
	</footer>
</div>

<ShareDialog bind:open={shareOpen} qa={shareQA} />
<RoomShareDialog bind:open={roomShareOpen} room={shareRoom} />
<Toaster />

<style>
	.shell {
		width: min(var(--max), 92vw);
		margin-inline: auto;
	}
	.frame {
		border-inline: 1px solid var(--line);
		padding-inline: clamp(16px, 3vw, 40px);
	}
	.crumbs {
		display: flex;
		justify-content: space-between;
		gap: 12px;
		padding: 22px 0;
		border-top: 1px solid var(--line);
	}
	.back,
	.path {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		font: 500 10.5px var(--mono);
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: var(--mute);
		text-decoration: none;
	}
	.back:hover {
		color: var(--ink);
	}
	.arr {
		display: inline-flex;
		transition: transform 0.25s var(--ease);
	}
	.back:hover .arr.l {
		transform: translateX(-3px);
	}
	.src:hover .arr {
		transform: translate(2px, -2px);
	}

	/* hero */
	.hero {
		display: grid;
		grid-template-columns: minmax(0, 8fr) minmax(0, 4fr);
		gap: 40px;
		align-items: end;
		padding: clamp(28px, 6vw, 72px) 0 40px;
	}
	.kicker {
		display: flex;
		align-items: center;
		gap: 10px;
		margin: 0 0 18px;
		font: 500 11px var(--mono);
		letter-spacing: 0.1em;
		text-transform: uppercase;
		color: var(--mute);
	}
	.led {
		width: 8px;
		height: 8px;
		background: var(--mute);
	}
	.kicker.live {
		color: var(--ok);
	}
	.kicker.live .led {
		background: var(--ok);
		animation: led 1.6s ease-in-out infinite;
	}
	@keyframes led {
		50% {
			opacity: 0.25;
		}
	}
	h1 {
		margin: 0;
		font: 400 clamp(34px, 5.6vw, 76px) / 1.02 var(--sans);
		letter-spacing: -0.04em;
	}
	.line {
		display: block;
		overflow: hidden;
		padding-bottom: 0.08em;
	}
	.line > span {
		display: inline-block;
		animation: rise 0.9s var(--ease) both;
	}
	@keyframes rise {
		from {
			transform: translateY(105%);
		}
	}
	.lede {
		max-width: 60ch;
		margin: 20px 0 0;
		font-size: 16px;
		line-height: 1.6;
		color: var(--ink-2);
	}
	.spec {
		margin: 0;
		border-top: 1px solid var(--ink);
	}
	.spec div {
		display: flex;
		justify-content: space-between;
		align-items: baseline;
		padding: 10px 0;
		border-bottom: 1px solid var(--line-strong);
	}
	dt {
		font: 500 10.5px var(--mono);
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: var(--mute);
	}
	dd {
		margin: 0;
		font: 400 20px var(--sans);
		font-variant-numeric: tabular-nums;
	}
	dd.small {
		font: 500 11px var(--mono);
		letter-spacing: 0.06em;
		text-transform: uppercase;
	}

	/* other open rooms */
	.others {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 8px 10px;
		padding: 14px 0;
		border-top: 1px solid var(--line-strong);
	}
	.others .led {
		background: var(--ok);
	}
	.others .lbl {
		margin-right: 6px;
		font: 500 10.5px var(--mono);
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: var(--mute);
	}
	.others a {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		min-width: 0;
		max-width: 100%;
		padding: 7px 12px;
		border: 1px solid var(--line-strong);
		background: var(--card);
		color: var(--ink);
		font-size: 14px;
		text-decoration: none;
		transition: border-color 0.2s;
	}
	.others a > span {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.others a:hover {
		border-color: var(--accent);
	}

	/* layout */
	.layout {
		display: grid;
		grid-template-columns: minmax(0, 3.2fr) minmax(0, 8.8fr);
		border-top: 1px solid var(--ink);
	}
	.side {
		position: sticky;
		top: 0;
		align-self: start;
		border-right: 1px solid var(--line);
		padding-right: 24px;
	}
	.panel {
		padding: 22px 0;
		border-bottom: 1px solid var(--line);
	}
	.panel h2 {
		margin: 0 0 12px;
		font: 500 10.5px var(--mono);
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: var(--mute);
	}
	.link {
		display: flex;
		align-items: center;
		gap: 8px;
		padding: 4px 4px 4px 10px;
		border: 1px solid var(--line-strong);
		background: var(--card);
		font: 12px var(--mono);
		color: var(--ink-2);
	}
	.link span {
		flex: 1;
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.link button {
		display: inline-flex;
		padding: 6px;
		background: none;
		border: 0;
		color: var(--mute);
		cursor: pointer;
	}
	.link button:hover {
		color: var(--accent);
	}
	.row {
		display: flex;
		gap: 6px;
		margin-top: 8px;
	}
	.btn {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 6px;
		flex: 1;
		padding: 8px 10px;
		background: none;
		border: 1px solid var(--line-strong);
		color: var(--ink-2);
		font: 500 10.5px var(--mono);
		letter-spacing: 0.06em;
		text-transform: uppercase;
		text-decoration: none;
		cursor: pointer;
		transition:
			border-color 0.2s,
			color 0.2s,
			background-color 0.2s;
	}
	.btn:hover {
		border-color: var(--ink);
		color: var(--ink);
	}
	.btn.icon {
		flex: none;
		width: 36px;
	}
	.src {
		display: inline-flex;
		align-items: center;
		gap: 4px;
		margin-top: 12px;
		font: 500 10.5px var(--mono);
		letter-spacing: 0.06em;
		text-transform: uppercase;
		color: var(--ink-2);
		text-decoration: none;
	}
	.src:hover {
		color: var(--accent);
	}
	.mini-stats {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 1px;
		background: var(--line-strong);
		border: 1px solid var(--line-strong);
	}
	.mini-stats button {
		display: grid;
		gap: 2px;
		justify-items: start;
		padding: 12px;
		background: var(--paper);
		border: 0;
		color: inherit;
		cursor: pointer;
		transition: background-color 0.2s;
	}
	.mini-stats button:hover {
		background: var(--card);
	}
	.mini-stats b {
		font: 400 24px var(--sans);
		font-variant-numeric: tabular-nums;
	}
	.mini-stats b.ok {
		color: var(--ok);
	}
	.mini-stats span {
		font: 500 10px var(--mono);
		letter-spacing: 0.06em;
		text-transform: uppercase;
		color: var(--mute);
	}
	.fine {
		margin: 10px 0 0;
		font-size: 13px;
		line-height: 1.55;
		color: var(--mute);
	}
	.facts {
		margin: 0;
		padding: 0;
		list-style: none;
		display: grid;
		gap: 6px;
		font-size: 13.5px;
		color: var(--ink-2);
	}
	.facts li::before {
		content: '';
		display: inline-block;
		width: 6px;
		height: 6px;
		margin-right: 10px;
		background: var(--accent);
		vertical-align: 2px;
	}

	.main {
		min-width: 0;
		padding: 24px 0 0 28px;
	}
	.compose {
		margin-bottom: 36px;
	}
	.closed,
	.locked {
		display: flex;
		align-items: flex-start;
		gap: 12px;
		padding: 22px;
		border: 1px solid var(--line-strong);
		background: repeating-linear-gradient(-45deg, transparent 0 10px, var(--line) 10px 11px);
		color: var(--ink-2);
		font-size: 15px;
	}
	.locked p {
		margin: 0;
	}
	.inline {
		background: none;
		border: 0;
		padding: 0;
		color: var(--accent);
		font: inherit;
		text-decoration: underline;
		text-underline-offset: 3px;
		cursor: pointer;
	}

	/* toolbar */
	.toolbar {
		display: flex;
		flex-wrap: wrap;
		align-items: flex-end;
		justify-content: space-between;
		gap: 12px 20px;
		margin-bottom: 18px;
		border-bottom: 1px solid var(--line-strong);
	}
	.tabs {
		position: relative;
		display: grid;
		grid-auto-flow: column;
		grid-auto-columns: 1fr;
	}
	.tabs button {
		padding: 10px 18px 12px;
		background: none;
		border: 0;
		color: var(--mute);
		font: 400 16px var(--sans);
		letter-spacing: -0.01em;
		cursor: pointer;
		white-space: nowrap;
		transition: color 0.2s;
	}
	.tabs button span {
		margin-left: 6px;
		font: 500 10.5px var(--mono);
		color: var(--mute);
	}
	.tabs button.on,
	.tabs button:hover {
		color: var(--ink);
	}
	.tabs .bar {
		position: absolute;
		left: 0;
		bottom: -1px;
		height: 2px;
		width: 50%;
		background: var(--accent);
		transform: translateX(calc(var(--x) * 100%));
		transition: transform 0.35s var(--ease);
	}
	.tabs:has(button:only-of-type) .bar {
		width: 100%;
	}
	.tools {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 8px;
		padding-bottom: 8px;
	}
	.search {
		position: relative;
		display: flex;
		align-items: center;
		gap: 6px;
		width: 170px;
		padding: 6px 0;
		color: var(--mute);
		border-bottom: 1px solid var(--line-strong);
	}
	.search::after {
		content: '';
		position: absolute;
		left: 0;
		bottom: -1px;
		height: 1px;
		width: 100%;
		background: var(--accent);
		transform: scaleX(0);
		transform-origin: left;
		transition: transform 0.4s var(--ease);
	}
	.search:focus-within::after,
	.search.active::after {
		transform: scaleX(1);
	}
	.search input {
		flex: 1;
		min-width: 0;
		background: none;
		border: 0;
		outline: none;
		color: var(--ink);
		font: 300 13.5px var(--sans);
	}
	.search input::-webkit-search-cancel-button {
		display: none;
	}
	.clear {
		display: inline-flex;
		background: none;
		border: 0;
		padding: 0;
		color: var(--mute);
		cursor: pointer;
	}
	.seg {
		display: inline-flex;
		border: 1px solid var(--line-strong);
	}
	.seg button {
		padding: 6px 10px;
		background: none;
		border: 0;
		border-right: 1px solid var(--line);
		color: var(--mute);
		font: 500 10px var(--mono);
		letter-spacing: 0.06em;
		text-transform: uppercase;
		cursor: pointer;
		transition:
			background-color 0.2s,
			color 0.2s;
	}
	.seg button:last-child {
		border-right: 0;
	}
	.seg button:hover {
		color: var(--ink);
	}
	.seg button.on {
		background: var(--ink);
		color: var(--paper);
	}
	.cards {
		columns: 2 300px;
		column-gap: 12px;
	}
	.feed[hidden] {
		display: none;
	}

	.foot {
		display: flex;
		flex-wrap: wrap;
		justify-content: space-between;
		gap: 8px;
		margin-top: 80px;
		padding: 18px 0 40px;
		border-top: 1px solid var(--ink);
		font: 500 10.5px var(--mono);
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: var(--mute);
	}

	@media (max-width: 900px) {
		.hero {
			grid-template-columns: 1fr;
			gap: 24px;
		}
		.layout {
			grid-template-columns: 1fr;
		}
		.side {
			position: static;
			order: 2;
			border-right: 0;
			padding-right: 0;
		}
		.main {
			padding: 24px 0 0;
		}
	}
</style>
