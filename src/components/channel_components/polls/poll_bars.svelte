<script lang="ts">
	// A poll's options as result bars that grow in the first time they scroll into view.
	// With `onPick` and `show = false` the rows are buttons and results stay hidden (guess mode).
	import { Check } from 'lucide-svelte';
	import { pct, fmtPct, winners } from './poll';
	import type { Poll } from './poll';

	let {
		poll,
		show = true,
		pick = null,
		onPick,
		size = 'md',
		max = 0
	}: {
		poll: Poll;
		show?: boolean;
		pick?: number | null;
		onPick?: (i: number) => void;
		size?: 'sm' | 'md';
		/** collapse long option lists to this many rows (0 = all) */
		max?: number;
	} = $props();

	const win = $derived(winners(poll));
	const interactive = $derived(!!onPick && !show);
	let expanded = $state(false);
	const rows = $derived.by(() => {
		const all = poll.o.map((o, i) => ({ text: o[0], votes: o[1], i }));
		if (!max || expanded || all.length <= max + 1) return all;
		// keep the winner visible even when it sits further down the list
		const head = all.slice(0, max);
		if (show && win.length && !head.some((r) => win.includes(r.i))) head[max - 1] = all[win[0]];
		return head;
	});
	const hidden = $derived(poll.o.length - rows.length);

	let inView = $state(false);
	// flip `go` a couple of frames after the rows exist, so the widths transition from zero
	let go = $state(false);
	$effect(() => {
		if (!(inView && show)) {
			go = false;
			return;
		}
		let r = requestAnimationFrame(() => (r = requestAnimationFrame(() => (go = true))));
		return () => cancelAnimationFrame(r);
	});
	function inview(node: HTMLElement) {
		const io = new IntersectionObserver(
			([e]) => {
				if (e.isIntersecting) {
					inView = true;
					io.disconnect();
				}
			},
			{ rootMargin: '0px 0px -6% 0px' }
		);
		io.observe(node);
		return { destroy: () => io.disconnect() };
	}
</script>

