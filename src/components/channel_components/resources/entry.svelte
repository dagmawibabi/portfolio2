<script lang="ts">
	// One row of the index. Collapsed: number, favicon, title, host, summary, kind, date.
	// Click / Enter expands it in place to the full write-up and every link.
	import { slide } from 'svelte/transition';
	import { ArrowUpRight, Copy, Check, Heart, Repeat2, Plus, Play, ListVideo } from 'lucide-svelte';
	import RichText from '../rich_text.svelte';
	import { fmtDate, relative, postUrl, CHANNEL } from '$lib/channel';
	import { favicon, linkName, shortUrl, summary, prose, KINDS, kindOf, playable, videoThumb } from './resources';
	import type { Resource, Video } from './resources';
	import VideoPlayer from './video_player.svelte';

	let {
		r,
		no,
		open = false,
		query = '',
		videos = {},
		loves = false,
		ontoggle
	}: {
		r: Resource;
		no: number;
		open?: boolean;
		query?: string;
		videos?: Record<string, Video>;
		/** show the reaction count in the date column (when sorted by reactions) */
		loves?: boolean;
		ontoggle: () => void;
	} = $props();

	// links that can play right here, and the rest
	const players = $derived(r.links.filter((l) => playable(videos[l.u])).map((l) => ({ l, v: videos[l.u] })));
	const otherLinks = $derived(r.links.filter((l) => !playable(videos[l.u])));
	const preview = $derived(players[0]);
	// pressing the row's thumbnail opens the entry and starts that video straight away
	let autoplayUrl = $state<string | null>(null);
	function onRowClick(e: MouseEvent) {
		if (preview && (e.target as HTMLElement).closest('.thumb')) {
			autoplayUrl = preview.l.u;
			if (open) return;
		} else autoplayUrl = null;
		ontoggle();
	}

	const main = $derived(r.links[0]);
	const host = $derived((main?.h ?? 't.me').replace(/^(www|m)\./, ''));
	const href = $derived(main?.u ?? postUrl(r.id));
	const kind = $derived(KINDS.find((k) => k.id === kindOf(r))!.label);
	const blurb = $derived(summary(r));
	const writeUp = $derived(r.links.length ? prose(r) : r.body);

	// split the title around search matches so they can be marked
	const parts = $derived.by(() => {
		const q = query.trim();
		if (q.length < 2) return [{ t: r.title, m: false }];
		const out: { t: string; m: boolean }[] = [];
		const lower = r.title.toLowerCase();
		const needle = q.toLowerCase();
		let i = 0;
		for (let j = lower.indexOf(needle); j >= 0; j = lower.indexOf(needle, i)) {
			if (j > i) out.push({ t: r.title.slice(i, j), m: false });
			out.push({ t: r.title.slice(j, j + q.length), m: true });
			i = j + q.length;
		}
		if (i < r.title.length) out.push({ t: r.title.slice(i), m: false });
		return out;
	});

	let copied = $state<string | null>(null);
	let timer: ReturnType<typeof setTimeout> | undefined;
	async function copy(e: Event, url: string) {
		e.stopPropagation();
		try {
			await navigator.clipboard.writeText(url);
		} catch {
			const ta = Object.assign(document.createElement('textarea'), { value: url });
			ta.style.cssText = 'position:fixed;opacity:0';
			document.body.appendChild(ta);
			ta.select();
			document.execCommand('copy');
			ta.remove();
		}
		copied = url;
		clearTimeout(timer);
		timer = setTimeout(() => (copied = null), 1500);
	}
	/** keyboard shortcuts from the page: o opens, c copies */
	export function openMain() {
		window.open(href, '_blank', 'noopener');
	}
	export function copyMain() {
		copy(new Event('copy'), href);
	}
	let favFailed = $state(false);
</script>

