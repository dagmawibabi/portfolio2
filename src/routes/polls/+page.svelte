<script lang="ts">
	import { onMount } from 'svelte';
	import { Search, X, ArrowDown, ArrowRight, ArrowUpRight, Send, Dices } from 'lucide-svelte';
	import SiteNav from '../../components/channel_components/site_nav.svelte';
	import PollCard from '../../components/channel_components/polls/poll_card.svelte';
	import HeroMosaic from '../../components/channel_components/polls/hero_mosaic.svelte';
	import HighlightCard from '../../components/channel_components/polls/highlight_card.svelte';
	import GuessGame from '../../components/channel_components/polls/guess_game.svelte';
	import { reveal, countUp } from '../../components/channel_components/motion';
	import { compact, fmtDate, fmtMonth, postUrl, CHANNEL } from '$lib/channel';
	import {
		CATEGORIES,
		catLabel,
		fmtPct,
		gap,
		pct,
		pollText,
		realIdx,
		topShare,
		winners
	} from '../../components/channel_components/polls/poll';
	import type { Poll, Category } from '../../components/channel_components/polls/poll';

	let { data } = $props();
	const polls = $derived(data.polls as Poll[]);
	const clean = $derived(polls.filter((p) => !p.spicy));

	// ---------- headline numbers ----------
	const totalVotes = $derived(polls.reduce((a, p) => a + p.n, 0));
	const avgTurnout = $derived(Math.round(totalVotes / (polls.length || 1)));
	const firstDate = $derived(polls.at(-1)?.date ?? '');
	const years = $derived([...new Set(polls.map((p) => p.date.slice(0, 4)))].sort());
	const perYear = $derived(
		years.map((y) => {
			const ps = polls.filter((p) => p.date.startsWith(y));
			return { y, n: ps.length, votes: ps.reduce((a, p) => a + p.n, 0) };
		})
	);
	const maxYear = $derived(Math.max(1, ...perYear.map((x) => x.n)));

	// ---------- highlights ----------
	// single-choice polls with a real turnout; the 2022 gender/identity survey stays out of the headlines
	const contested = $derived(
		clean.filter((p) => p.n >= 100 && realIdx(p).length >= 2 && !p.multi && p.cat !== 'society')
	);
	const mostVoted = $derived(clean.reduce((a, p) => (p.n > a.n ? p : a), clean[0]));
	const closest = $derived(
		contested.reduce((a, p) => (gap(p) < gap(a) || (gap(p) === gap(a) && p.n > a.n) ? p : a), contested[0])
	);
	const landslide = $derived(
		contested.reduce((a, p) => (topShare(p) > topShare(a) ? p : a), contested[0])
	);
	const mostLoved = $derived(clean.reduce((a, p) => ((p.r ?? 0) > (a.r ?? 0) ? p : a), clean[0]));
	const gapLabel = (p: Poll) => {
		const g = gap(p);
		return g === 0 ? 'Tie' : g < 1 ? g.toFixed(1) : String(Math.round(g));
	};

	// ---------- fun facts ----------
	const yesNo = $derived.by(() => {
		const ps = polls.filter((p) => {
			const o = realIdx(p).map((i) => p.o[i][0].trim().toLowerCase());
			return o.length === 2 && o.includes('yes') && o.includes('no') && winners(p).length === 1;
		});
		const yes = ps.filter((p) => p.o[winners(p)[0]][0].trim().toLowerCase() === 'yes').length;
		return { total: ps.length, yes };
	});
	const dagAgree = $derived.by(() => {
		const ps = polls.filter((p) => p.mine?.length === 1 && winners(p).length === 1 && p.n >= 20);
		const agree = ps.filter((p) => p.mine![0] === winners(p)[0]).length;
		return { total: ps.length, agree, rate: Math.round((agree / (ps.length || 1)) * 100) };
	});
	const busiest = $derived.by(() => {
		const m = new Map<string, Poll[]>();
		for (const p of polls) m.set(p.date.slice(0, 10), [...(m.get(p.date.slice(0, 10)) ?? []), p]);
		const [day, ps] = [...m.entries()].sort((a, b) => b[1].length - a[1].length)[0] ?? ['', []];
		return { day, n: ps.length, first: ps.at(-1) };
	});
	const mostOptions = $derived(polls.reduce((a, p) => (p.o.length > a.o.length ? p : a), polls[0]));

	// ---------- categories ----------
	const categories = $derived(
		CATEGORIES.map((c) => {
			const ps = polls.filter((p) => p.cat === c.id);
			return { ...c, count: ps.length, votes: ps.reduce((a, p) => a + p.n, 0) };
		})
			.filter((c) => c.count)
			.sort((a, b) => b.count - a.count)
	);
	const maxCat = $derived(Math.max(1, ...categories.map((c) => c.count)));

	// ---------- hero: the poll mosaic (oldest → newest) and a ticker of questions ----------
	// the hero is a first impression: like the highlights, it leaves the 2022 gender/identity survey out
	const chronological = $derived(clean.filter((p) => p.cat !== 'society').reverse());
	const ticker = $derived(
		[...clean]
			.filter((p) => p.q.length > 8 && p.q.length < 80 && winners(p).length === 1 && /[A-Za-zሀ-፿]{3}/.test(p.q))
			.sort((a, b) => b.n - a.n)
			.slice(0, 36)
	);

	// ---------- browse ----------
	const SORTS = [
		{ v: 'new', label: 'Newest' },
		{ v: 'votes', label: 'Most votes' },
		{ v: 'close', label: 'Closest' },
		{ v: 'lopsided', label: 'Lopsided' }
	] as const;
	type Sort = (typeof SORTS)[number]['v'];
	let query = $state('');
	let category = $state<Category | 'all'>('all');
	let year = $state('all');
	let sort = $state<Sort>('new');
	let spicy = $state(false);
	let limit = $state(18);
	const sortIndex = $derived(SORTS.findIndex((s) => s.v === sort));
	const spicyCount = $derived(polls.length - clean.length);
	const searchable = $derived(new Map(polls.map((p) => [p.id, pollText(p)])));

	const filtered = $derived.by(() => {
		const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
		const out = (spicy ? polls : clean).filter(
			(p) =>
				(category === 'all' || p.cat === category) &&
				(year === 'all' || p.date.startsWith(year)) &&
				(!words.length || words.every((w) => searchable.get(p.id)!.includes(w)))
		);
		if (sort === 'votes') out.sort((a, b) => b.n - a.n);
		if (sort === 'close')
			out.sort((a, b) => (realIdx(a).length < 2 ? 1 : 0) - (realIdx(b).length < 2 ? 1 : 0) || gap(a) - gap(b) || b.n - a.n);
		if (sort === 'lopsided') out.sort((a, b) => topShare(b) - topShare(a) || b.n - a.n);
		return out;
	});
	const shown = $derived(filtered.slice(0, limit));
	const active = $derived(!!query || category !== 'all' || year !== 'all' || sort !== 'new');
	const catCount = (c: Category | 'all') =>
		(spicy ? polls : clean).filter((p) => (c === 'all' || p.cat === c) && (year === 'all' || p.date.startsWith(year))).length;

	$effect(() => {
		void [query, category, year, sort, spicy];
		limit = 18;
	});

	function reset() {
		query = '';
		category = 'all';
		year = 'all';
		sort = 'new';
	}
	const toBrowse = () => document.getElementById('browse')?.scrollIntoView({ behavior: 'smooth' });
	function pickCategory(c: Category) {
		category = c;
		toBrowse();
	}
	function pickYear(y: string) {
		year = y;
		toBrowse();
	}

	let searchEl: HTMLInputElement | undefined = $state();
	function onKey(e: KeyboardEvent) {
		const t = e.target as HTMLElement;
		if (e.key === '/' && !/input|textarea|select/i.test(t.tagName) && !t.isContentEditable) {
			e.preventDefault();
			searchEl?.focus({ preventScroll: true });
			searchEl?.scrollIntoView({ behavior: 'smooth', block: 'center' });
		} else if (e.key === 'Escape' && t === searchEl) {
			query = '';
			searchEl?.blur();
		}
	}

	let sentinel: HTMLDivElement | undefined = $state();
	let stickMark: HTMLDivElement | undefined = $state();
	let stuck = $state(false);
	onMount(() => {
		const q = new URLSearchParams(location.search).get('q');
		if (q) {
			query = q;
			requestAnimationFrame(toBrowse);
		}
		const io = new IntersectionObserver(
			(es) => {
				if (es[0].isIntersecting && limit < filtered.length) limit += 18;
			},
			{ rootMargin: '900px' }
		);
		if (sentinel) io.observe(sentinel);
		const so = new IntersectionObserver(([e]) => (stuck = !e.isIntersecting && e.boundingClientRect.top < 0));
		if (stickMark) so.observe(stickMark);
		return () => {
			io.disconnect();
			so.disconnect();
		};
	});