<div class="bars {size}" class:go class:guess={interactive} role={interactive ? "group" : "list"} use:inview>
	{#each rows as r, k (r.i)}
		{@const share = pct(poll, r.votes)}
		{@const isWin = show && win.includes(r.i)}
		{@const isPeek = poll.peek?.includes(r.i)}
		<svelte:element
			this={interactive ? 'button' : 'div'}
			role={interactive ? undefined : 'listitem'}
			class="row"
			class:win={isWin}
			class:peek={isPeek}
			class:picked={pick === r.i}
			style="--w:{share}%; --k:{k}"
			onclick={interactive ? () => onPick?.(r.i) : undefined}
			aria-label={interactive ? `Pick: ${r.text}` : undefined}
		>
			{#if interactive}<span class="key" aria-hidden="true">{k + 1}</span>{/if}
			<span class="label">
				{#if isWin}<Check size={size === 'sm' ? 12 : 14} strokeWidth={3} class="tick" />{/if}
				<span class="txt">{r.text}</span>
				{#if show && poll.mine?.includes(r.i)}<span class="dag" title="Dagmawi's own vote">Dag</span>{/if}
				{#if show && pick === r.i}<span class="you">You</span>{/if}
			</span>
			{#if show}
				<span class="num">
					<span class="p">{fmtPct(share)}</span>
					{#if size === 'md'}<span class="v">{r.votes.toLocaleString()}</span>{/if}
				</span>
				<span class="track" aria-hidden="true"><span class="fill"></span></span>
			{/if}
		</svelte:element>
	{/each}
	{#if hidden > 0}
		<button class="more" onclick={() => (expanded = true)}>+ {hidden} more option{hidden === 1 ? '' : 's'}</button>
	{/if}
</div>

<style>
	.bars {
		display: grid;
		gap: 12px;
	}
	.bars.sm {
		gap: 9px;
	}
	.row {
		display: grid;
		grid-template-columns: 1fr auto;
		align-items: baseline;
		column-gap: 12px;
		row-gap: 6px;
		text-align: left;
		font-size: 14px;
		line-height: 1.35;
	}
	.sm .row {
		font-size: 12.5px;
		row-gap: 4px;
	}
	.label {
		display: flex;
		align-items: center;
		gap: 6px;
		min-width: 0;
	}
	.txt {
		overflow-wrap: anywhere;
	}
	.win .txt {
		font-weight: 600;
	}
	.label :global(.tick) {
		flex-shrink: 0;
		color: var(--p-hot);
	}
	.peek {
		color: var(--p-muted);
		font-style: italic;
	}
	.track {
		grid-column: 1 / -1;
		height: 8px;
		border-radius: 99px;
		background: var(--p-wash);
		overflow: hidden;
	}
	.sm .track {
		height: 6px;
	}
	.fill {
		display: block;
		height: 100%;
		width: 0;
		border-radius: inherit;
		background: color-mix(in oklab, var(--p-ink) 28%, transparent);
		transition: width 1.1s cubic-bezier(0.2, 0.8, 0.2, 1);
		transition-delay: calc(var(--k) * 70ms + 80ms);
	}
	.go .fill {
		width: max(var(--w), 2px);
	}
	.win .fill {
		background: var(--p-hot);
	}
	.picked:not(.win) .fill {
		background: var(--p-cool);
	}
	.num {
		display: flex;
		align-items: baseline;
		gap: 8px;
		font-family: 'JetBrains Mono', ui-monospace, monospace;
		font-variant-numeric: tabular-nums;
		opacity: 0;
		transform: translateY(4px);
		transition:
			opacity 0.5s,
			transform 0.6s cubic-bezier(0.2, 0.8, 0.2, 1);
		transition-delay: calc(var(--k) * 70ms + 450ms);
	}
	.go .num {
		opacity: 1;
		transform: none;
	}
	.p {
		font-size: 13px;
		font-weight: 600;
	}
	.win .p {
		color: var(--p-hot);
	}
	.sm .p {
		font-size: 11.5px;
	}
	.v {
		font-size: 11px;
		color: var(--p-muted);
	}
	.dag,
	.you {
		flex-shrink: 0;
		padding: 1px 6px;
		border-radius: 999px;
		font-family: 'JetBrains Mono', ui-monospace, monospace;
		font-size: 9px;
		font-weight: 500;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		line-height: 1.5;
	}
	.dag {
		border: 1px solid var(--p-line-strong);
		color: var(--p-muted);
	}
	.you {
		background: var(--p-cool);
		color: #fff;
	}

	/* guess mode: rows are buttons, no numbers yet */
	.guess {
		gap: 8px;
	}
	.guess .row {
		display: flex;
		align-items: center;
		gap: 12px;
		min-height: 50px;
		padding: 10px 14px;
		border-radius: 14px;
		border: 1px solid var(--p-line);
		background: var(--p-surface);
		cursor: pointer;
		transition:
			border-color 0.2s,
			transform 0.15s cubic-bezier(0.2, 0.8, 0.2, 1),
			box-shadow 0.25s;
	}
	.guess .row:hover {
		border-color: var(--p-ink);
		transform: translateY(-2px);
		box-shadow: 0 8px 20px -12px rgb(0 0 0 / 0.35);
	}
	.guess .row:active {
		transform: scale(0.98);
	}
	.key {
		display: grid;
		place-items: center;
		flex-shrink: 0;
		width: 24px;
		height: 24px;
		border-radius: 7px;
		border: 1px solid var(--p-line);
		font-family: 'JetBrains Mono', ui-monospace, monospace;
		font-size: 11px;
		color: var(--p-muted);
		transition:
			background 0.2s,
			color 0.2s,
			border-color 0.2s;
	}
	.guess .row:hover .key {
		background: var(--p-ink);
		color: var(--p-bg);
		border-color: var(--p-ink);
	}
	.row:focus-visible,
	.more:focus-visible {
		outline: 2px solid var(--p-cool);
		outline-offset: 3px;
		border-radius: 8px;
	}
	.more {
		justify-self: start;
		padding: 2px 0;
		font-family: 'JetBrains Mono', ui-monospace, monospace;
		font-size: 11px;
		color: var(--p-muted);
		transition: color 0.2s;
	}
	.more:hover {
		color: var(--p-ink);
	}
	@media (prefers-reduced-motion: reduce) {
		.fill,
		.num {
			transition: none;
		}
	}
</style>
