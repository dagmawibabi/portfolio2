<script lang="ts">
	// An article's preview image, or a typographic plate (site initial + name) when it has none.
	import { hash } from '$lib/channel';
	import { siteName, type Blog } from './blogs';

	let { b, class: klass = '', eager = false }: { b: Blog; class?: string; eager?: boolean } = $props();
	let failed = $state(false);
	const img = $derived(b.links[0]?.img);
	const name = $derived(siteName(b));
	const tone = $derived(hash(b.id) % 3);
</script>

<span class="cover {klass}" data-tone={tone}>
	{#if img && !failed}
		<img src={img} alt="" loading={eager ? 'eager' : 'lazy'} decoding="async" referrerpolicy="no-referrer" onerror={() => (failed = true)} />
	{:else}
		<span class="plate" aria-hidden="true">
			<span class="initial">{name.replace(/^@/, '')[0]?.toUpperCase()}</span>
			<span class="site">{name}</span>
		</span>
	{/if}
</span>

<style>
	.cover {
		position: relative;
		display: block;
		overflow: hidden;
		background: var(--b-tile);
	}
	img {
		width: 100%;
		height: 100%;
		object-fit: cover;
		transition: transform 0.7s var(--b-ease);
	}
	.plate {
		position: absolute;
		inset: 0;
		display: flex;
		flex-direction: column;
		justify-content: space-between;
		padding: 10%;
		background:
			repeating-linear-gradient(0deg, transparent 0 7px, color-mix(in oklab, var(--b-ink) 5%, transparent) 7px 8px),
			var(--b-tile);
	}
	[data-tone='1'] .plate {
		background:
			radial-gradient(circle at 80% 20%, color-mix(in oklab, var(--b-ink) 8%, transparent) 0 30%, transparent 31%),
			var(--b-tile);
	}
	[data-tone='2'] .plate {
		background:
			repeating-linear-gradient(45deg, transparent 0 10px, color-mix(in oklab, var(--b-ink) 4%, transparent) 10px 11px),
			var(--b-tile);
	}
	.initial {
		font-family: 'Playfair Display', Georgia, serif;
		font-size: clamp(34px, 5vw, 64px);
		font-style: italic;
		line-height: 1;
		color: var(--b-ink);
		opacity: 0.85;
	}
	.site {
		font-family: 'Libre Franklin', sans-serif;
		font-size: 10px;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: var(--b-muted);
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
</style>
