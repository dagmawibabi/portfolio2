<script lang="ts">
	// One book, on its own page: the cover, Open Library facts, everything said about it on the channel, and where to go next.
	import { goto } from '$app/navigation';
	import {
		ArrowLeft,
		ArrowRight,
		ArrowUpRight,
		Heart,
		Headphones,
		BookOpen,
		FileText,
		Library,
		Send,
		Shuffle,
		Sun,
		Moon,
		MessageCircle
	} from 'lucide-svelte';
	import { toggleMode } from 'mode-watcher';
	import Cover, { clothOf } from '../../../components/channel_components/books/cover.svelte';
	import RichText from '../../../components/channel_components/rich_text.svelte';
	import { STATUS_LABEL, bookHref } from '../../../components/channel_components/books/labels';
	import { reveal } from '../../../components/channel_components/motion';
	import { fmtDate, postUrl, relative, compact } from '$lib/channel';
	import type { Book, BookPost } from '../+page.server';

	let { data } = $props();

	const book = $derived(data.book as Book);
	const posts = $derived([...book.posts].reverse());
	const cloth = $derived(clothOf(book.key));

	const text = (p: BookPost) => p.s.map((s) => s[1]).join('');
	/** The post that says the most, for the pull quote. */
	const best = $derived([...book.posts].sort((a, b) => text(b).length - text(a).length)[0]);
	const quote = $derived.by(() => {
		const t = text(best).trim().replace(/\s+/g, ' ');
		if (t.length < 40) return null;
		if (t.length <= 260) return t;
		const cut = t.slice(0, 260);
		return cut.slice(0, Math.max(cut.lastIndexOf('. ') + 1, cut.lastIndexOf(' '))) + '…';
	});
	const description = $derived(
		(text(best).trim().replace(/\s+/g, ' ').slice(0, 155) ||
			`${book.title}${book.author ? ` by ${book.author}` : ''}, on Dagmawi Babi's reading shelf.`)
	);

	const span = $derived.by(() => {
		if (book.posts.length < 2) return null;
		const days = Math.round((+new Date(book.posts.at(-1)!.date) - +new Date(book.posts[0].date)) / 864e5);
		return days < 1 ? null : days < 60 ? `${days} days` : days < 730 ? `${Math.round(days / 30)} months` : `${Math.round(days / 365)} years`;
	});
	const hours = $derived(book.meta?.pages ? Math.max(1, Math.round((book.meta.pages * 1.6) / 60)) : null);
	const reactions = $derived(book.posts.reduce((a, p) => a + p.r, 0));

	const facts = $derived(
		[
			book.meta?.year ? { k: 'First published', v: book.meta.year < 0 ? `${-book.meta.year} BC` : String(book.meta.year) } : null,
			book.meta?.pages ? { k: 'Pages', v: book.meta.pages.toLocaleString(), s: hours ? `about ${hours} h to read` : '' } : null,
			book.meta?.editions ? { k: 'Editions', v: compact.format(book.meta.editions) } : null,
			{ k: 'On the channel', v: `${book.posts.length} post${book.posts.length === 1 ? '' : 's'}`, s: span ? `over ${span}` : '' },
			{ k: 'First mentioned', v: fmtDate(book.posts[0].date), s: relative(book.posts[0].date) }
		].filter(Boolean) as { k: string; v: string; s?: string }[]
	);
	const fileLabel = (f: string) => (f === 'epub' ? 'EPUB' : f.toUpperCase());
	const shelfLabel = $derived(book.kind === 'comic' ? 'Comics' : book.shelf);
	const shelfHref = $derived(`/books?shelf=${encodeURIComponent(book.shelf)}#library`);

	function another() {
		const pool = data.keys.filter((k: string) => k !== book.key);
		goto(bookHref(pool[Math.floor(Math.random() * pool.length)]));
	}

	function onKey(e: KeyboardEvent) {
		const t = e.target as HTMLElement;
		if (e.metaKey || e.ctrlKey || e.altKey || /input|textarea|select/i.test(t.tagName) || t.isContentEditable) return;
		if (e.key === 'ArrowLeft') goto(bookHref(data.prev.key));
		else if (e.key === 'ArrowRight') goto(bookHref(data.next.key));
		else if (e.key === 'Escape') goto('/books#library');
	}
</script>

<svelte:window onkeydown={onKey} />

