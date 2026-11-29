<script lang="ts">
	// One poll: question, animated result bars, voters, reactions, context posts and its Telegram link.
	import { slide } from 'svelte/transition';
	import { ArrowUpRight, Users, MessageSquareText, ChevronDown } from 'lucide-svelte';
	import RichText from '../rich_text.svelte';
	import PollBars from './poll_bars.svelte';
	import { fmtDate, postUrl, relative, compact, CHANNEL } from '$lib/channel';
	import { catLabel, gap, winners } from './poll';
	import type { Poll, Category } from './poll';

	let { poll, onCategory }: { poll: Poll; onCategory?: (c: Category) => void } = $props();

	let open = $state(false);
	const tie = $derived(winners(poll).length > 1);
	const close = $derived(!tie && poll.n >= 30 && gap(poll) < 4);
	const REL = { reply: 'The post it answered', before: 'Posted just before', after: 'Dag, after the vote' } as const;
	const reduced = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
</script>

<article class="card">
	<header class="meta">
		<button class="cat" onclick={() => onCategory?.(poll.cat)} disabled={!onCategory} title="Show {catLabel(poll.cat)} polls">
			{catLabel(poll.cat)}
		</button>
		<span class="dot" aria-hidden="true"></span>
		<time datetime={poll.date} title={relative(poll.date)}>{fmtDate(poll.date)}</time>
		<span class="flags">
			{#if tie}<span class="flag hot">Tie</span>{:else if close}<span class="flag hot">Photo finish</span>{/if}
			{#if poll.multi}<span class="flag" title="Voters could pick more than one option">Multi</span>{/if}
			{#if poll.closed}<span class="flag">Closed</span>{/if}
			{#if poll.spicy}<span class="flag">18+</span>{/if}
		</span>
	</header>

	<h3 class="q">{poll.q || 'Untitled poll'}</h3>
	{#if poll.note}<RichText segments={poll.note} class="note" />{/if}

	<div class="mt-5">
		<PollBars {poll} max={6} />
	</div>

	<footer class="foot">
		<span class="stat" title="{poll.n.toLocaleString()} people voted">
			<Users size={13} />
			<strong>{poll.n.toLocaleString()}</strong> voter{poll.n === 1 ? '' : 's'}
		</span>
		{#if poll.r}
			<span class="stat" title="{poll.r} reactions">
				<span class="emoji">{poll.emoji?.slice(0, 2).join('')}</span>
				{compact.format(poll.r)}
			</span>
		{/if}
		{#if poll.ctx?.length}
			<button class="stat ctx-btn" class:on={open} onclick={() => (open = !open)} aria-expanded={open}>
				<MessageSquareText size={13} /> Context
				<ChevronDown size={13} class="chev" />
			</button>
		{/if}
		<a class="tg" href={postUrl(poll.id)} target="_blank" rel="noopener noreferrer" aria-label="Open poll on Telegram">
			t.me/{CHANNEL}/{poll.id}<ArrowUpRight size={12} class="arr" />
		</a>
	</footer>

	{#if open && poll.ctx}
		<div class="ctx" transition:slide={{ duration: reduced() ? 0 : 280 }}>
			{#each poll.ctx as c (c.id)}
				<div class="ctx-item">
					<p class="ctx-head">
						<span>{REL[c.rel]}</span>
						<a href={postUrl(c.id)} target="_blank" rel="noopener noreferrer">{fmtDate(c.date)} · t.me/{CHANNEL}/{c.id}</a>
					</p>
					<RichText segments={c.s} class="ctx-body" />
				</div>
			{/each}
		</div>
	{/if}
</article>

<style>
	.card {
		position: relative;
		display: flex;
		flex-direction: column;
		width: 100%;
		padding: 20px 20px 16px;
		border-radius: 20px;
		border: 1px solid var(--p-line);
		background: var(--p-surface);
		transition:
			transform 0.35s cubic-bezier(0.2, 0.8, 0.2, 1),
			border-color 0.25s,
			box-shadow 0.35s;
	}
	.card:hover {
		transform: translateY(-3px);
		border-color: var(--p-line-strong);
		box-shadow: 0 18px 40px -28px rgb(0 0 0 / 0.45);
	}
	@media (prefers-reduced-motion: reduce) {
		.card,
		.card:hover {
			transform: none;
			transition: none;
		}
	}
	.meta {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 8px;
		font-family: 'JetBrains Mono', ui-monospace, monospace;
		font-size: 10.5px;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: var(--p-muted);
	}
	.cat {
		letter-spacing: inherit;
		text-transform: inherit;
		color: var(--p-ink);
		transition: color 0.2s;
	}
	.cat:not(:disabled):hover {
		color: var(--p-hot);
	}
	.dot {
		width: 3px;
		height: 3px;
		border-radius: 50%;
		background: currentColor;
		opacity: 0.6;
	}
	.flags {
		display: flex;
		gap: 4px;
		margin-left: auto;
	}
	.flag {
		padding: 2px 7px;
		border-radius: 999px;
		border: 1px solid var(--p-line);
		font-size: 9.5px;
	}
	.flag.hot {
		border-color: color-mix(in oklab, var(--p-hot) 45%, transparent);
		color: var(--p-hot);
	}
	.q {
		margin-top: 12px;
		font-size: 18px;
		line-height: 1.32;
		font-weight: 600;
		letter-spacing: -0.015em;
		overflow-wrap: anywhere;
		white-space: pre-line;
	}
	.card :global(.note) {
		margin-top: 8px;
		font-size: 13.5px;
		line-height: 1.5;
		color: var(--p-muted);
	}
	.foot {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 6px 14px;
		margin-top: 18px;
		padding-top: 14px;
		border-top: 1px dashed var(--p-line);
		font-size: 12px;
		color: var(--p-muted);
	}
	.stat {
		display: inline-flex;
		align-items: center;
		gap: 5px;
	}
	.stat strong {
		color: var(--p-ink);
		font-weight: 600;
		font-variant-numeric: tabular-nums;
	}
	.emoji {
		font-size: 13px;
		letter-spacing: -2px;
	}
	.ctx-btn {
		transition: color 0.2s;
	}
	.ctx-btn:hover,
	.ctx-btn.on {
		color: var(--p-ink);
	}
	.ctx-btn :global(.chev) {
		transition: transform 0.3s cubic-bezier(0.2, 0.8, 0.2, 1);
	}
	.ctx-btn.on :global(.chev) {
		transform: rotate(180deg);
	}
	.tg {
		display: inline-flex;
		align-items: center;
		gap: 3px;
		margin-left: auto;
		font-family: 'JetBrains Mono', ui-monospace, monospace;
		font-size: 11px;
		transition: color 0.2s;
	}
	.tg:hover {
		color: var(--p-ink);
	}
	.tg :global(.arr) {
		transition: transform 0.25s cubic-bezier(0.2, 0.8, 0.2, 1);
	}
	.tg:hover :global(.arr) {
		transform: translate(2px, -2px);
	}
	.ctx {
		display: grid;
		gap: 10px;
		margin-top: 14px;
	}
	.ctx-item {
		padding: 12px 14px;
		border-radius: 12px;
		background: var(--p-wash);
		border-left: 2px solid var(--p-hot);
	}
	.ctx-head {
		display: flex;
		flex-wrap: wrap;
		justify-content: space-between;
		gap: 4px 10px;
		margin-bottom: 6px;
		font-family: 'JetBrains Mono', ui-monospace, monospace;
		font-size: 10px;
		letter-spacing: 0.06em;
		text-transform: uppercase;
		color: var(--p-muted);
	}
	.ctx-head span {
		color: var(--p-ink);
	}
	.ctx-head a {
		text-transform: none;
		letter-spacing: 0;
		transition: color 0.2s;
	}
	.ctx-head a:hover {
		color: var(--p-ink);
	}
	.card :global(.ctx-body) {
		font-size: 13.5px;
		line-height: 1.55;
	}
	button:focus-visible,
	a:focus-visible {
		outline: 2px solid var(--p-cool);
		outline-offset: 2px;
		border-radius: 4px;
	}
</style>
