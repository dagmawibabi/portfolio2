<script lang="ts">
	import type { Snippet } from 'svelte';
	import logo from '$lib/assets/logo/DagmawiBabiLogo4.png';

	let { title, children }: { title: string; children: Snippet } = $props();
</script>

<svelte:head>
	<title>{title} · Dagmawi Babi's Meetup</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<div class="font-lexend flex min-h-svh flex-col bg-linear-to-bl from-neutral-900 to-neutral-800 text-white">
	<header class="flex items-center justify-between px-4 py-5 md:px-10">
		<a href="/meetup" class="opacity-90 transition-opacity hover:opacity-100">
			<img src={logo} alt="Dagmawi Babi's Meetup" width="120" />
		</a>
		<a href="/meetup/2026" class="text-xs tracking-wide text-neutral-400 uppercase hover:text-emerald-400">2026 archive</a>
	</header>
	<main class="flex flex-1 flex-col items-center justify-center px-4 pb-16">
		{@render children()}
	</main>
</div>
