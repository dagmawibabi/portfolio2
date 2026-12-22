<script lang="ts">
	import { ArrowRight, ArrowUpRight, Search, Share2, X } from 'lucide-svelte';
	import SiteNav from '../../components/channel_components/site_nav.svelte';
	import { reveal, countUp } from '../../components/channel_components/motion';
	import MyRooms from './MyRooms.svelte';
	import QAList from './QAList.svelte';
	import QACard from './QACard.svelte';
	import Pledge from './Pledge.svelte';
	import SectionHead from './SectionHead.svelte';
	import ShareDialog from './ShareDialog.svelte';
	import RoomShareDialog from './RoomShareDialog.svelte';
	import { Toaster } from 'svelte-sonner';
	import { fmtDate, postUrl } from '$lib/channel';
	import type { ShareQA } from '$lib/ask/share-card';
	import type { ShareRoom } from '$lib/ask/room-card';
	import type { PublicQA } from '$lib/ask/shared';
	import type { PastAnswer, PastSession } from './+page.server';

	import { invalidateAll } from '$app/navigation';
	import { live } from '$lib/ask/live';

	let { data } = $props();
	live(() => invalidateAll());

	let query = $state('');
	let expanded = $state<Record<string, boolean>>({});

	const totalPast = $derived(data.past.reduce((n, s) => n + s.answers.length, 0));
	const totalRooms = $derived(data.rooms.reduce((n, r) => n + r.qa.filter((q) => q.answer).length, 0));
	const sessionCount = $derived(data.past.length + data.rooms.length);

	const openCount = $derived(data.live.filter((r) => r.open).length);

	const q = $derived(query.trim().toLowerCase());
	const sessions = $derived(
		data.past
			.map((s, i) => ({
				...s,
				no: data.past.length - i,
				answers: q
					? s.answers.filter((a) => (a.questions.join(' ') + ' ' + a.answer).toLowerCase().includes(q))
					: s.answers
			}))
			.filter((s) => s.answers.length)
	);
	const rooms = $derived(
		data.rooms
			.map((r, i) => ({
				...r,
				no: sessionCount - i,
				qa: q ? r.qa.filter((x) => (x.text + ' ' + (x.answer ?? '')).toLowerCase().includes(q)) : r.qa
			}))
			.filter((r) => r.qa.length)
	);
	const hits = $derived(sessions.reduce((n, s) => n + s.answers.length, 0) + rooms.reduce((n, r) => n + r.qa.length, 0));
	// each past answer's position in its session, for the Q.01 labels
	const position = $derived(new Map(data.past.flatMap((s) => s.answers.map((a, i) => [a.id, i + 1] as const))));

	const PREVIEW = 6;

	let shareOpen = $state(false);
	let shareQA = $state<ShareQA | null>(null);
	function sharePast(session: PastSession, a: PastAnswer) {
		shareQA = {
			id: String(a.id),
			questions: a.questions,
			answer: a.answer,
			date: a.date,
			session: firstLine(session.prompt),
			number: position.get(a.id) ?? null
		};
		shareOpen = true;
	}
	function shareRoom(roomName: string, q: PublicQA) {
		if (!q.answer) return;
		shareQA = { id: q.id, questions: [q.text], answer: q.answer, date: q.createdAt, session: roomName, number: null };
		shareOpen = true;
	}

	let roomShareOpen = $state(false);
	let roomToShare = $state<ShareRoom | null>(null);
	function shareCard(r: (typeof data.live)[number]) {
		roomToShare = { slug: r.slug, name: r.name, date: r.createdAt, open: r.open, public: r.public, past: false };
		roomShareOpen = true;
	}

	const firstLine = (s: string) => s.split('\n')[0];
	const pad = (n: number) => String(n).padStart(2, '0');
</script>

<svelte:head>
	<title>Ask me anything — anonymously · Dagmawi Babi</title>
	<meta name="description" content="Ask Dagmawi Babi anything, anonymously. No accounts, no tracking, nothing about you stored." />
	<meta property="og:image" content="https://dagmawibabi.com/ask/og.png" />
	<meta property="og:image:width" content="1200" />
	<meta property="og:image:height" content="630" />
	<meta name="twitter:card" content="summary_large_image" />
	<meta name="twitter:image" content="https://dagmawibabi.com/ask/og.png" />
</svelte:head>

<div class="shell">
	<SiteNav />
</div>

