<script lang="ts">
	import { ArrowRight, Eye } from 'lucide-svelte';
	import { onMount } from 'svelte';
	import { trackView } from '$lib/views';

	let visitors = $state<number | null>(null);
	onMount(() => {
		trackView('portfolio').then((n) => (visitors = n));
	});

	// import AiChat from '../components/portfolio_components/sections/ai_chat.svelte';
	import About from '../components/portfolio_components/sections/about.svelte';
	import Awards from '../components/portfolio_components/sections/awards.svelte';
	import Creativity from '../components/portfolio_components/sections/creativity.svelte';
	import Education from '../components/portfolio_components/sections/education.svelte';
	import Events from '../components/portfolio_components/sections/events.svelte';
	import Experience from '../components/portfolio_components/sections/experience.svelte';
	import Projects from '../components/portfolio_components/sections/projects.svelte';
	import Remarks from '../components/portfolio_components/sections/remarks.svelte';
	import Sponsors from '../components/portfolio_components/sections/sponsors.svelte';
	import { Toaster } from 'svelte-sonner';
	import Interviews from '../components/portfolio_components/sections/interviews.svelte';
</script>

<svelte:head>
	<title>Dagmawi Babi</title>
</svelte:head>

<div
	class="no-scrollbar relative mx-auto w-[96%] pt-0 pb-56 md:w-[96%] lg:w-1/2 xl:w-1/2 2xl:w-1/2"
>
	<div class="mx-auto mt-2 mb-4 flex flex-wrap items-center justify-center gap-2">
		<a href="/meetup">
			<div
				class="flex w-fit cursor-pointer items-center justify-center gap-x-2 rounded-full bg-neutral-900 py-2 pr-4 pl-5 text-center text-sm text-white hover:text-emerald-400 dark:bg-neutral-700"
			>
				DAGMAWI BABI'S MEETUP — 2026
				<ArrowRight size={20} />
			</div>
		</a>
		{#if visitors !== null}
			<div
				class="flex w-fit items-center gap-x-2 rounded-full border border-neutral-300 py-2 pr-4 pl-4 text-sm text-neutral-600 dark:border-neutral-700 dark:text-neutral-300"
				title="Visits to this page"
			>
				<Eye size={16} />
				{visitors.toLocaleString('en-US')} {visitors === 1 ? 'visit' : 'visits'}
			</div>
		{/if}
		<!-- Hidden for now
		<a href="/pass">
			<div
				class="flex w-fit cursor-pointer items-center justify-center gap-x-2 rounded-full border border-neutral-900 py-2 pr-4 pl-5 text-center text-sm text-neutral-900 hover:bg-neutral-900 hover:text-white dark:border-neutral-500 dark:text-white dark:hover:bg-neutral-700"
			>
				GET YOUR PASS
				<ArrowRight size={20} />
			</div>
		</a>
		-->
	</div>
	<About />
	<Creativity />
	<Events />
	<Interviews />
	<Projects />
	<Education />
	<Experience />
	<Awards />
	<Remarks />
	<!-- <AiChat isFullscreen={false} /> -->
	<Sponsors />
</div>

<Toaster expand={true} />
