<script lang="ts">
	// One article set like a newspaper story: section kicker, headline, picture, deck,
	// his note (with a drop cap), byline and a slug line of date, reading time and reactions.
	import RichText from '../rich_text.svelte';
	import Cover from './cover.svelte';
	import { fmtDate, postUrl, CHANNEL } from '$lib/channel';
	import { byline, note, readMins, siteName, topicOf, type Blog } from './blogs';

	let { b, query = '', pic = true }: { b: Blog; query?: string; pic?: boolean } = $props();

	const main = $derived(b.links[0]);
	const href = $derived(main?.u ?? postUrl(b.id));
	const mins = $derived(readMins(b));
	const mine = $derived(note(b));
	const long = $derived(mine.reduce((a, s) => a + s[1].length, 0) > 260);
	// a drop cap only reads well on a letter, not on a quote mark or an emoji
	const dropcap = $derived(/^[A-Za-z]/.test(mine[0]?.[1]?.trimStart() ?? ''));
	let open = $state(false);
	const by = $derived(byline(b));
	const site = $derived(siteName(b));
	const extra = $derived(b.links.slice(1));

	const parts = $derived.by(() => {
		const q = query.trim();
		if (q.length < 2) return [{ t: b.title, m: false }];
		const out: { t: string; m: boolean }[] = [];
		const lower = b.title.toLowerCase();
		const needle = q.toLowerCase();
		let i = 0;
		for (let j = lower.indexOf(needle); j >= 0; j = lower.indexOf(needle, i)) {
			if (j > i) out.push({ t: b.title.slice(i, j), m: false });
			out.push({ t: b.title.slice(j, j + q.length), m: true });
			i = j + q.length;
		}
		if (i < b.title.length) out.push({ t: b.title.slice(i), m: false });
		return out;
	});
</script>

