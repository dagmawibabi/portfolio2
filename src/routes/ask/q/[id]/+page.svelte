<script lang="ts">
	import { ArrowLeft, ArrowRight, ArrowUpRight, Share2 } from 'lucide-svelte';
	import { Toaster } from 'svelte-sonner';
	import SiteNav from '../../../../components/channel_components/site_nav.svelte';
	import { reveal } from '../../../../components/channel_components/motion';
	import ShareDialog from '../../ShareDialog.svelte';
	import config from '$lib/blog-config.json';
	import { qaUrl, type ShareQA } from '$lib/ask/share-card';

	let { data } = $props();
	const qa = $derived(data.qa);

	let shareOpen = $state(false);
	const shareQA = $derived<ShareQA>({
		id: qa.id,
		questions: qa.questions,
		answer: qa.answer,
		date: qa.date,
		session: qa.session,
		number: qa.number
	});

	const pad = (n: number) => String(n).padStart(2, '0');
	const date = $derived(
		qa.date ? new Intl.DateTimeFormat('en', { day: '2-digit', month: 'short', year: 'numeric' }).format(new Date(qa.date)) : ''
	);
	const title = $derived(qa.questions[0].length > 80 ? qa.questions[0].slice(0, 77).trimEnd() + '…' : qa.questions[0]);
	const description = $derived(qa.answer.length > 180 ? qa.answer.slice(0, 177).trimEnd() + '…' : qa.answer);
	const ogImage = $derived(new URL(qa.og, config.shareUrl).href);
</script>

<svelte:head>
	<title>“{title}” · Ask Dagmawi Babi</title>
	<meta name="description" content={description} />
	<link rel="canonical" href={qaUrl(qa.id)} />
	<meta property="og:type" content="article" />
	<meta property="og:title" content={`“${title}”`} />
	<meta property="og:description" content={description} />
	<meta property="og:url" content={qaUrl(qa.id)} />
	<meta property="og:image" content={ogImage} />
	<meta property="og:image:width" content="1200" />
	<meta property="og:image:height" content="630" />
	<meta name="twitter:card" content="summary_large_image" />
	<meta name="twitter:title" content={`“${title}”`} />
	<meta name="twitter:description" content={description} />
	<meta name="twitter:image" content={ogImage} />
</svelte:head>

<div class="shell">
	<SiteNav />
</div>

