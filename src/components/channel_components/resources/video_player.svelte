<script lang="ts" module>
	// Only one player runs at a time: starting one tells the others to fold back to their poster.
	const EVENT = 'rs-video-play';
</script>

<script lang="ts">
	// A YouTube video, playlist or channel (latest uploads) that plays in place.
	// Shows a poster first and only loads YouTube's (privacy-enhanced) embed once you press play.
	import { onMount } from 'svelte';
	import { fade } from 'svelte/transition';
	import { Play, ListVideo, Radio } from 'lucide-svelte';
	import { videoEmbed, videoThumb, type Video } from './resources';

	let { video, url, autoplay = false }: { video: Video; url: string; autoplay?: boolean } = $props();

	const key = $props.id();
	let playing = $state(false);
	let loaded = $state(false);

	function play() {
		playing = true;
		loaded = false;
		window.dispatchEvent(new CustomEvent(EVENT, { detail: key }));
	}

	onMount(() => {
		const stop = (e: Event) => {
			if ((e as CustomEvent).detail !== key) playing = false;
		};
		window.addEventListener(EVENT, stop);
		if (autoplay) play();
		return () => window.removeEventListener(EVENT, stop);
	});

	const label = $derived(
		video.type === 'playlist' ? 'Playlist' : video.type === 'channel' ? 'Latest uploads' : 'Video'
	);
	const poster = $derived(videoThumb(video, 'lg'));
	const isChannel = $derived(video.type === 'channel');
</script>

<div class="vp" class:playing>
	{#if playing}
		<div class="frame" in:fade={{ duration: 200 }}>
			{#if !loaded}<div class="spinner" aria-hidden="true"></div>{/if}
			<iframe
				src={videoEmbed(video)}
				title={video.title ?? 'YouTube video'}
				allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
				referrerpolicy="strict-origin-when-cross-origin"
				allowfullscreen
				onload={() => (loaded = true)}
			></iframe>
		</div>
	{:else}
		<button class="poster" class:channel={isChannel} onclick={play} aria-label="Play {video.title ?? 'video'}">
			{#if poster}
				<img src={poster} alt="" loading="lazy" referrerpolicy="no-referrer" class:avatar={isChannel} />
			{/if}
			<span class="shade" aria-hidden="true"></span>
			<span class="badge">
				{#if video.type === 'playlist'}<ListVideo size={13} />{:else if isChannel}<Radio size={13} />{/if}
				{label}
			</span>
			<span class="play" aria-hidden="true"><Play size={22} fill="currentColor" /></span>
			<span class="cap">
				{#if video.title}<span class="t">{video.title}</span>{/if}
				{#if video.author && video.author !== video.title}<span class="a">{video.author}</span>{/if}
			</span>
		</button>
	{/if}
	<a class="yt" href={url} target="_blank" rel="noopener noreferrer">Watch on YouTube ↗</a>
</div>

<style>
	.vp {
		position: relative;
		width: 100%;
		max-width: 720px;
	}
	.poster,
	.frame {
		position: relative;
		display: block;
		width: 100%;
		aspect-ratio: 16 / 9;
		overflow: hidden;
		border-radius: 14px;
		background: #0a0a0a;
		box-shadow: inset 0 0 0 1px var(--x-line);
	}
	.poster img {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		object-fit: cover;
		transform: scale(1.02);
		transition: transform 0.7s var(--x-ease);
	}
	/* channels only have a square avatar: centre it on a blurred copy of itself */
	.poster.channel img.avatar {
		inset: 50% auto auto 50%;
		width: 34%;
		height: auto;
		aspect-ratio: 1;
		border-radius: 50%;
		transform: translate(-50%, -58%);
		box-shadow: 0 0 0 6px rgb(255 255 255 / 0.06);
	}
	.poster:hover img,
	.poster:focus-visible img {
		transform: scale(1.06);
	}
	.poster.channel:hover img.avatar {
		transform: translate(-50%, -58%) scale(1.04);
	}
	.shade {
		position: absolute;
		inset: 0;
		background: linear-gradient(180deg, rgb(0 0 0 / 0.15), transparent 35%, rgb(0 0 0 / 0.75));
	}
	.badge {
		position: absolute;
		top: 12px;
		left: 12px;
		display: inline-flex;
		align-items: center;
		gap: 6px;
		padding: 4px 9px;
		border-radius: 999px;
		background: rgb(0 0 0 / 0.55);
		backdrop-filter: blur(8px);
		color: #fff;
		font-family: 'Geist Mono', ui-monospace, monospace;
		font-size: 10.5px;
		letter-spacing: 0.08em;
		text-transform: uppercase;
	}
	.play {
		position: absolute;
		top: 50%;
		left: 50%;
		display: grid;
		place-items: center;
		width: 64px;
		height: 64px;
		border-radius: 50%;
		background: #fff;
		color: #0a0a0a;
		transform: translate(-50%, -50%);
		box-shadow: 0 10px 30px rgb(0 0 0 / 0.35);
		transition: transform 0.35s cubic-bezier(0.34, 1.56, 0.64, 1);
	}
	.play :global(svg) {
		margin-left: 3px;
	}
	/* a soft ring breathes out of the play button */
	.play::after {
		content: '';
		position: absolute;
		inset: 0;
		border-radius: 50%;
		border: 2px solid rgb(255 255 255 / 0.7);
		animation: ring 2.2s ease-out infinite;
	}
	@keyframes ring {
		to {
			transform: scale(1.6);
			opacity: 0;
		}
	}
	.poster:hover .play,
	.poster:focus-visible .play {
		transform: translate(-50%, -50%) scale(1.1);
	}
	.poster:active .play {
		transform: translate(-50%, -50%) scale(0.95);
	}
	.channel .play {
		top: auto;
		bottom: 18px;
		left: auto;
		right: 18px;
		width: 48px;
		height: 48px;
		transform: none;
	}
	.channel:hover .play {
		transform: scale(1.1);
	}
	.cap {
		position: absolute;
		left: 16px;
		right: 90px;
		bottom: 14px;
		display: grid;
		gap: 2px;
		text-align: left;
		color: #fff;
	}
	.cap .t {
		font-size: 15px;
		font-weight: 500;
		line-height: 1.3;
		display: -webkit-box;
		-webkit-line-clamp: 2;
		line-clamp: 2;
		-webkit-box-orient: vertical;
		overflow: hidden;
	}
	.cap .a {
		font-size: 12px;
		color: rgb(255 255 255 / 0.7);
	}
	.frame iframe {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		border: 0;
	}
	.spinner {
		position: absolute;
		top: 50%;
		left: 50%;
		width: 28px;
		height: 28px;
		margin: -14px 0 0 -14px;
		border-radius: 50%;
		border: 2px solid rgb(255 255 255 / 0.2);
		border-top-color: #fff;
		animation: spin 0.8s linear infinite;
	}
	@keyframes spin {
		to {
			transform: rotate(360deg);
		}
	}
	.yt {
		display: inline-block;
		margin-top: 8px;
		font-family: 'Geist Mono', ui-monospace, monospace;
		font-size: 11px;
		color: var(--x-faint);
		transition: color 0.2s;
	}
	.yt:hover {
		color: var(--x-ink);
	}
	@media (max-width: 760px) {
		.play {
			width: 52px;
			height: 52px;
		}
		.cap {
			right: 16px;
			bottom: 12px;
		}
		.channel .cap {
			right: 76px;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.play::after,
		.spinner {
			animation: none;
		}
		.poster img,
		.play {
			transition: none;
		}
	}
</style>
