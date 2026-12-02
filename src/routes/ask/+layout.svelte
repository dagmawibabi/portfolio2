<script lang="ts">
	// Frame for /ask. It uses the same system font stack as the landing page (Tailwind's default
	// sans), so nothing is downloaded: no font requests, and no third party sees the visitor.
	import { mode } from 'mode-watcher';
	import { navigating } from '$app/state';

	let { children } = $props();

	const PAPER = { light: '#f3f3f1', dark: '#0b0b0c' };
	const paper = $derived(mode.current === 'dark' ? PAPER.dark : PAPER.light);
	$effect(() => {
		const prev = document.body.style.background;
		document.body.style.background = paper;
		return () => {
			document.body.style.background = prev;
		};
	});
</script>

<svelte:head>
	<meta name="theme-color" content={paper} />
	<meta name="referrer" content="no-referrer" />
</svelte:head>

<div class="ask">
	{#if navigating.to}<div class="nav-bar" aria-hidden="true"></div>{/if}
	<div class="grid-bg" aria-hidden="true"></div>
	<div class="inner">
		{@render children()}
	</div>
</div>

<style>
	.ask {
		--paper: #f3f3f1;
		--paper-2: #eaeae7;
		--card: #fbfbfa;
		--ink: #111113;
		--ink-2: #3a3a3f;
		--mute: #75757c;
		--line: rgb(17 17 19 / 0.1);
		--line-strong: rgb(17 17 19 / 0.24);
		--accent: #ff4d12;
		--accent-soft: rgb(255 77 18 / 0.08);
		--on-accent: #ffffff;
		--seal: #d92d20;
		--ok: #12a150;
		--grid: rgb(17 17 19 / 0.045);
		--shadow: none;
		--mono: ui-monospace, 'SF Mono', 'Cascadia Mono', 'JetBrains Mono', Consolas, monospace;
		/* Tailwind's default sans, the same stack the landing page renders with */
		--sans: ui-sans-serif, system-ui, sans-serif, 'Apple Color Emoji', 'Segoe UI Emoji', 'Segoe UI Symbol', 'Noto Color Emoji';
		--serif: var(--sans);
		--ease: cubic-bezier(0.2, 0.8, 0.2, 1);
		--max: 1152px;
		position: relative;
		min-height: 100vh;
		background: var(--paper);
		color: var(--ink);
		font-family: var(--sans);
		font-weight: 300;
		overflow-x: clip;
		transition:
			background-color 0.3s,
			color 0.3s;
	}
	:global(.dark) .ask {
		--paper: #0b0b0c;
		--paper-2: #141416;
		--card: #101012;
		--ink: #f2f2f0;
		--ink-2: #c6c6c2;
		--mute: #85858b;
		--line: rgb(242 242 240 / 0.09);
		--line-strong: rgb(242 242 240 / 0.24);
		--accent: #ff6a33;
		--accent-soft: rgb(255 106 51 / 0.1);
		--on-accent: #0b0b0c;
		--seal: #ff6b60;
		--ok: #3ddc84;
		--grid: rgb(242 242 240 / 0.035);
		color-scheme: dark;
	}
	/* the column grid: 12 hairlines across the content width, fading out down the page */
	.grid-bg {
		position: absolute;
		inset: 0;
		pointer-events: none;
		background-image:
			linear-gradient(to right, var(--grid) 1px, transparent 1px),
			linear-gradient(to bottom, var(--grid) 1px, transparent 1px);
		background-size:
			calc(min(var(--max), 92vw) / 12) 100%,
			100% 96px;
		background-position: calc((100% - min(var(--max), 92vw)) / 2) 0;
		mask-image: linear-gradient(to bottom, black, black 60%, transparent);
	}
	.inner {
		position: relative;
	}
	/* a thin progress line while the next page loads */
	.nav-bar {
		position: fixed;
		top: 0;
		left: 0;
		right: 0;
		z-index: 100;
		height: 2px;
		background: var(--accent);
		transform-origin: left;
		animation: nav-progress 8s cubic-bezier(0.1, 0.7, 0.2, 1) forwards;
	}
	@keyframes nav-progress {
		from {
			transform: scaleX(0);
		}
		10% {
			transform: scaleX(0.4);
		}
		to {
			transform: scaleX(0.95);
		}
	}
	.ask :global(::selection) {
		background: var(--accent);
		color: var(--on-accent);
	}
	.ask :global(:focus-visible) {
		outline: 1.5px solid var(--accent);
		outline-offset: 3px;
	}
	.ask :global([data-reveal]) {
		opacity: 0;
		transform: translateY(12px);
		transition:
			opacity 0.7s var(--ease),
			transform 0.8s var(--ease);
		transition-delay: var(--reveal-delay, 0ms);
	}
	.ask :global([data-reveal][data-shown]) {
		opacity: 1;
		transform: none;
	}
	@media (prefers-reduced-motion: reduce) {
		.ask :global(*) {
			transition-duration: 0.01ms !important;
			animation: none !important;
		}
		.ask :global([data-reveal]) {
			opacity: 1;
			transform: none;
		}
	}
</style>
