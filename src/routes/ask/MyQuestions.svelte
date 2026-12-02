<script lang="ts">
	// The asker's own questions in one room, read back with the secrets this browser holds.
	import { fly } from 'svelte/transition';
	import { Share2 } from 'lucide-svelte';
	import { fetchMine, retract, forgetAll, loadVault, allSecrets } from '$lib/ask/client';
	import { live } from '$lib/ask/live';
	import type { MyQuestion } from '$lib/ask/shared';

	let {
		room,
		refresh = 0,
		query = '',
		filter = 'all',
		sort = 'new',
		onshare = null,
		oncount = null
	}: {
		room: string;
		refresh?: number;
		query?: string;
		filter?: 'all' | 'answered' | 'waiting';
		sort?: 'new' | 'old';
		onshare?: ((q: MyQuestion) => void) | null;
		oncount?: ((c: { asked: number; answered: number }) => void) | null;
	} = $props();

	let all = $state<MyQuestion[]>([]);
	let has = $state(false);
	let loading = $state(true);
	let err = $state('');
	let confirmForget = $state(false);

	const inRoom = $derived(all.filter((q) => q.room === room));
	const list = $derived.by(() => {
		const t = query.trim().toLowerCase();
		const out = inRoom.filter(
			(q) =>
				(filter === 'all' || (filter === 'answered' ? !!q.answer : !q.answer)) &&
				(!t || (q.text + ' ' + (q.answer ?? '')).toLowerCase().includes(t))
		);
		return sort === 'old' ? [...out].reverse() : out;
	});
	$effect(() => {
		oncount?.({ asked: inRoom.length, answered: inRoom.filter((q) => q.answer).length });
	});

	async function load() {
		has = allSecrets(loadVault()).length > 0;
		if (!has) {
			all = [];
			loading = false;
			return;
		}
		try {
			all = await fetchMine();
			err = '';
		} catch (e) {
			err = (e as Error).message;
		} finally {
			loading = false;
		}
	}
	$effect(() => {
		void refresh;
		load();
	});
	live(() => load());

	async function take(id: string) {
		try {
			await retract(id);
			all = all.filter((q) => q.id !== id);
		} catch (e) {
			err = (e as Error).message;
		}
	}

	function forget() {
		forgetAll();
		all = [];
		has = false;
		confirmForget = false;
	}

	const when = (s: string) =>
		new Intl.DateTimeFormat('en', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false }).format(
			new Date(s)
		);
	const pad = (n: number) => String(n).padStart(2, '0');
</script>

