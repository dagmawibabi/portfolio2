<script lang="ts" module>
	import { hash } from '$lib/channel';

	// Cloth-bound colours for spines and generated covers.
	export const CLOTH = [
		'#7a2e2a', '#2f4f43', '#23324a', '#a8772a', '#4e3350',
		'#4a5560', '#2c5e63', '#9a4a2b', '#5b5a33', '#2a2622'
	];
	export const clothOf = (key: string) => CLOTH[hash(key) % CLOTH.length];
</script>

<script lang="ts">
	// A book cover: the Open Library scan when there is one, otherwise a typeset cloth cover.
	import type { Book } from '../../../routes/books/+page.server';

	let { book, eager = false, class: klass = '' }: { book: Book; eager?: boolean; class?: string } = $props();

	let failed = $state(false);
	const src = $derived(failed ? null : (book.meta?.cover ?? null));
	const cloth = $derived(clothOf(book.key));
	const style = $derived(hash(book.key + 's') % 3);
</script>

<div class="cover {klass}" style="--cloth:{cloth}">
	{#if src}
		<img
			{src}
			alt="Cover of {book.title}"
			loading={eager ? 'eager' : 'lazy'}
			decoding="async"
			referrerpolicy="no-referrer"
			onerror={() => (failed = true)}
			onload={(e) => {
				// Open Library answers unknown ids with a 1×1 placeholder
				if ((e.currentTarget as HTMLImageElement).naturalWidth < 10) failed = true;
			}}
		/>
	{:else}
		<div class="made s{style}" role="img" aria-label="Cover of {book.title}">
			<span class="rule"></span>
			<span class="t">{book.title}</span>
			{#if book.author}<span class="a">{book.author}</span>{/if}
			<span class="mark" aria-hidden="true">{book.kind === 'comic' ? '✶' : '❦'}</span>
		</div>
	{/if}
	<span class="sheen" aria-hidden="true"></span>
</div>

<style>
	.cover {
		position: relative;
		aspect-ratio: 2 / 3;
		width: 100%;
		overflow: hidden;
		border-radius: 2px 5px 5px 2px;
		background: var(--cloth);
		container-type: inline-size;
		box-shadow:
			0 1px 1px rgb(40 30 20 / 0.12),
			0 6px 18px -8px rgb(40 30 20 / 0.45);
	}
	img {
		width: 100%;
		height: 100%;
		object-fit: cover;
		display: block;
	}
	/* the hinge shadow near the spine, so scans and made covers read as books */
	.sheen {
		position: absolute;
		inset: 0;
		pointer-events: none;
		background: linear-gradient(
			90deg,
			rgb(0 0 0 / 0.22) 0,
			rgb(255 255 255 / 0.12) 3%,
			rgb(0 0 0 / 0.08) 6%,
			transparent 12%
		);
	}
	.made {
		position: absolute;
		inset: 0;
		display: flex;
		flex-direction: column;
		padding: 14% 12% 10% 16%;
		color: #f3ead8;
		background:
			radial-gradient(120% 80% at 30% 0%, rgb(255 255 255 / 0.1), transparent 60%),
			var(--cloth);
	}
	.made::after {
		content: '';
		position: absolute;
		inset: 6% 6% 6% 10%;
		border: 1px solid rgb(243 234 216 / 0.35);
		pointer-events: none;
	}
	.rule {
		width: 28%;
		height: 2px;
		background: currentColor;
		opacity: 0.7;
		margin-bottom: 10%;
	}
	.t {
		font-family: 'Fraunces', Georgia, serif;
		font-weight: 600;
		font-size: clamp(9px, 12.5cqi, 30px);
		line-height: 1.08;
		letter-spacing: -0.01em;
		overflow-wrap: anywhere;
		display: -webkit-box;
		-webkit-line-clamp: 5;
		line-clamp: 5;
		-webkit-box-orient: vertical;
		overflow: hidden;
	}
	.a {
		margin-top: auto;
		font-family: 'IBM Plex Mono', ui-monospace, monospace;
		font-size: clamp(6px, 5.4cqi, 12px);
		letter-spacing: 0.12em;
		text-transform: uppercase;
		opacity: 0.85;
	}
	.mark {
		position: absolute;
		right: 12%;
		bottom: 9%;
		font-size: clamp(8px, 7cqi, 16px);
		opacity: 0.6;
	}
	.s1 .t {
		font-style: italic;
		font-weight: 500;
	}
	.s1 .rule {
		width: 100%;
		height: 1px;
	}
	.s2 {
		justify-content: center;
		text-align: center;
		align-items: center;
		padding-inline: 14%;
	}
	.s2 .a {
		margin-top: 12%;
	}
	.s2 .rule {
		margin-bottom: 12%;
	}
</style>
