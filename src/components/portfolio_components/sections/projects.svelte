<script lang="ts">
	import EachProject_2 from '../each_project_2.svelte';
	import SectionTitles from '../../section_title.svelte';
	import ExtraProjects from '../extra_projects.svelte';
	import { ExternalLink, Github } from 'lucide-svelte';

	// Project Images
	import OpenScholarXIV from '$lib/assets/projects/OpenScholarXIV.png';
	// import ScholarXIVWeb from '$lib/assets/projects/ScholarXIVWeb.png';
	import ScholarXIVPoster from '$lib/assets/projects/ScholarXIVPoster.png';
	import NativeChat from '$lib/assets/projects/NativeChat2.png';
	import TokenCounter from '$lib/assets/projects/TokenCounter.png';
	import EnkokilishBench from '$lib/assets/projects/EnkokilishBench.jpg';
	import TheUnityProjectMural from '$lib/assets/projects/TheUnityProjectMural.png';
	import RuthfulHearts from '$lib/assets/projects/RuthfulHearts.png';
	import APIHub from '$lib/assets/projects/APIHub.png';
	import TelegramCommunityGallery from '$lib/assets/projects/TelegramCommunityGallery.jpg';
	import MyBible from '$lib/assets/projects/MyBible.png';
	import AASTUECSFApp from '$lib/assets/projects/AASTUECSFApp.png';
	import FidelPops from '$lib/assets/projects/FidelPops.jpg';
	import MenenArts from '$lib/assets/projects/MenenArts.png';
	import EthioDatasets from '$lib/assets/projects/EthioDatasets.png';
	import StatiCall from '$lib/assets/projects/StatiCall.jpg';
	import BenaiahBlack from '$lib/assets/projects/BenaiahBlack.jpg';
	import DagmawiBabiJobs from '$lib/assets/projects/DagmawiBabiJobs.png';
	import Triangle from '$lib/assets/projects/Triangle.png';
	import Alexandria from '$lib/assets/projects/Alexandria.png';
	import Mentos from '$lib/assets/projects/Mentos.png';
	import NetCheck from '$lib/assets/projects/NetCheck.png';
	import TokenStats from '$lib/assets/projects/TokenStats.png';
	import DnD from '$lib/assets/projects/DnD.png';
	import Nostalgia from '$lib/assets/projects/Nostalgia.png';
	import OmniAI from '$lib/assets/projects/OmniAI.png';
	import BuildRemove from '$lib/assets/projects/BuildRemove.png';
	import ManimPro from '$lib/assets/projects/ManimPro.jpg';
	import TinyDictation from '$lib/assets/projects/TinyDictation.png';
	import VibeCodedProjects from '../vibe_coded_projects.svelte';

	let vibeCodedApps = [
		{
			title: 'TinyDictation',
			image: TinyDictation,
			description:
				'TinyDictation is offline dictation for Windows, Mac, Linux and Android. Hold a key, speak, and the words appear wherever your cursor is as you say them. It runs on TinyASR, the open-source speech model from Telegram, and supports 94 languages and variants, Amharic included. Nothing you say leaves your device.',
			link: 'https://tinydictation.dagmawi.dev',
			code: 'https://github.com/dagmawibabi/tinydictation',
			tools: ['Rust']
		},
		{
			title: 'ManimPro',
			image: ManimPro,
			description:
				'ManimPro is a desktop studio for making math animation videos with Manim, the engine behind 3Blue1Brown-style videos. Write scenes or describe them to an AI assistant (Claude Code, Codex or OpenCode), see them render beside the code, and cut them into a finished video on a timeline with transitions, ElevenLabs voiceovers, a built-in music library and captions. Python, Manim, FFmpeg and LaTeX ship inside one Windows installer, so there is nothing to set up.',
			link: 'https://manimpro.dagmawi.dev',
			code: 'https://github.com/dagmawibabi/ManimPro',
			tools: ['Rust', 'SvelteKit', 'Python']
		},
		{
			title: 'Triangle',
			image: Triangle,
			description:
				'Triangle is a Telegram client with an AI workspace built in. It connects to your own Telegram account through TDLib so you can browse and manage chats, folders, channels and media, and gives an assistant permission-aware tools to search your chats, summarize activity and act on your behalf. A local MCP server lets your other coding and personal agents use everything Triangle can do, and each action is checked for intent, then approved automatically or shown to you first.',
			link: 'https://triangle.dagmawi.dev',
			code: 'https://github.com/dagmawibabi/triangle',
			tools: ['Flutter', 'Telegram']
		},
		{
			title: 'Alexandria',
			image: Alexandria,
			description:
				'Alexandria is one minimal, industrial machine for everything you read and hear. Read PDF, EPUB and DOCX files, and listen to audiobooks, podcasts and radio stations from around the world. It is free, needs no account, and runs on Android and Windows.',
			link: 'https://alexandria.dagmawi.dev',
			code: 'https://github.com/dagmawibabi/Alexandria',
			tools: ['Flutter']
		},
		{
			title: 'Mentos',
			image: Mentos,
			description:
				'Mentos is peer-to-peer social media and messaging with no central server. Posts, stories, chats, groups, channels, files and calls live on the device that made them and travel directly between devices over iroh (QUIC with hole punching). Content is signed by its author, there are no accounts on any server, and you choose how much of your IP to reveal: direct, relay only, or Tor.',
			link: 'https://mentos.dagmawi.dev',
			code: 'https://github.com/dagmawibabi/mentos',
			tools: ['Flutter', 'Rust']
		},
		{
			title: 'NetCheck',
			image: NetCheck,
			description:
				'NetCheck is a network monitor that runs speed tests against Cloudflare, logs your connection over time and shows which apps are using your data. Browse your history in graphs and logs, and import or export your test results as CSV or JSON.',
			link: '',
			code: 'https://github.com/dagmawibabi/netcheck',
			tools: ['Flutter']
		},
		{
			title: 'TokenStats',
			image: TokenStats,
			description:
				'TokenStats lets you browse and read your local AI coding sessions from Claude Code, Codex, OpenCode, Grok, Antigravity and Cursor, and see where your tokens and money went. Everything is parsed in your browser with Web Workers. There is no backend and nothing about your sessions is uploaded.',
			link: 'https://tokenstats.dagmawi.dev',
			code: 'https://github.com/dagmawibabi/TokenStats',
			tools: ['SvelteKit']
		}
	];

	let gameProjects = [
		{
			title: 'DnD',
			image: DnD,
			description:
				'Solo Dungeons & Dragons in a minimal, dark app. Play with an AI Dungeon Master or fully offline through handcrafted branching adventures and endless generated quests. It has a full character creator, tactile dice, turn-based combat with companions, an interactive map, NPC chat, a compendium, and living campaigns where relationships and world consequences carry between chapters.',
			link: 'https://dnd.dagmawi.dev',
			code: 'https://github.com/dagmawibabi/dnd',
			tools: ['Flutter']
		},
		{
			title: 'Nostalgia',
			image: Nostalgia,
			description:
				'Nostalgia is a minimal, pixel-flavored retro game emulator and library. Keep your games organized with covers and game info, play with configurable controls and display options, use cheats and save backups, record GIFs of your gameplay, and discover homebrew games.',
			link: 'https://nostalgia.dagmawi.dev',
			code: 'https://github.com/dagmawibabi/nostalgia',
			tools: ['Flutter']
		}
	];

	let packageProjects = [
		{
			title: 'OmniAI',
			image: OmniAI,
			description:
				'omni_ai is one easy Flutter API for every AI provider. Chat, stream, call tools, build agents, and generate images, speech, video and embeddings with the same few calls, whichever provider you use: Vercel AI Gateway, Gemini, OpenRouter, xAI, DeepSeek, Mistral, Ollama, Azure OpenAI, Bedrock, ElevenLabs, LM Studio, Addis AI, on-device models or any OpenAI-compatible API. It also handles realtime voice, image edits, reranking, retries, cost tracking and a proxy mode that keeps your keys on your server.',
			link: 'https://pub.dev/packages/omni_ai',
			code: 'https://github.com/dagmawibabi/omni_ai',
			tools: ['Flutter']
		},
		{
			title: 'BuildRemove',
			image: BuildRemove,
			description:
				'buildremove is an interactive command-line tool that frees up disk space taken by Flutter and Dart development. It finds every Flutter/Dart project on your drives, shows how much space each build takes and cleans the ones you pick. It also lists your Flutter SDKs, FVM versions, Android NDKs, Gradle versions and package caches, and tells you which ones none of your projects use anymore.',
			link: 'https://pub.dev/packages/buildremove',
			code: 'https://github.com/dagmawibabi/buildremove',
			tools: ['Flutter']
		}
	];

	let aimlProjects = [
		{
			title: 'ScholarXIV',
			image: ScholarXIVPoster,
			description:
				'ScholarXIV is a complete research platform for people and AI agents. Search and read papers, review literature, run experiments, write papers and publish them on the ScholarXIV Journal. It has Linux sandboxes, a model fine-tuning workflow, real quantum hardware, a Lean proof checker, and dedicated tools for cybersecurity, maths and AI research, plus free interactive courses. The same agent works across the website, mobile app, Telegram bot, MCP and API.',
			link: 'https://www.scholarxiv.com',
			code: 'https://github.com/DagmawiBabi/scholarXIVWeb',
			tools: ['SvelteKit', 'TailwindCSS', 'MongoDB']
		},
		{
			title: 'OpenScholarXIV',
			image: OpenScholarXIV,
			description:
				'OpenScholarXIV is an open-source, aesthetic, minimal and AI powered app that allows users to search, read, bookmark, share, download and view summaries of academic papers from the arXiv repository. You can configure your Gemini API key and converse with AI to expand and dive deeper into the papers you are exploring. This app has won flutter app of the year in 2024 (FlutterofTheYear.com) and has been featued on countless articles and YouTube videos.',
			link: 'https://github.com/ScholarXIV/OpenScholarXIV/releases/latest',
			code: 'https://github.com/ScholarXIV/OpenScholarXIV',
			tools: ['Flutter', 'Gemini']
		},
		{
			title: 'NativeChat',
			image: NativeChat,
			description:
				'NativeChat is a powerful application designed to bring seamless, context-aware interactions to your mobile device. Using Gemini under the hood, it offers a wide range of features to assist with tasks like fetching system specs, analyzing call logs, summarizing SMS messages, and providing insights into your device’s status. NativeChat makes your chat experience better by providing real-time data and personalized responses.',
			link: 'https://github.com/dagmawibabi/NativeChat/releases/latest',
			code: 'https://github.com/dagmawibabi/NativeChat',
			tools: ['Flutter', 'Gemini']
		},
		{
			title: 'Token Counter',
			image: TokenCounter,
			description:
				"Have you ever wondered how many tokens you have given and generated within your ChatGPT chat history? Well, Token Counter is a project to help you find that out. It is an open-source and offline tool you can use to get insights into your ChatGPT chat history. It includes what models you've used, how many tokens you've inputted and generated, and the cost of it all (input/output/total price). You can also sort and see your entire chat list with insights for each.",
			link: 'https://Token-Counter-nu.vercel.app',
			code: 'https://github.com/dagmawibabi/token-counter',
			tools: ['SvelteKit', 'TailwindCSS', 'JS-TikToken', 'OpenAI']
		},
		{
			title: 'Enkokilish Bench',
			image: EnkokilishBench,
			description:
				"Enkokilish (እንቆቅልሽ) are Ethiopian/Amharic riddles. Riddles in Amharic are difficult, require in-depth understanding of the language and are often used to test one's knowledge and reasoning skills. So based on Enkokilish, we've made Enkokilish Bench to evaluate the ability of Large Language Models (LLMs) to understand, reason, and solve Amharic riddles. This benchmark is completely free and open-source from dataset to eval code, and to this visualization site.",
			link: 'https://enkokilish-bench.vercel.app',
			code: 'https://github.com/ScholarXIV/enkokilish_bench',
			tools: ['SvelteKit', 'TailwindCSS', 'Evalite']
		}
	];

	let christianProjects = [
		{
			title: 'My Bible',
			image: MyBible,
			description:
				'My Bible is an aesthetic, minimally designed and feature rich Bible app with 9 major translations. This Bible app is built around the idea that in order to grasp a fuller picture of the meaning of scriptures, multiple versions should be read and studied in parallel. And so it is designed and built in a way that puts the Bible at the center of the user experience with as little distractions as possible, allowing a single click on any verse to show multiple translations instantly.',
			link: 'https://t.me/Dagmawi_Babi/13687',
			code: 'https://github.com/dagmawibabi/mybible',
			tools: ['Flutter']
		},
		{
			title: 'AASTU ECSF App',
			image: AASTUECSFApp,
			description:
				'I had the privilege of developing the app for my fellowship along with some amazing Christians. So if you want to read incredible spiritual blogs, get daily devotions, set Christian wallpapers, listen to Christian songs, browse our gallery of images from all the teams and even get anonymous counceling about whatever you are going through in life you can check out the app!',
			link: 'https://apkpure.net/aastu-ecsf/com.aastu.ecsf.aastu_ecsf',
			code: 'https://github.com/gemechis-elias/aastu_ecsf',
			tools: ['Flutter']
		},
		{
			title: 'Benaiah',
			image: BenaiahBlack,
			description:
				'Benaiah exists as a creative conduit, extending a heartfelt invitation for people to draw near to God. We believe the Creator desires relationship and our core mission is to facilitate that connection, calling individuals towards the source of life, truth, and enduring hope through accessible and engaging means. We strive to equip both seekers and the faithful to encounter God more fully and share His love with the world.',
			link: 'https://Benaiah.org',
			code: '',
			tools: ['SvelteKit', 'TailwindCSS', 'Cloudinary']
		}
	];

	let socialProjects = [
		{
			title: 'Dagmawi Babi Jobs',
			image: DagmawiBabiJobs,
			description:
				'This Telegram channel is where I post different kinds of Events, Hackathons, Opportunities, Resouorces, Job Openings, Internships, Scholarships and more whenever I encounter legit and trustworthy ones. It is a small channel I started to help out my community but so many have benefitted from it. I also share gamejams and also remote jobs whenever I can.',
			link: 'https://t.me/dagmawibabijobs',
			code: '',
			tools: ['Telegram']
		},
		{
			title: 'Ruthful Hearts',
			image: RuthfulHearts,
			description:
				"Ruthful Hearts is aiming to change people's lives one person at a time. Using anonymous donations we make meaningful changes on the lives of people in need. We have these core principles: Anonymous Donations, For All Kinds of People, One at a Time and Private and Graceful. We focus on the people being helped instead of focusing on who donated how much and we value a person simply because each human life is valuable. Let's change lives! ",
			link: 'https://www.RuthfulHearts.com',
			code: 'https://github.com/dagmawibabi/RuthfulHearts',
			tools: ['Telegram', 'ReactJS', 'TailwindCSS']
		},
		{
			title: 'The Unity Project Mural',
			image: TheUnityProjectMural,
			description:
				'The Unity Project Mural is a diverse and collaborative art initiative, inviting people to contribute their artistic expressions in a way that interlinks with surrounding artworks. This interconnectedness narrates the story of human relationships, illustrating how we are all intertwined and connected through various facets of life. The artwork featured in this project stems from a vibrant and diverse global creative community, showcasing rich and complex art styles and concepts.',
			link: 'https://www.UnityMural.art',
			code: 'https://github.com/DagmawiBabi/TheUnityProjectMural',
			tools: ['SvelteKit', 'TailwindCSS']
		}
	];

	let notableProjects = [
		{
			title: 'Fidel Pops',
			image: FidelPops,
			description:
				'FidelPops is an engaging educational game designed with a unique Ethiopian themed interface. Players shoot fire balls at the Amharic alphabet letters, and they scale up so big they explode. The game features four distinct categories, each named after major Ethiopian cities and reflecting their unique themes. With a total of 33 levels. FidelPops offers a fun and interactive way for players to learn the Ethiopian Alphabet while exploring the rich cultural backdrop of Ethiopia.',
			link: 'https://dagmawibabi.itch.io/fidelpops',
			code: 'https://github.com/dagmawibabi/FidelPops',
			tools: ['Godot']
		},
		{
			title: 'API Hub',
			image: APIHub,
			description:
				"APIHub is an all-in-one API destination. It is a wrapper around major and popular APIs to have a uniform way of accessing all of them. It's a parent API to all other APIs. I don't have to relearn end-points, dig through their documentations, convert responses to JSON and go through the hassle anymore. It goes further than the basic API usage provided; it handles calculations, date conversions, response limits, data filters, date ranges and so much more.",
			link: 'https://apihub-seven.vercel.app',
			code: 'https://github.com/dagmawibabi/APIHub',
			tools: ['HonoJS']
		},
		{
			title: 'Telegram Community Gallery',
			image: TelegramCommunityGallery,
			description:
				'Telegram Community Gallery is a platform where users can discover and submit their favorite Telegram channels and groups, creating a vibrant space for community exploration. Explore a wide range of Telegram channels and groups, curated by fellow users. Share your favorite Telegram communities with the world by submitting them to the gallery. Easily find communities that match your interests with powerful tagging and filtering options. The platform thrives on community contributions and is completely open source.',
			link: 'https://telegram.dagmawi.dev',
			code: 'https://github.com/dagmawibabi/TelegramCommunityGallery',
			tools: ['SvelteKit', 'TailwindCSS', 'HonoJS', 'MongoDB']
		},

		{
			title: 'StatiCall',
			image: StatiCall,
			description:
				"StatiCall, a minimal and aesthetic app that I built that scans through your call history and gives you incredible analysis. It has the following features: Search for a specific contact's analysis, Sort and filter calls through different parameters, Visualize data through Pie Charts and Bar Graphs. Analyze minimum and maximum frequency and duration of calls, date range of calls and much more.",
			link: 'https://github.com/dagmawibabi/StatiCall/releases/latest',
			code: 'https://github.com/dagmawibabi/StatiCall',
			tools: ['Flutter']
		},
		{
			title: 'Menen Arts',
			image: MenenArts,
			description:
				'A fashion illustration app rich with essential features to design, color, and export custom fashion clothings along with lots of presets to get your design started. It creates flat fashion sketches professionally for beginners or professionals as well. It comes with premade clothings and accesories along with male and female characters to get you started. Once you finish you can export your designs.  Made for Menen Arts Start Up.',
			link: 'https://play.google.com/store/apps/details?id=com.menenartsapp.menenarts',
			code: '',
			tools: ['Flutter']
		},
		{
			title: 'EthioDatasets',
			image: EthioDatasets,
			description:
				'EthioDatasets is a secure, complex data collection, organization and visualization web tool built for the Ministry of Finance in Ethiopia to track and manage all imported and exported items. This is one of the most complex projects I have ever worked on which led to an award from my univeristy AASTU and UNSPSC. I worked as a fullstack developer focused on backend and devops. I had to manage and secure deployments along with orchestrating them. ',
			link: '',
			code: '',
			tools: ['NextJS', 'TailwindCSS', 'NodeJS', 'MongoDB', 'Docker']
		}
	];

	let extraProjects = [
		{
			title: 'Ubuntu UI Clone',
			link: 'https://ubuntu.dagmawibabi.com'
		},
		{
			title: 'Out of Pocket',
			link: 'https://github.com/dagmawibabi/OutOfPocket/releases/latest'
		},
		{
			title: 'Telegram to PDF',
			link: 'https://github.com/dagmawibabi/TelegramToPDF'
		},
		{
			title: 'TG Chat Analyzer',
			link: 'https://chat-dagmawibabi.vercel.app/'
		},
		{
			title: 'Lexicon',
			link: 'https://github.com/dagmawibabi/Lexicon/releases/latest'
		},
		{
			title: 'Survival Manual',
			link: 'https://github.com/dagmawibabi/OfflineSurvivalManual/releases/latest'
		},
		{
			title: 'I Am Ninja',
			link: 'https://github.com/dagmawibabi/IAmNinja'
		},
		{
			title: 'Beautiful OS',
			link: 'https://github.com/dagmawibabi/beautifulelectronsurface'
		},
		{
			title: 'Channel Data Graph',
			link: 'https://github.com/dagmawibabi/PyTelegramChannelDataGraph'
		},
		{
			title: 'BareBlogs',
			link: 'https://github.com/dagmawibabi/bareblogs'
		}
	];

	let vibeCodedProjects = [
		{
			title: 'Telesight',
			link: 'https://telesight.vercel.app'
		},
		{
			title: 'MicroGPT Doc',
			link: 'https://microgptdoc.vercel.app'
		},
		{
			title: 'Scripture & Song',
			link: 'https://v0-bible-app-with-links.vercel.app'
		},
		{
			title: 'Blogging Agent',
			link: 'https://ai-blog-peach.vercel.app'
		},
		{
			title: 'Branching Chats ',
			link: 'https://v0.app/templates/branching-chats-aCicC9hZAB0?ref=2YDLAZ'
		},
		{
			title: 'Research Platform',
			link: 'https://v0.app/templates/research-platform-wo6EeYUrWnl?ref=2YDLAZ'
		}
	];

	const projectCategories = [
		{ id: 'aiml', chip: 'AI', title: 'AI/ML Projects', projects: aimlProjects },
		{ id: 'vibeapps', chip: 'Vibe-coded', title: 'Vibe-coded Projects', projects: vibeCodedApps },
		{ id: 'games', chip: 'Games', title: 'Games', projects: gameProjects },
		{ id: 'packages', chip: 'Packages', title: 'Packages', projects: packageProjects },
		{ id: 'christian', chip: 'Christian', title: 'Christian Projects', projects: christianProjects },
		{ id: 'social', chip: 'Social', title: 'Social Projects', projects: socialProjects },
		{ id: 'notable', chip: 'Notable', title: 'Notable Projects', projects: notableProjects }
	];

	let selectedCategoryId = $state('aiml');
	const selectedCategory = $derived(
		projectCategories.find((category) => category.id === selectedCategoryId) ?? projectCategories[0]
	);

	const moreProjectCategories = [
		{ id: 'extra', chip: 'Extra', title: 'Extra Projects' },
		{ id: 'vibe', chip: 'Vibe experiments', title: 'Vibe-coded Experiments' }
	];

	let selectedMoreId = $state('extra');
	const selectedMore = $derived(
		moreProjectCategories.find((category) => category.id === selectedMoreId) ??
			moreProjectCategories[0]
	);