{#if err}<p class="note err">{err}</p>{/if}
{#if loading && !all.length}
	<p class="note"><span class="dot"></span>Opening your envelopes…</p>
{:else if !inRoom.length}
	<div class="empty">
		<p>You haven’t asked anything in this room yet.</p>
		<p class="dim">Whatever you send shows up here, with my answer, on this browser only.</p>
	</div>
{:else if !list.length}
	<p class="note">Nothing matches.</p>
{/if}

<ol class="rows">
	{#each list as q, i (q.id)}
		<li in:fly={{ y: 8, duration: 350, delay: Math.min(i, 8) * 40 }} out:fly={{ x: -12, duration: 250 }}>
			<span class="idx">{pad(inRoom.length - inRoom.indexOf(q))}</span>
			<div class="body">
				<div class="meta"><span>{when(q.createdAt)}</span></div>
				<p class="q">{q.text}</p>
				{#if q.answer}<p class="a">{q.answer}</p>{/if}
			</div>
			<div class="side">
				<span class="status" class:answered={!!q.answer}>{q.answer ? 'Answered' : 'Waiting'}</span>
				{#if q.answer && onshare}
					<button class="act" onclick={() => onshare(q)}><Share2 size={11} /> Share</button>
				{:else if !q.answer}
					<button class="act take" onclick={() => take(q.id)}>Take back</button>
				{/if}
			</div>
		</li>
	{/each}
</ol>

{#if has}
	<footer>
		{#if confirmForget}
			<span>Forget every key on this device? You won’t be able to see your questions again, in any room.</span>
			<button class="act danger" onclick={forget}>Forget</button>
			<button class="act" onclick={() => (confirmForget = false)}>Cancel</button>
		{:else}
			<button class="act" onclick={() => (confirmForget = true)}>Forget everything on this device</button>
		{/if}
	</footer>
{/if}

<style>
	.rows {
		list-style: none;
		padding: 0;
		margin: 0;
	}
	li {
		display: grid;
		grid-template-columns: 44px minmax(0, 1fr) auto;
		gap: 0 18px;
		padding: 18px 0;
		border-bottom: 1px solid var(--line);
		transition: background-color 0.2s;
	}
	li:hover {
		background: linear-gradient(to right, var(--accent-soft), transparent 40%);
	}
	.idx {
		font: 500 11px/22px var(--mono);
		color: var(--mute);
		padding-left: 4px;
	}
	.meta {
		font: 11px var(--mono);
		color: var(--mute);
		text-transform: uppercase;
		letter-spacing: 0.04em;
	}
	.q {
		margin: 6px 0 0;
		font-size: 16px;
		font-weight: 400;
		line-height: 1.5;
		white-space: pre-wrap;
		overflow-wrap: anywhere;
	}
	.a {
		margin: 10px 0 0;
		padding-left: 14px;
		border-left: 2px solid var(--accent);
		color: var(--ink-2);
		white-space: pre-wrap;
		line-height: 1.6;
		overflow-wrap: anywhere;
	}
	.side {
		display: flex;
		flex-direction: column;
		align-items: flex-end;
		gap: 8px;
		padding-right: 4px;
	}
	.status {
		font: 500 10.5px var(--mono);
		text-transform: uppercase;
		letter-spacing: 0.06em;
		padding: 3px 8px;
		border: 1px solid var(--line-strong);
		color: var(--mute);
	}
	.status.answered {
		color: var(--ok);
		border-color: currentColor;
	}
	.act {
		display: inline-flex;
		align-items: center;
		gap: 5px;
		background: none;
		border: 1px solid var(--line-strong);
		color: var(--ink-2);
		padding: 6px 10px;
		font: 500 10.5px var(--mono);
		text-transform: uppercase;
		letter-spacing: 0.05em;
		cursor: pointer;
		transition:
			border-color 0.2s,
			color 0.2s,
			background-color 0.2s;
	}
	.act:hover {
		border-color: var(--ink);
		color: var(--ink);
	}
	.take:hover {
		border-color: var(--seal);
		color: var(--seal);
	}
	.danger {
		border-color: var(--seal);
		color: var(--seal);
	}
	.danger:hover {
		background: var(--seal);
		color: #fff;
	}
	footer {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
		align-items: center;
		margin-top: 16px;
		font-size: 13px;
		color: var(--mute);
	}
	.empty {
		padding: 28px;
		border: 1px dashed var(--line-strong);
	}
	.empty p {
		margin: 0;
	}
	.dim {
		margin-top: 6px !important;
		font-size: 14px;
		color: var(--mute);
	}
	.note {
		display: flex;
		align-items: center;
		gap: 8px;
		font: 12px var(--mono);
		color: var(--mute);
		margin: 14px 0;
	}
	.err {
		color: var(--seal);
	}
	.dot {
		width: 6px;
		height: 6px;
		background: var(--accent);
		animation: pulse 1s ease-in-out infinite alternate;
	}
	@keyframes pulse {
		to {
			opacity: 0.2;
		}
	}
	@media (max-width: 640px) {
		li {
			grid-template-columns: 30px minmax(0, 1fr);
		}
		.side {
			grid-column: 2;
			flex-direction: row;
			align-items: center;
			justify-content: flex-start;
			margin-top: 10px;
		}
	}
</style>
