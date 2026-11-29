<script lang="ts">
	// Shared frame for /sermons and each /sermons/[key] page: a quiet monochrome palette, the serif
	// faces, and a body that matches the page in light and dark.
	import { mode } from 'mode-watcher';

	let { children } = $props();

	const BG = { light: '#f6f5f1', dark: '#0d0d0c' };
	const bg = $derived(mode.current === 'dark' ? BG.dark : BG.light);
	$effect(() => {
		const prev = document.body.style.background;
		document.body.style.background = bg;
		return () => {
			document.body.style.background = prev;
		};
	});
</script>

<svelte:head>
	<meta name="theme-color" content={bg} />
	<link rel="preconnect" href="https://fonts.googleapis.com" />
	<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin="anonymous" />
	<link
		rel="stylesheet"
		href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,300;0,400;0,500;0,600;1,300;1,400;1,500&family=EB+Garamond:ital,wght@0,400;0,500;1,400&family=Inter:wght@400;500&family=Noto+Serif+Ethiopic:wght@300;400;500&display=swap"
	/>
	<link rel="preconnect" href="https://i.ytimg.com" />
</svelte:head>

<div class="nave">
	{@render children()}
</div>

<style>
	.nave {
		--bg: #f6f5f1;
		--bg-2: #eeece6;
		--card: #fbfaf7;
		--ink: #151514;
		--ink-2: #3b3a37;
		--mute: #76736c;
		--faint: #a9a59c;
		--line: rgb(21 21 20 / 0.1);
		--line-strong: rgb(21 21 20 / 0.24);
		--wash: rgb(21 21 20 / 0.04);
		--shadow: rgb(21 21 20 / 0.28);
		--display: 'Cormorant Garamond', 'Noto Serif Ethiopic', Georgia, serif;
		--serif: 'EB Garamond', 'Noto Serif Ethiopic', Georgia, serif;
		--sans: 'Inter', 'Noto Serif Ethiopic', ui-sans-serif, system-ui, sans-serif;
		--ease: cubic-bezier(0.2, 0.8, 0.2, 1);
		min-height: 100vh;
		background: var(--bg);
		color: var(--ink);
		font-family: var(--serif);
		overflow-x: clip;
		transition:
			background-color 0.4s,
			color 0.4s;
	}
	:global(.dark) .nave {
		--bg: #0d0d0c;
		--bg-2: #161614;
		--card: #131312;
		--ink: #ecebe6;
		--ink-2: #c9c7c0;
		--mute: #8d8a83;
		--faint: #5d5b56;
		--line: rgb(236 235 230 / 0.09);
		--line-strong: rgb(236 235 230 / 0.24);
		--wash: rgb(236 235 230 / 0.04);
		--shadow: rgb(0 0 0 / 0.7);
		color-scheme: dark;
	}
	.nave :global(::selection) {
		background: var(--ink);
		color: var(--bg);
	}
	.nave :global(:focus-visible) {
		outline: 1px solid var(--ink);
		outline-offset: 4px;
		border-radius: 2px;
	}
	.nave :global([data-reveal]) {
		opacity: 0;
		transform: translateY(12px);
		transition:
			opacity 1s var(--ease),
			transform 1.1s var(--ease);
		transition-delay: var(--reveal-delay, 0ms);
	}
	.nave :global([data-reveal][data-shown]) {
		opacity: 1;
		transform: none;
	}
	@media (prefers-reduced-motion: reduce) {
		.nave :global([data-reveal]) {
			opacity: 1;
			transform: none;
			transition: none;
		}
		.nave :global(*) {
			transition-duration: 0.01ms !important;
			animation: none !important;
		}
	}
</style>
