<script lang="ts">
	// A square record sleeve: the iTunes cover when we have one, otherwise a typographic sleeve
	// generated from the song's title and artist.
	import type { Song } from '../../../routes/music/+page.server';
	import { ink } from './util';

	let { song, eager = false, class: klass = '' }: { song: Song; eager?: boolean; class?: string } = $props();

	let failed = $state(false);
	const c = $derived(ink(song.key));
	const showArt = $derived(!!song.art && !failed);
</script>

<span class="sleeve {klass}" style="--bg:{c.bg};--fg:{c.fg};--ang:{c.angle}deg">
	{#if showArt}
		<img
			src={song.art}
			alt=""
			loading={eager ? 'eager' : 'lazy'}
			decoding="async"
			referrerpolicy="no-referrer"
			onerror={() => (failed = true)}
		/>
	{:else}
		<span class="gen p{c.pattern}" aria-hidden="true">
			<span class="grooves"></span>
			<span class="t">{song.title}</span>
			{#if song.artist}<span class="a">{song.artist}</span>{/if}
		</span>
	{/if}
	<span class="sheen" aria-hidden="true"></span>
</span>

<style>
	.sleeve {
		position: relative;
		display: block;
		aspect-ratio: 1;
		overflow: hidden;
		border-radius: 3px;
		background: var(--bg);
		color: var(--fg);
		box-shadow:
			0 1px 0 rgb(255 255 255 / 0.06) inset,
			0 10px 30px -12px rgb(0 0 0 / 0.7);
	}
	img {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		object-fit: cover;
	}
	.sheen {
		position: absolute;
		inset: 0;
		pointer-events: none;
		background: linear-gradient(125deg, rgb(255 255 255 / 0.1), transparent 38%, transparent 70%, rgb(0 0 0 / 0.18));
		mix-blend-mode: soft-light;
	}
	.gen {
		position: absolute;
		inset: 0;
		display: flex;
		flex-direction: column;
		justify-content: flex-end;
		gap: 0.35em;
		padding: 9%;
		container-type: inline-size;
	}
	.grooves {
		position: absolute;
		pointer-events: none;
		opacity: 0.22;
	}
	/* four sleeve layouts: a rising record, rings, stripes, and a quarter disc */
	.p0 .grooves {
		width: 120%;
		aspect-ratio: 1;
		right: -55%;
		top: -55%;
		border-radius: 50%;
		background: repeating-radial-gradient(circle, var(--fg) 0 1px, transparent 1px 5px);
	}
	.p1 .grooves {
		inset: 0;
		background: repeating-radial-gradient(circle at 50% 120%, var(--fg) 0 1.5px, transparent 1.5px 9px);
	}
	.p2 .grooves {
		inset: -20%;
		background: repeating-linear-gradient(var(--ang), var(--fg) 0 2px, transparent 2px 14px);
	}
	.p3 .grooves {
		width: 85%;
		aspect-ratio: 1;
		left: -25%;
		top: -25%;
		border-radius: 50%;
		opacity: 0.9;
		background: radial-gradient(circle, var(--fg) 0 12%, transparent 12.5% 13.5%, color-mix(in oklab, var(--fg) 25%, transparent) 14%);
	}
	.t {
		position: relative;
		font-family: 'Fraunces', Georgia, serif;
		font-weight: 600;
		font-size: clamp(11px, 13cqi, 34px);
		line-height: 0.98;
		letter-spacing: -0.02em;
		display: -webkit-box;
		-webkit-line-clamp: 4;
		line-clamp: 4;
		-webkit-box-orient: vertical;
		overflow: hidden;
		overflow-wrap: anywhere;
	}
	.a {
		position: relative;
		font-family: 'Space Mono', ui-monospace, monospace;
		font-size: clamp(7px, 5.4cqi, 13px);
		text-transform: uppercase;
		letter-spacing: 0.08em;
		opacity: 0.75;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
</style>
