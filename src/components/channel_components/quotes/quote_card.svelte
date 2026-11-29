<script lang="ts">
	// One quote on the wall: big hanging mark, serif text sized by length, credit, date and
	// Telegram link. The whole text is a button that opens the focus view.
	import { fmtDate, postUrl, compact } from '$lib/channel';
	import { reveal, spotlight } from '../motion';
	import { type Quote, CAT_LABEL, sizeOf } from './types';

	let {
		q,
		delay = 0,
		copied = false,
		onopen,
		oncopy,
		onsave,
		onauthor
	}: {
		q: Quote;
		delay?: number;
		copied?: boolean;
		onopen: (q: Quote) => void;
		oncopy: (q: Quote) => void;
		onsave: (q: Quote) => void;
		onauthor: (name: string) => void;
	} = $props();

	const size = $derived(sizeOf(q));
	const mine = $derived(q.cat === 'mine');
</script>

<article
	class="card {size}"
	class:mine
	class:eth={q.lang === 'am'}
	id="q{q.id}"
	use:reveal={delay}
	use:spotlight
>
	<header class="meta">
		<span class="cat" class:accent={mine}>{CAT_LABEL[q.cat]}</span>
		<time datetime={q.date}>{fmtDate(q.date)}</time>
	</header>

	<button class="open" onclick={() => onopen(q)} aria-label="Open quote full screen">
		<span class="mark" aria-hidden="true">“</span>
		<span class="text">{q.text}</span>
	</button>

	{#if q.by || q.src}
		<p class="by">
			<span class="dash" aria-hidden="true"></span>
			{#if q.by}
				<button class="author" onclick={() => onauthor(q.by!)} title="More from {q.by}">{q.by}</button>
			{/if}{#if q.by && q.src}<span class="comma">,</span>{/if}
			{#if q.src}<span class="src">{q.src}</span>{/if}
		</p>
	{/if}

	{#if q.note}
		<p class="note"><span class="note-k">Note</span> {q.note}</p>
	{/if}

	<footer class="foot">
		<a class="tg" href={postUrl(q.id)} target="_blank" rel="noopener noreferrer">
			t.me/Dagmawi_Babi/{q.id}<span class="ne" aria-hidden="true">↗</span>
		</a>
		<span class="acts">
			{#if q.r}
				<span class="loves" title="{q.r} reactions"
					><svg viewBox="0 0 16 16" width="11" height="11" aria-hidden="true"
						><path
							d="M8 14s-5.5-3.3-5.5-7.2A3 3 0 0 1 8 4.6a3 3 0 0 1 5.5 2.2C13.5 10.7 8 14 8 14Z"
							fill="currentColor"
						/></svg
					>{compact.format(q.r)}</span
				>
			{/if}
			<button class="act" class:done={copied} onclick={() => oncopy(q)} aria-label="Copy quote" title="Copy">
				{#if copied}
					<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"
						><path class="tick" d="m3.5 8.5 3 3 6-7" fill="none" stroke="currentColor" stroke-width="1.6" /></svg
					>
				{:else}
					<svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.3" aria-hidden="true"
						><rect x="5.5" y="5.5" width="8" height="8" rx="1.5" /><path d="M10.5 3.5v-.5a1 1 0 0 0-1-1h-6a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h.5" /></svg
					>
				{/if}
			</button>
			<button class="act" onclick={() => onsave(q)} aria-label="Save as image" title="Save as image">
				<svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.3" aria-hidden="true"
					><rect x="2.5" y="2.5" width="11" height="11" rx="1.5" /><circle cx="6" cy="6.2" r="1.1" /><path d="m3 12 3.5-3.5 2.5 2.5 1.5-1.5L13 12" /></svg
				>
			</button>
		</span>
	</footer>
</article>

<style>
	.card {
		position: relative;
		break-inside: avoid;
		padding: 22px 22px 16px;
		border-top: 1px solid var(--line-strong);
		background:
			radial-gradient(420px circle at var(--mx, -999px) var(--my, -999px), var(--glow), transparent 60%),
			transparent;
		transition:
			background-color 0.4s var(--ease),
			transform 0.5s var(--ease);
	}
	.card:hover {
		background-color: var(--card-hover);
	}
	.card.mine {
		background-color: var(--accent-wash);
		border-top-color: var(--accent);
	}

	.meta {
		display: flex;
		justify-content: space-between;
		gap: 12px;
		font: 400 10.5px/1 var(--mono);
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: var(--muted);
	}
	.cat.accent {
		color: var(--accent);
	}

	.open {
		position: relative;
		display: block;
		width: 100%;
		margin: 18px 0 0;
		padding: 0;
		text-align: left;
		color: inherit;
		background: none;
		border: 0;
		cursor: zoom-in;
		border-radius: 4px;
	}
	.open:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: 6px;
	}
	.mark {
		position: absolute;
		left: -0.08em;
		top: -0.18em;
		font: 400 4.2em/1 var(--serif);
		color: var(--accent);
		opacity: 0.9;
		pointer-events: none;
		transition: transform 0.6s var(--ease);
		transform-origin: 20% 30%;
	}
	.card:hover .mark {
		transform: translateY(-3px) rotate(-6deg) scale(1.06);
	}
	.text {
		display: block;
		padding-top: 0.95em;
		font-family: var(--serif);
		font-weight: 400;
		white-space: pre-line;
		overflow-wrap: anywhere;
		text-wrap: pretty;
		color: var(--ink);
	}
	.xl .text {
		font-size: clamp(30px, 3.1vw, 44px);
		line-height: 1.04;
		letter-spacing: -0.012em;
	}
	.lg .text {
		font-size: clamp(25px, 2.4vw, 33px);
		line-height: 1.1;
	}
	.md .text {
		font-size: clamp(21px, 1.8vw, 25px);
		line-height: 1.18;
	}
	.sm .text {
		font-size: 19px;
		line-height: 1.32;
	}
	.eth .text {
		font-family: var(--eth);
		font-size: 0.8em;
		line-height: 1.55;
		letter-spacing: 0;
	}
	.eth.xl .text {
		font-size: clamp(24px, 2.4vw, 32px);
	}
	.eth.lg .text {
		font-size: clamp(21px, 2vw, 26px);
	}
	.eth.md .text,
	.eth.sm .text {
		font-size: 19px;
	}

	.by {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 0 6px;
		margin-top: 14px;
		font: italic 400 18px/1.3 var(--serif);
		color: var(--ink-2);
	}
	.dash {
		display: inline-block;
		width: 18px;
		height: 1.5px;
		background: var(--accent);
		transform: translateY(-5px);
	}
	.comma {
		margin-left: -6px;
	}
	.author {
		font: inherit;
		color: inherit;
		background: none;
		border: 0;
		padding: 0;
		cursor: pointer;
		background-image: linear-gradient(currentColor, currentColor);
		background-size: 0% 1px;
		background-position: 0 100%;
		background-repeat: no-repeat;
		transition: background-size 0.35s var(--ease);
	}
	.author:hover,
	.author:focus-visible {
		background-size: 100% 1px;
		outline: none;
	}
	.src {
		color: var(--muted);
	}

	.note {
		margin-top: 12px;
		font: 400 13px/1.5 var(--sans);
		color: var(--muted);
	}
	.note-k {
		font: 400 9.5px/1 var(--mono);
		letter-spacing: 0.1em;
		text-transform: uppercase;
		padding: 2px 5px;
		border: 1px solid var(--line-strong);
		border-radius: 3px;
		margin-right: 4px;
		vertical-align: 1px;
	}

	.foot {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 8px;
		margin-top: 18px;
		font: 400 11px/1 var(--mono);
		color: var(--muted);
	}
	.tg {
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		color: var(--muted);
		text-decoration: none;
		transition: color 0.2s;
	}
	.tg:hover,
	.tg:focus-visible {
		color: var(--accent);
		outline: none;
	}
	.ne {
		display: inline-block;
		margin-left: 3px;
		transition: transform 0.3s var(--ease);
	}
	.tg:hover .ne {
		transform: translate(2px, -2px);
	}
	.acts {
		display: flex;
		align-items: center;
		gap: 2px;
		flex-shrink: 0;
	}
	.loves {
		display: inline-flex;
		align-items: center;
		gap: 4px;
		margin-right: 6px;
		color: var(--accent);
	}
	.act {
		display: grid;
		place-items: center;
		width: 30px;
		height: 30px;
		border-radius: 999px;
		border: 0;
		background: none;
		color: var(--muted);
		cursor: pointer;
		opacity: 0;
		transition:
			opacity 0.25s,
			color 0.2s,
			background-color 0.2s,
			transform 0.2s var(--ease);
	}
	.card:hover .act,
	.card:focus-within .act,
	.act.done {
		opacity: 1;
	}
	@media (hover: none) {
		.act {
			opacity: 1;
		}
	}
	.act:hover {
		color: var(--ink);
		background: var(--wash);
	}
	.act:active {
		transform: scale(0.88);
	}
	.act:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: 1px;
	}
	.act.done {
		color: var(--accent);
	}
	.tick {
		stroke-dasharray: 16;
		stroke-dashoffset: 16;
		animation: draw 0.45s var(--ease) forwards;
	}
	@keyframes draw {
		to {
			stroke-dashoffset: 0;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.card,
		.mark,
		.act {
			transition: none;
		}
		.tick {
			animation: none;
			stroke-dashoffset: 0;
		}
	}
</style>
