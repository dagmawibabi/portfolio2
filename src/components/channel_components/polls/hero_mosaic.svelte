<script lang="ts">
	// The /polls hero: every poll as one square, oldest to newest. Shade = how lopsided the
	// result was; accent = a photo finish. Hover, tap or arrow-key through it to read each poll.
	import { ArrowUpRight } from 'lucide-svelte';
	import PollBars from './poll_bars.svelte';
	import { catLabel, gap, realIdx, topShare, winners } from './poll';
	import type { Poll } from './poll';
	import { fmtDate, postUrl, CHANNEL } from '$lib/channel';

	let { polls, start }: { polls: Poll[]; start?: Poll } = $props();

	// shade 0..1 from a close race to a landslide; ties and near-ties get the accent
	function tone(p: Poll) {
		const k = Math.max(2, realIdx(p).length);
		const floor = 100 / k;
		return Math.min(1, Math.max(0, (topShare(p) - floor) / (100 - floor)));
	}
	const photoFinish = (p: Poll) => realIdx(p).length >= 2 && (winners(p).length > 1 || gap(p) < 2);

	let active = $state(-1);
	const startIdx = $derived(start ? Math.max(0, polls.findIndex((p) => p.id === start.id)) : polls.length - 1);
	const idx = $derived(active >= 0 ? active : startIdx);
	const current = $derived(polls[idx]);
	const touched = $derived(active >= 0);

	// year markers: index of the first poll of each year
	const yearStarts = $derived(
		polls.reduce<{ i: number; y: string }[]>((a, p, i) => {
			const y = p.date.slice(0, 4);
			if (a.at(-1)?.y !== y) a.push({ i, y });
			return a;
		}, [])
	);
	const yearAt = $derived(new Map(yearStarts.map((s) => [s.i, s.y])));

	let grid: HTMLDivElement | undefined = $state();
	function columns() {
		if (!grid) return 1;
		return getComputedStyle(grid).gridTemplateColumns.split(' ').length || 1;
	}
	function onKey(e: KeyboardEvent) {
		const step: Record<string, number> = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: columns(), ArrowUp: -columns() };
		if (e.key in step) {
			e.preventDefault();
			active = Math.min(polls.length - 1, Math.max(0, idx + step[e.key]));
		} else if (e.key === 'Home') {
			e.preventDefault();
			active = 0;
		} else if (e.key === 'End') {
			e.preventDefault();
			active = polls.length - 1;
		} else if (e.key === 'Enter') {
			window.open(postUrl(current.id), '_blank', 'noopener');
		}
	}
</script>

