<script lang="ts">
	// Full-screen reading view for one quote, with prev/next through the current list.
	// Keys: ← → step, C copies, S saves an image, Esc closes.
	import { onMount, tick } from 'svelte';
	import { fade, fly } from 'svelte/transition';
	import { cubicOut } from 'svelte/easing';
	import { fmtDate, postUrl, relative, compact } from '$lib/channel';
	import { type Quote, CAT_LABEL } from './types';

	let {
		list,
		index = $bindable(),
		copied = false,
		onclose,
		oncopy,
		onsave,
		onauthor
	}: {
		list: Quote[];
		index: number;
		copied?: boolean;
		onclose: () => void;
		oncopy: (q: Quote) => void;
		onsave: (q: Quote) => void;
		onauthor: (name: string) => void;
	} = $props();

	const q = $derived(list[index]);
	let dir = $state(1);
	let closeEl: HTMLButtonElement | undefined = $state();
	let dialogEl: HTMLDivElement | undefined = $state();
	// the dialog only ever renders in the browser, so "x days ago" can't mismatch SSR
	const ago = $derived(q ? relative(q.date) : '');

	const len = $derived(q ? q.text.length * (q.lang === 'am' ? 1.6 : 1) : 0);
	const scale = $derived(len < 60 ? 'xl' : len < 140 ? 'lg' : len < 280 ? 'md' : 'sm');

	function go(d: number) {
		if (!list.length) return;
		dir = d;
		index = (index + d + list.length) % list.length;
	}

	function onKey(e: KeyboardEvent) {
		if (e.metaKey || e.ctrlKey || e.altKey) return;
		if (e.key === 'Escape') {
			e.preventDefault();
			onclose();
		} else if (e.key === 'ArrowRight' || e.key === 'j') {
			e.preventDefault();
			go(1);
		} else if (e.key === 'ArrowLeft' || e.key === 'k') {
			e.preventDefault();
			go(-1);
		} else if (e.key.toLowerCase() === 'c' && q) {
			oncopy(q);
		} else if (e.key.toLowerCase() === 's' && q) {
			e.preventDefault();
			onsave(q);
		} else if (e.key === 'Tab' && dialogEl) {
			// keep focus inside the dialog
			const f = [...dialogEl.querySelectorAll<HTMLElement>('button, a[href]')];
			if (!f.length) return;
			const first = f[0];
			const last = f[f.length - 1];
			if (e.shiftKey && document.activeElement === first) {
				e.preventDefault();
				last.focus();
			} else if (!e.shiftKey && document.activeElement === last) {
				e.preventDefault();
				first.focus();
			}
		}
	}

	// swipe left/right on touch screens
	let x0 = 0;
	let y0 = 0;
	const touchStart = (e: TouchEvent) => ((x0 = e.touches[0].clientX), (y0 = e.touches[0].clientY));
	const touchEnd = (e: TouchEvent) => {
		const dx = e.changedTouches[0].clientX - x0;
		const dy = e.changedTouches[0].clientY - y0;
		if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.4) go(dx < 0 ? 1 : -1);
	};

	onMount(() => {
		const prev = document.activeElement as HTMLElement | null;
		const overflow = document.documentElement.style.overflow;
		document.documentElement.style.overflow = 'hidden';
		tick().then(() => closeEl?.focus());
		return () => {
			document.documentElement.style.overflow = overflow;
			prev?.focus?.();
		};
	});

	const reduced = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
	const d = (n: number) => (reduced ? 0 : n);
</script>

<svelte:window onkeydown={onKey} />

<div
	class="focus"
	role="dialog"
	aria-modal="true"
	aria-label="Quote"
	bind:this={dialogEl}
	transition:fade={{ duration: d(260) }}
	ontouchstart={touchStart}
	ontouchend={touchEnd}
