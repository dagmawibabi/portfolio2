<script lang="ts">
	// A headline stat ("Closest race", "Landslide"...) with the poll behind it.
	import { ArrowUpRight } from 'lucide-svelte';
	import PollBars from './poll_bars.svelte';
	import { spotlight } from '../motion';
	import { fmtDate, postUrl, CHANNEL } from '$lib/channel';
	import type { Poll } from './poll';

	let { label, value, unit = '', poll, index = 0 }: { label: string; value: string; unit?: string; poll: Poll; index?: number } =
		$props();
</script>

<article class="hl" use:spotlight>
	<p class="label"><span class="n">0{index + 1}</span>{label}</p>
	<p class="value">{value}<span class="unit">{unit}</span></p>
	<h3 class="q">{poll.q}</h3>
	<div class="mt-4">
		<PollBars {poll} size="sm" max={4} />
	</div>
	<p class="foot">
		<time datetime={poll.date}>{fmtDate(poll.date)}</time>
		<a href={postUrl(poll.id)} target="_blank" rel="noopener noreferrer">t.me/{CHANNEL}/{poll.id}<ArrowUpRight size={11} /></a>
	</p>
</article>

<style>
	.hl {
		position: relative;
		display: flex;
		flex-direction: column;
		width: 100%;
		padding: 20px;
		border-radius: 22px;
		border: 1px solid var(--p-line);
		background: var(--p-surface);
		overflow: hidden;
		transition:
			transform 0.35s cubic-bezier(0.2, 0.8, 0.2, 1),
			border-color 0.25s;
	}
	.hl::before {
		content: '';
		position: absolute;
		inset: 0;
		background: radial-gradient(260px circle at var(--mx, 50%) var(--my, -40%), color-mix(in oklab, var(--p-hot) 12%, transparent), transparent 70%);
		opacity: 0;
		transition: opacity 0.4s;
		pointer-events: none;
	}
	.hl:hover {
		transform: translateY(-4px);
		border-color: var(--p-line-strong);
	}
	.hl:hover::before {
		opacity: 1;
	}
	@media (prefers-reduced-motion: reduce) {
		.hl:hover {
			transform: none;
		}
	}
	.label {
		display: flex;
		align-items: center;
		gap: 8px;
		font-family: 'JetBrains Mono', ui-monospace, monospace;
		font-size: 10.5px;
		letter-spacing: 0.14em;
		text-transform: uppercase;
		color: var(--p-muted);
	}
	.n {
		color: var(--p-hot);
	}
	.value {
		margin-top: 14px;
		font-family: 'Instrument Serif', Georgia, serif;
		font-size: 46px;
		line-height: 0.95;
		letter-spacing: -0.01em;
		font-variant-numeric: tabular-nums;
	}
	.unit {
		margin-left: 6px;
		font-family: 'JetBrains Mono', ui-monospace, monospace;
		font-size: 11px;
		letter-spacing: 0.06em;
		color: var(--p-muted);
	}
	.q {
		margin-top: 12px;
		font-size: 15px;
		font-weight: 600;
		line-height: 1.35;
		overflow-wrap: anywhere;
		display: -webkit-box;
		-webkit-line-clamp: 3;
		line-clamp: 3;
		-webkit-box-orient: vertical;
		overflow: hidden;
	}
	.foot {
		display: flex;
		flex-wrap: wrap;
		justify-content: space-between;
		gap: 4px 10px;
		margin-top: auto;
		padding-top: 16px;
		font-family: 'JetBrains Mono', ui-monospace, monospace;
		font-size: 10.5px;
		color: var(--p-muted);
	}
	.foot a {
		display: inline-flex;
		align-items: center;
		gap: 2px;
		transition: color 0.2s;
	}
	.foot a:hover {
		color: var(--p-ink);
	}
	a:focus-visible {
		outline: 2px solid var(--p-cool);
		outline-offset: 2px;
	}
</style>
