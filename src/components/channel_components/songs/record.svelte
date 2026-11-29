<script lang="ts">
	// A vinyl record whose centre label is the song's cover (or its generated colours).
	import type { Song } from '../../../routes/music/+page.server';
	import { ink } from './util';

	let {
		song,
		spinning = true,
		class: klass = ''
	}: { song: Song; spinning?: boolean; class?: string } = $props();

	const c = $derived(ink(song.key));
</script>

<span class="record {klass}" class:spin={spinning} aria-hidden="true">
	<span class="disc">
		<span class="label" style="--bg:{c.bg};--fg:{c.fg}">
			{#if song.art}
				<img src={song.art} alt="" referrerpolicy="no-referrer" loading="lazy" />
			{:else}
				<span class="lt">{song.title}</span>
			{/if}
			<span class="hole"></span>
		</span>
	</span>
	<span class="glare"></span>
</span>

<style>
	.record {
		position: relative;
		display: block;
		aspect-ratio: 1;
		border-radius: 50%;
	}
	.disc {
		position: absolute;
		inset: 0;
		border-radius: 50%;
		background:
			repeating-radial-gradient(circle, #111 0 1px, #1b1a19 1px 2px, #0d0d0d 2px 3px),
			#111;
		box-shadow:
			0 0 0 1px rgb(255 255 255 / 0.04) inset,
			0 30px 60px -20px rgb(0 0 0 / 0.8);
		display: grid;
		place-items: center;
	}
	.spin .disc {
		animation: spin 5.4s linear infinite;
	}
	.label {
		position: relative;
		width: 36%;
		aspect-ratio: 1;
		border-radius: 50%;
		overflow: hidden;
		background: var(--bg);
		color: var(--fg);
		display: grid;
		place-items: center;
		box-shadow: 0 0 0 3px #0c0c0c, 0 0 0 4px rgb(255 255 255 / 0.05);
		container-type: inline-size;
	}
	.label img {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		object-fit: cover;
	}
	.lt {
		padding: 0 14%;
		text-align: center;
		font-family: 'Fraunces', Georgia, serif;
		font-weight: 600;
		font-size: clamp(7px, 13cqi, 22px);
		line-height: 1;
		display: -webkit-box;
		-webkit-line-clamp: 3;
		line-clamp: 3;
		-webkit-box-orient: vertical;
		overflow: hidden;
	}
	.hole {
		position: absolute;
		width: 9%;
		aspect-ratio: 1;
		border-radius: 50%;
		background: #0b0a09;
		box-shadow: 0 0 0 1px rgb(255 255 255 / 0.15);
	}
	/* the light stays put while the record turns under it */
	.glare {
		position: absolute;
		inset: 0;
		border-radius: 50%;
		pointer-events: none;
		background: conic-gradient(
			from 30deg,
			transparent 0 8%,
			rgb(255 255 255 / 0.09) 12%,
			transparent 18% 50%,
			rgb(255 255 255 / 0.07) 62%,
			transparent 68%
		);
	}
	@keyframes spin {
		to {
			transform: rotate(360deg);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.spin .disc {
			animation: none;
		}
	}
</style>