</script>

<svelte:window onkeydown={onKey} />

<svelte:head>
	<title>Polls — The community decided · Dagmawi Babi</title>
	<meta
		name="description"
		content="{polls.length} polls and {totalVotes.toLocaleString()} votes from Dagmawi Babi's Telegram channel — tech, faith, life and would-you-rathers. Guess the crowd, then see what it really said."
	/>
	<link rel="preconnect" href="https://fonts.googleapis.com" />
	<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin="anonymous" />
	<link
		rel="stylesheet"
		href="https://fonts.googleapis.com/css2?family=Instrument+Serif:ital@0;1&family=Inter+Tight:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;600&family=Noto+Sans+Ethiopic:wght@400;600&family=Noto+Serif+Ethiopic:wght@400&display=swap"
	/>
</svelte:head>

<div class="pl min-h-screen">
	<div class="mx-auto w-[92%] max-w-6xl">
		<SiteNav />
	</div>

	<!-- HERO -->
	<header class="relative overflow-hidden">
		<div class="hero-dots" aria-hidden="true"></div>
		<div class="relative mx-auto w-[92%] max-w-6xl pt-12 pb-6 md:pt-20">
			<div class="grid gap-8 lg:grid-cols-[1.2fr_1fr] lg:items-end">
				<div class="min-w-0">
					<a href="https://t.me/{CHANNEL}" target="_blank" rel="noopener noreferrer" class="live-pill enter" style="--i:0">
						<span class="pulse"></span>
						<span>{polls.length} polls</span>
						<span class="sep"></span>
						<span class="muted">since {fmtMonth(firstDate)}</span>
						<ArrowUpRight size={12} class="arr" />
					</a>
					<h1 class="title">
						<span class="line"><span style="--i:0">You voted.</span></span>
						<span class="line"><span style="--i:1"><em>We counted.</em></span></span>
					</h1>
				</div>
				<div class="min-w-0 lg:pb-3">
					<p class="lede enter muted" style="--i:3">
						Every question I've asked the channel since 2018 — what to build next, which editor wins, Bible quizzes,
						church confessions and far too many would-you-rathers — and what you all actually answered.
					</p>
					<div class="enter mt-7 flex flex-wrap gap-2" style="--i:4">
						<a href="#guess" class="btn primary"><Dices size={16} /> Guess the crowd</a>
						<a href="#browse" class="btn ghost">Browse every poll <ArrowDown size={15} class="bounce" /></a>
					</div>
				</div>
			</div>

			<div class="enter mt-12" style="--i:5">
				<HeroMosaic polls={chronological} start={mostVoted} />
			</div>
		</div>

		<!-- stats -->
		<div class="mx-auto w-[92%] max-w-6xl">
			<dl class="stats enter" style="--i:7">
				<div>
					<dd use:countUp={{ to: polls.length }}>{polls.length.toLocaleString()}</dd>
					<dt>Polls asked</dt>
				</div>
				<div>
					<dd use:countUp={{ to: totalVotes, format: (n) => compact.format(Math.round(n)) }}>{compact.format(totalVotes)}</dd>
					<dt>Votes cast</dt>
				</div>
				<div>
					<dd use:countUp={{ to: avgTurnout }}>{avgTurnout.toLocaleString()}</dd>
					<dt>Avg. voters per poll</dt>
				</div>
				<div class="years">
					<div class="bars" role="group" aria-label="Polls per year">
						{#each perYear as p, i (p.y)}
							<button
								class="bar"
								style="--h:{Math.max(6, (p.n / maxYear) * 100)}%; --i:{i}"
								onclick={() => pickYear(p.y)}
								title="{p.n} polls, {p.votes.toLocaleString()} votes in {p.y}"
								aria-label="{p.n} polls in {p.y}, show them"
							>
								<span class="fill"></span>
								<span class="tip">{p.n}</span>
								<span class="yr">’{p.y.slice(2)}</span>
							</button>
						{/each}
					</div>
					<dt>Polls per year</dt>
				</div>
			</dl>
		</div>

		<!-- ticker -->
		<div class="ticker enter" style="--i:8" aria-label="Popular questions">
			<div class="track">
				{#each [...ticker, ...ticker] as p, i (i)}
					{@const w = winners(p)[0]}
					<a
						href={postUrl(p.id)}
						target="_blank"
						rel="noopener noreferrer"
						class="tick-item"
						tabindex={i >= ticker.length ? -1 : 0}
						aria-hidden={i >= ticker.length ? 'true' : undefined}
					>
						<span class="tq">{p.q}</span>
						<span class="ta">{p.o[w][0]} <b>{fmtPct(pct(p, p.o[w][1]))}</b></span>
					</a>
				{/each}
			</div>
		</div>
	</header>

	<main class="mx-auto w-[92%] max-w-6xl pb-32">
		<!-- highlights -->
		<section class="pt-20 md:pt-28">
			<div class="sec-head" use:reveal>
				<h2 class="eyebrow"><span>01</span> The headlines</h2>
				<p class="sec-title">Biggest turnouts, photo finishes and blowouts.</p>
			</div>
			<div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
				{#if mostVoted}
					<div use:reveal={0} class="flex">
						<HighlightCard index={0} label="Most voted" value={compact.format(mostVoted.n)} unit="voters" poll={mostVoted} />
					</div>
				{/if}
				{#if closest}
					<div use:reveal={80} class="flex">
						<HighlightCard
							index={1}
							label="Closest race"
							value={gapLabel(closest)}
							unit={gap(closest) === 0 ? 'dead heat' : 'pt gap'}
							poll={closest}
						/>
					</div>
				{/if}
				{#if landslide}
					<div use:reveal={160} class="flex">
						<HighlightCard index={2} label="Biggest landslide" value={fmtPct(topShare(landslide))} unit="agreed" poll={landslide} />
					</div>
				{/if}
				{#if mostLoved}
					<div use:reveal={240} class="flex">
						<HighlightCard index={3} label="Most loved" value={String(mostLoved.r ?? 0)} unit="reactions" poll={mostLoved} />
					</div>
				{/if}
			</div>
		</section>

		<!-- guess the crowd -->
		<section id="guess" class="scroll-mt-6 pt-24 md:pt-32">
			<div class="sec-head" use:reveal>
				<h2 class="eyebrow"><span>02</span> Guess the crowd</h2>
				<p class="sec-title">Results stay hidden until you pick. Can you read the room?</p>
			</div>
			<div use:reveal={80}>
				<GuessGame {polls} />
			</div>
		</section>

		<!-- categories + facts -->
		<section class="grid gap-14 pt-24 md:pt-32 lg:grid-cols-[1.3fr_1fr]">
			<div use:reveal>
				<h2 class="eyebrow"><span>03</span> What we vote on</h2>
				<ul class="rows">
					{#each categories as c, i (c.id)}
						<li>
							<button class="row" onclick={() => pickCategory(c.id)} style="--w:{(c.count / maxCat) * 100}%">
								<span class="idx">{String(i + 1).padStart(2, '0')}</span>
								<span class="name">
									<span class="truncate">{c.label}</span>
									<span class="blurb">{c.blurb}</span>
								</span>
								<span class="meter"><span></span></span>
								<span class="num">{c.count}</span>
								<ArrowRight size={14} class="arr" />
							</button>
						</li>
					{/each}
				</ul>
			</div>
			<aside use:reveal={120}>
				<h2 class="eyebrow"><span>04</span> Odd facts</h2>
				<ul class="facts">
					<li>
						<span class="fig">{yesNo.yes}<small>/{yesNo.total}</small></span>
						<p>Yes/No polls where <strong>Yes</strong> won. The channel is an agreeable bunch.</p>
					</li>
					<li>
						<span class="fig">{dagAgree.rate}<small>%</small></span>
						<p>of the time Dag's own vote matched the majority, across {dagAgree.total} polls he voted in.</p>
					</li>
					{#if busiest.first}
						<li>
							<span class="fig">{busiest.n}</span>
							<p>
								polls in a single day — <a href={postUrl(busiest.first.id)} target="_blank" rel="noopener noreferrer"
									>{fmtDate(busiest.day)}</a
								>, starting with “{busiest.first.q.slice(0, 60)}{busiest.first.q.length > 60 ? '…' : ''}”
							</p>
						</li>
					{/if}
					{#if mostOptions}
						<li>
							<span class="fig">{mostOptions.o.length}</span>
							<p>
								options in the longest ballot: <a href={postUrl(mostOptions.id)} target="_blank" rel="noopener noreferrer"
									>“{mostOptions.q}”</a
								>
							</p>
						</li>
					{/if}
				</ul>
			</aside>
		</section>

		<!-- browse -->
		<section id="browse" class="scroll-mt-2 pt-24 md:pt-32">
			<div class="sec-head" use:reveal>
				<h2 class="eyebrow"><span>05</span> Every poll</h2>
				<p class="sec-title">Search, filter, and settle old arguments.</p>
			</div>
			<div bind:this={stickMark} class="h-px"></div>
			<div class="toolbar" class:stuck>
				<div class="flex flex-col gap-3 lg:flex-row lg:items-center">
					<label class="search">
						<Search size={15} class="icon" />
						<input bind:this={searchEl} bind:value={query} placeholder="Search questions and answers" aria-label="Search polls" />
						{#if query}
							<button class="clear" onclick={() => (query = '')} aria-label="Clear search"><X size={14} /></button>
						{:else}
							<kbd>/</kbd>
						{/if}
					</label>
					<div class="flex min-w-0 flex-wrap gap-2">
						<div class="seg-wrap no-scrollbar">
							<div class="seg" style="--n:{SORTS.length}; --at:{sortIndex}" role="radiogroup" aria-label="Sort polls">
								<span class="thumb" aria-hidden="true"></span>
								{#each SORTS as s (s.v)}
									<button role="radio" aria-checked={sort === s.v} class:on={sort === s.v} onclick={() => (sort = s.v)}
										>{s.label}</button
									>
								{/each}
							</div>
						</div>
						<select bind:value={year} class="sel" aria-label="Year">
							<option value="all">All years</option>
							{#each [...years].reverse() as y (y)}<option value={y}>{y}</option>{/each}
						</select>
						<button class="switch" class:on={spicy} aria-pressed={spicy} onclick={() => (spicy = !spicy)} title="Include {spicyCount} NSFW polls">
							<span class="knob" aria-hidden="true"></span>18+
						</button>
					</div>
				</div>
				<div class="no-scrollbar mt-3 flex gap-1.5 overflow-x-auto">
					<button class="pill" class:on={category === 'all'} onclick={() => (category = 'all')}>
						All<span class="n">{catCount('all')}</span>
					</button>
					{#each categories as c (c.id)}
						<button class="pill" class:on={category === c.id} onclick={() => (category = c.id)}>
							{c.label}<span class="n">{catCount(c.id)}</span>
						</button>
					{/each}
				</div>
			</div>

			<div class="status">
				<span class="count">
					{#key filtered.length}<strong class="tick">{filtered.length}</strong>{/key}
					poll{filtered.length === 1 ? '' : 's'}
					{#if category !== 'all'}in {catLabel(category)}{/if}
					{#if year !== 'all'}from {year}{/if}
				</span>
				{#if active}<button class="reset" onclick={reset}>Reset</button>{/if}
			</div>

			{#if shown.length}
				<div class="grid items-start gap-4 md:grid-cols-2 lg:grid-cols-3">
					{#each shown as p, i (p.id)}
						<div use:reveal={(i % 3) * 70} class="flex">
							<PollCard poll={p} onCategory={pickCategory} />
						</div>
					{/each}
				</div>
			{:else}
				<div class="empty">
					<p class="big">No poll asked that. Yet.</p>
					<p class="muted mt-2 text-sm">Try fewer words, another year, or suggest it on the channel.</p>
					<button class="btn ghost mt-6" onclick={reset}>Reset filters</button>
				</div>
			{/if}
			<div bind:this={sentinel} class="h-px"></div>
			{#if limit < filtered.length}
				<div class="mt-10 text-center">
					<button class="btn ghost" onclick={() => (limit += 36)}>
						Show more <span class="muted">· {filtered.length - limit} left</span>
					</button>
				</div>
			{/if}
		</section>

		<!-- CTA -->
		<section class="cta" use:reveal>
			<p class="relative font-mono text-[11px] tracking-[0.18em] uppercase opacity-60">Next question</p>
			<h2 class="cta-title">Got something the crowd should decide?</h2>
			<div class="relative mt-10 flex flex-wrap items-center gap-x-6 gap-y-4">
				<a href="https://t.me/{CHANNEL}" target="_blank" rel="noopener noreferrer" class="btn invert">
					<Send size={14} /> Vote on the next one <ArrowRight size={14} class="slide" />
				</a>
				{#if polls[0]}
					<a class="latest" href={postUrl(polls[0].id)} target="_blank" rel="noopener noreferrer">
						Latest poll: t.me/{CHANNEL}/{polls[0].id}
					</a>
				{/if}
			</div>
		</section>
	</main>
</div>

<style>
	.pl {
		--p-bg: #f6f5f1;
		--p-ink: #111110;
		--p-muted: #6f6e69;
		--p-line: rgb(17 17 16 / 0.09);
		--p-line-strong: rgb(17 17 16 / 0.24);
		--p-surface: #fffefb;
		--p-wash: #ebe9e3;
		--p-hot: #e8431a;
		--p-cool: #2f55e4;
		--ease: cubic-bezier(0.2, 0.8, 0.2, 1);
		background: var(--p-bg);
		color: var(--p-ink);
		font-family: 'Inter Tight', 'Noto Sans Ethiopic', ui-sans-serif, system-ui, sans-serif;
		overflow-x: clip;
	}
	:global(.dark) .pl {
		--p-bg: #0b0b0a;
		--p-ink: #f4f3ef;
		--p-muted: #8d8b84;
		--p-line: rgb(255 255 255 / 0.08);
		--p-line-strong: rgb(255 255 255 / 0.24);
		--p-surface: #121211;
		--p-wash: #1d1d1b;
		--p-hot: #ff6a3d;
		--p-cool: #7d97ff;
	}
	.muted {
		color: var(--p-muted);
	}
	.font-mono,
	.eyebrow,
	.stats dt,
	.idx,
	.num,
	kbd,
	.status,
	.pill .n,
	.switch {
		font-family: 'JetBrains Mono', ui-monospace, monospace;
	}
	a:focus-visible,
	button:focus-visible,
	select:focus-visible,
	input:focus-visible {
		outline: 2px solid var(--p-cool);
		outline-offset: 2px;
	}

	/* reveal-on-scroll (set up by the `reveal` action) */
	:global([data-reveal]) {
		opacity: 0;
		transform: translateY(16px);
		transition:
			opacity 0.8s var(--ease, ease),
			transform 0.9s var(--ease, ease);
		transition-delay: var(--reveal-delay, 0ms);
	}
	:global([data-reveal][data-shown]) {
		opacity: 1;
		transform: none;
	}

	/* ---------- hero ---------- */
	.hero-dots {
		position: absolute;
		inset: 0;
		background-image: radial-gradient(var(--p-line-strong) 1px, transparent 1.4px);
		background-size: 22px 22px;
		mask-image: radial-gradient(ellipse 60% 70% at 85% 10%, black, transparent 70%);
		opacity: 0.7;
	}
	.enter {
		animation: rise 0.9s var(--ease) both;
		animation-delay: calc(var(--i) * 70ms + 80ms);
	}
	@keyframes rise {
		from {
			opacity: 0;
			transform: translateY(14px);
			filter: blur(4px);
		}
	}
	.live-pill {
		display: inline-flex;
		align-items: center;
		gap: 10px;
		padding: 6px 12px 6px 10px;
		border-radius: 999px;
		border: 1px solid var(--p-line);
		background: var(--p-surface);
		font-size: 12px;
		transition: border-color 0.25s;
	}
	.live-pill:hover {
		border-color: var(--p-line-strong);
	}
	.live-pill :global(.arr) {
		color: var(--p-muted);
		transition: transform 0.25s var(--ease);
	}
	.live-pill:hover :global(.arr) {
		transform: translate(2px, -2px);
		color: var(--p-ink);
	}
	.sep {
		width: 1px;
		height: 12px;
		background: var(--p-line-strong);
	}
	.pulse {
		position: relative;
		width: 7px;
		height: 7px;
		border-radius: 50%;
		background: var(--p-hot);
	}
	.pulse::after {
		content: '';
		position: absolute;
		inset: 0;
		border-radius: 50%;
		background: var(--p-hot);
		animation: ping 2s ease-out infinite;
	}
	@keyframes ping {
		to {
			transform: scale(3.2);
			opacity: 0;
		}
	}
	.title {
		margin-top: 26px;
		font-family: 'Instrument Serif', Georgia, serif;
		font-weight: 400;
		font-size: clamp(56px, 9.5vw, 132px);
		line-height: 0.9;
		letter-spacing: -0.03em;
	}
	/* each line slides up out of its own mask */
	.title .line {
		display: block;
		overflow: hidden;
		padding-bottom: 0.08em;
		margin-bottom: -0.08em;
	}
	.title .line > span {
		display: inline-block;
		animation: up 1s var(--ease) both;
		animation-delay: calc(var(--i) * 120ms + 120ms);
	}
	.title em {
		color: var(--p-hot);
	}
	@keyframes up {
		from {
			transform: translateY(105%);
		}
	}
	.lede {
		max-width: 34rem;
		margin-top: 28px;
		font-size: 16px;
		line-height: 1.6;
	}
	.btn {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		height: 44px;
		padding: 0 20px;
		border-radius: 999px;
		font-size: 14px;
		font-weight: 500;
		transition:
			background 0.25s,
			border-color 0.25s,
			color 0.25s,
			transform 0.15s;
	}
	.btn:active {
		transform: scale(0.97);
	}
	.btn.primary {
		background: var(--p-ink);
		color: var(--p-bg);
	}
	.btn.primary:hover {
		background: var(--p-hot);
		color: #fff;
	}
	.btn.ghost {
		border: 1px solid var(--p-line-strong);
	}
	.btn.ghost:hover {
		border-color: var(--p-ink);
		background: var(--p-surface);
	}
	.btn :global(.bounce) {
		transition: transform 0.3s var(--ease);
	}
	.btn:hover :global(.bounce) {
		animation: nudge 0.9s var(--ease) infinite;
	}
	@keyframes nudge {
		50% {
			transform: translateY(3px);
		}
	}

	.stats {
		display: grid;
		grid-template-columns: repeat(2, 1fr);
		margin-top: 40px;
		border-top: 1px solid var(--p-line);
	}
	.stats > div {
		min-width: 0;
		padding: 22px 0 4px;
		border-bottom: 1px solid var(--p-line);
	}
	.stats > div:nth-child(odd) {
		padding-right: 18px;
	}
	.stats > div:nth-child(even) {
		padding-left: 18px;
		border-left: 1px solid var(--p-line);
	}
	@media (min-width: 768px) {
		.stats {
			grid-template-columns: repeat(4, 1fr);
		}
		.stats > div {
			padding: 26px 24px 4px !important;
			border-bottom: 0;
			border-left: 1px solid var(--p-line);
		}
		.stats > div:first-child {
			padding-left: 0 !important;
			border-left: 0;
		}
	}
	.stats dd {
		font-family: 'Instrument Serif', Georgia, serif;
		font-size: clamp(40px, 5vw, 60px);
		line-height: 1;
		font-variant-numeric: tabular-nums;
	}
	.stats dt {
		margin: 10px 0 16px;
		font-size: 10.5px;
		letter-spacing: 0.14em;
		text-transform: uppercase;
		color: var(--p-muted);
	}
	.bars {
		display: flex;
		align-items: flex-end;
		gap: 5px;
		height: 52px;
		padding-top: 4px;
	}
	.bar {
		position: relative;
		flex: 1;
		height: 100%;
		display: flex;
		align-items: flex-end;
	}
	.bar .fill {
		display: block;
		width: 100%;
		height: var(--h);
		border-radius: 3px 3px 1px 1px;
		background: var(--p-ink);
		opacity: 0.85;
		transform-origin: bottom;
		animation: grow 0.9s var(--ease) both;
		animation-delay: calc(var(--i) * 60ms + 700ms);
		transition:
			background 0.2s,
			opacity 0.2s;
	}
	@keyframes grow {
		from {
			transform: scaleY(0);
		}
	}
	.bar:hover .fill,
	.bar:focus-visible .fill {
		background: var(--p-hot);
		opacity: 1;
	}
	.tip {
		position: absolute;
		left: 50%;
		bottom: calc(var(--h) + 4px);
		transform: translateX(-50%);
		font-family: 'JetBrains Mono', ui-monospace, monospace;
		font-size: 10px;
		opacity: 0;
		transition: opacity 0.2s;
	}
	.bar:hover .tip,
	.bar:focus-visible .tip {
		opacity: 1;
	}
	.yr {
		position: absolute;
		left: 50%;
		top: calc(100% + 4px);
		transform: translateX(-50%);
		font-family: 'JetBrains Mono', ui-monospace, monospace;
		font-size: 9px;
		color: var(--p-muted);
	}
	.years dt {
		margin-top: 22px;
	}

	.ticker {
		margin-top: 36px;
		border-block: 1px solid var(--p-line);
		overflow: hidden;
		mask-image: linear-gradient(90deg, transparent, black 8%, black 92%, transparent);
	}
	.track {
		display: flex;
		width: max-content;
		animation: marquee 140s linear infinite;
	}
	.ticker:hover .track,
	.ticker:focus-within .track {
		animation-play-state: paused;
	}
	@keyframes marquee {
		to {
			transform: translateX(-50%);
		}
	}
	.tick-item {
		display: inline-flex;
		align-items: baseline;
		gap: 10px;
		padding: 14px 22px;
		border-right: 1px solid var(--p-line);
		white-space: nowrap;
		font-size: 14px;
		transition: background 0.2s;
	}
	.tick-item:hover {
		background: var(--p-surface);
	}
	.tq {
		font-weight: 500;
	}
	.ta {
		font-family: 'JetBrains Mono', ui-monospace, monospace;
		font-size: 11.5px;
		color: var(--p-muted);
	}
	.ta b {
		color: var(--p-hot);
		font-weight: 600;
	}

	/* ---------- sections ---------- */
	.sec-head {
		margin-bottom: 28px;
	}
	.eyebrow {
		display: flex;
		align-items: center;
		gap: 10px;
		margin-bottom: 14px;
		font-size: 11px;
		letter-spacing: 0.16em;
		text-transform: uppercase;
		color: var(--p-muted);
	}
	.eyebrow span {
		color: var(--p-hot);
	}
	.sec-title {
		max-width: 40rem;
		font-family: 'Instrument Serif', Georgia, serif;
		font-size: clamp(30px, 4.4vw, 52px);
		line-height: 1.02;
		letter-spacing: -0.01em;
	}

	.rows {
		border-top: 1px solid var(--p-line);
	}
	.row {
		display: grid;
		grid-template-columns: 28px minmax(0, 1fr) minmax(40px, 22%) 36px 16px;
		align-items: center;
		gap: 12px;
		width: 100%;
		padding: 14px 0;
		border-bottom: 1px solid var(--p-line);
		text-align: left;
		transition: padding 0.3s var(--ease);
	}
	.row:hover {
		padding-left: 8px;
	}
	.idx,
	.num {
		font-size: 11px;
		color: var(--p-muted);
	}
	.num {
		text-align: right;
		color: var(--p-ink);
	}
	.name {
		display: flex;
		flex-direction: column;
		min-width: 0;
		font-size: 15px;
		font-weight: 500;
	}
	.blurb {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		font-size: 12px;
		font-weight: 400;
		color: var(--p-muted);
	}
	.meter {
		height: 6px;
		border-radius: 99px;
		background: var(--p-wash);
		overflow: hidden;
	}
	.meter span {
		display: block;
		height: 100%;
		width: var(--w);
		border-radius: inherit;
		background: var(--p-ink);
		transition: background 0.25s;
	}
	.row:hover .meter span {
		background: var(--p-hot);
	}
	.row :global(.arr) {
		color: var(--p-muted);
		opacity: 0;
		transform: translateX(-4px);
		transition:
			opacity 0.25s,
			transform 0.25s var(--ease);
	}
	.row:hover :global(.arr) {
		opacity: 1;
		transform: none;
	}
	.facts {
		display: grid;
		border-top: 1px solid var(--p-line);
	}
	.facts li {
		display: grid;
		grid-template-columns: 92px 1fr;
		gap: 16px;
		align-items: baseline;
		padding: 18px 0;
		border-bottom: 1px solid var(--p-line);
	}
	.fig {
		font-family: 'Instrument Serif', Georgia, serif;
		font-size: 44px;
		line-height: 0.9;
		color: var(--p-hot);
		font-variant-numeric: tabular-nums;
	}
	.fig small {
		font-size: 0.45em;
		color: var(--p-muted);
	}
	.facts p {
		font-size: 14px;
		line-height: 1.55;
		color: var(--p-muted);
		overflow-wrap: anywhere;
	}
	.facts strong {
		color: var(--p-ink);
	}
	.facts a {
		color: var(--p-ink);
		text-decoration: underline;
		text-decoration-color: var(--p-line-strong);
		text-underline-offset: 3px;
		transition: text-decoration-color 0.2s;
	}
	.facts a:hover {
		text-decoration-color: var(--p-hot);
	}

	/* ---------- toolbar ---------- */
	.toolbar {
		position: sticky;
		top: 0;
		z-index: 20;
		margin: 0 -4%;
		padding: 12px 4%;
		background: color-mix(in oklab, var(--p-bg) 84%, transparent);
		backdrop-filter: blur(16px) saturate(1.2);
		border-bottom: 1px solid transparent;
		transition: border-color 0.3s;
	}
	.toolbar.stuck {
		border-color: var(--p-line);
	}
	.search {
		position: relative;
		display: flex;
		flex: 1;
		align-items: center;
	}
	.search :global(.icon) {
		position: absolute;
		left: 14px;
		color: var(--p-muted);
		pointer-events: none;
		transition: color 0.2s;
	}
	.search:focus-within :global(.icon) {
		color: var(--p-ink);
	}
	.search input {
		width: 100%;
		height: 42px;
		padding: 0 40px 0 38px;
		border-radius: 12px;
		border: 1px solid var(--p-line);
		background: var(--p-surface);
		color: var(--p-ink);
		font-size: 14px;
		outline: none;
		transition:
			border-color 0.2s,
			box-shadow 0.25s;
	}
	.search input::placeholder {
		color: var(--p-muted);
	}
	.search input:focus,
	.search input:focus-visible {
		outline: none;
		border-color: var(--p-line-strong);
		box-shadow: 0 0 0 4px color-mix(in oklab, var(--p-cool) 14%, transparent);
	}
	kbd,
	.clear {
		position: absolute;
		right: 10px;
	}
	kbd {
		display: grid;
		place-items: center;
		width: 22px;
		height: 22px;
		border-radius: 6px;
		border: 1px solid var(--p-line);
		font-size: 11px;
		color: var(--p-muted);
		transition: opacity 0.2s;
	}
	.search:focus-within kbd {
		opacity: 0;
	}
	.clear {
		display: grid;
		place-items: center;
		width: 22px;
		height: 22px;
		border-radius: 6px;
		color: var(--p-muted);
		animation: pop 0.25s var(--ease);
	}
	.clear:hover {
		color: var(--p-ink);
		background: var(--p-wash);
	}
	@keyframes pop {
		from {
			transform: scale(0.5);
			opacity: 0;
		}
	}
	.seg-wrap {
		max-width: 100%;
		overflow-x: auto;
	}
	.seg {
		position: relative;
		display: grid;
		grid-template-columns: repeat(var(--n), 1fr);
		height: 42px;
		padding: 3px;
		border-radius: 12px;
		border: 1px solid var(--p-line);
		background: var(--p-surface);
		width: max-content;
	}
	.seg .thumb {
		position: absolute;
		top: 3px;
		bottom: 3px;
		left: 3px;
		width: calc((100% - 6px) / var(--n));
		border-radius: 9px;
		background: var(--p-ink);
		transform: translateX(calc(var(--at) * 100%));
		transition: transform 0.4s cubic-bezier(0.34, 1.3, 0.64, 1);
	}
	.seg button {
		position: relative;
		padding: 0 12px;
		font-size: 13px;
		white-space: nowrap;
		color: var(--p-muted);
		border-radius: 9px;
		transition: color 0.3s;
	}
	.seg button:hover {
		color: var(--p-ink);
	}
	.seg button.on {
		color: var(--p-bg);
	}
	.sel {
		height: 42px;
		padding: 0 10px;
		border-radius: 12px;
		font-size: 13px;
		border: 1px solid var(--p-line);
		background: var(--p-surface);
		color: var(--p-ink);
		transition: border-color 0.2s;
	}
	.sel:hover {
		border-color: var(--p-line-strong);
	}
	.switch {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		height: 42px;
		padding: 0 12px 0 8px;
		border-radius: 12px;
		border: 1px solid var(--p-line);
		background: var(--p-surface);
		font-size: 12px;
		color: var(--p-muted);
		transition:
			border-color 0.2s,
			color 0.2s;
	}
	.switch:hover {
		border-color: var(--p-line-strong);
		color: var(--p-ink);
	}
	.knob {
		position: relative;
		width: 28px;
		height: 16px;
		border-radius: 99px;
		background: var(--p-wash);
		transition: background 0.25s;
	}
	.knob::after {
		content: '';
		position: absolute;
		top: 2px;
		left: 2px;
		width: 12px;
		height: 12px;
		border-radius: 50%;
		background: var(--p-muted);
		transition:
			transform 0.3s cubic-bezier(0.34, 1.4, 0.64, 1),
			background 0.25s;
	}
	.switch.on {
		color: var(--p-ink);
	}
	.switch.on .knob {
		background: var(--p-hot);
	}
	.switch.on .knob::after {
		transform: translateX(12px);
		background: #fff;
	}
	.pill {
		display: inline-flex;
		align-items: center;
		gap: 7px;
		flex-shrink: 0;
		padding: 6px 12px;
		border-radius: 999px;
		font-size: 13px;
		white-space: nowrap;
		color: var(--p-muted);
		border: 1px solid transparent;
		transition:
			color 0.2s,
			background 0.25s,
			border-color 0.2s,
			transform 0.15s;
	}
	.pill:hover {
		color: var(--p-ink);
		border-color: var(--p-line);
	}
	.pill:active {
		transform: scale(0.95);
	}
	.pill.on {
		color: var(--p-bg);
		background: var(--p-ink);
	}
	.pill .n {
		font-size: 10.5px;
		opacity: 0.55;
	}
	.status {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 10px;
		margin: 18px 0 20px;
		font-size: 12px;
		color: var(--p-muted);
	}
	.count strong {
		display: inline-block;
		color: var(--p-ink);
		font-weight: 600;
	}
	.tick {
		animation: tickin 0.35s var(--ease);
	}
	@keyframes tickin {
		from {
			transform: translateY(-6px);
			opacity: 0;
		}
	}
	.reset {
		color: var(--p-ink);
		text-decoration: underline;
		text-underline-offset: 3px;
		text-decoration-color: var(--p-line-strong);
	}
	.reset:hover {
		text-decoration-color: var(--p-hot);
	}
	.empty {
		padding: 80px 20px;
		border: 1px dashed var(--p-line-strong);
		border-radius: 24px;
		text-align: center;
	}
	.empty .big {
		font-family: 'Instrument Serif', Georgia, serif;
		font-size: clamp(30px, 4vw, 44px);
		line-height: 1;
	}

	/* ---------- CTA ---------- */
	.cta {
		position: relative;
		margin-top: 120px;
		padding: clamp(28px, 6vw, 72px);
		border-radius: 32px;
		background: var(--p-ink);
		color: var(--p-bg);
		overflow: hidden;
	}
	.cta::before {
		content: '';
		position: absolute;
		right: -10%;
		top: -40%;
		width: 60%;
		aspect-ratio: 1;
		border-radius: 50%;
		background: radial-gradient(circle, color-mix(in oklab, var(--p-hot) 55%, transparent), transparent 65%);
		opacity: 0.55;
		pointer-events: none;
	}
	.cta-title {
		position: relative;
		max-width: 46rem;
		margin-top: 16px;
		font-family: 'Instrument Serif', Georgia, serif;
		font-size: clamp(36px, 6vw, 76px);
		line-height: 0.98;
		letter-spacing: -0.015em;
	}
	.btn.invert {
		background: var(--p-bg);
		color: var(--p-ink);
	}
	.btn.invert:hover {
		background: var(--p-hot);
		color: #fff;
	}
	.btn :global(.slide) {
		transition: transform 0.25s var(--ease);
	}
	.btn:hover :global(.slide) {
		transform: translateX(3px);
	}
	.latest {
		font-family: 'JetBrains Mono', ui-monospace, monospace;
		font-size: 12px;
		opacity: 0.65;
		transition: opacity 0.2s;
	}
	.latest:hover {
		opacity: 1;
	}

	@media (prefers-reduced-motion: reduce) {
		.enter,
		.title .line > span,
		.bar .fill {
			animation: none;
		}
		.track {
			animation: none;
		}
		.ticker {
			overflow-x: auto;
		}
		.pulse::after {
			animation: none;
		}
	}
</style>