<svelte:head>
	<title>{book.title}{book.author ? ` by ${book.author}` : ''} — Books — Dagmawi Babi</title>
	<meta name="description" content={description} />
	<meta property="og:title" content="{book.title}{book.author ? ` by ${book.author}` : ''}" />
	<meta property="og:description" content={description} />
	{#if book.meta?.cover}<meta property="og:image" content={book.meta.cover} />{/if}
</svelte:head>

<div class="page" style="--cloth:{cloth}">
	<nav class="wrap nav">
		<a href="/books" class="back"><ArrowLeft size={16} /> <span>The library</span></a>
		<p class="pos">Book {data.position} of {data.total}</p>
		<div class="nav-end">
			<a class="pill" href="https://t.me/Dagmawi_Babi" target="_blank" rel="noopener noreferrer"><Send size={13} /> <span>Channel</span></a>
			<button class="theme" onclick={toggleMode} aria-label="Toggle dark mode">
				<span class="sun"><Sun size={15} /></span>
				<span class="moon"><Moon size={15} /></span>
			</button>
		</div>
	</nav>

	<!-- hero -->
	<header class="wrap hero">
		<div class="cover-stage">
			{#key book.key}
				<div class="book3d">
					<Cover {book} eager />
					<span class="pages" aria-hidden="true"></span>
				</div>
			{/key}
		</div>

		<div class="hero-copy">
			<p class="eyebrow">
				<a href={shelfHref}>{shelfLabel}</a>
				<span class="dot"></span>
				<span class="status {book.status}">{STATUS_LABEL[book.status]}{book.status === 'reading' ? ' now' : ''}</span>
			</p>
			<h1>{book.title}</h1>
			{#if book.author}
				<p class="by">by <a href="/books?q={encodeURIComponent(book.author)}#library">{book.author}</a></p>
			{/if}

			<div class="badges">
				{#if book.fav}<span class="badge fav"><Heart size={12} /> A favourite</span>{/if}
				{#if book.own}<span class="badge own">Written by me</span>{/if}
				{#if book.formats.includes('print')}<span class="badge"><BookOpen size={12} /> Own a copy</span>{/if}
				{#if book.formats.includes('ebook')}<span class="badge"><FileText size={12} /> Ebook shared</span>{/if}
				{#if book.formats.includes('audio')}<span class="badge"><Headphones size={12} /> Audiobook</span>{/if}
			</div>

			{#if quote}
				<blockquote class="pull">
					<p>{quote}</p>
					<footer><a href="#said">{fmtDate(best.date)} · read the post</a></footer>
				</blockquote>
			{/if}

			<div class="cta">
				<a class="btn" href="#said"><MessageCircle size={15} /> What I wrote</a>
				{#if book.meta?.url}
					<a class="btn ghost" href={book.meta.url} target="_blank" rel="noopener noreferrer"
						><Library size={15} /> Open Library <ArrowUpRight size={13} /></a
					>
				{/if}
				<button class="btn ghost" onclick={another}><Shuffle size={15} /> Another book</button>
			</div>
		</div>
	</header>

	<!-- facts -->
	<section class="wrap" aria-label="About the book">
		<dl class="facts">
			{#each facts as f (f.k)}
				<div>
					<dt>{f.k}</dt>
					<dd>{f.v}</dd>
					{#if f.s}<dd class="s">{f.s}</dd>{/if}
				</div>
			{/each}
		</dl>
		{#if book.meta?.subjects.length}
			<ul class="subjects" aria-label="Subjects">
				{#each book.meta.subjects as s (s)}
					<li><a href="/books?q={encodeURIComponent(s)}#library">{s}</a></li>
				{/each}
			</ul>
		{/if}
	</section>

	<!-- posts -->
	<section id="said" class="wrap said">
		<div class="head">
			<p class="kicker">From the channel</p>
			<h2>What I wrote about it</h2>
			<p class="sub">
				{book.posts.length === 1 ? 'One post' : `${book.posts.length} posts, newest first`}{reactions
					? ` · ${reactions.toLocaleString()} reactions`
					: ''}
			</p>
		</div>

		<ol class="timeline">
			{#each posts as p, i (p.id)}
				<li use:reveal={Math.min(i, 4) * 60}>
					<div class="when">
						<time datetime={p.date}>{fmtDate(p.date)}</time>
						<span>{relative(p.date)}</span>
					</div>
					<article class="entry">
						{#if p.s.length}
							<div class="body"><RichText segments={p.s} /></div>
						{:else}
							<p class="body quiet">{p.f ? 'Shared the file without a note.' : p.m === 'photo' ? 'Posted a photo.' : 'Mentioned it in passing.'}</p>
						{/if}
						{#if p.f}
							<p class="file"><FileText size={13} /> Shared the {fileLabel(p.f)}</p>
						{/if}
						<p class="foot">
							<a href={postUrl(p.id)} target="_blank" rel="noopener noreferrer">t.me/Dagmawi_Babi/{p.id} <ArrowUpRight size={12} /></a>
							{#if p.r}<span class="r"><Heart size={11} /> {p.r}</span>{/if}
						</p>
					</article>
				</li>
			{/each}
		</ol>
	</section>

	<!-- more -->
	{#if data.byAuthor.length}
		<section class="wrap more">
			<div class="head">
				<p class="kicker">Same author</p>
				<h2>More by {book.author}</h2>
			</div>
			<div class="row no-scrollbar">
				{#each data.byAuthor as b (b.key)}
					<a class="mini" href={bookHref(b.key)}>
						<Cover book={b} />
						<span class="t">{b.title}</span>
						<span class="a">{STATUS_LABEL[b.status]}</span>
					</a>
				{/each}
			</div>
		</section>
	{/if}

	{#if data.sameShelf.length}
		<section class="wrap more">
			<div class="head">
				<p class="kicker">Neighbours</p>
				<h2>Also on the {book.kind === 'comic' ? 'comics' : book.shelf.toLowerCase()} shelf</h2>
			</div>
			<div class="row no-scrollbar">
				{#each data.sameShelf as b (b.key)}
					<a class="mini" href={bookHref(b.key)}>
						<Cover book={b} />
						<span class="t">{b.title}</span>
						<span class="a">{b.author ?? '—'}</span>
					</a>
				{/each}
			</div>
			<a class="see-all" href={shelfHref}>See the whole shelf <ArrowRight size={14} /></a>
		</section>
	{/if}

	<!-- prev / next -->
	<nav class="wrap pager" aria-label="More books">
		<a class="pg prev" href={bookHref(data.prev.key)}>
			<span class="pg-cv"><Cover book={data.prev} /></span>
			<span class="pg-txt">
				<span class="pg-k"><ArrowLeft size={13} /> Previous</span>
				<span class="pg-t">{data.prev.title}</span>
				<span class="pg-a">{data.prev.author ?? ''}</span>
			</span>
		</a>
		<a class="pg next" href={bookHref(data.next.key)}>
			<span class="pg-txt">
				<span class="pg-k">Next <ArrowRight size={13} /></span>
				<span class="pg-t">{data.next.title}</span>
				<span class="pg-a">{data.next.author ?? ''}</span>
			</span>
			<span class="pg-cv"><Cover book={data.next} /></span>
		</a>
	</nav>

	<footer class="wrap colophon">
		<span class="fleuron" aria-hidden="true">❦</span>
		<p>
			Use <kbd>←</kbd> <kbd>→</kbd> to leaf through the shelf, <kbd>Esc</kbd> to go back to the library. Facts from
			<a href="https://openlibrary.org" target="_blank" rel="noopener noreferrer">Open Library</a>, words from
			<a href="https://t.me/Dagmawi_Babi" target="_blank" rel="noopener noreferrer">@Dagmawi_Babi</a>.
		</p>
	</footer>
</div>

<style>
	.page {
		position: relative;
		isolation: isolate;
	}
	.page::before {
		/* a wash of the book's cloth colour behind the hero */
		content: '';
		position: absolute;
		z-index: -1;
		inset: 0 0 auto;
		height: 900px;
		pointer-events: none;
		background:
			radial-gradient(60% 70% at 18% 20%, color-mix(in oklab, var(--cloth) 22%, transparent), transparent 70%),
			radial-gradient(40% 50% at 90% 0%, var(--glow), transparent 70%);
		mask-image: linear-gradient(#000 55%, transparent);
	}
	:global(.dark) .page::before {
		background:
			radial-gradient(60% 70% at 18% 20%, color-mix(in oklab, var(--cloth) 30%, transparent), transparent 70%),
			radial-gradient(40% 50% at 90% 0%, var(--glow), transparent 70%);
	}
	.wrap {
		width: min(1200px, 92vw);
		margin-inline: auto;
	}
	h1,
	h2 {
		font-family: 'Fraunces', Georgia, serif;
		letter-spacing: -0.02em;
	}
	.kicker {
		display: flex;
		align-items: center;
		gap: 12px;
		font-family: 'IBM Plex Mono', ui-monospace, monospace;
		font-size: 11px;
		letter-spacing: 0.16em;
		text-transform: uppercase;
		color: var(--accent);
	}
	.kicker::before {
		content: '\2767';
		font-size: 15px;
		letter-spacing: 0;
		line-height: 1;
	}
	.kicker::after {
		content: '';
		flex: 1;
		height: 1px;
		background: linear-gradient(90deg, currentColor, transparent);
		opacity: 0.35;
	}

	/* nav */
	.nav {
		display: grid;
		grid-template-columns: 1fr auto 1fr;
		align-items: center;
		gap: 12px;
		padding: 20px 0;
		font-family: 'IBM Plex Mono', ui-monospace, monospace;
		font-size: 13px;
	}
	.back {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		color: var(--mute);
		justify-self: start;
		transition:
			color 0.15s,
			gap 0.2s;
	}
	.back:hover {
		color: var(--ink);
		gap: 10px;
	}
	.pos {
		font-size: 11px;
		letter-spacing: 0.12em;
		text-transform: uppercase;
		color: var(--mute);
	}
	.nav-end {
		justify-self: end;
		display: flex;
		align-items: center;
		gap: 8px;
	}
	.pill {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		padding: 6px 12px;
		border: 1px solid var(--line);
		border-radius: 999px;
		transition:
			background 0.2s,
			color 0.2s;
	}
	.pill:hover {
		background: var(--ink);
		color: var(--paper);
	}
	.theme {
		position: relative;
		display: grid;
		place-items: center;
		width: 32px;
		height: 32px;
		border: 1px solid var(--line);
		border-radius: 999px;
		color: var(--ink);
		overflow: hidden;
		transition:
			border-color 0.2s,
			background 0.2s,
			transform 0.15s;
	}
	.theme:hover {
		border-color: var(--line-strong);
		background: var(--accent-soft);
	}
	.theme:active {
		transform: scale(0.92);
	}
	.theme span {
		grid-area: 1 / 1;
		display: grid;
		transition:
			transform 0.45s cubic-bezier(0.2, 0.8, 0.2, 1),
			opacity 0.3s;
	}
	.theme .moon {
		transform: translateY(120%) rotate(-60deg);
		opacity: 0;
	}
	:global(.dark) .theme .sun {
		transform: translateY(-120%) rotate(60deg);
		opacity: 0;
	}
	:global(.dark) .theme .moon {
		transform: none;
		opacity: 1;
	}
	@media (max-width: 560px) {
		.pos,
		.pill span {
			display: none;
		}
		.nav {
			grid-template-columns: 1fr auto;
		}
	}

	/* hero */
	.hero {
		display: grid;
		gap: clamp(32px, 6vw, 80px);
		padding: clamp(24px, 6vw, 72px) 0 clamp(40px, 6vw, 64px);
		align-items: center;
	}
	@media (min-width: 860px) {
		.hero {
			grid-template-columns: minmax(260px, 0.8fr) 1.2fr;
		}
	}
	.cover-stage {
		display: grid;
		place-items: center;
		perspective: 1400px;
		padding: 10px 0 20px;
	}
	.book3d {
		position: relative;
		width: min(340px, 64vw);
		transform: rotateY(-16deg) rotateX(4deg);
		transform-style: preserve-3d;
		transition: transform 0.8s cubic-bezier(0.2, 0.8, 0.2, 1);
		animation: arrive 1s cubic-bezier(0.2, 0.8, 0.2, 1) both;
	}
	.book3d:hover {
		transform: rotateY(-4deg) rotateX(2deg) translateY(-6px);
	}
	@keyframes arrive {
		from {
			opacity: 0;
			transform: rotateY(-40deg) rotateX(8deg) translateY(30px);
		}
	}
	.book3d :global(.cover) {
		border-radius: 3px 8px 8px 3px;
		box-shadow:
			0 2px 2px rgb(0 0 0 / 0.12),
			0 40px 60px -30px var(--shadow),
			0 70px 90px -50px var(--shadow);
	}
	.pages {
		/* the page block, seen from the fore-edge */
		position: absolute;
		top: 1.5%;
		bottom: 1.5%;
		right: 0;
		width: 26px;
		transform-origin: right center;
		transform: rotateY(90deg) translateX(13px);
		background: repeating-linear-gradient(90deg, #f3ecdd 0 1px, #d9cfbb 1px 2px);
		box-shadow: inset 0 0 6px rgb(0 0 0 / 0.25);
	}
	.hero-copy {
		min-width: 0;
	}
	.eyebrow {
		display: flex;
		align-items: center;
		gap: 10px;
		flex-wrap: wrap;
		font-family: 'IBM Plex Mono', ui-monospace, monospace;
		font-size: 11.5px;
		letter-spacing: 0.14em;
		text-transform: uppercase;
		color: var(--mute);
	}
	.eyebrow a {
		color: var(--accent);
		border-bottom: 1px solid transparent;
		transition: border-color 0.2s;
	}
	.eyebrow a:hover {
		border-color: currentColor;
	}
	.dot {
		width: 3px;
		height: 3px;
		border-radius: 50%;
		background: currentColor;
	}
	.status.reading {
		color: var(--sage);
	}
	.status.reading::before {
		content: '';
		display: inline-block;
		width: 6px;
		height: 6px;
		margin-right: 6px;
		border-radius: 50%;
		background: currentColor;
		vertical-align: 1px;
		animation: pulse 2s infinite;
	}
	.status.gave-up {
		text-decoration: line-through;
	}
	@keyframes pulse {
		50% {
			opacity: 0.25;
		}
	}
	h1 {
		margin-top: 16px;
		font-weight: 400;
		font-size: clamp(42px, 7vw, 92px);
		line-height: 0.98;
		letter-spacing: -0.035em;
		font-variation-settings: 'opsz' 144;
		overflow-wrap: anywhere;
		text-wrap: balance;
	}
	.by {
		margin-top: 14px;
		font-family: 'Fraunces', Georgia, serif;
		font-style: italic;
		font-size: clamp(19px, 2.2vw, 24px);
		color: var(--mute);
	}
	.by a {
		color: var(--ink);
		text-decoration: underline;
		text-decoration-color: var(--line-strong);
		text-underline-offset: 4px;
		transition: text-decoration-color 0.2s;
	}
	.by a:hover {
		text-decoration-color: var(--accent);
	}
	.badges {
		margin-top: 18px;
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
	}
	.badge {
		display: inline-flex;
		align-items: center;
		gap: 5px;
		padding: 4px 10px;
		border-radius: 999px;
		border: 1px solid var(--line);
		background: var(--card);
		font-size: 12.5px;
	}
	.badge.fav {
		color: var(--accent);
		border-color: color-mix(in oklab, var(--accent) 40%, transparent);
	}
	.badge.own {
		background: var(--ink);
		color: var(--paper);
		border-color: transparent;
	}
	.pull {
		position: relative;
		margin-top: 28px;
		padding: 4px 0 4px 22px;
		border-left: 2px solid var(--accent);
		max-width: 60ch;
	}
	.pull p {
		font-family: 'Fraunces', Georgia, serif;
		font-style: italic;
		font-size: clamp(17px, 1.8vw, 21px);
		line-height: 1.5;
		color: var(--ink-2);
	}
	.pull footer {
		margin-top: 10px;
		font-family: 'IBM Plex Mono', ui-monospace, monospace;
		font-size: 11.5px;
		color: var(--mute);
	}
	.pull footer a:hover {
		color: var(--accent);
	}
	.cta {
		margin-top: 30px;
		display: flex;
		flex-wrap: wrap;
		gap: 10px;
	}
	.btn {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		padding: 11px 18px;
		border-radius: 999px;
		background: var(--ink);
		color: var(--paper);
		font-family: 'IBM Plex Mono', ui-monospace, monospace;
		font-size: 13px;
		transition:
			transform 0.2s,
			box-shadow 0.2s,
			background 0.2s,
			border-color 0.2s;
	}
	.btn:hover {
		transform: translateY(-2px);
		box-shadow: 0 12px 22px -12px var(--shadow);
	}
	.btn:active {
		transform: scale(0.96);
	}
	.btn.ghost {
		background: transparent;
		color: var(--ink);
		border: 1px solid var(--line);
	}
	.btn.ghost:hover {
		border-color: var(--ink);
		background: var(--accent-soft);
	}

	/* facts */
	.facts {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
		border-block: 1px solid var(--line);
	}
	.facts div {
		padding: 20px 16px 20px 0;
	}
	.facts div + div {
		padding-left: 18px;
		border-left: 1px solid var(--line);
	}
	.facts dt {
		font-family: 'IBM Plex Mono', ui-monospace, monospace;
		font-size: 10px;
		letter-spacing: 0.12em;
		text-transform: uppercase;
		color: var(--mute);
	}
	.facts dd {
		margin-top: 6px;
		font-family: 'Fraunces', Georgia, serif;
		font-size: clamp(22px, 2.6vw, 30px);
		line-height: 1.1;
	}
	.facts dd.s {
		margin-top: 4px;
		font-family: 'Source Serif 4', Georgia, serif;
		font-style: italic;
		font-size: 13.5px;
		color: var(--mute);
	}
	@media (max-width: 640px) {
		.facts {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
		.facts div,
		.facts div + div {
			padding: 16px 12px 16px 0;
			border-left: 0;
			border-bottom: 1px solid var(--line);
		}
	}
	.subjects {
		margin-top: 18px;
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
	}
	.subjects a {
		display: inline-block;
		font-size: 13px;
		padding: 4px 11px;
		border-radius: 999px;
		border: 1px solid var(--line);
		color: var(--ink-2);
		transition:
			background 0.2s,
			border-color 0.2s,
			color 0.2s;
	}
	.subjects a:hover {
		background: var(--accent-soft);
		border-color: color-mix(in oklab, var(--accent) 40%, transparent);
		color: var(--accent);
	}

	/* posts */
	.head {
		margin-bottom: 30px;
	}
	.head h2 {
		margin-top: 8px;
		font-weight: 400;
		font-size: clamp(32px, 4.6vw, 52px);
		line-height: 1.02;
	}
	.sub {
		margin-top: 10px;
		font-family: 'IBM Plex Mono', ui-monospace, monospace;
		font-size: 12px;
		color: var(--mute);
	}
	.said {
		padding-top: clamp(56px, 8vw, 100px);
		scroll-margin-top: 20px;
	}
	.timeline {
		position: relative;
	}
	.timeline li {
		display: grid;
		gap: 10px 40px;
		padding: 26px 0;
		border-top: 1px solid var(--line);
	}
	@media (min-width: 760px) {
		.timeline li {
			grid-template-columns: 200px minmax(0, 1fr);
		}
	}
	.when {
		display: flex;
		flex-direction: column;
		gap: 2px;
		font-family: 'IBM Plex Mono', ui-monospace, monospace;
		font-size: 12px;
		letter-spacing: 0.06em;
		text-transform: uppercase;
	}
	@media (min-width: 760px) {
		.when {
			position: sticky;
			top: 24px;
			align-self: start;
		}
	}
	@media (max-width: 759px) {
		.when {
			flex-direction: row;
			gap: 10px;
			align-items: baseline;
		}
	}
	.when span {
		color: var(--mute);
		text-transform: none;
		letter-spacing: 0;
	}
	.entry {
		max-width: 68ch;
	}
	.body {
		font-size: clamp(17px, 1.5vw, 19px);
		line-height: 1.7;
		overflow-wrap: anywhere;
	}
	.body.quiet {
		font-style: italic;
		color: var(--mute);
	}
	.file {
		margin-top: 10px;
		display: inline-flex;
		align-items: center;
		gap: 6px;
		padding: 5px 10px;
		border-radius: 6px;
		background: var(--accent-soft);
		font-family: 'IBM Plex Mono', ui-monospace, monospace;
		font-size: 12px;
		color: var(--ink-2);
	}
	.foot {
		margin-top: 14px;
		display: flex;
		gap: 16px;
		align-items: center;
		font-family: 'IBM Plex Mono', ui-monospace, monospace;
		font-size: 12px;
		color: var(--mute);
	}
	.foot a,
	.r {
		display: inline-flex;
		align-items: center;
		gap: 4px;
	}
	.foot a {
		transition: color 0.15s;
	}
	.foot a:hover {
		color: var(--accent);
	}

	/* related rows */
	.more {
		padding-top: clamp(56px, 8vw, 96px);
	}
	.row {
		display: grid;
		grid-auto-flow: column;
		grid-auto-columns: clamp(118px, 14vw, 156px);
		gap: 22px;
		overflow-x: auto;
		padding: 12px 4px 8px;
		scroll-snap-type: x proximity;
	}
	.mini {
		display: flex;
		flex-direction: column;
		min-width: 0;
		scroll-snap-align: start;
	}
	.mini :global(.cover) {
		transition:
			transform 0.35s cubic-bezier(0.2, 0.8, 0.2, 1),
			box-shadow 0.35s;
	}
	.mini:hover :global(.cover),
	.mini:focus-visible :global(.cover) {
		transform: translateY(-6px) rotate(-1deg);
		box-shadow: 0 24px 32px -18px var(--shadow);
	}
	.mini .t {
		margin-top: 12px;
		font-family: 'Fraunces', Georgia, serif;
		font-weight: 600;
		font-size: 15px;
		line-height: 1.15;
		display: -webkit-box;
		-webkit-line-clamp: 2;
		line-clamp: 2;
		-webkit-box-orient: vertical;
		overflow: hidden;
	}
	.mini .a {
		margin-top: 3px;
		font-style: italic;
		font-size: 13px;
		color: var(--mute);
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.see-all {
		margin-top: 18px;
		display: inline-flex;
		align-items: center;
		gap: 6px;
		font-family: 'IBM Plex Mono', ui-monospace, monospace;
		font-size: 12.5px;
		color: var(--accent);
		transition: gap 0.2s;
	}
	.see-all:hover {
		gap: 10px;
	}

	/* pager */
	.pager {
		margin-top: clamp(64px, 9vw, 110px);
		display: grid;
		gap: 14px;
	}
	@media (min-width: 760px) {
		.pager {
			grid-template-columns: 1fr 1fr;
		}
	}
	.pg {
		display: flex;
		align-items: center;
		gap: 18px;
		padding: 18px;
		border: 1px solid var(--line);
		border-radius: 16px;
		background: var(--card);
		min-width: 0;
		transition:
			transform 0.3s cubic-bezier(0.2, 0.8, 0.2, 1),
			border-color 0.3s,
			box-shadow 0.3s;
	}
	.pg:hover {
		transform: translateY(-3px);
		border-color: var(--line-strong);
		box-shadow: 0 22px 40px -26px var(--shadow);
	}
	.pg.next {
		justify-content: flex-end;
		text-align: right;
	}
	.pg-cv {
		width: 62px;
		flex-shrink: 0;
		transition: transform 0.35s cubic-bezier(0.2, 0.8, 0.2, 1);
	}
	.pg.prev:hover .pg-cv {
		transform: rotate(-4deg);
	}
	.pg.next:hover .pg-cv {
		transform: rotate(4deg);
	}
	.pg-txt {
		display: flex;
		flex-direction: column;
		min-width: 0;
	}
	.pg-k {
		display: inline-flex;
		align-items: center;
		gap: 5px;
		font-family: 'IBM Plex Mono', ui-monospace, monospace;
		font-size: 11px;
		letter-spacing: 0.12em;
		text-transform: uppercase;
		color: var(--accent);
	}
	.pg.next .pg-k {
		justify-content: flex-end;
	}
	.pg-t {
		margin-top: 6px;
		font-family: 'Fraunces', Georgia, serif;
		font-size: 21px;
		line-height: 1.15;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.pg-a {
		margin-top: 2px;
		font-style: italic;
		font-size: 14px;
		color: var(--mute);
	}

	.colophon {
		margin-top: clamp(56px, 8vw, 90px);
		padding: 30px 0 60px;
		border-top: 1px solid var(--line);
		display: flex;
		gap: 16px;
		align-items: flex-start;
		color: var(--mute);
		font-size: 14px;
		line-height: 1.7;
	}
	.colophon a {
		color: var(--ink);
		text-decoration: underline;
		text-underline-offset: 3px;
		text-decoration-color: var(--line);
	}
	.colophon a:hover {
		text-decoration-color: var(--accent);
	}
	.fleuron {
		font-size: 22px;
		color: var(--accent);
		line-height: 1;
	}
	kbd {
		font-family: 'IBM Plex Mono', ui-monospace, monospace;
		font-size: 11px;
		padding: 1px 6px;
		border: 1px solid var(--line);
		border-bottom-width: 2px;
		border-radius: 5px;
	}
	@media (prefers-reduced-motion: reduce) {
		.book3d {
			animation: none;
		}
	}
</style>
