<script lang="ts">
	import { ArrowUpRight, Share2 } from 'lucide-svelte';

	let {
		questions,
		answer,
		href = null,
		label = null,
		permalink = null,
		onshare = null
	}: {
		questions: string[];
		answer: string | null;
		href?: string | null;
		label?: string | null;
		permalink?: string | null;
		onshare?: (() => void) | null;
	} = $props();
</script>

<article class="card">
	<span class="tick tl" aria-hidden="true"></span><span class="tick br" aria-hidden="true"></span>
	<header>
		{#if permalink}
			<a class="perma" href={permalink}>{label ?? 'Q'}{questions.length > 1 ? ` · ${questions.length} questions` : ''}</a>
		{:else}
			<span>{label ?? 'Q'}{questions.length > 1 ? ` · ${questions.length} questions` : ''}</span>
		{/if}
		<span class="acts">
			{#if href}
				<a {href} target="_blank" rel="noreferrer noopener" aria-label="Original post on Telegram">
					Source <ArrowUpRight size={11} />
				</a>
			{/if}
			{#if onshare && answer}
				<button type="button" class="share" onclick={onshare} aria-label="Share this answer" title="Share">
					<Share2 size={12} /><span>Share</span>
				</button>
			{/if}
		</span>
	</header>
	<div class="ask">
		{#each questions as q, i (i)}
			<p class="q">
				{#if questions.length > 1}<span class="n">{String(i + 1).padStart(2, '0')}</span>{/if}<span>{q}</span>
			</p>
		{/each}
	</div>
	{#if answer}
		<div class="reply">
			<span class="who">A</span>
			<p class="a">{answer}</p>
		</div>
	{:else}
		<p class="pending"><span class="blink"></span>Waiting for an answer</p>
	{/if}
</article>

<style>
	.card {
		position: relative;
		break-inside: avoid;
		margin: 0 0 12px;
		background: var(--card);
		border: 1px solid var(--line-strong);
		transition:
			border-color 0.25s var(--ease),
			transform 0.35s var(--ease),
			background-color 0.25s;
	}
	.card:hover {
		border-color: var(--ink);
		z-index: 1;
	}
	/* corner ticks that stretch on hover */
	.tick {
		position: absolute;
		width: 9px;
		height: 9px;
		border-color: var(--accent);
		border-style: solid;
		opacity: 0;
		transition:
			opacity 0.25s,
			width 0.35s var(--ease),
			height 0.35s var(--ease);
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
	.card:hover .tick {
		opacity: 1;
		width: 22px;
		height: 22px;
	}
	header {
		display: flex;
		justify-content: space-between;
		align-items: center;
		padding: 9px 16px;
		border-bottom: 1px solid var(--line);
		font: 500 10.5px var(--mono);
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: var(--mute);
	}
	header a {
		display: inline-flex;
		align-items: center;
		gap: 3px;
		color: inherit;
		text-decoration: none;
		transition: color 0.2s;
	}
	header a :global(svg) {
		transition: transform 0.25s var(--ease);
	}
	header a:hover {
		color: var(--accent);
	}
	.acts {
		display: inline-flex;
		align-items: center;
		gap: 14px;
	}
	.perma:hover {
		color: var(--ink);
	}
	.share {
		display: inline-flex;
		align-items: center;
		gap: 5px;
		padding: 0;
		background: none;
		border: 0;
		color: inherit;
		font: inherit;
		letter-spacing: inherit;
		text-transform: inherit;
		cursor: pointer;
		transition: color 0.2s;
	}
	.share span {
		max-width: 0;
		overflow: hidden;
		transition: max-width 0.3s var(--ease);
	}
	.card:hover .share span,
	.share:focus-visible span {
		max-width: 60px;
	}
	.share:hover {
		color: var(--accent);
	}
	@media (hover: none) {
		.share span {
			max-width: 60px;
		}
	}
	header a:hover :global(svg) {
		transform: translate(2px, -2px);
	}
	.ask {
		padding: 14px 16px 16px;
		display: grid;
		gap: 10px;
	}
	.q {
		display: flex;
		gap: 10px;
		margin: 0;
		font-size: 15.5px;
		line-height: 1.5;
		font-weight: 400;
		color: var(--ink);
		white-space: pre-wrap;
		overflow-wrap: anywhere;
	}
	.n {
		flex: none;
		font: 500 11px/24px var(--mono);
		color: var(--accent);
	}
	.reply {
		position: relative;
		display: grid;
		grid-template-columns: 22px 1fr;
		gap: 0 10px;
		padding: 14px 16px 16px;
		border-top: 1px dashed var(--line-strong);
		background: var(--paper-2);
	}
	.reply::before {
		content: '';
		position: absolute;
		left: -1px;
		top: -1px;
		width: 2px;
		height: 0;
		background: var(--accent);
		transition: height 0.45s var(--ease);
	}
	.card:hover .reply::before {
		height: calc(100% + 2px);
	}
	.who {
		font: 500 11px/24px var(--mono);
		color: var(--mute);
	}
	.a {
		margin: 0;
		font-size: 15px;
		line-height: 1.6;
		color: var(--ink-2);
		white-space: pre-wrap;
		overflow-wrap: anywhere;
	}
	.pending {
		display: flex;
		align-items: center;
		gap: 8px;
		margin: 0;
		padding: 11px 16px;
		border-top: 1px dashed var(--line-strong);
		font: 11px var(--mono);
		text-transform: uppercase;
		letter-spacing: 0.06em;
		color: var(--mute);
	}
	.blink {
		width: 6px;
		height: 6px;
		background: var(--accent);
		animation: blink 1.4s steps(2, start) infinite;
	}
	@keyframes blink {
		to {
			visibility: hidden;
		}
	}
</style>
