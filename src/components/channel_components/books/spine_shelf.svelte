<script lang="ts">
	// The hero bookshelf: one cloth spine per book, sized by page count; hover or focus pulls it out, a click opens its page.
	import { hash } from '$lib/channel';
	import { clothOf } from './cover.svelte';
	import type { Book } from '../../../routes/books/+page.server';

	let { books, href, rows = 2 }: { books: Book[]; href: (b: Book) => string; rows?: number } = $props();

	const shelves = $derived.by(() => {
		const per = Math.ceil(books.length / rows);
		return Array.from({ length: rows }, (_, r) => books.slice(r * per, (r + 1) * per));
	});

	function dims(b: Book) {
		const h = hash(b.key);
		const pages = b.meta?.pages ?? 180 + (h % 260);
		const w = Math.round(Math.min(48, Math.max(22, 16 + pages / 22)));
		const height = 74 + (h % 22); // % of shelf height
		const band = h % 4; // decoration style
		return { w, height, band };
	}
	const lastName = (a: string | null) => (a ? a.replace(/^@/, '').split(' ').at(-1) : '');
</script>

<div class="shelves">
	{#each shelves as row, r (r)}
		<div class="shelf">
			<div class="row no-scrollbar">
				{#each row as b, i (b.key)}
					{@const d = dims(b)}
					<a
						href={href(b)}
						class="spine b{d.band}"
						class:lean={i === row.length - 1}
						style="--w:{d.w}px; --h:{d.height}%; --cloth:{clothOf(b.key)}; --i:{i}"
						aria-label="{b.title}{b.author ? ` by ${b.author}` : ''}"
						title={b.title}
					>
						<span class="cap"></span>
						<span class="ttl">{b.title}</span>
						<span class="au">{lastName(b.author)}</span>
						{#if b.fav}<span class="fav" aria-hidden="true"></span>{/if}
					</a>
				{/each}
			</div>
			<div class="plank" aria-hidden="true"></div>
		</div>
	{/each}
</div>

<style>
	.shelves {
		/* the bookcase: a recessed back wall framed by two uprights */
		position: relative;
		display: grid;
		gap: 22px;
		padding: 6px 10px 0;
		border-radius: 10px 10px 4px 4px;
		background:
			linear-gradient(90deg, var(--case-shade, rgb(0 0 0 / 0.2)), transparent 6%, transparent 94%, var(--case-shade, rgb(0 0 0 / 0.2))),
			linear-gradient(var(--case-shade, rgb(0 0 0 / 0.2)), transparent 30px),
			var(--case, #e4d9c4);
		border: 1px solid var(--line, rgb(31 26 20 / 0.13));
		box-shadow:
			inset 0 10px 30px -14px var(--case-shade, rgb(0 0 0 / 0.2)),
			0 30px 50px -40px var(--shadow, rgb(31 26 20 / 0.55));
	}
	.shelf {
		position: relative;
	}
	.row {
		display: flex;
		align-items: flex-end;
		gap: 3px;
		height: 230px;
		padding: 26px 18px 0;
		overflow-x: auto;
		overflow-y: hidden;
		scroll-snap-type: x proximity;
		mask-image: linear-gradient(90deg, transparent, #000 18px, #000 calc(100% - 18px), transparent);
	}
	.plank {
		height: 12px;
		margin-top: -1px;
		border-radius: 2px;
		margin-inline: -10px;
		background:
			repeating-linear-gradient(90deg, transparent 0 140px, rgb(255 255 255 / 0.025) 140px 260px),
			linear-gradient(var(--wood-1, #4a3a2b), var(--wood-2, #2c231b));
		box-shadow:
			0 12px 16px -10px var(--shadow, rgb(31 26 20 / 0.6)),
			inset 0 1px 0 rgb(255 255 255 / 0.16);
	}
	.spine {
		position: relative;
		flex: 0 0 var(--w);
		height: var(--h);
		scroll-snap-align: start;
		border-radius: 2px 2px 0 0;
		background:
			linear-gradient(90deg, rgb(0 0 0 / 0.25), rgb(255 255 255 / 0.1) 18%, transparent 40%, rgb(0 0 0 / 0.18)),
			var(--cloth);
		color: #f3ead8;
		display: flex;
		flex-direction: column;
		align-items: center;
		padding: 10px 0 8px;
		transform-origin: bottom center;
		transition:
			transform 0.35s cubic-bezier(0.2, 0.8, 0.2, 1),
			box-shadow 0.35s;
		cursor: pointer;
		animation: rise 0.7s cubic-bezier(0.2, 0.8, 0.2, 1) both;
		animation-delay: calc(var(--i) * 18ms);
	}
	@keyframes rise {
		from {
			transform: translateY(40%);
			opacity: 0;
		}
	}
	.spine.lean {
		transform: rotate(6deg) translateX(4px);
	}
	.spine:hover,
	.spine:focus-visible {
		transform: translateY(-18px) rotate(-1.5deg);
		box-shadow: 0 18px 22px -14px var(--shadow, rgb(31 26 20 / 0.7));
		z-index: 1;
	}
	.spine:active {
		transform: translateY(-12px) scale(0.97);
	}
	.spine:focus-visible {
		outline: 2px solid var(--accent, #9b2f24);
		outline-offset: 3px;
	}
	.ttl {
		flex: 1;
		min-height: 0;
		writing-mode: vertical-rl;
		transform: rotate(180deg);
		font-family: 'Fraunces', Georgia, serif;
		font-size: 12px;
		font-weight: 600;
		line-height: 1.05;
		letter-spacing: 0.01em;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.au {
		margin-top: 6px;
		font-family: 'IBM Plex Mono', ui-monospace, monospace;
		font-size: 7px;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		opacity: 0.8;
		max-width: 100%;
		overflow: hidden;
		white-space: nowrap;
		writing-mode: vertical-rl;
		transform: rotate(180deg);
		max-height: 44px;
	}
	.cap {
		position: absolute;
		inset: 8px 0 auto;
		height: 1px;
		background: rgb(243 234 216 / 0.45);
		box-shadow: 0 3px 0 rgb(243 234 216 / 0.25);
	}
	.b1 .cap {
		height: 6px;
		background: rgb(243 234 216 / 0.18);
		box-shadow: none;
	}
	.b2 .cap {
		inset: auto 0 26%;
	}
	.b3 .cap {
		display: none;
	}
	.fav {
		position: absolute;
		top: -2px;
		right: 22%;
		width: 6px;
		height: 22px;
		background: var(--accent, #9b2f24);
		clip-path: polygon(0 0, 100% 0, 100% 100%, 50% 78%, 0 100%);
	}
	@media (max-width: 640px) {
		.row {
			height: 190px;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.spine {
			animation: none;
			transition: none;
		}
	}
</style>
