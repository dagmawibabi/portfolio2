<script lang="ts">
	import { X, ArrowUpRight, ChevronLeft, ChevronRight, Image, Video, Send } from 'lucide-svelte';
	import RichText from '../rich_text.svelte';
	import { fmtDate, relative, postUrl } from '$lib/channel';
	import type { Place } from '../../../routes/places/+page.server';
	import { kindOf, coords, osmUrl, googleUrl, tgLabel, pinned } from './kinds';

	let {
		place,
		position,
		total,
		onclose,
		onstep
	}: {
		place: Place;
		/** 1-based position in the current list */
		position: number;
		total: number;
		onclose: () => void;
		onstep: (d: 1 | -1) => void;
	} = $props();

	const kind = $derived(kindOf(place.kind));
	const first = $derived(place.posts.at(-1)!);
	const loves = $derived(place.posts.reduce((a, p) => a + p.reactions, 0));
	const ll = $derived(coords(place));

	let scroller: HTMLDivElement | undefined = $state();
	let closeBtn: HTMLButtonElement | undefined = $state();
	$effect(() => {
		void place.key;
		scroller?.scrollTo({ top: 0 });
	});
	$effect(() => {
		closeBtn?.focus({ preventScroll: true });
	});
</script>

<div class="panel" role="dialog" aria-modal="false" aria-labelledby="place-title">
	<div class="bar">
		<div class="step">
			<button type="button" onclick={() => onstep(-1)} aria-label="Previous place" disabled={total < 2}><ChevronLeft size={16} /></button>
			<span class="pos">{position}/{total}</span>
			<button type="button" onclick={() => onstep(1)} aria-label="Next place" disabled={total < 2}><ChevronRight size={16} /></button>
		</div>
		<button bind:this={closeBtn} type="button" class="close" onclick={onclose} aria-label="Close (Esc)">
			<X size={16} />
		</button>
	</div>

	<div class="scroll" bind:this={scroller}>
		{#key place.key}
			<header class="head">
				<span class="kind"><kind.icon size={13} strokeWidth={2.2} />{kind.label}</span>
				<h2 id="place-title">{place.name}</h2>
				<p class="where">
					{[place.area, place.city].filter(Boolean).join(', ')}
					{#if place.note}<span class="note">— {place.note}</span>{/if}
				</p>
				{#if ll}
					<p class="ll">
						<span>{ll}</span>
						{#if place.approx}<span class="approx" title="Pinned at the neighbourhood, not the exact spot">approx.</span>{/if}
					</p>
				{:else}
					<p class="ll"><span>Not on the map yet</span></p>
				{/if}

				<dl class="facts">
					<div><dt>Posts</dt><dd>{place.posts.length}</dd></div>
					<div><dt>First</dt><dd>{fmtDate(first.date)}</dd></div>
					<div><dt>Reactions</dt><dd>{loves}</dd></div>
				</dl>

				<div class="links">
					<a class="btn primary" href={googleUrl(place)} target="_blank" rel="noopener noreferrer">
						Google Maps <ArrowUpRight size={14} />
					</a>
					<a class="btn" href={osmUrl(place)} target="_blank" rel="noopener noreferrer">
						OpenStreetMap <ArrowUpRight size={14} />
					</a>
				</div>
				{#if !pinned(place)}
					<p class="hint">Couldn’t place this one precisely; the map links search by name.</p>
				{/if}
			</header>

			<ol class="posts">
				{#each place.posts as post, i (post.id)}
					<li class="post" style="--i:{i}">
						<div class="when">
							<time datetime={post.date}>{fmtDate(post.date)}</time>
							<span class="rel">{relative(post.date)}</span>
						</div>
						<RichText segments={post.segments} class="text" />
						<div class="foot">
							<a class="tg" href={postUrl(post.id)} target="_blank" rel="noopener noreferrer">
								<Send size={11} />{tgLabel(post.id)}<ArrowUpRight size={11} />
							</a>
							{#if post.media === 'photo'}<span class="media" title="Has a photo"><Image size={12} /></span>{/if}
							{#if post.media === 'video'}<span class="media" title="Has a video"><Video size={12} /></span>{/if}
							{#if post.reactions}<span class="loves">♥ {post.reactions}</span>{/if}
						</div>
					</li>
				{/each}
			</ol>
		{/key}
	</div>
</div>

<style>
	.panel {
		display: flex;
		flex-direction: column;
		height: 100%;
		background: var(--surface);
		color: var(--ink);
	}
	.bar {
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding: 10px 12px;
		border-bottom: 1px solid var(--line);
	}
	.step {
		display: flex;
		align-items: center;
		gap: 2px;
	}
	.pos {
		font-family: 'JetBrains Mono', ui-monospace, monospace;
		font-size: 11px;
		color: var(--muted);
		min-width: 44px;
		text-align: center;
	}
	.bar button {
		display: grid;
		place-items: center;
		width: 32px;
		height: 32px;
		border-radius: 10px;
		color: var(--ink);
		transition:
			background 0.2s,
			transform 0.15s;
	}
	.bar button:hover:not(:disabled) {
		background: var(--wash);
	}
	.bar button:active:not(:disabled) {
		transform: scale(0.9);
	}
	.bar button:disabled {
		opacity: 0.3;
	}
	.bar button:focus-visible,
	.btn:focus-visible,
	.tg:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: 2px;
	}
	.close {
		border: 1px solid var(--line);
	}
	.scroll {
		flex: 1;
		overflow-y: auto;
		overscroll-behavior: contain;
		padding: 22px 22px 40px;
	}
	.head {
		animation: in 0.5s var(--ease) both;
	}
	.kind {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		font-size: 10.5px;
		letter-spacing: 0.1em;
		text-transform: uppercase;
		font-weight: 500;
		color: var(--accent);
	}
	h2 {
		margin-top: 10px;
		font-family: 'Instrument Serif', Georgia, serif;
		font-size: clamp(34px, 5vw, 44px);
		line-height: 1;
		letter-spacing: -0.015em;
		overflow-wrap: anywhere;
	}
	.where {
		margin-top: 10px;
		font-size: 14px;
		color: var(--ink);
	}
	.note {
		color: var(--muted);
	}
	.ll {
		margin-top: 6px;
		display: flex;
		align-items: center;
		gap: 8px;
		font-family: 'JetBrains Mono', ui-monospace, monospace;
		font-size: 11px;
		color: var(--muted);
	}
	.approx {
		padding: 1px 6px;
		border: 1px dashed var(--accent);
		border-radius: 999px;
		color: var(--accent);
	}
	.facts {
		display: grid;
		grid-template-columns: repeat(3, 1fr);
		margin-top: 20px;
		border-top: 1px solid var(--line);
		border-bottom: 1px solid var(--line);
	}
	.facts div {
		padding: 12px 0;
	}
	.facts div + div {
		padding-left: 14px;
		border-left: 1px solid var(--line);
	}
	.facts dt {
		font-family: 'JetBrains Mono', ui-monospace, monospace;
		font-size: 10px;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: var(--muted);
	}
	.facts dd {
		margin-top: 3px;
		font-size: 14px;
		font-weight: 500;
	}
	.links {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
		margin-top: 18px;
	}
	.btn {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		padding: 8px 14px;
		border-radius: 999px;
		font-size: 13px;
		font-weight: 500;
		border: 1px solid var(--line-strong);
		transition:
			transform 0.2s var(--ease),
			background 0.2s,
			border-color 0.2s;
	}
	.btn:hover {
		transform: translateY(-1px);
		background: var(--wash);
	}
	.btn:active {
		transform: scale(0.96);
	}
	.btn.primary {
		background: var(--ink);
		color: var(--bg);
		border-color: var(--ink);
	}
	.btn.primary:hover {
		background: color-mix(in oklab, var(--ink) 85%, var(--accent));
	}
	.hint {
		margin-top: 10px;
		font-size: 12px;
		color: var(--muted);
	}
	.posts {
		margin-top: 26px;
		display: flex;
		flex-direction: column;
	}
	.post {
		position: relative;
		padding: 0 0 26px 20px;
		animation: in 0.55s var(--ease) both;
		animation-delay: calc(min(var(--i), 8) * 50ms + 80ms);
	}
	/* timeline rail */
	.post::before {
		content: '';
		position: absolute;
		left: 3px;
		top: 6px;
		width: 7px;
		height: 7px;
		border-radius: 50%;
		background: var(--surface);
		border: 1.5px solid var(--accent);
	}
	.post::after {
		content: '';
		position: absolute;
		left: 6px;
		top: 18px;
		bottom: 2px;
		width: 1px;
		background: var(--line-strong);
	}
	.post:last-child::after {
		display: none;
	}
	.when {
		display: flex;
		align-items: baseline;
		gap: 8px;
		font-family: 'JetBrains Mono', ui-monospace, monospace;
		font-size: 11px;
	}
	.rel {
		color: var(--muted);
	}
	.post :global(.text) {
		margin-top: 8px;
		font-size: 14.5px;
		line-height: 1.6;
	}
	.foot {
		display: flex;
		align-items: center;
		gap: 10px;
		margin-top: 10px;
		font-family: 'JetBrains Mono', ui-monospace, monospace;
		font-size: 10.5px;
		color: var(--muted);
	}
	.tg {
		display: inline-flex;
		align-items: center;
		gap: 5px;
		padding: 3px 8px;
		border-radius: 999px;
		border: 1px solid var(--line);
		transition:
			color 0.2s,
			border-color 0.2s;
	}
	.tg:hover {
		color: var(--ink);
		border-color: var(--line-strong);
	}
	.media {
		display: inline-flex;
	}
	.loves {
		margin-left: auto;
		color: var(--accent);
	}
	@keyframes in {
		from {
			opacity: 0;
			transform: translateY(10px);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.head,
		.post {
			animation: none;
		}
	}
</style>
