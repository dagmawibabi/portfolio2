<script lang="ts">
	// Plays a sermon on the page. YouTube videos load their iframe only on click (behind the colour
	// thumbnail); Telegram-only messages use Telegram's own post embed, which carries the player.
	import { Play } from 'lucide-svelte';
	import { mode } from 'mode-watcher';
	import Thumb from './thumb.svelte';
	import type { Sermon } from './util';

	let { s }: { s: Sermon } = $props();

	let playing = $state(false);
	let host: HTMLDivElement | undefined = $state();

	// Telegram widget: a script tag that swaps itself for an auto-sizing iframe
	$effect(() => {
		if (s.yt || !s.tg || !host) return;
		const dark = mode.current === 'dark';
		host.replaceChildren();
		const sc = document.createElement('script');
		sc.async = true;
		sc.src = 'https://telegram.org/js/telegram-widget.js?22';
		sc.dataset.telegramPost = s.tg;
		sc.dataset.width = '100%';
		sc.dataset.userpic = 'false';
		if (dark) sc.dataset.dark = '1';
		host.append(sc);
	});
</script>

{#if s.yt}
	<div class="screen">
		{#if playing}
			<iframe
				src="https://www.youtube-nocookie.com/embed/{s.yt}?autoplay=1&rel=0&modestbranding=1"
				title="{s.title} on YouTube"
				allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
				allowfullscreen
				referrerpolicy="strict-origin-when-cross-origin"
			></iframe>
		{:else}
			<button class="facade" onclick={() => (playing = true)} aria-label="Play {s.title}">
				<Thumb {s} eager size="max" />
				<span class="big"><Play size={26} class="fill-current" /></span>
				<span class="hint">Play here</span>
			</button>
		{/if}
	</div>
{:else}
	<div class="tg" bind:this={host}></div>
{/if}

<style>
	.screen {
		position: relative;
		aspect-ratio: 16 / 9;
		border-radius: 4px;
		overflow: hidden;
		background: #000;
		box-shadow: 0 40px 80px -50px var(--shadow);
	}
	iframe {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		border: 0;
	}
	.facade {
		position: absolute;
		inset: 0;
		display: block;
		width: 100%;
		cursor: pointer;
	}
	.facade :global(.thumb) {
		height: 100%;
		aspect-ratio: auto;
		border-radius: 0;
	}
	.facade :global(.play) {
		display: none;
	}
	.facade::after {
		content: '';
		position: absolute;
		inset: 0;
		background: linear-gradient(transparent 55%, rgb(0 0 0 / 0.45));
		pointer-events: none;
	}
	.big {
		position: absolute;
		z-index: 1;
		left: 50%;
		top: 50%;
		display: grid;
		place-items: center;
		width: 84px;
		height: 84px;
		margin: -42px 0 0 -42px;
		border-radius: 50%;
		color: #fff;
		background: rgb(10 10 10 / 0.4);
		backdrop-filter: blur(8px);
		border: 1px solid rgb(255 255 255 / 0.45);
		transition:
			transform 0.5s var(--ease),
			background 0.3s;
	}
	.big :global(svg) {
		margin-left: 4px;
	}
	.facade:hover .big {
		transform: scale(1.08);
		background: rgb(10 10 10 / 0.6);
	}
	.facade:active .big {
		transform: scale(0.96);
	}
	.hint {
		position: absolute;
		z-index: 1;
		left: 18px;
		bottom: 14px;
		color: #fff;
		font: 500 10.5px/1 var(--sans);
		letter-spacing: 0.2em;
		text-transform: uppercase;
		opacity: 0.85;
	}
	.tg {
		max-width: 560px;
		margin-inline: auto;
		min-height: 200px;
	}
	.tg :global(iframe) {
		border-radius: 8px;
	}
</style>
