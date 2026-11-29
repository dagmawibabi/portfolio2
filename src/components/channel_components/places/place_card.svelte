<script lang="ts">
	import { ArrowUpRight, MapPinOff } from 'lucide-svelte';
	import { fmtDate, relative } from '$lib/channel';
	import type { Place } from '../../../routes/places/+page.server';
	import { kindOf, pinned, firstLine } from './kinds';

	let {
		place,
		index,
		selected = false,
		hot = false,
		onselect,
		onhover
	}: {
		place: Place;
		index: number;
		selected?: boolean;
		hot?: boolean;
		onselect: (key: string) => void;
		onhover: (key: string | null) => void;
	} = $props();

	const kind = $derived(kindOf(place.kind));
	const latest = $derived(place.posts[0]);
	const line = $derived(firstLine(place));
	const loves = $derived(place.posts.reduce((a, p) => a + p.reactions, 0));
</script>

<button
	type="button"
	class="card"
	class:selected
	class:hot
	data-key={place.key}
	aria-pressed={selected}
	onclick={() => onselect(place.key)}
	onpointerenter={() => onhover(place.key)}
	onpointerleave={() => onhover(null)}
	onfocus={() => onhover(place.key)}
	onblur={() => onhover(null)}
>
	<span class="idx">{String(index + 1).padStart(2, '0')}</span>
	<span class="body">
		<span class="top">
			<span class="kind"><kind.icon size={12} strokeWidth={2.2} />{kind.label}</span>
			{#if place.area}<span class="area">{place.area}</span>{/if}
			{#if !pinned(place)}<span class="nopin" title="Not on the map"><MapPinOff size={11} /></span>{/if}
		</span>
		<span class="name">{place.name}</span>
		{#if line}<span class="line">{line}</span>{/if}
		<span class="meta">
			<span class="count"><b>{place.posts.length}</b> post{place.posts.length > 1 ? 's' : ''}</span>
			<span class="sep"></span>
			<time datetime={latest.date} title={fmtDate(latest.date)}>{fmtDate(latest.date)} · {relative(latest.date)}</time>
			{#if loves}<span class="loves" aria-label="{loves} reactions">♥ {loves}</span>{/if}
		</span>
	</span>
	<ArrowUpRight size={16} class="go" />
</button>

<style>
	.card {
		position: relative;
		display: grid;
		grid-template-columns: 30px 1fr 18px;
		gap: 12px;
		width: 100%;
		text-align: left;
		padding: 16px 16px 16px 14px;
		border-radius: 16px;
		border: 1px solid var(--line);
		background: var(--surface);
		transition:
			transform 0.35s var(--ease),
			border-color 0.25s,
			box-shadow 0.35s var(--ease),
			background 0.25s;
	}
	.card::before {
		content: '';
		position: absolute;
		left: -1px;
		top: 18px;
		bottom: 18px;
		width: 3px;
		border-radius: 0 3px 3px 0;
		background: var(--accent);
		transform: scaleY(0);
		transition: transform 0.35s var(--ease);
	}
	.card:hover,
	.card.hot {
		transform: translateY(-2px);
		border-color: var(--line-strong);
		box-shadow: 0 14px 30px -20px rgb(0 0 0 / 0.35);
	}
	.card.hot::before,
	.card.selected::before {
		transform: scaleY(1);
	}
	.card.selected {
		border-color: color-mix(in oklab, var(--accent) 55%, var(--line));
		background: color-mix(in oklab, var(--accent) 5%, var(--surface));
	}
	.card:active {
		transform: scale(0.985);
	}
	.card:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: 2px;
	}
	.idx {
		font-family: 'JetBrains Mono', ui-monospace, monospace;
		font-size: 11px;
		color: var(--muted);
		padding-top: 2px;
	}
	.body {
		display: flex;
		flex-direction: column;
		gap: 5px;
		min-width: 0;
	}
	.top {
		display: flex;
		align-items: center;
		gap: 8px;
		font-size: 11px;
		color: var(--muted);
		min-width: 0;
	}
	.kind {
		display: inline-flex;
		align-items: center;
		gap: 5px;
		font-weight: 500;
		color: var(--ink);
		text-transform: uppercase;
		letter-spacing: 0.08em;
		font-size: 10px;
	}
	.area {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.area::before {
		content: '·';
		margin-right: 8px;
	}
	.nopin {
		display: inline-flex;
		margin-left: auto;
		opacity: 0.8;
	}
	.name {
		font-family: 'Instrument Serif', Georgia, serif;
		font-size: 24px;
		line-height: 1.08;
		letter-spacing: -0.01em;
		overflow-wrap: anywhere;
	}
	.line {
		font-size: 13px;
		line-height: 1.5;
		color: var(--muted);
		display: -webkit-box;
		-webkit-line-clamp: 2;
		line-clamp: 2;
		-webkit-box-orient: vertical;
		overflow: hidden;
	}
	.meta {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 4px 8px;
		margin-top: 4px;
		font-family: 'JetBrains Mono', ui-monospace, monospace;
		font-size: 10.5px;
		color: var(--muted);
	}
	.count b {
		color: var(--ink);
		font-weight: 500;
	}
	.sep {
		width: 3px;
		height: 3px;
		border-radius: 50%;
		background: currentColor;
		opacity: 0.5;
	}
	.loves {
		margin-left: auto;
		color: var(--accent);
	}
	.card :global(.go) {
		color: var(--muted);
		opacity: 0;
		transform: translate(-4px, 4px);
		transition:
			opacity 0.25s,
			transform 0.35s var(--ease),
			color 0.2s;
	}
	.card:hover :global(.go),
	.card.hot :global(.go),
	.card.selected :global(.go),
	.card:focus-visible :global(.go) {
		opacity: 1;
		transform: none;
		color: var(--accent);
	}
	@media (prefers-reduced-motion: reduce) {
		.card,
		.card::before,
		.card :global(.go) {
			transition: none;
		}
		.card:hover,
		.card.hot {
			transform: none;
		}
	}
</style>