<div class="shell frame">
	<!-- HERO -->
	<header class="hero">
		<div class="copy">
			<p class="kicker"><span class="sq"></span>Ask / Anonymous</p>
			<h1>
				<span class="line"><span style="--d:0ms">Ask me anything.</span></span>			</h1>
			<p class="lede" use:reveal={240}>
				No account, no cookies, no IP kept. Your browser holds the only key to what you asked, so you can come back for the
				answer and nobody can trace it to you. Not even me.
			</p>
		</div>
		<dl class="spec" use:reveal={160}>
			<div><dt>Answered</dt><dd use:countUp={{ to: totalPast + totalRooms }}>{totalPast + totalRooms}</dd></div>
			<div><dt>Sessions</dt><dd use:countUp={{ to: sessionCount }}>{sessionCount}</dd></div>
			<div><dt>Stored about you</dt><dd>0 B</dd></div>
			<div><dt>Trackers</dt><dd>0</dd></div>
			<div>
				<dt>Status</dt>
				<dd class="status" class:live={openCount > 0}>
					<span class="led"></span>{openCount > 1 ? `${openCount} rooms open` : openCount ? 'Open' : 'Closed'}
				</dd>
			</div>
		</dl>
	</header>

	<!-- 01 ROOMS: just the way in to each open one; asking happens on the room's own page -->
	<section class="sec" use:reveal>
		{#if data.live.length}
			<SectionHead
				index="01"
				label={openCount > 1 ? 'Live rooms' : openCount ? 'Live room' : 'Latest room'}
				title={data.live.length > 1 ? 'Pick a room' : 'Step into the room'}
				id="now-h"
			/>
			<div class="entries" class:many={data.live.length > 1}>
				{#each data.live as r (r.slug)}
					<article class="entry" class:live={r.open}>
						<span class="tick tl" aria-hidden="true"></span><span class="tick br" aria-hidden="true"></span>
						<span class="state"><span class="led"></span>{r.open ? 'Taking questions' : 'Closed for new questions'}</span>
						<button class="chip share" onclick={() => shareCard(r)} aria-label="Share {r.name}"><Share2 size={12} /> Share</button>
						<a class="rname hit" href="/ask/{r.slug}" data-sveltekit-preload-code="eager" data-sveltekit-preload-data="hover">{r.name}</a>
						<span class="nums">
							<span><b>{pad(r.stats.asked)}</b> asked</span>
							<span><b>{pad(r.stats.answered)}</b> answered</span>
							<span>{r.public ? 'Answers public' : 'Answers private'}</span>
							<span>{fmtDate(r.createdAt)}</span>
						</span>
						<span class="cta" aria-hidden="true">
							{r.open ? 'Ask a question' : r.public ? 'Read the answers' : 'Open the room'}
							<span class="arr"><ArrowRight size={18} /></span>
						</span>
					</article>
				{/each}
			</div>
		{:else}
			<SectionHead index="01" label="Room" title="No room is open right now" id="now-h" />
			<div class="empty-room">
				<p>
					{data.offline ? 'The question box is having a moment. Try again in a bit.' : 'The next one opens when I post it on the channel.'}
				</p>
				<a class="chip" href="https://t.me/Dagmawi_Babi" rel="noreferrer noopener" target="_blank">
					Follow on Telegram <span class="arr"><ArrowUpRight size={13} /></span>
				</a>
			</div>
		{/if}
	</section>

	<!-- YOUR ROOMS (only when this browser has asked) -->
	<MyRooms index="+" />

	<!-- 02 PROTOCOL -->
	<section class="sec" use:reveal>
		<SectionHead index="02" label="Protocol" title="How it stays anonymous" id="protocol" />
		<Pledge />
	</section>

	<!-- 03 ARCHIVE -->
	<section class="sec archive" aria-labelledby="arch-h">
		<SectionHead index="03" label="Archive" title="Everything I’ve been asked" id="arch-h">
			<label class="search" class:active={!!q}>
				<Search size={14} />
				<input type="search" placeholder="Search questions & answers" bind:value={query} />
				{#if q}
					<button class="clear" aria-label="Clear search" onclick={() => (query = '')}><X size={13} /></button>
				{/if}
			</label>
		</SectionHead>
		{#if q}<p class="found">{pad(hits)} {hits === 1 ? 'result' : 'results'} for “{query.trim()}”</p>{/if}

		{#each rooms as r (r.slug)}
			<article class="session">
				<aside>
					<span class="sidx">S/{pad(r.no)}</span>
					<time>{fmtDate(r.createdAt)}</time>
					<h3><a href="/ask/{r.slug}">{r.name}</a></h3>
					<span class="cnt">{pad(r.qa.filter((x) => x.answer).length)} answered</span>
				</aside>
				<div class="body">
					<QAList qa={q || expanded[r.slug] ? r.qa : r.qa.slice(0, PREVIEW)} onshare={(x) => shareRoom(r.name, x)} />
					{#if !q && r.qa.length > PREVIEW}
						<button class="more" onclick={() => (expanded[r.slug] = !expanded[r.slug])}>
							<span class="pm" class:open={expanded[r.slug]}></span>
							{expanded[r.slug] ? 'Show fewer' : `Show all ${r.qa.length}`}
						</button>
					{/if}
				</div>
			</article>
		{/each}

		{#each sessions as s (s.id)}
			{@const key = 't' + s.id}
			{@const shown = q || expanded[key] ? s.answers : s.answers.slice(0, PREVIEW)}
			<article class="session">
				<aside>
					<span class="sidx">S/{pad(s.no)}</span>
					<time>{fmtDate(s.date)}</time>
					<h3><a href="/ask/{s.id}">{firstLine(s.prompt)}</a></h3>
					<span class="cnt">{pad(s.answers.length)} {s.answers.length === 1 ? 'question' : 'questions'}</span>
					<a class="src" href={postUrl(s.id)} target="_blank" rel="noreferrer noopener">
						Original post <span class="arr"><ArrowUpRight size={12} /></span>
					</a>
				</aside>
				<div class="body">
					<div class="cards">
						{#each shown as a, i (a.id)}
							<div use:reveal={(i % 2) * 70}>
								<QACard
									questions={a.questions}
									answer={a.answer}
									href={postUrl(a.id)}
									label={`Q.${pad(position.get(a.id) ?? 0)}`}
									permalink="/ask/q/{a.id}"
									onshare={() => sharePast(s, a)}
								/>
							</div>
						{/each}
					</div>
					{#if !q && s.answers.length > PREVIEW}
						<button class="more" onclick={() => (expanded[key] = !expanded[key])}>
							<span class="pm" class:open={expanded[key]}></span>
							{expanded[key] ? 'Show fewer' : `Show all ${s.answers.length}`}
						</button>
					{/if}
				</div>
			</article>
		{/each}

		{#if q && !hits}<p class="found">Nothing yet. Maybe ask it?</p>{/if}
	</section>

	<footer class="foot">
		<span>dagmawibabi.com/ask</span>
		<span>No logs · No trackers · No accounts</span>
	</footer>
</div>

<ShareDialog bind:open={shareOpen} qa={shareQA} />
<RoomShareDialog bind:open={roomShareOpen} room={roomToShare} />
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

	/* ---------- hero ---------- */
	.hero {
		display: grid;
		grid-template-columns: minmax(0, 8fr) minmax(0, 4fr);
		gap: 40px;
		align-items: end;
		padding: clamp(48px, 9vw, 120px) 0 56px;
		border-top: 1px solid var(--line);
	}
	.kicker {
		display: flex;
		align-items: center;
		gap: 10px;
		margin: 0 0 28px;
		font: 500 11px var(--mono);
		letter-spacing: 0.1em;
		text-transform: uppercase;
		color: var(--mute);
	}
	.sq {
		width: 8px;
		height: 8px;
		background: var(--accent);
	}
	h1 {
		margin: 0;
		font: 400 clamp(40px, 6.6vw, 88px) / 1 var(--sans);
		letter-spacing: -0.045em;
	}
	.line {
		display: block;
		overflow: hidden;
		padding-bottom: 0.08em;
	}
	.line > span {
		display: inline-block;
		animation: rise 0.9s var(--ease) both;
		animation-delay: var(--d);
	}
	@keyframes rise {
		from {
			transform: translateY(105%);
		}
	}
	.lede {
		max-width: 56ch;
		margin: 28px 0 0;
		font-size: 17px;
		line-height: 1.65;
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
		padding: 11px 0;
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
		letter-spacing: -0.02em;
	}
	.status {
		display: flex;
		align-items: center;
		gap: 8px;
		font: 500 12px var(--mono);
		text-transform: uppercase;
		letter-spacing: 0.06em;
		color: var(--mute);
	}
	.led {
		width: 7px;
		height: 7px;
		background: var(--mute);
	}
	.status.live {
		color: var(--ok);
	}
	.status.live .led {
		background: var(--ok);
		animation: led 1.6s ease-in-out infinite;
	}
	@keyframes led {
		50% {
			opacity: 0.25;
		}
	}

	/* ---------- sections ---------- */
	.sec {
		margin-top: 72px;
	}
	.chip {
		display: inline-flex;
		align-items: center;
		gap: 7px;
		background: none;
		border: 1px solid var(--line-strong);
		color: var(--ink-2);
		padding: 8px 12px;
		font: 500 10.5px var(--mono);
		letter-spacing: 0.06em;
		text-transform: uppercase;
		text-decoration: none;
		cursor: pointer;
		white-space: nowrap;
		transition:
			border-color 0.2s,
			color 0.2s,
			background-color 0.2s;
	}
	.chip:hover {
		border-color: var(--ink);
		color: var(--ink);
	}
	.arr {
		display: inline-flex;
		transition: transform 0.25s var(--ease);
	}
	.chip:hover .arr,
	.src[target]:hover .arr {
		transform: translate(2px, -2px);
	}
	.src:not([target]):hover .arr {
		transform: translateX(3px);
	}
	.empty-room {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 16px;
		padding: 28px;
		border: 1px solid var(--line-strong);
		background: repeating-linear-gradient(-45deg, transparent 0 10px, var(--line) 10px 11px);
	}
	.empty-room p {
		margin: 0;
		color: var(--ink-2);
		background: var(--paper);
		padding: 4px 8px;
	}
	.empty-room .chip {
		background: var(--paper);
	}
	.entry {
		position: relative;
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto;
		grid-template-areas:
			'state share'
			'name cta'
			'nums cta';
		gap: 10px 32px;
		align-items: center;
		padding: clamp(22px, 3vw, 36px);
		border: 1px solid var(--line-strong);
		background: var(--card);
		overflow: hidden;
		transition: border-color 0.25s var(--ease);
	}
	/* several rooms: two to a row, an odd one out takes the full width */
	.entries {
		display: grid;
		gap: 12px;
	}
	.entries.many {
		grid-template-columns: repeat(2, minmax(0, 1fr));
	}
	.many .entry:not(:last-child:nth-child(odd)) {
		grid-template-columns: minmax(0, 1fr) auto;
		grid-template-rows: auto 1fr auto auto;
		grid-template-areas:
			'state share'
			'name name'
			'nums nums'
			'cta cta';
	}
	.many .entry:not(:last-child:nth-child(odd)) .cta {
		justify-content: space-between;
		margin-top: 8px;
	}
	.many .rname {
		align-self: start;
		font-size: clamp(28px, 3.2vw, 42px);
	}
	/* the link covers the whole card; the share button sits above it */
	.hit {
		color: inherit;
		text-decoration: none;
	}
	.hit::before {
		content: '';
		position: absolute;
		inset: 0;
		z-index: 1;
	}
	.hit:focus-visible {
		outline: none;
	}
	.hit:focus-visible::before {
		outline: 1.5px solid var(--accent);
		outline-offset: -4px;
	}
	.share {
		grid-area: share;
		justify-self: end;
		position: relative;
		z-index: 2;
	}
	.entry::after {
		content: '';
		position: absolute;
		left: 0;
		bottom: 0;
		height: 2px;
		width: 0;
		background: var(--accent);
		transition: width 0.6s var(--ease);
	}
	.entry:hover {
		border-color: var(--ink);
	}
	.entry:hover::after {
		width: 100%;
	}
	.entry .tick {
		position: absolute;
		width: 10px;
		height: 10px;
		border: solid var(--accent);
		opacity: 0;
		transition:
			opacity 0.25s,
			width 0.35s var(--ease),
			height 0.35s var(--ease);
	}
	.entry .tl {
		top: -1px;
		left: -1px;
		border-width: 2px 0 0 2px;
	}
	.entry .br {
		bottom: -1px;
		right: -1px;
		border-width: 0 2px 2px 0;
	}
	.entry:hover .tick {
		opacity: 1;
		width: 26px;
		height: 26px;
	}
	.state {
		grid-area: state;
		display: flex;
		align-items: center;
		gap: 8px;
		font: 500 11px var(--mono);
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: var(--mute);
	}
	.entry.live .state {
		color: var(--ok);
	}
	.entry.live .led {
		background: var(--ok);
		animation: led 1.6s ease-in-out infinite;
	}
	.rname {
		grid-area: name;
		font: 400 clamp(30px, 4.4vw, 56px) / 1.05 var(--sans);
		letter-spacing: -0.035em;
		overflow-wrap: anywhere;
	}
	.nums {
		grid-area: nums;
		display: flex;
		flex-wrap: wrap;
		gap: 6px 22px;
		font: 500 10.5px var(--mono);
		letter-spacing: 0.06em;
		text-transform: uppercase;
		color: var(--mute);
	}
	.nums b {
		font-weight: 500;
		color: var(--ink);
	}
	.many .entry:last-child:nth-child(odd) {
		grid-column: 1 / -1;
	}
	.cta {
		grid-area: cta;
		display: inline-flex;
		align-items: center;
		gap: 12px;
		padding: 16px 22px;
		background: var(--accent);
		color: #fff;
		font: 500 15px var(--sans);
		white-space: nowrap;
	}
	.entry:not(.live) .cta {
		background: var(--ink);
		color: var(--paper);
	}
	.cta .arr {
		transition: transform 0.3s var(--ease);
	}
	.entry:hover .cta .arr {
		transform: translateX(5px);
	}
	@media (max-width: 720px) {
		.entries.many {
			grid-template-columns: minmax(0, 1fr);
		}
		.entry {
			grid-template-columns: minmax(0, 1fr) auto;
			grid-template-areas:
				'state share'
				'name name'
				'nums nums'
				'cta cta';
		}
		.cta {
			justify-content: space-between;
			margin-top: 8px;
		}
	}

	/* ---------- archive ---------- */
	.search {
		position: relative;
		display: flex;
		align-items: center;
		gap: 8px;
		width: min(320px, 80vw);
		padding: 8px 0;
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
	.search:focus-within {
		color: var(--ink);
	}
	.search input {
		flex: 1;
		min-width: 0;
		background: none;
		border: 0;
		outline: none;
		color: var(--ink);
		font: 300 14px var(--sans);
	}
	.search input::-webkit-search-cancel-button {
		display: none;
	}
	.clear {
		display: inline-flex;
		background: none;
		border: 0;
		padding: 2px;
		color: var(--mute);
		cursor: pointer;
	}
	.clear:hover {
		color: var(--ink);
	}
	.found {
		margin: 0 0 8px;
		font: 11px var(--mono);
		letter-spacing: 0.04em;
		text-transform: uppercase;
		color: var(--mute);
	}
	.session {
		display: grid;
		grid-template-columns: minmax(0, 3fr) minmax(0, 9fr);
		gap: 24px;
		padding: 28px 0 32px;
		border-top: 1px solid var(--line-strong);
	}
	.session aside {
		position: sticky;
		top: 20px;
		align-self: start;
		display: grid;
		gap: 8px;
	}
	.sidx {
		font: 500 11px var(--mono);
		color: var(--accent);
	}
	time,
	.cnt {
		font: 500 10.5px var(--mono);
		letter-spacing: 0.06em;
		text-transform: uppercase;
		color: var(--mute);
	}
	.session h3 {
		margin: 4px 0;
		font: 400 18px/1.3 var(--sans);
		letter-spacing: -0.015em;
	}
	.session h3 a {
		color: inherit;
		text-decoration: none;
		background: linear-gradient(var(--accent), var(--accent)) 0 100% / 0 1px no-repeat;
		transition: background-size 0.35s var(--ease);
	}
	.session h3 a:hover {
		background-size: 100% 1px;
	}
	.src {
		display: inline-flex;
		align-items: center;
		gap: 4px;
		width: fit-content;
		margin-top: 6px;
		font: 500 10.5px var(--mono);
		letter-spacing: 0.06em;
		text-transform: uppercase;
		color: var(--ink-2);
		text-decoration: none;
		transition: color 0.2s;
	}
	.src:hover {
		color: var(--accent);
	}
	.cards {
		columns: 2 320px;
		column-gap: 12px;
	}
	.more {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 10px;
		width: 100%;
		margin-top: 4px;
		padding: 13px;
		background: none;
		border: 1px dashed var(--line-strong);
		color: var(--ink-2);
		font: 500 11px var(--mono);
		letter-spacing: 0.06em;
		text-transform: uppercase;
		cursor: pointer;
		transition:
			border-color 0.2s,
			background-color 0.2s,
			color 0.2s;
	}
	.more:hover {
		border-style: solid;
		border-color: var(--ink);
		background: var(--ink);
		color: var(--paper);
	}
	.pm {
		position: relative;
		width: 10px;
		height: 10px;
	}
	.pm::before,
	.pm::after {
		content: '';
		position: absolute;
		inset: 4.5px 0 auto;
		height: 1px;
		background: currentColor;
		transition: transform 0.3s var(--ease);
	}
	.pm::after {
		transform: rotate(90deg);
	}
	.pm.open::after {
		transform: rotate(0);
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

	@media (max-width: 860px) {
		.hero {
			grid-template-columns: 1fr;
		}
		.session {
			grid-template-columns: 1fr;
			gap: 16px;
		}
		.session aside {
			position: static;
		}
	}
</style>
