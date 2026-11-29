<script lang="ts">
	// "Guess the crowd": results stay hidden until you pick, then the bars grow in and
	// tell you whether you sided with the majority. Score lives in component state only.
	import { onMount } from 'svelte';
	import { fly } from 'svelte/transition';
	import { ArrowRight, ArrowUpRight, SkipForward, Flame, RotateCcw } from 'lucide-svelte';
	import PollBars from './poll_bars.svelte';
	import { fmtDate, postUrl, hash, CHANNEL } from '$lib/channel';
	import { catLabel, fmtPct, pct, realIdx, winners } from './poll';
	import type { Poll } from './poll';

	let { polls }: { polls: Poll[] } = $props();

	// polls that work without their pictures and have a single clear winner
	const NEEDS_IMAGE = /^(\d+|option \d+.*|submission \d+|jemmo \d+|first one|second one)$/i;
	const pool = $derived(
		polls.filter((p) => {
			const idx = realIdx(p);
			return (
				!p.spicy &&
				!p.multi &&
				p.n >= 60 &&
				idx.length >= 2 &&
				idx.length <= 6 &&
				winners(p).length === 1 &&
				/[A-Za-zሀ-፿]{3}/.test(p.q) &&
				!idx.every((i) => NEEDS_IMAGE.test(p.o[i][0].trim()))
			);
		})
	);

	let order = $state<number[]>([]);
	let at = $state(0);
	let pick = $state<number | null>(null);
	let played = $state(0);
	let matched = $state(0);
	let streak = $state(0);
	let best = $state(0);
	let visible = $state(false);
	let root: HTMLElement | undefined = $state();

	// deterministic order for the prerendered HTML, a real shuffle once we're in the browser
	const seq = $derived(order.length ? order : pool.map((_, i) => i).sort((a, b) => hash(pool[a].id) - hash(pool[b].id)));
	onMount(() => {
		const o = pool.map((_, i) => i);
		for (let i = o.length - 1; i > 0; i--) {
			const j = Math.floor(Math.random() * (i + 1));
			[o[i], o[j]] = [o[j], o[i]];
		}
		order = o;
		const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting), { threshold: 0.35 });
		if (root) io.observe(root);
		return () => io.disconnect();
	});

	const poll = $derived(pool[seq[at % Math.max(1, seq.length)]] as Poll | undefined);
	const win = $derived(poll ? winners(poll)[0] : -1);
	const right = $derived(pick != null && pick === win);
	const rate = $derived(played ? Math.round((matched / played) * 100) : 0);

	function choose(i: number) {
		if (pick != null || !poll) return;
		pick = i;
		played++;
		if (i === win) {
			matched++;
			streak++;
			best = Math.max(best, streak);
		} else streak = 0;
	}
	function next() {
		pick = null;
		at++;
	}
	function restart() {
		played = matched = streak = 0;
		pick = null;
		at++;
	}

	function onKey(e: KeyboardEvent) {
		if (!visible || !poll || e.metaKey || e.ctrlKey || e.altKey) return;
		const t = e.target as HTMLElement;
		if (/input|textarea|select/i.test(t.tagName)) return;
		if (pick == null && /^[1-9]$/.test(e.key)) {
			const i = Number(e.key) - 1;
			if (i < poll.o.length && !poll.peek?.includes(i)) {
				e.preventDefault();
				choose(i);
			}
		} else if (pick != null && (e.key === 'Enter' || e.key === 'ArrowRight') && t.tagName !== 'A') {
			e.preventDefault();
			next();
		}
	}

	const verdict = $derived.by(() => {
		if (pick == null || !poll) return '';
		const mine = fmtPct(pct(poll, poll.o[pick][1]));
		const top = fmtPct(pct(poll, poll.o[win][1]));
		if (right) return `You read the room. ${top} of ${poll.n.toLocaleString()} voters said the same.`;
		return `Only ${mine} sided with you. The crowd went “${poll.o[win][0]}” with ${top}.`;
	});
	const reduced = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
</script>

<svelte:window onkeydown={onKey} />