<article class="story">
	<p class="sec">
		{topicOf(b.topic).label}{#if b.community}<span class="comm">Community</span>{/if}
	</p>
	<h3 class="hed">
		<a {href} target="_blank" rel="noopener noreferrer"
			><span class="ul">{#each parts as p, i (i)}{#if p.m}<mark>{p.t}</mark>{:else}{p.t}{/if}{/each}</span></a
		>
	</h3>

	{#if pic && main?.img}
		<figure>
			<a class="pic" {href} target="_blank" rel="noopener noreferrer" tabindex="-1" aria-hidden="true">
				<Cover {b} class="h-full w-full" />
			</a>
			<figcaption>{site}</figcaption>
		</figure>
	{/if}

	{#if main?.d}<p class="dek">{main.d}</p>{/if}

	{#if mine.length}
		<div class="copy" class:clamp={long && !open} class:dropcap>
			<RichText segments={mine} />
		</div>
		{#if long}
			<button class="cont" onclick={() => (open = !open)}>{open ? 'Fold away' : 'Continued…'}</button>
		{/if}
	{/if}

	{#if extra.length}
		<p class="also">
			<span>See also:</span>
			{#each extra as l, i (l.u)}<a href={l.u} target="_blank" rel="noopener noreferrer">{l.t ?? l.h}</a
				>{i < extra.length - 1 ? '; ' : ''}{/each}
		</p>
	{/if}

	<p class="by">By <strong>{by}</strong>{#if by !== site}<span> · {site}</span>{/if}</p>
	<p class="slug">
		<time datetime={b.date}>{fmtDate(b.date)}</time>
		{#if mins}<span>{mins} min read</span>{/if}
		{#if b.r}<span>♥ {b.r}</span>{/if}
		<a href={postUrl(b.id)} target="_blank" rel="noopener noreferrer">t.me/{CHANNEL}/{b.id}</a>
	</p>
</article>

<style>
	.story {
		padding: 22px 0 24px;
		border-bottom: 1px solid var(--b-line);
	}
	.sec {
		display: flex;
		align-items: center;
		gap: 8px;
		font-family: 'Libre Franklin', sans-serif;
		font-size: 10.5px;
		font-weight: 700;
		letter-spacing: 0.16em;
		text-transform: uppercase;
		color: var(--b-red);
	}
	.comm {
		padding: 1px 6px;
		border: 1px solid currentColor;
		font-size: 9px;
		letter-spacing: 0.14em;
	}
	.hed {
		margin-top: 8px;
		font-family: 'Playfair Display', Georgia, serif;
		font-size: 24px;
		font-weight: 700;
		line-height: 1.12;
		letter-spacing: -0.005em;
		text-wrap: balance;
	}
	.ul {
		background: linear-gradient(currentColor, currentColor) 0 100% / 0 1.5px no-repeat;
		transition: background-size 0.5s var(--b-ease);
	}
	.hed a:hover .ul,
	.hed a:focus-visible .ul {
		background-size: 100% 1.5px;
	}
	mark {
		background: var(--b-ink);
		color: var(--b-bg);
		padding: 0 2px;
	}
	figure {
		margin-top: 14px;
	}
	.pic {
		display: block;
		aspect-ratio: 3 / 2;
		overflow: hidden;
	}
	.pic :global(.cover) {
		height: 100%;
	}
	.pic :global(img) {
		transition:
			transform 0.7s var(--b-ease),
			filter 0.5s;
	}
	.story:hover .pic :global(img) {
		transform: scale(1.04);
	}
	figcaption {
		margin-top: 5px;
		font-family: 'Libre Franklin', sans-serif;
		font-size: 10.5px;
		color: var(--b-faint);
		text-align: right;
	}
	.dek {
		margin-top: 12px;
		font-family: 'Source Serif 4', Georgia, serif;
		font-size: 15.5px;
		font-style: italic;
		line-height: 1.45;
		color: var(--b-muted);
	}
	.copy {
		margin-top: 12px;
		font-family: 'Source Serif 4', Georgia, serif;
		font-size: 15px;
		line-height: 1.6;
		text-wrap: pretty;
	}
	/* a drop cap opens his note, like the first paragraph of a story */
	.copy.dropcap :global(p::first-letter) {
		float: left;
		margin: 6px 7px 0 0;
		font-family: 'Playfair Display', Georgia, serif;
		font-size: 50px;
		font-weight: 700;
		line-height: 0.78;
		color: var(--b-ink);
	}
	.copy.clamp {
		display: -webkit-box;
		-webkit-line-clamp: 6;
		line-clamp: 6;
		-webkit-box-orient: vertical;
		overflow: hidden;
	}
	.cont {
		margin-top: 4px;
		font-family: 'Source Serif 4', Georgia, serif;
		font-size: 14px;
		font-style: italic;
		color: var(--b-red);
	}
	.cont:hover {
		text-decoration: underline;
		text-underline-offset: 3px;
	}
	.also {
		margin-top: 12px;
		font-family: 'Source Serif 4', Georgia, serif;
		font-size: 14px;
		line-height: 1.5;
	}
	.also span {
		font-family: 'Libre Franklin', sans-serif;
		font-size: 10px;
		font-weight: 700;
		letter-spacing: 0.12em;
		text-transform: uppercase;
		margin-right: 4px;
	}
	.also a {
		text-decoration: underline;
		text-decoration-color: var(--b-line-strong);
		text-underline-offset: 3px;
	}
	.also a:hover {
		text-decoration-color: var(--b-ink);
	}
	.by {
		margin-top: 14px;
		font-family: 'Libre Franklin', sans-serif;
		font-size: 11.5px;
		color: var(--b-muted);
	}
	.by strong {
		color: var(--b-ink);
		font-weight: 600;
		letter-spacing: 0.02em;
	}
	.slug {
		display: flex;
		flex-wrap: wrap;
		gap: 4px 12px;
		margin-top: 6px;
		padding-top: 6px;
		border-top: 1px dotted var(--b-line-strong);
		font-family: 'Libre Franklin', sans-serif;
		font-size: 10.5px;
		letter-spacing: 0.04em;
		color: var(--b-faint);
	}
	.slug a {
		margin-left: auto;
		transition: color 0.2s;
	}
	.slug a:hover {
		color: var(--b-red);
	}
</style>