</script>

<div class="pb-10">
	<!-- FEATURED PROJECT CATEGORIES -->
	<div class="pb-10">
		<div class="flex flex-wrap items-center justify-between gap-y-2">
			<SectionTitles title={selectedCategory.title} />
			<div class="flex flex-wrap items-center gap-1.5 px-4">
				{#each projectCategories as category}
					<button
						type="button"
						onclick={() => (selectedCategoryId = category.id)}
						class={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
							selectedCategoryId === category.id
								? 'border-neutral-900 bg-neutral-900 text-white dark:border-white dark:bg-white dark:text-neutral-900'
								: 'border-zinc-300 bg-white text-zinc-600 hover:border-black dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:border-zinc-400'
						}`}
					>
						{category.chip}
					</button>
				{/each}
			</div>
		</div>
		{#key selectedCategoryId}
			{#each selectedCategory.projects as project}
				<EachProject_2 {project} />
			{/each}
		{/key}
	</div>

	<!-- EXTRA / VIBE-CODED PROJECTS -->
	<div class="flex flex-wrap items-center justify-between gap-y-2">
		<SectionTitles title={selectedMore.title} />
		<div class="flex flex-wrap items-center gap-1.5 px-4">
			{#each moreProjectCategories as category}
				<button
					type="button"
					onclick={() => (selectedMoreId = category.id)}
					class={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
						selectedMoreId === category.id
							? 'border-neutral-900 bg-neutral-900 text-white dark:border-white dark:bg-white dark:text-neutral-900'
							: 'border-zinc-300 bg-white text-zinc-600 hover:border-black dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:border-zinc-400'
					}`}
				>
					{category.chip}
				</button>
			{/each}
		</div>
	</div>
	{#key selectedMoreId}
		{#if selectedMoreId === 'extra'}
			<ExtraProjects {extraProjects} />
		{:else}
			<VibeCodedProjects {vibeCodedProjects} />
		{/if}
	{/key}
	<a href="https://www.github.com/dagmawibabi" target="_blank" rel="noopener noreferrer">
		<div
			class="group/moreProjects flex w-fit cursor-pointer items-center justify-center gap-x-1 rounded-full px-3 py-1 transition-all hover:bg-black hover:text-white dark:hover:bg-white dark:hover:text-black"
		>
			<span> More on Github </span>
			<Github class="hidden group-hover/moreProjects:block" size={18} />
			<ExternalLink class="block group-hover/moreProjects:hidden" size={18} />
		</div>
	</a>
</div>
