<script lang="ts">
	// A sermon's thumbnail: the YouTube frame in full colour, or a quiet typeset tile for messages
	// that only live on Telegram.
	import { Headphones, Play } from 'lucide-svelte';
	import Cross from './cross.svelte';
	import { clock, ytThumb, type Sermon } from './util';

	let { s, eager = false, size = 'hq' }: { s: Sermon; eager?: boolean; size?: 'hq' | 'max' } = $props();

	let src = $state<string | null>(null);
	$effect(() => {
		src = s.yt ? ytThumb(s.yt, size) : null;
	});
	function onerror() {
		// no large frame for this video: use the standard one before giving up
		src = s.yt && src?.includes('maxres') ? ytThumb(s.yt, 'hq') : null;
	}
	function onload(e: Event) {
		// maxresdefault answers missing frames with a 120×90 grey placeholder
		const img = e.currentTarget as HTMLImageElement;
		if (s.yt && img.naturalWidth < 200 && size === 'max') src = ytThumb(s.yt, 'hq');
	}
</script>

<div class="thumb" class:tile={!src}>
	{#if src}
		<img
			{src}
			alt=""
			loading={eager ? 'eager' : 'lazy'}
			decoding="async"
			referrerpolicy="no-referrer"
			{onload}
			{onerror}
		/>
	{:else}
		<div class="made">
			<Cross size={22} />
			<span>{s.media === 'audio' ? 'Audio' : 'Video'} · Telegram</span>
		</div>
	{/if}
	<span class="play" aria-hidden="true">
		{#if s.media === 'audio'}<Headphones size={18} />{:else}<Play size={18} class="fill-current" />{/if}
	</span>
	{#if clock(s.len)}<span class="len">{clock(s.len)}</span>{/if}
</div>

<style>
	.thumb {
		position: relative;
		aspect-ratio: 16 / 9;
		overflow: hidden;
		border-radius: 3px;
		background: var(--bg-2);
		isolation: isolate;
	}
	img {
		width: 100%;
		height: 100%;
		object-fit: cover;
		display: block;
		transition: transform 1.2s var(--ease);
	}
	:global(a:hover) > .thumb img,
	:global(a:hover) .thumb img,
	:global(button:hover) > .thumb img {
		transform: scale(1.035);
	}
	.made {
		position: absolute;
		inset: 0;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 12px;
		color: var(--bg);
		background:
			radial-gradient(80% 90% at 50% 0%, rgb(255 255 255 / 0.08), transparent 70%),
			var(--ink);
		font-family: var(--sans);
		font-size: 10px;
		letter-spacing: 0.18em;
		text-transform: uppercase;
	}
	.made span {
		opacity: 0.7;
	}
	.play {
		position: absolute;
		left: 50%;
		top: 50%;
		display: grid;
		place-items: center;
		width: 52px;
		height: 52px;
		margin: -26px 0 0 -26px;
		border-radius: 50%;
		color: #fff;
		background: rgb(10 10 10 / 0.45);
		backdrop-filter: blur(6px);
		border: 1px solid rgb(255 255 255 / 0.35);
		opacity: 0;
		transform: scale(0.85);
		transition:
			opacity 0.35s,
			transform 0.45s var(--ease);
	}
	.tile .play {
		display: none;
	}
	:global(a:hover) .play,
	:global(a:focus-visible) .play {
		opacity: 1;
		transform: none;
	}
	.len {
		position: absolute;
		right: 8px;
		bottom: 8px;
		padding: 2px 6px;
		border-radius: 2px;
		background: rgb(10 10 10 / 0.72);
		color: #f4f3ef;
		font: 500 10.5px/1.4 var(--sans);
		letter-spacing: 0.04em;
		font-variant-numeric: tabular-nums;
	}
</style>