<div class="mosaic-wrap">
	<div class="mosaic-col">
		<div
			bind:this={grid}
			class="mosaic"
			role="listbox"
			tabindex="0"
			aria-label="Every poll, oldest to newest. Use the arrow keys to read them."
			aria-activedescendant="sq-{current?.id}"
			onkeydown={onKey}
		>
			{#each polls as p, i (p.id)}
				<button
					id="sq-{p.id}"
					role="option"
					aria-selected={i === idx}
					tabindex="-1"
					class="sq"
					class:hot={photoFinish(p)}
					class:on={i === idx}
					class:year={yearAt.has(i)}
					data-year={yearAt.get(i) ?? null}
					style="--t:{tone(p).toFixed(2)}; --d:{Math.min(i * 2.2, 1100)}ms"
					aria-label="{p.q} — {fmtDate(p.date)}"
					onpointerenter={() => (active = i)}
					onfocus={() => (active = i)}
					onclick={() => (active = i)}
				></button>
			{/each}
		</div>
		<div class="legend">
			<span>{yearStarts[0]?.y} → {yearStarts.at(-1)?.y} · one square per poll</span>
			<span class="scale">
				<i>close race</i>
				<b class="ramp"></b>
				<i>landslide</i>
				<b class="dot"></b>
				<i>photo finish</i>
			</span>
		</div>
	</div>

	{#if current}
		<aside class="readout" aria-live="polite">
			<div class="ro-head">
				<span class="ro-tag">{touched ? catLabel(current.cat) : 'Most voted ever'}</span>
				<span class="muted">#{idx + 1} of {polls.length}</span>
			</div>
			{#key current.id}
				<div class="ro-body">
					<p class="ro-q">{current.q}</p>
					<div class="mt-5">
						<PollBars poll={current} size="sm" max={4} />
					</div>
				</div>
			{/key}
			<p class="ro-foot">
				<span><strong>{current.n.toLocaleString()}</strong> voters · {fmtDate(current.date)}</span>
				<a href={postUrl(current.id)} target="_blank" rel="noopener noreferrer"
					>t.me/{CHANNEL}/{current.id}<ArrowUpRight size={11} /></a
				>
			</p>
			{#if !touched}<p class="ro-hint">Hover a square, or focus the grid and use the arrow keys.</p>{/if}
		</aside>
	{/if}
</div>

<style>
	.mosaic-wrap {
		display: grid;
		gap: 20px;
		align-items: stretch;
	}
	@media (min-width: 1024px) {
		.mosaic-wrap {
			grid-template-columns: minmax(0, 1.55fr) minmax(0, 1fr);
			gap: 28px;
		}
	}
	.mosaic-col {
		min-width: 0;
		display: flex;
		flex-direction: column;
	}
	.mosaic {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(13px, 1fr));
		gap: 3px;
		padding: 16px;
		border-radius: 22px;
		border: 1px solid var(--p-line);
		background: var(--p-surface);
		outline: none;
		transition: border-color 0.25s;
	}
	@media (min-width: 640px) {
		.mosaic {
			grid-template-columns: repeat(auto-fill, minmax(17px, 1fr));
			gap: 4px;
			padding: 20px;
		}
	}
	.mosaic:focus-visible {
		border-color: var(--p-cool);
		box-shadow: 0 0 0 3px color-mix(in oklab, var(--p-cool) 25%, transparent);
	}
	.sq {
		position: relative;
		aspect-ratio: 1;
		border-radius: 3px;
		background: color-mix(in oklab, var(--p-ink) calc(12% + var(--t) * 78%), var(--p-wash));
		animation: pop 0.55s cubic-bezier(0.2, 0.8, 0.2, 1) both;
		animation-delay: calc(var(--d) + 250ms);
		transition:
			transform 0.18s cubic-bezier(0.2, 0.8, 0.2, 1),
			box-shadow 0.18s;
	}
	.sq.hot {
		background: var(--p-hot);
	}
	.sq:hover {
		transform: scale(1.35);
		z-index: 2;
	}
	.sq.on {
		transform: scale(1.5);
		z-index: 3;
		box-shadow:
			0 0 0 2px var(--p-surface),
			0 0 0 3.5px var(--p-ink),
			0 6px 14px -4px rgb(0 0 0 / 0.4);
	}
	/* a tiny year label above the first poll of each year */
	.sq.year::after {
		content: attr(data-year);
		position: absolute;
		left: 0;
		bottom: calc(100% + 1px);
		font-family: 'JetBrains Mono', ui-monospace, monospace;
		font-size: 8px;
		line-height: 1;
		color: var(--p-muted);
		pointer-events: none;
		opacity: 0;
		transition: opacity 0.2s;
	}
	.mosaic:hover .sq.year::after,
	.mosaic:focus-visible .sq.year::after {
		opacity: 1;
	}
	@keyframes pop {
		from {
			opacity: 0;
			transform: scale(0.2);
		}
	}
	.legend {
		display: flex;
		flex-wrap: wrap;
		justify-content: space-between;
		gap: 8px 16px;
		margin-top: 12px;
		font-family: 'JetBrains Mono', ui-monospace, monospace;
		font-size: 10.5px;
		letter-spacing: 0.06em;
		color: var(--p-muted);
	}
	.scale {
		display: inline-flex;
		align-items: center;
		gap: 7px;
	}
	.scale i {
		font-style: normal;
	}
	.ramp {
		width: 54px;
		height: 8px;
		border-radius: 2px;
		background: linear-gradient(
			90deg,
			color-mix(in oklab, var(--p-ink) 12%, var(--p-wash)),
			var(--p-ink)
		);
	}
	.dot {
		width: 8px;
		height: 8px;
		margin-left: 6px;
		border-radius: 2px;
		background: var(--p-hot);
	}

	.readout {
		display: flex;
		flex-direction: column;
		min-width: 0;
		min-height: 320px;
		padding: 22px;
		border-radius: 22px;
		border: 1px solid var(--p-line);
		background: var(--p-surface);
		box-shadow: 0 30px 60px -44px rgb(0 0 0 / 0.4);
	}
	.ro-head {
		display: flex;
		justify-content: space-between;
		gap: 10px;
		font-family: 'JetBrains Mono', ui-monospace, monospace;
		font-size: 10.5px;
		letter-spacing: 0.12em;
		text-transform: uppercase;
	}
	.ro-tag {
		color: var(--p-hot);
	}
	.muted {
		color: var(--p-muted);
	}
	.ro-body {
		padding-top: 16px;
		animation: swap 0.35s cubic-bezier(0.2, 0.8, 0.2, 1) both;
	}
	@keyframes swap {
		from {
			opacity: 0;
			transform: translateY(6px);
		}
	}
	.ro-q {
		font-family: 'Instrument Serif', 'Noto Serif Ethiopic', Georgia, serif;
		font-size: clamp(24px, 2.6vw, 32px);
		line-height: 1.08;
		overflow-wrap: anywhere;
	}
	.ro-foot {
		display: flex;
		flex-wrap: wrap;
		justify-content: space-between;
		gap: 4px 12px;
		margin-top: auto;
		padding-top: 18px;
		font-size: 12px;
		color: var(--p-muted);
	}
	.ro-foot strong {
		color: var(--p-ink);
		font-weight: 600;
	}
	.ro-foot a {
		display: inline-flex;
		align-items: center;
		gap: 2px;
		font-family: 'JetBrains Mono', ui-monospace, monospace;
		font-size: 11px;
		transition: color 0.2s;
	}
	.ro-foot a:hover {
		color: var(--p-ink);
	}
	.ro-hint {
		margin-top: 10px;
		font-size: 11.5px;
		color: var(--p-muted);
	}
	@media (prefers-reduced-motion: reduce) {
		.sq,
		.ro-body {
			animation: none;
		}
		.sq,
		.sq:hover,
		.sq.on {
			transition: none;
		}
	}
</style>
