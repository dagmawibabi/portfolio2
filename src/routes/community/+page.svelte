<script lang="ts">
	import {
		ArrowUpRight,
		Send,
		MessagesSquare,
		Youtube,
		Linkedin,
		Instagram,
		Twitter,
		Github,
		Mail,
		Music,
		Clapperboard,
		MonitorPlay,
		Rocket,
		Mic,
		NotebookPen,
		BookOpen,
		Quote,
		Moon,
		Bot,
		Bookmark,
		MapPin,
		Vote,
		Sparkles,
		Users,
		CalendarCheck,
		Camera,
		Church,
		Newspaper
	} from 'lucide-svelte';
	import SiteNav from '../../components/channel_components/site_nav.svelte';
	import SectionTitle from '../../components/section_title.svelte';
	import { reveal } from '../../components/channel_components/motion';
	import community from '$lib/assets/creativity/community.jpg';

	let { data } = $props();
	const counts = $derived(data.counts);
	const fmt = new Intl.NumberFormat('en');

	// Brand colour only shows on hover, as a faint tint; at rest everything is monochrome.
	const socials = [
		{
			name: 'Telegram',
			handle: '@Dagmawi_Babi',
			note: 'The main channel — daily posts',
			href: 'https://t.me/Dagmawi_Babi',
			icon: Send,
			tint: 'group-hover:bg-sky-500/10 group-hover:text-sky-600 dark:group-hover:text-sky-400'
		},
		{
			name: 'Community chat',
			handle: '@dagmawibabichat',
			note: 'Where the conversation happens',
			href: 'https://t.me/dagmawibabichat',
			icon: MessagesSquare,
			tint: 'group-hover:bg-sky-500/10 group-hover:text-sky-600 dark:group-hover:text-sky-400'
		},
		{
			name: 'YouTube',
			handle: '@dagmawi_babi',
			note: 'Podcast episodes and videos',
			href: 'https://www.youtube.com/@dagmawi_babi',
			icon: Youtube,
			tint: 'group-hover:bg-red-500/10 group-hover:text-red-600 dark:group-hover:text-red-400'
		},
		{
			name: 'X',
			handle: '@dagmawibabi',
			note: 'Thoughts, in short',
			href: 'https://www.x.com/dagmawibabi',
			icon: Twitter,
			tint: 'group-hover:bg-zinc-500/10 group-hover:text-zinc-900 dark:group-hover:text-white'
		},
		{
			name: 'Instagram',
			handle: '@dagmawibabi',
			note: 'Events, people, moments',
			href: 'https://www.instagram.com/dagmawibabi',
			icon: Instagram,
			tint: 'group-hover:bg-pink-500/10 group-hover:text-pink-600 dark:group-hover:text-pink-400'
		},
		{
			name: 'LinkedIn',
			handle: 'in/dagmawibabi',
			note: 'Work and milestones',
			href: 'https://www.linkedin.com/in/dagmawibabi',
			icon: Linkedin,
			tint: 'group-hover:bg-blue-500/10 group-hover:text-blue-600 dark:group-hover:text-blue-400'
		},
		{
			name: 'GitHub',
			handle: '@dagmawibabi',
			note: 'Open-source projects',
			href: 'https://www.github.com/dagmawibabi',
			icon: Github,
			tint: 'group-hover:bg-zinc-500/10 group-hover:text-zinc-900 dark:group-hover:text-white'
		},
		{
			name: 'Email',
			handle: '1babidagi@gmail.com',
			note: 'For anything longer',
			href: 'mailto:1babidagi@gmail.com',
			icon: Mail,
			tint: 'group-hover:bg-emerald-500/10 group-hover:text-emerald-600 dark:group-hover:text-emerald-400'
		}
	];

	type Page = { name: string; path: string; blurb: string; icon: typeof Send; unit?: string };
	type Group = { title: string; lede: string; dot: string; glow: string; pages: Page[] };

	const groups: Group[] = [
		{
			title: 'Listen & Watch',
			lede: 'Songs, films and videos I keep coming back to.',
			dot: 'bg-rose-400',
			glow: 'group-hover:bg-rose-500/[0.06]',
			pages: [
				{ name: 'Music', path: '/music', blurb: 'Every song I have shared, with lyrics, dedications and covers.', icon: Music, unit: 'songs' },
				{ name: 'Cinema', path: '/cinema', blurb: 'Movies, series, anime and documentaries — logged and rated.', icon: Clapperboard, unit: 'titles' },
				{ name: 'BabiTube', path: '/babitube', blurb: 'A calmer, curated way to watch YouTube.', icon: MonitorPlay },
				{ name: 'Launch videos', path: '/launch', blurb: 'Keynotes, product launches and AI videos I liked.', icon: Rocket, unit: 'videos' },
				{ name: 'Podcast', path: '/podcast', blurb: 'Long, deep conversations with people who inspire me.', icon: Mic }
			]
		},
		{
			title: 'Read',
			lede: 'Words — mine and others — worth sitting with.',
			dot: 'bg-amber-400',
			glow: 'group-hover:bg-amber-500/[0.06]',
			pages: [
				{ name: 'Blog', path: '/blog', blurb: 'Writing on tech, philosophy and faith.', icon: NotebookPen, unit: 'posts' },
				{ name: 'Reading list', path: '/blogs', blurb: 'Essays, articles and newsletters by others worth your time, with my notes.', icon: Newspaper, unit: 'reads' },
				{ name: 'Books', path: '/books', blurb: 'The books I have read, recommended and shared.', icon: BookOpen, unit: 'books' },
				{ name: 'Quotes', path: '/quotes', blurb: 'Lines worth keeping, collected over the years.', icon: Quote, unit: 'quotes' },
				{ name: 'AI Sci-Fi', path: '/aiscifi', blurb: 'An anthology of machine fiction.', icon: Bot, unit: 'stories' }
			]
		},
		{
			title: 'Faith',
			lede: 'The Word, and the messages that have shaped me.',
			dot: 'bg-violet-400',
			glow: 'group-hover:bg-violet-500/[0.06]',
			pages: [
				{ name: 'Scripture', path: '/scripture', blurb: 'The good-night verses, one for every night.', icon: Moon, unit: 'verses' },
				{ name: 'Psalms', path: '/psalms', blurb: 'One psalm a day: read it, then mark it done.', icon: CalendarCheck },
				{ name: 'Sermons', path: '/sermons', blurb: 'Sermons, testimonies and teachings in English and Amharic — playable right on the page.', icon: Church, unit: 'sermons' }
			]
		},
		{
			title: 'Explore',
			lede: 'Useful things and good places.',
			dot: 'bg-sky-400',
			glow: 'group-hover:bg-sky-500/[0.06]',
			pages: [
				{ name: 'Resources', path: '/resources', blurb: 'Tools, sites, repos, talks and reads — indexed and searchable.', icon: Bookmark, unit: 'resources' },
				{ name: 'Places', path: '/places', blurb: 'Restaurants, cafés and spots around the city worth visiting.', icon: MapPin, unit: 'places' }
			]
		},
		{
			title: 'Together',
			lede: 'Things the community made, decided and showed up for.',
			dot: 'bg-emerald-400',
			glow: 'group-hover:bg-emerald-500/[0.06]',
			pages: [
				{ name: 'Community showcase', path: '/communityshowcase', blurb: 'Projects built and shared by people in the community.', icon: Sparkles, unit: 'projects' },
				{ name: 'Polls', path: '/polls', blurb: 'Every question I asked, and what the community decided.', icon: Vote, unit: 'polls' },
				{ name: 'Meetup', path: '/meetup', blurb: 'Dagmawi Babi’s Meetup — the yearly in-person gathering.', icon: Users },
				{ name: 'Twins', path: '/twins', blurb: 'A growing collection of my selfies with twins.', icon: Camera }
			]
		}
	];

	const total = $derived(Object.values(counts).reduce((a: number, n) => a + (n as number), 0));
	const pageCount = groups.reduce((a, g) => a + g.pages.length, 0);