<div class="game" bind:this={root}>
	<div class="board">
		<div class="score" aria-live="polite">
			<div>
				<span class="lbl">Matched</span>
				<span class="big">{matched}<span class="of">/{played}</span></span>
			</div>
			<div>
				<span class="lbl">Crowd sense</span>
				<span class="big">{rate}<span class="of">%</span></span>
			</div>
			<div>
				<span class="lbl">Streak</span>
				<span class="big streak" class:lit={streak >= 3}>
					{#if streak >= 3}<Flame size={18} class="flame" />{/if}{streak}
				</span>
			</div>
			<div class="meter" style="--r:{rate}%" aria-hidden="true"><span></span></div>
			<p class="hint">
				{#if played === 0}Pick what you think most people chose.{:else}Best streak {best} · round {played + (pick == null ? 1 : 0)}{/if}
			</p>
			{#if played > 0}
				<button class="restart" onclick={restart}><RotateCcw size={12} /> Reset score</button>
			{/if}
		</div>

		<div class="stage">
			{#if poll}
				{#key poll.id}
					<div class="round" in:fly={{ y: reduced() ? 0 : 18, duration: reduced() ? 0 : 450, opacity: 0 }}>
						<p class="meta">
							<span>{catLabel(poll.cat)}</span><span aria-hidden="true">·</span><time datetime={poll.date}>{fmtDate(poll.date)}</time>
						</p>
						<h3 class="q">{poll.q}</h3>
						<div class="mt-6">
							<PollBars {poll} show={pick != null} {pick} onPick={choose} />
						</div>

						<div class="after">
							{#if pick != null}
								<p class="verdict" class:right in:fly={{ y: reduced() ? 0 : 8, duration: 400, delay: 350 }}>
									<span class="badge">{right ? 'Majority' : 'Minority'}</span>
									{verdict}
								</p>
							{/if}
							<div class="actions">
								<a class="tg" href={postUrl(poll.id)} target="_blank" rel="noopener noreferrer">
									t.me/{CHANNEL}/{poll.id}<ArrowUpRight size={12} />
								</a>
								{#if pick == null}
									<button class="ghost" onclick={next}><SkipForward size={14} /> Skip</button>
								{:else}
									<button class="primary" onclick={next}>Next poll <ArrowRight size={15} class="slide" /></button>
								{/if}
							</div>
						</div>
					</div>
				{/key}
			{/if}
		</div>
	</div>
	<p class="keys"><kbd>1</kbd>–<kbd>{poll ? Math.min(9, poll.o.length) : 9}</kbd> to pick · <kbd>Enter</kbd> for the next one · {pool.length} polls in the deck</p>
</div>

<style>
	.board {
		display: grid;
		gap: 0;
		border-radius: 28px;
		border: 1px solid var(--p-line);
		background: var(--p-surface);
		overflow: hidden;
	}
	@media (min-width: 900px) {
		.board {
			grid-template-columns: 280px 1fr;
		}
	}
	.score {
		position: relative;
		display: grid;
		grid-template-columns: repeat(3, 1fr);
		align-content: start;
		gap: 18px 12px;
		padding: 22px;
		background: var(--p-ink);
		color: var(--p-bg);
	}
	@media (min-width: 900px) {
		.score {
			grid-template-columns: 1fr;
			padding: 32px 28px;
			gap: 26px;
		}
	}
	.lbl {
		display: block;
		font-family: 'JetBrains Mono', ui-monospace, monospace;
		font-size: 10px;
		letter-spacing: 0.14em;
		text-transform: uppercase;
		opacity: 0.55;
	}
	.big {
		display: inline-flex;
		align-items: center;
		gap: 4px;
		margin-top: 6px;
		font-family: 'Instrument Serif', Georgia, serif;
		font-size: clamp(34px, 5vw, 52px);
		line-height: 1;
		font-variant-numeric: tabular-nums;
	}
	.of {
		font-size: 0.5em;
		opacity: 0.5;
	}
	.streak.lit {
		color: var(--p-hot);
	}
	.streak :global(.flame) {
		animation: flicker 1.2s ease-in-out infinite;
	}
	@keyframes flicker {
		50% {
			transform: scale(1.15) rotate(-6deg);
		}
	}
	.meter {
		grid-column: 1 / -1;
		height: 4px;
		border-radius: 99px;
		background: color-mix(in oklab, var(--p-bg) 18%, transparent);
		overflow: hidden;
	}
	.meter span {
		display: block;
		height: 100%;
		width: var(--r);
		background: var(--p-hot);
		transition: width 0.8s cubic-bezier(0.2, 0.8, 0.2, 1);
	}
	.hint {
		grid-column: 1 / -1;
		font-size: 13px;
		line-height: 1.5;
		opacity: 0.7;
	}
	.restart {
		grid-column: 1 / -1;
		justify-self: start;
		display: inline-flex;
		align-items: center;
		gap: 6px;
		font-size: 12px;
		opacity: 0.6;
		transition: opacity 0.2s;
	}
	.restart:hover {
		opacity: 1;
	}
	.stage {
		display: grid;
		min-height: 420px;
		padding: 26px 22px;
	}
	@media (min-width: 900px) {
		.stage {
			padding: 40px 44px;
		}
	}
	.round {
		grid-area: 1 / 1;
		display: flex;
		flex-direction: column;
	}
	.meta {
		display: flex;
		gap: 8px;
		font-family: 'JetBrains Mono', ui-monospace, monospace;
		font-size: 10.5px;
		letter-spacing: 0.1em;
		text-transform: uppercase;
		color: var(--p-muted);
	}
	.q {
		margin-top: 12px;
		font-family: 'Instrument Serif', 'Noto Serif Ethiopic', Georgia, serif;
		font-size: clamp(26px, 3.6vw, 40px);
		line-height: 1.1;
		letter-spacing: -0.01em;
		overflow-wrap: anywhere;
	}
	.after {
		margin-top: auto;
		padding-top: 24px;
	}
	.verdict {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 8px 10px;
		margin-bottom: 18px;
		font-size: 14.5px;
		line-height: 1.5;
	}
	.badge {
		padding: 3px 9px;
		border-radius: 999px;
		font-family: 'JetBrains Mono', ui-monospace, monospace;
		font-size: 10px;
		letter-spacing: 0.1em;
		text-transform: uppercase;
		background: var(--p-cool);
		color: #fff;
	}
	.verdict.right .badge {
		background: var(--p-hot);
		animation: bump 0.5s cubic-bezier(0.34, 1.56, 0.64, 1) 0.4s both;
	}
	@keyframes bump {
		from {
			transform: scale(0.6);
		}
	}
	.actions {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
	}
	.tg {
		display: inline-flex;
		align-items: center;
		gap: 3px;
		font-family: 'JetBrains Mono', ui-monospace, monospace;
		font-size: 11px;
		color: var(--p-muted);
		transition: color 0.2s;
	}
	.tg:hover {
		color: var(--p-ink);
	}
	.primary,
	.ghost {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		height: 42px;
		padding: 0 18px;
		border-radius: 999px;
		font-size: 14px;
		font-weight: 500;
		transition:
			background 0.25s,
			border-color 0.25s,
			transform 0.15s;
	}
	.primary {
		background: var(--p-ink);
		color: var(--p-bg);
	}
	.primary:hover {
		background: color-mix(in oklab, var(--p-ink) 82%, var(--p-bg));
	}
	.primary :global(.slide) {
		transition: transform 0.25s cubic-bezier(0.2, 0.8, 0.2, 1);
	}
	.primary:hover :global(.slide) {
		transform: translateX(3px);
	}
	.ghost {
		border: 1px solid var(--p-line-strong);
		color: var(--p-muted);
	}
	.ghost:hover {
		border-color: var(--p-ink);
		color: var(--p-ink);
	}
	.primary:active,
	.ghost:active {
		transform: scale(0.96);
	}
	button:focus-visible,
	a:focus-visible {
		outline: 2px solid var(--p-cool);
		outline-offset: 3px;
	}
	.keys {
		margin-top: 12px;
		font-size: 12px;
		color: var(--p-muted);
		text-align: center;
	}
	@media (hover: none) {
		.keys {
			display: none;
		}
	}
	kbd {
		display: inline-grid;
		place-items: center;
		min-width: 20px;
		height: 20px;
		padding: 0 5px;
		border-radius: 5px;
		border: 1px solid var(--p-line);
		font-family: 'JetBrains Mono', ui-monospace, monospace;
		font-size: 10.5px;
	}
</style>