>
	<div class="top">
		<span class="count">
			<b>{String(index + 1).padStart(3, '0')}</b> / {String(list.length).padStart(3, '0')}
		</span>
		<button class="close" bind:this={closeEl} onclick={onclose} aria-label="Close (Esc)">
			<svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.4"
				><path d="m3.5 3.5 9 9m0-9-9 9" /></svg
			>
			<kbd>Esc</kbd>
		</button>
	</div>

	<button class="nav prev" onclick={() => go(-1)} aria-label="Previous quote (←)">
		<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.3"
			><path d="M15 5 8 12l7 7" /></svg
		>
	</button>
	<button class="nav next" onclick={() => go(1)} aria-label="Next quote (→)">
		<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.3"
			><path d="m9 5 7 7-7 7" /></svg
		>
	</button>

	{#if q}
		{#key q.id}
			<figure
				class="stage {scale}"
				class:eth={q.lang === 'am'}
				class:mine={q.cat === 'mine'}
				in:fly={{ x: d(40 * dir), duration: d(520), easing: cubicOut, opacity: 0 }}
			>
				<p class="eyebrow">
					<span class="cat">{CAT_LABEL[q.cat]}</span>
					<span class="sep">·</span>
					<time datetime={q.date}>{fmtDate(q.date)}</time>
					{#if ago}<span class="sep">·</span><span>{ago}</span>{/if}
				</p>
				<blockquote>
					<span class="mark" aria-hidden="true">“</span>{q.text}
				</blockquote>
				{#if q.by || q.src}
					<figcaption>
						<span class="dash" aria-hidden="true"></span>
						{#if q.by}<button class="author" onclick={() => onauthor(q.by!)}>{q.by}</button>{/if}{#if q.by && q.src}<span
								>,&nbsp;</span
							>{/if}{#if q.src}<span class="src">{q.src}</span>{/if}
					</figcaption>
				{/if}
				{#if q.note}<p class="note">{q.note}</p>{/if}
			</figure>
		{/key}

		<div class="bar">
			<a class="tg" href={postUrl(q.id)} target="_blank" rel="noopener noreferrer">
				t.me/Dagmawi_Babi/{q.id} <span aria-hidden="true">↗</span>
			</a>
			<div class="acts">
				{#if q.r}<span class="loves">♥ {compact.format(q.r)}</span>{/if}
				<button class="chip" class:done={copied} onclick={() => oncopy(q)}>
					<span class="chip-roll">
						{#key copied}
							<span in:fly={{ y: d(copied ? 12 : -12), duration: d(300), easing: cubicOut }}
								>{copied ? 'Copied' : 'Copy'}</span
							>
						{/key}
					</span>
					<kbd>C</kbd>
				</button>
				<button class="chip solid" onclick={() => onsave(q)}>Save image <kbd>S</kbd></button>
			</div>
		</div>
	{/if}
</div>

<style>
	.focus {
		position: fixed;
		inset: 0;
		z-index: 80;
		display: grid;
		grid-template-rows: auto 1fr auto;
		background: var(--bg);
		color: var(--ink);
		overscroll-behavior: contain;
	}
	.focus::before {
		content: '';
		position: absolute;
		inset: 0;
		pointer-events: none;
		background: radial-gradient(60% 50% at 50% 40%, var(--accent-wash), transparent 70%);
	}
	.top {
		position: relative;
		display: flex;
		justify-content: space-between;
		align-items: center;
		padding: 18px clamp(16px, 4vw, 40px);
		font: 400 11px/1 var(--mono);
		letter-spacing: 0.08em;
		color: var(--muted);
	}
	.count b {
		color: var(--ink);
		font-weight: 400;
	}
	.close {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		padding: 8px 10px;
		border-radius: 999px;
		border: 1px solid var(--line-strong);
		background: var(--bg);
		color: var(--ink);
		cursor: pointer;
		transition:
			transform 0.2s var(--ease),
			background-color 0.2s;
	}
	.close:hover {
		background: var(--wash);
	}
	.close:active {
		transform: scale(0.94);
	}
	kbd {
		font: 400 10px/1 var(--mono);
		padding: 3px 5px;
		border: 1px solid var(--line-strong);
		border-radius: 4px;
		color: var(--muted);
	}

	.stage {
		position: relative;
		align-self: center;
		justify-self: center;
		width: min(1100px, 100% - 2 * clamp(20px, 9vw, 120px));
		margin: 0;
		overflow-y: auto;
		max-height: 100%;
		padding: 12px 0;
	}
	.eyebrow {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
		font: 400 11px/1 var(--mono);
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: var(--muted);
		margin-bottom: clamp(18px, 3vh, 34px);
	}
	.cat {
		color: var(--accent);
	}
	blockquote {
		position: relative;
		margin: 0;
		font-family: var(--serif);
		white-space: pre-line;
		overflow-wrap: anywhere;
		text-wrap: balance;
		letter-spacing: -0.015em;
	}
	.xl blockquote {
		font-size: clamp(44px, 8.4vw, 124px);
		line-height: 0.98;
	}
	.lg blockquote {
		font-size: clamp(34px, 5.6vw, 82px);
		line-height: 1.02;
	}
	.md blockquote {
		font-size: clamp(27px, 3.8vw, 56px);
		line-height: 1.08;
	}
	.sm blockquote {
		font-size: clamp(21px, 2.5vw, 36px);
		line-height: 1.2;
		text-wrap: pretty;
	}
	.eth blockquote {
		font-family: var(--eth);
		letter-spacing: 0;
		line-height: 1.45;
	}
	.eth.xl blockquote {
		font-size: clamp(32px, 5.4vw, 76px);
	}
	.eth.lg blockquote {
		font-size: clamp(28px, 4.2vw, 58px);
	}
	.mark {
		position: absolute;
		left: -0.5em;
		top: -0.05em;
		color: var(--accent);
		font-family: var(--serif);
	}
	@media (max-width: 720px) {
		.mark {
			position: static;
			margin-right: 0.05em;
		}
	}
	figcaption {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 0 10px;
		margin-top: clamp(20px, 3vh, 36px);
		font: italic 400 clamp(20px, 2vw, 28px) / 1.3 var(--serif);
	}
	.dash {
		width: 36px;
		height: 2px;
		background: var(--accent);
		transform: translateY(-7px);
	}
	.author {
		font: inherit;
		color: inherit;
		background: none;
		border: 0;
		padding: 0;
		cursor: pointer;
		text-decoration: underline;
		text-decoration-thickness: 1px;
		text-underline-offset: 5px;
		text-decoration-color: color-mix(in oklab, currentColor 25%, transparent);
	}
	.author:hover {
		text-decoration-color: var(--accent);
	}
	.src {
		color: var(--muted);
	}
	.note {
		margin-top: 18px;
		max-width: 60ch;
		font: 400 14px/1.55 var(--sans);
		color: var(--muted);
	}

	.nav {
		position: absolute;
		top: 50%;
		z-index: 2;
		display: grid;
		place-items: center;
		width: 48px;
		height: 48px;
		margin-top: -24px;
		border-radius: 999px;
		border: 1px solid var(--line);
		background: color-mix(in oklab, var(--bg) 80%, transparent);
		color: var(--ink);
		cursor: pointer;
		transition:
			transform 0.25s var(--ease),
			border-color 0.2s,
			background-color 0.2s;
	}
	.nav:hover {
		border-color: var(--line-strong);
		background: var(--wash);
	}
	.prev {
		left: clamp(8px, 2vw, 28px);
	}
	.next {
		right: clamp(8px, 2vw, 28px);
	}
	.prev:hover {
		transform: translateX(-3px);
	}
	.next:hover {
		transform: translateX(3px);
	}
	.nav:active {
		transform: scale(0.92);
	}
	@media (max-width: 720px) {
		.nav {
			top: auto;
			bottom: 86px;
			margin-top: 0;
			width: 42px;
			height: 42px;
		}
	}

	.bar {
		position: relative;
		display: flex;
		flex-wrap: wrap;
		gap: 12px;
		align-items: center;
		justify-content: space-between;
		padding: 16px clamp(16px, 4vw, 40px) max(18px, env(safe-area-inset-bottom));
		border-top: 1px solid var(--line);
	}
	.tg {
		font: 400 12px/1 var(--mono);
		color: var(--muted);
		text-decoration: none;
	}
	.tg:hover {
		color: var(--accent);
	}
	.acts {
		display: flex;
		align-items: center;
		gap: 8px;
	}
	.loves {
		font: 400 12px/1 var(--mono);
		color: var(--accent);
		margin-right: 4px;
	}
	.chip {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		height: 36px;
		padding: 0 12px 0 14px;
		border-radius: 999px;
		border: 1px solid var(--line-strong);
		background: transparent;
		color: var(--ink);
		font: 500 13px/1 var(--sans);
		cursor: pointer;
		transition:
			transform 0.2s var(--ease),
			background-color 0.2s,
			border-color 0.2s;
	}
	.chip:hover {
		background: var(--wash);
	}
	.chip:active {
		transform: scale(0.95);
	}
	.chip.done {
		border-color: var(--accent);
		color: var(--accent);
	}
	.chip.solid {
		background: var(--ink);
		color: var(--bg);
		border-color: var(--ink);
	}
	.chip.solid kbd {
		color: inherit;
		border-color: color-mix(in oklab, var(--bg) 35%, transparent);
	}
	.chip-roll {
		display: inline-grid;
		overflow: hidden;
		min-width: 4.2em;
	}
	.chip-roll > :global(span) {
		grid-area: 1 / 1;
	}
	.close:focus-visible,
	.nav:focus-visible,
	.chip:focus-visible,
	.tg:focus-visible,
	.author:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: 2px;
	}
	@media (max-width: 480px) {
		.chip kbd,
		.close kbd {
			display: none;
		}
	}
</style>
