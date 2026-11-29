<script lang="ts">
	// Shared frame for /books and each /books/[key] page: theme tokens, fonts, and a body that matches the paper.
	import { mode } from 'mode-watcher';

	let { children } = $props();

	// keep the page behind the room (overscroll, mobile chrome) in step with the theme
	const PAPER = { light: '#f5f0e6', dark: '#14110e' };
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
	<link rel="preconnect" href="https://fonts.googleapis.com" />
	<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin="anonymous" />
	<link
		rel="stylesheet"
		href="https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght@0,9..144,400;0,9..144,600;1,9..144,400;1,9..144,500&family=IBM+Plex+Mono:wght@400;500&family=Source+Serif+4:ital,opsz,wght@0,8..60,400;0,8..60,600;1,8..60,400&display=swap"
	/>
	<link rel="preconnect" href="https://covers.openlibrary.org" />
</svelte:head>

<div class="room">
	{@render children()}
</div>

<style>
	.room {
		--paper: #f5f0e6;
		--paper-2: #ece5d6;
		--card: rgb(255 253 248 / 0.55);
		--card-solid: #fbf8f1;
		--ink: #1f1b16;
		--ink-2: #433b31;
		--mute: #6d6458;
		--line: rgb(31 26 20 / 0.13);
		--line-strong: rgb(31 26 20 / 0.32);
		--accent: #9b2f24;
		--accent-soft: rgb(155 47 36 / 0.08);
		--on-accent: #fbf6ec;
		--sage: #4f6b58;
		--shadow: rgb(31 26 20 / 0.55);
		--glow: rgb(155 47 36 / 0.07);
		--lamp: rgb(214 150 80 / 0.16);
		--case: #e4d9c4;
		--case-shade: rgb(60 40 20 / 0.22);
		--wood-1: #4a3a2b;
		--wood-2: #2c231b;
		--band: #221d18;
		--band-ink: #f1e9da;
		--band-mute: #b5a996;
		--grain: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='180' height='180'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='3' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 0.5 0 0 0 0 0.4 0 0 0 0 0.3 0 0 0 .07 0'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E");
		min-height: 100vh;
		background:
			var(--grain),
			radial-gradient(1100px 620px at 88% -8%, var(--glow), transparent 62%),
			radial-gradient(900px 500px at -10% 40%, rgb(79 107 88 / 0.05), transparent 60%),
			var(--paper);
		color: var(--ink);
		transition:
			background-color 0.4s,
			color 0.4s;
		font-family: 'Source Serif 4', Georgia, serif;
		overflow-x: clip;
	}
	:global(.dark) .room {
		--paper: #14110e;
		--paper-2: #1c1814;
		--card: rgb(255 240 220 / 0.035);
		--card-solid: #1b1713;
		--ink: #efe6d6;
		--ink-2: #cfc4b2;
		--mute: #9a8f7e;
		--line: rgb(239 230 214 / 0.1);
		--line-strong: rgb(239 230 214 / 0.28);
		--accent: #e3866a;
		--accent-soft: rgb(227 134 106 / 0.1);
		--on-accent: #1a120d;
		--sage: #93bb9e;
		--shadow: rgb(0 0 0 / 0.75);
		--glow: rgb(227 134 106 / 0.08);
		--lamp: rgb(240 170 90 / 0.12);
		--case: #0e0c0a;
		--case-shade: rgb(0 0 0 / 0.65);
		--wood-1: #5a4633;
		--wood-2: #2e241b;
		--band: #1d1915;
		--band-ink: #f1e9da;
		--band-mute: #a99d8a;
		color-scheme: dark;
	}
	.room :global(::selection) {
		background: var(--accent);
		color: var(--on-accent);
	}
	.room :global([data-reveal]) {
		opacity: 0;
		transform: translateY(14px);
		transition:
			opacity 0.8s cubic-bezier(0.2, 0.8, 0.2, 1),
			transform 0.9s cubic-bezier(0.2, 0.8, 0.2, 1);
		transition-delay: var(--reveal-delay, 0ms);
	}
	.room :global([data-reveal][data-shown]) {
		opacity: 1;
		transform: none;
	}
	.room :global(:focus-visible) {
		outline: 2px solid var(--accent);
		outline-offset: 3px;
		border-radius: 4px;
	}
	@media (prefers-reduced-motion: reduce) {
		.room :global([data-reveal]) {
			opacity: 1;
			transform: none;
			transition: none;
		}
		.room :global(*),
		.room :global(*::before) {
			transition-duration: 0.01ms !important;
			animation: none !important;
		}
	}
</style>