<div class="shell frame">
	<nav class="crumbs">
		<a href="/ask" class="back"><span class="arr l"><ArrowLeft size={13} /></span> All questions</a>
		<span class="path">Ask / {qa.session}{qa.number ? ` / Q.${pad(qa.number)}` : ''}</span>
	</nav>

	<article class="qa">
		<span class="tick tl" aria-hidden="true"></span><span class="tick br" aria-hidden="true"></span>
		<header>
			<span><span class="sq"></span>Asked anonymously{date ? ` · ${date}` : ''}</span>
			{#if qa.number}<span class="num">Q.{pad(qa.number)}</span>{/if}
		</header>
		<div class="questions" class:small={qa.questions.length > 1 || qa.questions[0].length > 140}>
			{#each qa.questions as q, i (i)}
				<p class="line">
					<span style="--d:{i * 90}ms">
						{#if qa.questions.length > 1}<span class="n">{pad(i + 1)}</span>{/if}{q}
					</span>
				</p>
			{/each}
		</div>
		<div class="answer" use:reveal={200}>
			<span class="who">A</span>
			<p>{qa.answer}</p>
		</div>
		<footer>
			<button class="share" onclick={() => (shareOpen = true)}><Share2 size={15} /> Share card</button>
			{#if qa.source}
				<a class="src" href={qa.source} target="_blank" rel="noreferrer noopener">Original post <span class="arr"><ArrowUpRight size={12} /></span></a>
			{/if}
			<a class="ask" href="/ask">Ask your own <span class="arr"><ArrowRight size={14} /></span></a>
		</footer>
	</article>

	{#if qa.prev || qa.next}
		<nav class="pager">
			{#if qa.prev}<a href="/ask/q/{qa.prev}" class="prev"><span class="arr l"><ArrowLeft size={14} /></span> Previous</a>{:else}<span></span>{/if}
			{#if qa.next}<a href="/ask/q/{qa.next}" class="next">Next <span class="arr"><ArrowRight size={14} /></span></a>{/if}
		</nav>
	{/if}

	{#if qa.more.length}
		<section class="more" use:reveal>
			<header class="mh">
				<span class="tag"><span class="i">+</span> More from</span>
				<a href={qa.sessionHref}>{qa.session}</a>
			</header>
			<div class="grid">
				{#each qa.more as m (m.id)}
					<a class="mini" href="/ask/q/{m.id}">
						<p class="mq">{m.question}</p>
						<p class="ma">{m.answer}</p>
						<span class="go"><ArrowUpRight size={14} /></span>
					</a>
				{/each}
			</div>
		</section>
	{/if}

	<footer class="foot">
		<span>dagmawibabi.com/ask</span>
		<span>No logs · No trackers · No accounts</span>
	</footer>
</div>

<ShareDialog bind:open={shareOpen} qa={shareQA} />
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
		flex-wrap: wrap;
		justify-content: space-between;
		gap: 10px;
		padding: 28px 0;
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
	.path {
		max-width: 60ch;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.back:hover {
		color: var(--ink);
	}
	.arr {
		display: inline-flex;
		transition: transform 0.25s var(--ease);
	}
	a:hover > .arr {
		transform: translateX(3px);
	}
	a:hover > .arr.l {
		transform: translateX(-3px);
	}
	.src:hover > .arr {
		transform: translate(2px, -2px);
	}

	.qa {
		position: relative;
		max-width: 860px;
		margin: 24px auto 0;
		background: var(--card);
		border: 1px solid var(--line-strong);
	}
	.tick {
		position: absolute;
		width: 26px;
		height: 26px;
		border: solid var(--accent);
	}
	.tl {
		top: -1px;
		left: -1px;
		border-width: 2px 0 0 2px;
	}
	.br {
		bottom: -1px;
		right: -1px;
		border-width: 0 2px 2px 0;
	}
	.qa > header {
		display: flex;
		justify-content: space-between;
		align-items: center;
		padding: 14px 24px;
		border-bottom: 1px solid var(--line);
		font: 500 10.5px var(--mono);
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: var(--mute);
	}
	.qa > header > span:first-child {
		display: inline-flex;
		align-items: center;
		gap: 10px;
	}
	.sq {
		width: 8px;
		height: 8px;
		background: var(--accent);
	}
	.num {
		color: var(--accent);
	}
	.questions {
		display: grid;
		gap: 14px;
		padding: clamp(24px, 4vw, 44px) clamp(20px, 4vw, 44px) clamp(20px, 3vw, 32px);
	}
	.line {
		margin: 0;
		overflow: hidden;
		font: 400 clamp(24px, 3.4vw, 40px) / 1.2 var(--sans);
		letter-spacing: -0.025em;
		white-space: pre-wrap;
		overflow-wrap: anywhere;
	}
	.line > span {
		display: inline-block;
		animation: rise 0.8s var(--ease) both;
		animation-delay: var(--d);
	}
	.small .line {
		font-size: clamp(18px, 2vw, 23px);
		line-height: 1.4;
		letter-spacing: -0.01em;
	}
	.small .n {
		vertical-align: 0.1em;
	}
	@keyframes rise {
		from {
			transform: translateY(40%);
			opacity: 0;
		}
	}
	.n {
		margin-right: 14px;
		font: 500 13px var(--mono);
		color: var(--accent);
		vertical-align: 0.4em;
	}
	.answer {
		display: grid;
		grid-template-columns: 28px 1fr;
		gap: 0 12px;
		padding: clamp(20px, 3vw, 32px) clamp(20px, 4vw, 44px);
		border-top: 1px dashed var(--line-strong);
		background: var(--paper-2);
		position: relative;
	}
	.answer::before {
		content: '';
		position: absolute;
		left: -1px;
		top: 0;
		bottom: 0;
		width: 2px;
		background: var(--accent);
	}
	.who {
		font: 500 12px/30px var(--mono);
		color: var(--mute);
	}
	.answer p {
		margin: 0;
		font-size: clamp(16px, 1.6vw, 19px);
		line-height: 1.65;
		color: var(--ink-2);
		white-space: pre-wrap;
		overflow-wrap: anywhere;
	}
	.qa > footer {
		display: flex;
		flex-wrap: wrap;
		align-items: stretch;
		border-top: 1px solid var(--line);
	}
	.share,
	.src,
	.ask {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		padding: 14px 20px;
		font: 500 11px var(--mono);
		letter-spacing: 0.06em;
		text-transform: uppercase;
		text-decoration: none;
		transition:
			background-color 0.2s,
			color 0.2s;
	}
	.share {
		border: 0;
		background: var(--accent);
		color: #fff;
		cursor: pointer;
	}
	.share:active {
		transform: translateY(1px);
	}
	.src {
		color: var(--ink-2);
		border-right: 1px solid var(--line);
	}
	.src:hover {
		color: var(--accent);
	}
	.ask {
		margin-left: auto;
		color: var(--ink);
		border-left: 1px solid var(--line);
	}
	.ask:hover {
		background: var(--ink);
		color: var(--paper);
	}
	.pager {
		display: flex;
		justify-content: space-between;
		max-width: 860px;
		margin: 16px auto 0;
	}
	.pager a {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		padding: 10px 0;
		font: 500 11px var(--mono);
		letter-spacing: 0.06em;
		text-transform: uppercase;
		color: var(--mute);
		text-decoration: none;
		transition: color 0.2s;
	}
	.pager a:hover {
		color: var(--ink);
	}
	.more {
		margin-top: 72px;
	}
	.mh {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 12px;
		padding: 14px 0 18px;
		border-top: 1px solid var(--ink);
	}
	.tag {
		font: 500 11px var(--mono);
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: var(--mute);
	}
	.i {
		color: var(--accent);
	}
	.mh a {
		font: 400 22px/1.2 var(--sans);
		letter-spacing: -0.02em;
		color: var(--ink);
		text-decoration: none;
	}
	.grid {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
		gap: 1px;
		background: var(--line-strong);
		border: 1px solid var(--line-strong);
	}
	.mini {
		position: relative;
		display: block;
		padding: 18px 18px 40px;
		background: var(--paper);
		color: inherit;
		text-decoration: none;
		transition: background-color 0.2s;
	}
	.mini::after {
		content: '';
		position: absolute;
		left: 0;
		top: 0;
		height: 2px;
		width: 0;
		background: var(--accent);
		transition: width 0.45s var(--ease);
	}
	.mini:hover {
		background: var(--card);
	}
	.mini:hover::after {
		width: 100%;
	}
	.mq {
		margin: 0;
		font-size: 15px;
		font-weight: 400;
		line-height: 1.45;
		display: -webkit-box;
		-webkit-line-clamp: 3;
		line-clamp: 3;
		-webkit-box-orient: vertical;
		overflow: hidden;
	}
	.ma {
		margin: 10px 0 0;
		font-size: 13.5px;
		line-height: 1.55;
		color: var(--mute);
		display: -webkit-box;
		-webkit-line-clamp: 3;
		line-clamp: 3;
		-webkit-box-orient: vertical;
		overflow: hidden;
	}
	.go {
		position: absolute;
		right: 14px;
		bottom: 12px;
		color: var(--mute);
		transition:
			transform 0.25s var(--ease),
			color 0.2s;
	}
	.mini:hover .go {
		color: var(--accent);
		transform: translate(2px, -2px);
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
	@media (max-width: 560px) {
		.ask {
			margin-left: 0;
			border-left: 0;
		}
		.path {
			display: none;
		}
	}
</style>