<article class="entry" class:open data-id={r.id}>
	<button class="row" onclick={onRowClick} aria-expanded={open} data-row>
		<span class="no">{String(no).padStart(3, '0')}</span>
		<span class="fav" aria-hidden="true">
			{#if favFailed}
				<span class="letter">{host[0]?.toUpperCase()}</span>
			{:else}
				<img
					src={favicon(host === 't.me' ? 'telegram.org' : host, 64)}
					alt=""
					width="16"
					height="16"
					loading="lazy"
					onerror={() => (favFailed = true)}
				/>
			{/if}
		</span>
		<span class="main" class:has-thumb={!!preview}>
			{#if preview}
				{@const src = videoThumb(preview.v, 'sm')}
				<span class="thumb" class:round={preview.v.type === 'channel'} title="Play">
					{#if src}<img {src} alt="" loading="lazy" referrerpolicy="no-referrer" />{/if}
					<span class="tplay" aria-hidden="true"><Play size={11} fill="currentColor" /></span>
					{#if preview.v.type === 'playlist'}<span class="tbadge" aria-hidden="true"><ListVideo size={10} /></span>{/if}
				</span>
			{/if}
			<span class="title"
				>{#each parts as p, i (i)}{#if p.m}<mark>{p.t}</mark>{:else}{p.t}{/if}{/each}</span
			>
			<span class="host">{host}</span>
			{#if blurb}<span class="blurb">{blurb}</span>{/if}
		</span>
		<span class="kind">{kind}</span>
		{#if loves}
			<span class="date loves" title="{r.r} reactions"><Heart size={11} />{r.r}</span>
		{:else}
			<time class="date" datetime={r.date}>{fmtDate(r.date)}</time>
		{/if}
		<span class="plus" aria-hidden="true"><Plus size={15} /></span>
	</button>

	{#if open}
		<div class="detail" transition:slide={{ duration: 280 }}>
			<div class="detail-in">
				{#if writeUp.length}
					<div class="write">
						<RichText segments={writeUp} class="text-[14px] leading-[1.7]" />
					</div>
				{/if}

				{#if players.length}
					<div class="players" class:many={players.length > 1}>
						{#each players as p (p.l.u)}
							<VideoPlayer video={p.v} url={p.l.u} autoplay={autoplayUrl === p.l.u} />
						{/each}
					</div>
				{/if}

				{#if otherLinks.length}
					<ul class="links">
						{#each otherLinks as l (l.u)}
							<li>
								<a class="link" href={l.u} target="_blank" rel="noopener noreferrer">
									<img src={favicon(l.h, 32)} alt="" width="14" height="14" loading="lazy" />
									<span class="ln">
										<span class="ln-name">{linkName(l)}</span>
										<span class="ln-url">{shortUrl(l.u)}</span>
										{#if l.d}<span class="ln-desc">{l.d}</span>{/if}
									</span>
									<ArrowUpRight size={15} class="go" />
								</a>
								<button
									class="copy"
									class:done={copied === l.u}
									onclick={(e) => copy(e, l.u)}
									aria-label={copied === l.u ? 'Copied' : 'Copy link'}
									title="Copy link"
								>
									<span class="ci a"><Copy size={14} /></span>
									<span class="ci b"><Check size={14} strokeWidth={2.6} /></span>
								</button>
							</li>
						{/each}
					</ul>
				{/if}

				<footer class="meta">
					<span>Shared {fmtDate(r.date)} · {relative(r.date)}</span>
					{#if r.r}<span class="flex items-center gap-1"><Heart size={12} /> {r.r}</span>{/if}
					{#if r.re?.length}<span class="flex items-center gap-1"><Repeat2 size={13} /> re-shared {r.re.length}×</span>{/if}
					{#each r.topics as t (t)}<span class="topic">{t}</span>{/each}
					<a href={postUrl(r.id)} target="_blank" rel="noopener noreferrer" class="tg"
						>t.me/{CHANNEL}/{r.id} <ArrowUpRight size={12} /></a
					>
				</footer>
			</div>
		</div>
	{/if}
</article>

<style>
	.entry {
		border-bottom: 1px solid var(--x-line);
	}
	.row {
		position: relative;
		display: grid;
		grid-template-columns: 34px 22px minmax(0, 1fr) 96px 92px 20px;
		align-items: center;
		gap: 14px;
		width: 100%;
		padding: 14px 10px 14px 6px;
		text-align: left;
		isolation: isolate;
	}
	/* hover wash sweeps in from the left */
	.row::before {
		content: '';
		position: absolute;
		inset: 0;
		z-index: -1;
		background: var(--x-wash);
		transform: scaleX(0);
		transform-origin: left;
		transition: transform 0.45s var(--x-ease);
	}
	.row:hover::before,
	.row:focus-visible::before,
	.open .row::before {
		transform: scaleX(1);
	}
	.row:focus-visible {
		outline: none;
		box-shadow: inset 2px 0 0 var(--x-ink);
	}
	.no {
		font-family: 'Geist Mono', ui-monospace, monospace;
		font-size: 11px;
		color: var(--x-faint);
		font-variant-numeric: tabular-nums;
		transition: color 0.2s;
	}
	.row:hover .no,
	.open .no {
		color: var(--x-ink);
	}
	.fav {
		display: grid;
		place-items: center;
		width: 22px;
		height: 22px;
		border-radius: 6px;
		background: var(--x-tile);
		box-shadow: inset 0 0 0 1px var(--x-line);
	}
	.fav img {
		width: 14px;
		height: 14px;
		transition: transform 0.35s cubic-bezier(0.34, 1.56, 0.64, 1);
	}
	.row:hover .fav img,
	.open .fav img {
		transform: scale(1.15);
	}
	.letter {
		font-family: 'Geist Mono', ui-monospace, monospace;
		font-size: 10px;
		font-weight: 600;
		color: var(--x-muted);
	}
	.main {
		display: grid;
		grid-template-columns: auto 1fr;
		align-items: baseline;
		column-gap: 10px;
		min-width: 0;
	}
	/* video entries get a small poster in front of the text */
	.main.has-thumb {
		grid-template-columns: 68px auto 1fr;
	}
	.has-thumb .blurb {
		grid-column: 2 / -1;
	}
	.thumb {
		position: relative;
		grid-row: 1 / span 2;
		align-self: center;
		width: 68px;
		aspect-ratio: 16 / 9;
		margin-right: 4px;
		overflow: hidden;
		border-radius: 6px;
		background: var(--x-tile);
		box-shadow: inset 0 0 0 1px var(--x-line);
		cursor: pointer;
	}
	.thumb img {
		width: 100%;
		height: 100%;
		object-fit: cover;
		transition: transform 0.5s var(--x-ease);
	}
	.thumb.round img {
		width: auto;
		height: 100%;
		aspect-ratio: 1;
		margin: 0 auto;
		display: block;
		border-radius: 50%;
		transform: scale(0.82);
	}
	.row:hover .thumb img,
	.open .thumb img {
		transform: scale(1.08);
	}
	.row:hover .thumb.round img,
	.open .thumb.round img {
		transform: scale(0.88);
	}
	.tplay {
		position: absolute;
		left: 50%;
		top: 50%;
		display: grid;
		place-items: center;
		width: 20px;
		height: 20px;
		border-radius: 50%;
		background: rgb(255 255 255 / 0.92);
		color: #0a0a0a;
		transform: translate(-50%, -50%) scale(0.85);
		opacity: 0;
		transition:
			opacity 0.25s,
			transform 0.3s cubic-bezier(0.34, 1.56, 0.64, 1);
	}
	.tplay :global(svg) {
		margin-left: 1px;
	}
	.row:hover .tplay {
		opacity: 1;
		transform: translate(-50%, -50%) scale(1);
	}
	.thumb:hover .tplay {
		transform: translate(-50%, -50%) scale(1.18);
	}
	.tbadge {
		position: absolute;
		right: 3px;
		bottom: 3px;
		display: grid;
		place-items: center;
		width: 15px;
		height: 15px;
		border-radius: 4px;
		background: rgb(0 0 0 / 0.65);
		color: #fff;
	}
	.players {
		display: grid;
		gap: 16px;
		max-width: 720px;
	}
	@media (min-width: 900px) {
		.players.many {
			grid-template-columns: 1fr 1fr;
			max-width: 900px;
		}
	}
	.title {
		font-size: 15px;
		font-weight: 500;
		letter-spacing: -0.01em;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
		max-width: 100%;
	}
	mark {
		background: var(--x-ink);
		color: var(--x-bg);
		border-radius: 2px;
		padding: 0 1px;
	}
	.host {
		font-family: 'Geist Mono', ui-monospace, monospace;
		font-size: 11px;
		color: var(--x-faint);
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.blurb {
		grid-column: 1 / -1;
		margin-top: 3px;
		font-size: 13px;
		color: var(--x-muted);
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.kind {
		justify-self: start;
		padding: 2px 8px;
		border-radius: 999px;
		border: 1px solid var(--x-line);
		font-size: 11px;
		color: var(--x-muted);
		white-space: nowrap;
	}
	.date {
		justify-self: end;
		font-family: 'Geist Mono', ui-monospace, monospace;
		font-size: 11px;
		color: var(--x-faint);
		white-space: nowrap;
	}
	.loves {
		display: inline-flex;
		align-items: center;
		gap: 5px;
		color: var(--x-ink);
		font-variant-numeric: tabular-nums;
		animation: pop-in 0.35s cubic-bezier(0.34, 1.56, 0.64, 1);
	}
	@keyframes pop-in {
		from {
			opacity: 0;
			transform: translateY(4px);
		}
	}
	.plus {
		display: grid;
		place-items: center;
		color: var(--x-faint);
		transition:
			transform 0.35s var(--x-ease),
			color 0.2s;
	}
	.row:hover .plus {
		color: var(--x-ink);
	}
	.open .plus {
		transform: rotate(45deg);
		color: var(--x-ink);
	}

	@media (max-width: 760px) {
		.row {
			grid-template-columns: 22px minmax(0, 1fr) 18px;
			gap: 12px;
			padding: 14px 4px;
		}
		.no,
		.kind {
			display: none;
		}
		.date {
			grid-column: 2;
			grid-row: 2;
			justify-self: start;
			margin-top: -6px;
		}
		.plus {
			grid-column: 3;
			grid-row: 1;
		}
		.blurb {
			white-space: normal;
			display: -webkit-box;
			-webkit-line-clamp: 2;
			line-clamp: 2;
			-webkit-box-orient: vertical;
		}
	}

	/* ---------- expanded ---------- */
	.detail {
		overflow: hidden;
	}
	.detail-in {
		display: grid;
		gap: 18px;
		padding: 6px 10px 22px 76px;
	}
	@media (max-width: 760px) {
		.detail-in {
			padding: 4px 4px 20px 38px;
		}
		/* players use the full width on phones */
		.players {
			margin-left: -34px;
		}
		.main.has-thumb {
			grid-template-columns: 58px minmax(0, 1fr);
		}
		.thumb {
			width: 58px;
			grid-row: 1 / span 3;
		}
		.has-thumb .title {
			grid-column: 2;
		}
		.has-thumb .host {
			grid-column: 2;
			grid-row: 2;
		}
		.has-thumb .blurb {
			grid-column: 2;
			grid-row: 3;
		}
		/* no hover on touch: keep the play glyph visible */
		.tplay {
			opacity: 1;
			transform: translate(-50%, -50%) scale(0.9);
		}
	}
	.write {
		max-width: 62ch;
		color: var(--x-muted);
	}
	.write :global(a) {
		color: var(--x-ink);
	}
	.links {
		display: grid;
		gap: 6px;
		max-width: 720px;
	}
	.links li {
		display: flex;
		gap: 6px;
	}
	.link {
		flex: 1;
		min-width: 0;
		display: flex;
		align-items: flex-start;
		gap: 12px;
		padding: 12px 14px;
		border-radius: 12px;
		border: 1px solid var(--x-line);
		background: var(--x-surface);
		transition:
			border-color 0.2s,
			transform 0.2s var(--x-ease);
	}
	.link:hover {
		border-color: var(--x-line-strong);
		transform: translateX(3px);
	}
	.link img {
		margin-top: 2px;
		flex: none;
	}
	.ln {
		flex: 1;
		min-width: 0;
		display: grid;
		gap: 2px;
	}
	.ln-name {
		font-size: 14px;
		font-weight: 500;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.ln-url {
		font-family: 'Geist Mono', ui-monospace, monospace;
		font-size: 11px;
		color: var(--x-faint);
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.ln-desc {
		margin-top: 4px;
		font-size: 12.5px;
		line-height: 1.5;
		color: var(--x-muted);
		display: -webkit-box;
		-webkit-line-clamp: 2;
		line-clamp: 2;
		-webkit-box-orient: vertical;
		overflow: hidden;
	}
	.link :global(.go) {
		flex: none;
		color: var(--x-faint);
		transition:
			transform 0.25s var(--x-ease),
			color 0.2s;
	}
	.link:hover :global(.go) {
		transform: translate(2px, -2px);
		color: var(--x-ink);
	}
	.copy {
		position: relative;
		flex: none;
		width: 44px;
		border-radius: 12px;
		border: 1px solid var(--x-line);
		background: var(--x-surface);
		color: var(--x-muted);
		transition:
			border-color 0.2s,
			color 0.2s,
			transform 0.15s;
	}
	.copy:hover {
		border-color: var(--x-line-strong);
		color: var(--x-ink);
	}
	.copy:active {
		transform: scale(0.94);
	}
	.ci {
		position: absolute;
		inset: 0;
		display: grid;
		place-items: center;
		transition:
			transform 0.35s cubic-bezier(0.34, 1.56, 0.64, 1),
			opacity 0.2s;
	}
	.ci.b {
		opacity: 0;
		transform: scale(0.3) rotate(-45deg);
	}
	.copy.done {
		color: var(--x-ink);
		border-color: var(--x-ink);
	}
	.copy.done .a {
		opacity: 0;
		transform: scale(0.3) rotate(45deg);
	}
	.copy.done .b {
		opacity: 1;
		transform: none;
	}
	.meta {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 6px 14px;
		font-size: 12px;
		color: var(--x-faint);
	}
	.topic {
		padding: 1px 8px;
		border-radius: 999px;
		background: var(--x-tile);
		color: var(--x-muted);
	}
	.tg {
		display: inline-flex;
		align-items: center;
		gap: 3px;
		margin-left: auto;
		font-family: 'Geist Mono', ui-monospace, monospace;
		font-size: 11px;
		transition: color 0.2s;
	}
	.tg:hover {
		color: var(--x-ink);
	}
	@media (prefers-reduced-motion: reduce) {
		.row::before,
		.plus,
		.link,
		.ci {
			transition: none;
		}
	}
</style>