</script>

<svelte:head>
	<title>Community | Dagmawi Babi</title>
	<meta
		name="description"
		content="Everywhere to find Dagmawi Babi — socials, the Telegram community, and every collection from the channel: music, cinema, books, resources, places and more."
	/>
</svelte:head>

<div class="cm relative mx-auto w-[96%] pb-40 text-zinc-900 lg:w-1/2 dark:text-zinc-100">
	<SiteNav />

	<!-- HERO -->
	<section
		use:reveal
		class="group relative mt-4 overflow-hidden rounded border border-zinc-300 shadow-md transition-all duration-300 hover:rounded-xl hover:border-black hover:shadow-lg dark:border-zinc-600 dark:hover:border-zinc-400"
	>
		<!-- faint dot grid -->
		<div
			class="pointer-events-none absolute inset-0 [background-image:radial-gradient(currentColor_1px,transparent_1px)] [background-size:18px_18px] text-zinc-900/[0.06] [mask-image:linear-gradient(to_right,black,transparent_70%)] dark:text-white/[0.07]"
		></div>

		<div class="relative flex flex-col gap-6 p-6 md:flex-row md:items-center md:p-8">
			<div class="flex flex-1 flex-col gap-4">
				<span
					class="inline-flex w-fit items-center gap-x-2 rounded-full border border-zinc-300 px-3 py-1 text-[11px] font-medium tracking-widest text-zinc-600 uppercase dark:border-zinc-600 dark:text-zinc-300"
				>
					<span class="relative flex h-1.5 w-1.5">
						<span class="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60"></span>
						<span class="relative inline-flex h-1.5 w-1.5 rounded-full bg-emerald-500"></span>
					</span>
					Community
				</span>
				<h1 class="text-3xl font-semibold tracking-tight md:text-4xl">Come hang out.</h1>
				<p class="max-w-md text-sm text-zinc-600 dark:text-zinc-400">
					Building a community of supportive, driven, caring and brilliant people is something I love
					to do. Here is everywhere you can find me — and everything the channel has turned into
					over the years.
				</p>
				<div class="flex flex-wrap gap-2 pt-1">
					<a
						href="https://t.me/Dagmawi_Babi"
						target="_blank"
						rel="noopener noreferrer"
						class="inline-flex items-center gap-x-2 rounded-full bg-neutral-900 py-2 pr-4 pl-4 text-sm text-white transition-colors hover:text-emerald-400 dark:bg-white dark:text-neutral-900 dark:hover:text-emerald-600"
					>
						<Send size={15} />
						Join the channel
					</a>
					<a
						href="https://t.me/dagmawibabichat"
						target="_blank"
						rel="noopener noreferrer"
						class="inline-flex items-center gap-x-2 rounded-full border border-zinc-300 py-2 pr-4 pl-4 text-sm transition-colors hover:border-black dark:border-zinc-600 dark:hover:border-white"
					>
						<MessagesSquare size={15} />
						Join the chat
					</a>
				</div>
			</div>

			<div
				class="h-48 w-full shrink-0 overflow-hidden rounded border border-zinc-300 md:h-56 md:w-[38%] dark:border-zinc-700"
			>
				<img
					src={community}
					alt="The community at a meetup"
					class="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
				/>
			</div>
		</div>

		<!-- numbers -->
		<div
			class="relative grid grid-cols-3 divide-x divide-zinc-200 border-t border-zinc-200 dark:divide-zinc-700 dark:border-zinc-700"
		>
			{#each [{ n: fmt.format(total), label: 'things archived' }, { n: pageCount, label: 'collections' }, { n: socials.length, label: 'places to find me' }] as s}
				<div class="px-4 py-3 text-center md:px-6">
					<div class="text-lg font-semibold tabular-nums md:text-xl">{s.n}</div>
					<div class="text-[11px] tracking-wide text-zinc-500 uppercase">{s.label}</div>
				</div>
			{/each}
		</div>
	</section>

	<!-- SOCIALS -->
	<section class="pt-10">
		<SectionTitle title="Socials" />
		<div class="pl-10">
			<div class="h-7 border-l border-dashed border-zinc-900 dark:border-zinc-600"></div>
		</div>
		<div
			class="grid grid-cols-1 gap-2 rounded border border-zinc-300 p-2 shadow-md transition-all hover:rounded-xl hover:border-black hover:shadow-lg sm:grid-cols-2 dark:border-zinc-600 dark:hover:border-zinc-400"
		>
			{#each socials as s, i (s.name)}
				<a
					use:reveal={i * 30}
					href={s.href}
					target="_blank"
					rel="noopener noreferrer"
					class="group flex items-center gap-x-3 rounded border border-zinc-200 p-3 transition-all hover:border-black hover:shadow-sm dark:border-zinc-700 dark:hover:border-zinc-400"
				>
					<span
						class="flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-zinc-200 transition-all duration-300 group-hover:scale-110 group-hover:-rotate-3 dark:border-zinc-700 {s.tint}"
					>
						<s.icon size={18} />
					</span>
					<span class="flex min-w-0 flex-1 flex-col">
						<span class="flex items-baseline gap-x-2">
							<span class="text-sm font-medium">{s.name}</span>
							<span class="truncate font-mono text-[11px] text-zinc-500">{s.handle}</span>
						</span>
						<span class="truncate text-xs text-zinc-500 dark:text-zinc-400">{s.note}</span>
					</span>
					<ArrowUpRight
						size={16}
						class="shrink-0 text-zinc-400 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-zinc-900 dark:group-hover:text-white"
					/>
				</a>
			{/each}
		</div>
	</section>

	<!-- COLLECTIONS -->
	{#each groups as g (g.title)}
		<section class="pt-10">
			<div class="flex items-center gap-x-1">
				<SectionTitle title={g.title} />
				<span class="h-1.5 w-1.5 rounded-full {g.dot}"></span>
			</div>
			<p class="-mt-1 px-4 text-sm text-zinc-500 dark:text-zinc-400">{g.lede}</p>
			<div class="pl-10">
				<div class="h-7 border-l border-dashed border-zinc-900 dark:border-zinc-600"></div>
			</div>
			<div
				class="grid grid-cols-1 gap-2 rounded border border-zinc-300 p-2 shadow-md transition-all hover:rounded-xl hover:border-black hover:shadow-lg md:grid-cols-2 dark:border-zinc-600 dark:hover:border-zinc-400"
			>
				{#each g.pages as p, i (p.path)}
					{@const wide = i === 0 && g.pages.length % 2 === 1}
					<a
						use:reveal={i * 40}
						href={p.path}
						class="group relative flex flex-col gap-y-3 overflow-hidden rounded border border-zinc-200 p-4 transition-all hover:border-black hover:shadow-sm dark:border-zinc-700 dark:hover:border-zinc-400 {wide
							? 'md:col-span-2 md:flex-row md:items-center md:gap-x-5'
							: ''}"
					>
						<span class="pointer-events-none absolute inset-0 transition-colors {g.glow}"></span>
						<div class="relative flex items-center justify-between {wide ? 'md:contents' : ''}">
							<span
								class="flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-zinc-200 bg-white text-zinc-700 transition-colors group-hover:border-zinc-900 group-hover:bg-zinc-900 group-hover:text-white dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-200 dark:group-hover:border-white dark:group-hover:bg-white dark:group-hover:text-zinc-900"
							>
								<p.icon size={18} />
							</span>
							{#if !wide}
								<ArrowUpRight
									size={16}
									class="text-zinc-400 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-zinc-900 dark:group-hover:text-white"
								/>
							{/if}
						</div>
						<div class="relative flex flex-1 flex-col gap-y-1">
							<div class="flex items-baseline justify-between gap-x-2">
								<span class="font-medium">{p.name}</span>
								<span class="font-mono text-[11px] text-zinc-400">{p.path}</span>
							</div>
							<p class="text-sm text-zinc-600 dark:text-zinc-400">{p.blurb}</p>
						</div>
						{#if counts[p.path] && p.unit}
							<span
								class="relative inline-flex w-fit items-center gap-x-1.5 rounded-full border border-zinc-200 px-2.5 py-0.5 text-[11px] text-zinc-600 tabular-nums dark:border-zinc-700 dark:text-zinc-300 {wide
									? 'md:shrink-0'
									: ''}"
							>
								<span class="h-1 w-1 rounded-full {g.dot}"></span>
								{fmt.format(counts[p.path])}
								{p.unit}
							</span>
						{/if}
						{#if wide}
							<ArrowUpRight
								size={16}
								class="relative hidden shrink-0 text-zinc-400 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-zinc-900 md:block dark:group-hover:text-white"
							/>
						{/if}
					</a>
				{/each}
			</div>
		</section>
	{/each}

	<!-- CLOSING -->
	<section class="pt-14">
		<div
			class="flex flex-col items-center gap-3 rounded border border-dashed border-zinc-300 px-6 py-8 text-center dark:border-zinc-600"
		>
			<p class="text-sm text-zinc-600 dark:text-zinc-400">
				Want to reach the community? Ads and brand partnerships are open.
			</p>
			<div class="flex flex-wrap justify-center gap-2">
				<a
					href="/partnerships"
					class="inline-flex items-center gap-x-1.5 rounded-full bg-neutral-900 px-4 py-1.5 text-xs font-medium text-white transition-all hover:bg-neutral-800 dark:bg-white dark:text-neutral-900 dark:hover:bg-zinc-200"
				>
					<Send size={12} />
					Book an Ad
				</a>
				<a
					href="/"
					class="inline-flex items-center rounded-full border border-zinc-300 px-4 py-1.5 text-xs transition-colors hover:border-black dark:border-zinc-600 dark:hover:border-white"
				>
					Back home
				</a>
			</div>
		</div>
	</section>
</div>

<style>
	/* reveal-on-scroll (see motion.ts). An animation rather than a transition, so it never
	   fights the hover transitions on the same elements. */
	.cm :global([data-reveal]) {
		opacity: 0;
	}
	.cm :global([data-reveal][data-shown]) {
		opacity: 1;
		animation: cm-rise 0.7s cubic-bezier(0.2, 0.8, 0.2, 1) var(--reveal-delay, 0ms) backwards;
	}
	@keyframes cm-rise {
		from {
			opacity: 0;
			transform: translateY(12px);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.cm :global([data-reveal]) {
			opacity: 1;
			animation: none;
		}
	}
</style>
