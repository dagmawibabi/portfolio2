<script lang="ts">
	// Plays the YouTube links posted for a song, right in the sheet. The iframe only loads on click.
	import { Play, ListMusic, ArrowUpRight } from 'lucide-svelte';
	import { embedUrl, thumbUrl, type Playable } from './util';

	let { items, title }: { items: Playable[]; title: string } = $props();

	let idx = $state(0);
	let playing = $state(false);
	const cur = $derived(items[Math.min(idx, items.length - 1)]);
	const thumb = $derived(thumbUrl(cur));

	function pick(i: number) {
		idx = i;
		playing = true;
	}
</script>

<div class="player">
	<div class="screen">
		{#if playing}
			<iframe
				src={embedUrl(cur)}
				title="{title} on YouTube"
				allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
				allowfullscreen
				referrerpolicy="strict-origin-when-cross-origin"
			></iframe>
		{:else}
			<button class="facade" onclick={() => (playing = true)} aria-label="Play {title}">
				{#if thumb}
					<img src={thumb} alt="" loading="lazy" />
				{:else}
					<span class="pl"><ListMusic size={28} /><span>Playlist</span></span>
				{/if}
				<span class="btn"><Play size={22} class="fill-current" /></span>
			</button>
		{/if}
	</div>
	<div class="row">
		{#if items.length > 1}
			<div class="chips">
				{#each items as it, i (it.kind + it.id)}
					<button class="chip" class:on={i === idx} onclick={() => pick(i)} aria-label="Play link {i + 1}">
						{it.kind === 'playlist' ? 'Playlist' : 'Video'} {i + 1}
					</button>
				{/each}
			</div>
		{:else}
			<span class="src">{cur.found ? 'Closest match on YouTube' : `${cur.kind === 'playlist' ? 'Playlist' : 'Video'} from the post`}</span>
		{/if}
		<a class="yt" href={cur.url} target="_blank" rel="noopener noreferrer">Open on YouTube <ArrowUpRight size={12} /></a>
	</div>
</div>

<style>
	.player {
		margin-top: 26px;
	}
	.screen {
		position: relative;
		aspect-ratio: 16 / 9;
		border-radius: 14px;
		overflow: hidden;
		background: #0b0a09;
		border: 1px solid rgb(255 255 255 / 0.07);
		box-shadow: 0 24px 50px -24px rgb(0 0 0 / 0.9);
	}
	iframe,
	.facade {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		border: 0;
	}
	.facade {
		display: grid;
		place-items: center;
		cursor: pointer;
	}
	.facade img {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		object-fit: cover;
		filter: saturate(0.85) brightness(0.8);
		transition: filter 0.3s, transform 0.5s cubic-bezier(0.2, 0.8, 0.2, 1);
	}
	.facade:hover img {
		filter: saturate(1) brightness(0.9);
		transform: scale(1.02);
	}
	.pl {
		display: grid;
		justify-items: center;
		gap: 6px;
		font-family: 'Space Mono', monospace;
		font-size: 11px;
		letter-spacing: 0.1em;
		text-transform: uppercase;
		color: #8b8075;
		margin-bottom: 70px;
	}
	.btn {
		position: relative;
		display: grid;
		place-items: center;
		width: 62px;
		height: 62px;
		padding-left: 3px;
		border-radius: 999px;
		background: var(--accent, #ff6a3d);
		color: #1a1412;
		box-shadow: 0 10px 30px -8px rgb(255 106 61 / 0.6);
		transition: transform 0.2s cubic-bezier(0.2, 0.8, 0.2, 1);
	}
	.facade:hover .btn {
		transform: scale(1.08);
	}
	.facade:active .btn {
		transform: scale(0.95);
	}
	.row {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 8px;
		margin-top: 10px;
	}
	.chips {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
	}
	.chip {
		padding: 4px 10px;
		border-radius: 999px;
		font-size: 12px;
		color: #b6aa9a;
		border: 1px solid rgb(255 255 255 / 0.1);
		transition: border-color 0.2s, color 0.2s;
	}
	.chip:hover,
	.chip.on {
		color: #fff;
		border-color: var(--accent, #ff6a3d);
	}
	.src,
	.yt {
		font-family: 'Space Mono', monospace;
		font-size: 11px;
		color: #8b8075;
	}
	.yt {
		display: inline-flex;
		align-items: center;
		gap: 3px;
		transition: color 0.2s;
	}
	.yt:hover {
		color: var(--accent, #ff6a3d);
	}
	button:focus-visible,
	a:focus-visible {
		outline: 2px solid var(--accent, #ff6a3d);
		outline-offset: 2px;
	}
</style>
