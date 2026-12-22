<script lang="ts">
	// Owner console for /ask: rooms on the left, the question queue in the middle, and the
	// answer pane on the right. Saving an answer moves on to the next waiting question.
	import { onMount, tick } from 'svelte';
	import { enhance } from '$app/forms';
	import {
		ArrowLeft,
		ArrowUpRight,
		Check,
		ChevronDown,
		ChevronUp,
		Eye,
		EyeOff,
		Link2,
		LogOut,
		Pencil,
		Plus,
		Search,
		Share2,
		Trash2,
		X
	} from 'lucide-svelte';
	import { Toaster, toast } from 'svelte-sonner';
	import SiteNav from '../../../components/channel_components/site_nav.svelte';
	import ShareDialog from '../ShareDialog.svelte';
	import RoomShareDialog from '../RoomShareDialog.svelte';
	import type { ShareQA } from '$lib/ask/share-card';
	import type { ShareRoom } from '$lib/ask/room-card';
	import { MAX_ANSWER } from '$lib/ask/shared';

	let { data, form } = $props();

	interface Room {
		slug: string;
		name: string;
		open: boolean;
		public: boolean;
		current: boolean;
		createdAt: string;
		total: number;
		waiting: number;
	}
	interface Q {
		id: string;
		seq: number;
		text: string;
		answer: string | null;
		hidden: boolean;
		alias: string | null;
		createdAt: string;
		answeredAt: string | null;
	}
	type Filter = 'waiting' | 'answered' | 'hidden' | 'all';

	let rooms = $state<Room[]>([]);
	let loaded = $state(false);
	let sel = $state<string | null>(null);
	let questions = $state<Q[]>([]);
	let qLoaded = $state(false);
	let selQ = $state<string | null>(null);
	let drafts = $state<Record<string, string>>({});
	let filter = $state<Filter>('waiting');
	let query = $state('');
	let err = $state('');
	let saving = $state(false);
	let justSaved = $state<string | null>(null);

	let creating = $state(false);
	let newName = $state('');
	let newCurrent = $state(true);
	let renaming = $state(false);
	let renameTo = $state('');
	let confirmDelete = $state(false);
	let confirmDelQ = $state(false);
	// list-row delete is two clicks: the first arms it for a few seconds
	let armed = $state<string | null>(null);
	let armTimer: ReturnType<typeof setTimeout> | undefined;
	function armOrDelete(q: Q) {
		if (armed === q.id) {
			armed = null;
			delQ(q);
			return;
		}
		armed = q.id;
		clearTimeout(armTimer);
		armTimer = setTimeout(() => (armed = null), 3000);
	}
	let copied = $state(false);

	let editor = $state<HTMLTextAreaElement>();
	let shareOpen = $state(false);
	let shareQA = $state<ShareQA | null>(null);

	const room = $derived(rooms.find((r) => r.slug === sel) ?? null);
	let roomShareOpen = $state(false);
	const shareRoom = $derived<ShareRoom | null>(
		room && { slug: room.slug, name: room.name, date: room.createdAt, open: room.open, public: room.public, past: false }
	);
	const match = (q: Q, f: Filter) =>
		f === 'all' ? true : f === 'hidden' ? q.hidden : f === 'answered' ? !!q.answer && !q.hidden : !q.answer && !q.hidden;
	const shown = $derived.by(() => {
		const t = query.trim().toLowerCase();
		const list = questions.filter((q) => match(q, filter) && (!t || (q.text + ' ' + (q.answer ?? '')).toLowerCase().includes(t)));
		// the waiting queue reads oldest-first, so you answer in the order people asked
		return filter === 'waiting' ? [...list].sort((a, b) => a.seq - b.seq) : list;
	});
	const counts = $derived({
		waiting: questions.filter((q) => match(q, 'waiting')).length,
		answered: questions.filter((q) => match(q, 'answered')).length,
		hidden: questions.filter((q) => match(q, 'hidden')).length,
		all: questions.length
	});
	const current = $derived(questions.find((q) => q.id === selQ) ?? null);
	const draft = $derived(current ? (drafts[current.id] ?? current.answer ?? '') : '');
	const dirty = $derived(!!current && draft.trim() !== (current.answer ?? ''));
	const totalWaiting = $derived(rooms.reduce((n, r) => n + r.waiting, 0));

	async function api<T = unknown>(url: string, method = 'GET', body?: unknown): Promise<T> {
		const res = await fetch(url, {
			method,
			headers: body ? { 'content-type': 'application/json' } : undefined,
			body: body ? JSON.stringify(body) : undefined
		});
		const d = await res.json().catch(() => ({}));
		if (!res.ok) {
			err = d?.message ?? 'Request failed';
			throw new Error(err);
		}
		err = '';
		return d as T;
	}

	async function loadRooms() {
		rooms = (await api<{ rooms: Room[] }>('/api/ask/admin/rooms')).rooms;
		loaded = true;
		if (!sel || !rooms.some((r) => r.slug === sel)) sel = rooms.find((r) => r.current)?.slug ?? rooms[0]?.slug ?? null;
	}

	async function loadQuestions() {
		if (!sel) {
			questions = [];
			qLoaded = true;
			return;
		}
		const slug = sel;
		const qs = (await api<{ questions: Q[] }>(`/api/ask/admin/rooms/${slug}`)).questions;
		if (slug !== sel) return;
		questions = qs;
		qLoaded = true;
		if (!selQ || !qs.some((q) => q.id === selQ)) selQ = shown[0]?.id ?? null;
	}

	onMount(() => {
		if (!data.admin) return;
		loadRooms()
			.then(loadQuestions)
			.catch(() => {});
		const t = setInterval(() => {
			if (document.visibilityState === 'visible') loadQuestions().then(loadRooms).catch(() => {});
		}, 10_000);
		return () => clearInterval(t);
	});

	function selectRoom(slug: string) {
		if (slug === sel) return;
		sel = slug;
		renaming = false;
		confirmDelete = false;
		questions = [];
		qLoaded = false;
		selQ = null;
		loadQuestions().catch(() => {});
	}

	function setFilter(f: Filter) {
		filter = f;
		tick().then(() => {
			if (!shown.some((q) => q.id === selQ)) selQ = shown[0]?.id ?? null;
		});
	}

	function pick(id: string) {
		selQ = id;
		confirmDelQ = false;
		// on narrow screens the answer pane sits below the queue
		if (matchMedia('(max-width: 980px)').matches) tick().then(() => document.getElementById('pane')?.scrollIntoView({ behavior: 'smooth' }));
	}

	function move(d: 1 | -1) {
		if (!shown.length) return;
		const i = shown.findIndex((q) => q.id === selQ);
		const next = shown[Math.min(shown.length - 1, Math.max(0, i + d))];
		if (next) pick(next.id);
		tick().then(() => document.querySelector(`[data-q="${selQ}"]`)?.scrollIntoView({ block: 'nearest' }));
	}

	async function save(advance: boolean) {
		const q = current;
		if (!q || saving) return;
		const answer = draft.trim();
		if (answer.length > MAX_ANSWER) return toast.error(`Answers can be up to ${MAX_ANSWER} characters`);
		saving = true;
		try {
			await api(`/api/ask/admin/questions/${q.id}`, 'PATCH', { answer: answer || null });
			const wasWaiting = !q.answer;
			q.answer = answer || null;
			q.answeredAt = answer ? new Date().toISOString() : null;
			delete drafts[q.id];
			justSaved = q.id;
			setTimeout(() => justSaved === q.id && (justSaved = null), 1400);
			toast.success(answer ? (wasWaiting ? 'Answered' : 'Answer updated') : 'Answer removed');
			if (advance) {
				// the next one still waiting, after this one in the queue order
				const order = [...questions].filter((x) => match(x, 'waiting')).sort((a, b) => a.seq - b.seq);
				const next = order.find((x) => x.seq > q.seq) ?? order[0];
				if (next) pick(next.id);
				await tick();
				editor?.focus();
			}
			loadRooms().catch(() => {});
		} finally {
			saving = false;
		}
	}

	async function toggleHidden(q: Q) {
		await api(`/api/ask/admin/questions/${q.id}`, 'PATCH', { hidden: !q.hidden });
		q.hidden = !q.hidden;
		toast.success(q.hidden ? 'Hidden from the public page' : 'Visible again');
		loadRooms().catch(() => {});
	}

	async function delQ(q: Q) {
		const i = shown.findIndex((x) => x.id === q.id);
		await api(`/api/ask/admin/questions/${q.id}`, 'DELETE');
		questions = questions.filter((x) => x.id !== q.id);
		confirmDelQ = false;
		if (selQ === q.id) selQ = shown[Math.min(i, shown.length - 1)]?.id ?? null;
		toast.success('Question deleted');
		loadRooms().catch(() => {});
	}

	async function createRoom(e: SubmitEvent) {
		e.preventDefault();
		if (!newName.trim()) return;
		const { slug } = await api<{ slug: string }>('/api/ask/admin/rooms', 'POST', { name: newName, current: newCurrent });
		newName = '';
		creating = false;
		await loadRooms();
		selectRoom(slug);
		toast.success('Room created');
	}

	async function patchRoom(change: Partial<Room>) {
		if (!sel) return;
		await api(`/api/ask/admin/rooms/${sel}`, 'PATCH', change);
		await loadRooms();
	}

	async function rename(e: SubmitEvent) {
		e.preventDefault();
		await patchRoom({ name: renameTo });
		renaming = false;
	}

	async function deleteRoom() {
		if (!sel) return;
		await api(`/api/ask/admin/rooms/${sel}`, 'DELETE');
		sel = null;
		confirmDelete = false;
		await loadRooms();
		await loadQuestions();
		toast.success('Room deleted');
	}

	async function copyLink() {
		if (!sel) return;
		await navigator.clipboard.writeText(`${location.origin}/ask/${sel}`);
		copied = true;
		setTimeout(() => (copied = false), 1600);
	}

	function share(q: Q) {
		if (!q.answer || !room) return;
		shareQA = { id: q.id, questions: [q.text], answer: q.answer, date: q.createdAt, session: room.name, number: null };
		shareOpen = true;
	}

	function autosize(node: HTMLTextAreaElement, _value?: string) {
		const fit = () => {
			node.style.height = 'auto';
			node.style.height = Math.min(520, Math.max(160, node.scrollHeight + 2)) + 'px';
		};
		fit();
		node.addEventListener('input', fit);
		return {
			update: () => requestAnimationFrame(fit),
			destroy: () => node.removeEventListener('input', fit)
		};
	}

	function onkey(e: KeyboardEvent) {
		if (!data.admin || shareOpen || roomShareOpen) return;
		const typing = (e.target as HTMLElement)?.closest('input, textarea, [contenteditable]');
		if ((e.metaKey || e.ctrlKey) && e.key === 'Enter' && current) {
			e.preventDefault();
			save(true);
			return;
		}
		if (typing) {
			if (e.key === 'Escape') (e.target as HTMLElement).blur();
			return;
		}
		if (e.key === 'j' || e.key === 'ArrowDown') {
			e.preventDefault();
			move(1);
		} else if (e.key === 'k' || e.key === 'ArrowUp') {
			e.preventDefault();
			move(-1);
		} else if ((e.key === 'e' || e.key === 'Enter') && current) {
			e.preventDefault();
			editor?.focus();
		} else if (e.key === 'h' && current) {
			toggleHidden(current);
		} else if (e.key === 'd' && current) {
			armOrDelete(current);
			if (armed) toast('Press D again to delete this question');
		}
	}

	const when = (s: string) =>
		new Intl.DateTimeFormat('en', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(s));
	const ago = (s: string) => {
		const m = Math.round((Date.now() - new Date(s).getTime()) / 60000);
		return m < 60 ? `${Math.max(m, 0)}m` : m < 1440 ? `${Math.round(m / 60)}h` : `${Math.round(m / 1440)}d`;
	};
	const pad = (n: number) => String(n).padStart(2, '0');
</script>

<svelte:window onkeydown={onkey} />

<svelte:head>
	<title>{totalWaiting ? `(${totalWaiting}) ` : ''}Ask · console</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<div class="navwrap"><SiteNav /></div>

{#if !data.admin}
	<main class="login">
		<div class="card">
			<span class="tick tl"></span><span class="tick br"></span>
			<p class="kicker"><span class="sq"></span>Ask / Console</p>
			<h1>Owner sign-in</h1>
			<form method="POST" action="?/login" use:enhance>
				<label for="token">Admin token</label>
				<input id="token" name="token" type="password" autocomplete="current-password" placeholder="ASK_ADMIN_TOKEN from .env" required />
				<button class="primary">Sign in</button>
				{#if form?.wrong}<p class="err">That’s not it.</p>{/if}
			</form>
			<a href="/ask" class="back"><ArrowLeft size={13} /> Back to /ask</a>
		</div>
	</main>
{:else}
	<div class="console">
		<!-- top bar -->
		<header class="topbar">
			<div class="tb-left">
				<span class="sq"></span>
				<span class="label">Ask / Console</span>
				{#if totalWaiting}<span class="pill">{totalWaiting} waiting</span>{/if}
			</div>
			<div class="tb-right">
				<span class="keys"><kbd>J</kbd><kbd>K</kbd> move · <kbd>E</kbd> answer · <kbd>Ctrl ↵</kbd> save &amp; next · <kbd>H</kbd> hide · <kbd>D</kbd><kbd>D</kbd> delete</span>
				<a class="ghost sm" href="/ask" target="_blank" rel="noopener">Public page <ArrowUpRight size={12} /></a>
				<form method="POST" action="?/logout"><button class="ghost sm"><LogOut size={12} /> Sign out</button></form>
			</div>
		</header>

		{#if err}<p class="banner" role="alert">{err} <button onclick={() => (err = '')} aria-label="Dismiss"><X size={12} /></button></p>{/if}

		<div class="panes">
			<!-- ROOMS -->
			<aside class="rooms">
				<div class="pane-head">
					<span class="label">Rooms <b>{pad(rooms.length)}</b></span>
					<button class="icon-btn" class:on={creating} onclick={() => (creating = !creating)} aria-label="New room" title="New room"><Plus size={15} /></button>
				</div>
				{#if creating || (loaded && !rooms.length)}
					<form class="new" onsubmit={createRoom}>
						<!-- svelte-ignore a11y_autofocus -->
						<input placeholder="Room name, e.g. Sunday AMA" bind:value={newName} maxlength="80" autofocus />
						<label class="check"><input type="checkbox" bind:checked={newCurrent} /> Feature it first on /ask</label>
						<div class="row">
							<button class="primary sm" disabled={!newName.trim()}>Create room</button>
							{#if rooms.length}<button type="button" class="ghost sm" onclick={() => (creating = false)}>Cancel</button>{/if}
						</div>
					</form>
				{/if}
				<ul>
					{#each rooms as r (r.slug)}
						<li>
							<button class="room" class:on={r.slug === sel} onclick={() => selectRoom(r.slug)}>
								<span class="rn">{r.name}</span>
								<span class="rm">
									{#if r.current}<i class="b cur">Featured</i>{/if}
									<i class="b" class:live={r.open}>{r.open ? 'Open' : 'Closed'}</i>
									<i class="b" class:pub={r.public}>{r.public ? 'Public' : 'Private'}</i>
								</span>
								{#if r.waiting}<span class="count">{r.waiting}</span>{/if}
							</button>
						</li>
					{:else}
						{#if !loaded}<li class="muted">Loading…</li>{/if}
					{/each}
				</ul>
			</aside>

			<!-- QUEUE -->
			<section class="queue">
				{#if room}
					<div class="room-head">
						{#if renaming}
							<form class="rename" onsubmit={rename}>
								<!-- svelte-ignore a11y_autofocus -->
								<input bind:value={renameTo} maxlength="80" aria-label="Room name" autofocus />
								<button class="icon-btn" aria-label="Save name"><Check size={15} /></button>
								<button type="button" class="icon-btn" onclick={() => (renaming = false)} aria-label="Cancel"><X size={15} /></button>
							</form>
						{:else}
							<button
								class="title"
								onclick={() => {
									renameTo = room.name;
									renaming = true;
								}}
								title="Rename">{room.name} <Pencil size={13} /></button
							>
						{/if}

						<div class="switches">
							{#each [['current', 'Featured', 'First on /ask, and shown there even when closed'], ['open', 'Open', 'Taking new questions and listed on /ask'], ['public', 'Public', 'Everyone can read the answers']] as [key, lbl, hint] (key)}
								{@const on = room[key as 'current' | 'open' | 'public']}
								<button class="switch" class:on role="switch" aria-checked={on} title={hint} onclick={() => patchRoom({ [key]: !on })}>
									<span class="track"><span class="knob"></span></span>
									{lbl}
								</button>
							{/each}
						</div>

						<div class="room-actions">
							<button class="ghost sm" onclick={copyLink}>
								{#if copied}<Check size={12} /> Copied{:else}<Link2 size={12} /> Copy link{/if}
							</button>
							<button class="ghost sm" onclick={() => (roomShareOpen = true)}><Share2 size={12} /> Share card</button>
							<a class="ghost sm" href="/ask/{room.slug}" target="_blank" rel="noopener">View <ArrowUpRight size={12} /></a>
							{#if confirmDelete}
								<span class="confirm">Delete {room.total} questions too?</span>
								<button class="danger sm" onclick={deleteRoom}>Delete</button>
								<button class="ghost sm" onclick={() => (confirmDelete = false)}>Keep</button>
							{:else}
								<button class="ghost sm danger-t" onclick={() => (confirmDelete = true)} aria-label="Delete room"><Trash2 size={12} /></button>
							{/if}
						</div>
					</div>

					<nav class="tabs">
						{#each ['waiting', 'answered', 'hidden', 'all'] as const as f (f)}
							<button class:on={filter === f} onclick={() => setFilter(f)}>{f} <span>{counts[f]}</span></button>
						{/each}
					</nav>
					<label class="search">
						<Search size={13} />
						<input type="search" placeholder="Search this room" bind:value={query} />
					</label>

					<ol class="list">
						{#each shown as q (q.id)}
							<li class="row-li">
								<button class="item" class:on={q.id === selQ} class:saved={justSaved === q.id} class:hid={q.hidden} data-q={q.id} onclick={() => pick(q.id)}>
									<span class="im">
										<span>#{pad(q.seq)}</span>
										<span>{ago(q.createdAt)}</span>
										{#if q.alias}<span class="alias">{q.alias}</span>{/if}
										{#if q.hidden}<span class="hid-tag">hidden</span>{/if}
										{#if drafts[q.id] !== undefined && drafts[q.id] !== (q.answer ?? '')}<span class="draft">draft</span>{/if}
										<span class="dot" class:answered={!!q.answer} class:hidden-dot={q.hidden}></span>
									</span>
									<span class="it">{q.text}</span>
									{#if q.answer}<span class="ia">{q.answer}</span>{/if}
								</button>
								<span class="row-acts" class:armed={armed === q.id}>
									<button
										class="ra"
										onclick={() => toggleHidden(q)}
										title={q.hidden ? 'Unhide: show it publicly again' : 'Hide from everyone else'}
										aria-label={q.hidden ? 'Unhide question' : 'Hide question'}
									>
										{#if q.hidden}<Eye size={13} />{:else}<EyeOff size={13} />{/if}
									</button>
									<button
										class="ra del"
										onclick={() => armOrDelete(q)}
										title={armed === q.id ? 'Click again to delete for good' : 'Delete'}
										aria-label={armed === q.id ? 'Confirm delete' : 'Delete question'}
									>
										<Trash2 size={13} />{#if armed === q.id}<span>Delete?</span>{/if}
									</button>
								</span>
							</li>
						{:else}
							<li class="empty">
								{#if !qLoaded}Loading…{:else if query}Nothing matches.{:else if filter === 'waiting'}Inbox zero. Nothing waiting.{:else}Nothing here yet.{/if}
							</li>
						{/each}
					</ol>
				{:else if loaded}
					<div class="empty big">Create a room to start taking questions.</div>
				{/if}
			</section>

			<!-- ANSWER PANE -->
			<section class="pane" id="pane">
				{#if current}
					{#key current.id}
						<div class="pane-inner">
							<div class="pane-top">
								<span class="label">Question #{pad(current.seq)}</span>
								<span class="nav">
									<button class="icon-btn" onclick={() => move(-1)} aria-label="Previous"><ChevronUp size={15} /></button>
									<button class="icon-btn" onclick={() => move(1)} aria-label="Next"><ChevronDown size={15} /></button>
								</span>
							</div>
							<div class="meta">
								<span>{when(current.createdAt)}</span>
								<span class="sep">/</span>
								{#if current.alias}
									<span class="alias" title="This asker chose to keep one alias">{current.alias}</span>
								{:else}
									<span title="A fresh key for this question; not linkable to any other">one-time asker</span>
								{/if}
								{#if current.hidden}<span class="sep">/</span><span class="warn">hidden from public</span>{/if}
							</div>
							<p class="question">{current.text}</p>

							<div class="editor" class:dirty>
								<div class="ed-head">
									<span class="label">{current.answer ? 'Your answer' : 'Answer'}</span>
									<span class="cnt" class:over={draft.length > MAX_ANSWER}>{draft.length} / {MAX_ANSWER}</span>
								</div>
								<textarea
									bind:this={editor}
									use:autosize={draft}
									value={draft}
									oninput={(e) => (drafts[current.id] = e.currentTarget.value)}
									placeholder="Write your answer…"
								></textarea>
								<div class="ed-foot">
									<button class="primary" disabled={saving || (!dirty && !!current.answer) || (!draft.trim() && !current.answer)} onclick={() => save(true)}>
										{current.answer ? 'Update' : 'Answer'} &amp; next <kbd>Ctrl ↵</kbd>
									</button>
									<button class="ghost" disabled={saving || !dirty} onclick={() => save(false)}>Save</button>
									{#if dirty && current.answer !== null}
										<button class="ghost" onclick={() => delete drafts[current.id]}>Discard changes</button>
									{/if}
									{#if current.answer && !dirty}
										<span class="saved-note"><Check size={13} /> {current.answeredAt ? `Answered ${when(current.answeredAt)}` : 'Answered'}</span>
									{/if}
								</div>
							</div>

							<div class="tools">
								{#if current.answer}
									<button class="ghost sm" onclick={() => share(current)}><Share2 size={12} /> Share card</button>
									{#if room?.public && !current.hidden}
										<a class="ghost sm" href="/ask/q/{current.id}" target="_blank" rel="noopener">Public link <ArrowUpRight size={12} /></a>
									{/if}
								{/if}
								<button class="ghost sm" onclick={() => toggleHidden(current)}>
									{#if current.hidden}<Eye size={12} /> Unhide{:else}<EyeOff size={12} /> Hide{/if}
								</button>
								{#if current.answer}
									<button class="ghost sm" onclick={() => (drafts[current.id] = '')}>Clear answer</button>
								{/if}
								{#if confirmDelQ}
									<span class="confirm">Delete for good?</span>
									<button class="danger sm" onclick={() => delQ(current)}>Delete</button>
									<button class="ghost sm" onclick={() => (confirmDelQ = false)}>Keep</button>
								{:else}
									<button class="ghost sm danger-t" onclick={() => (confirmDelQ = true)}><Trash2 size={12} /> Delete</button>
								{/if}
							</div>
						</div>
					{/key}
				{:else if room}
					<div class="pane-empty">
						<span class="big-num">{pad(counts.waiting)}</span>
						<span class="label">waiting in {room.name}</span>
						<p>Pick a question from the queue. <kbd>J</kbd> / <kbd>K</kbd> to move, <kbd>E</kbd> to start answering.</p>
					</div>
				{/if}
			</section>
		</div>
	</div>
{/if}

<ShareDialog bind:open={shareOpen} qa={shareQA} />
<RoomShareDialog bind:open={roomShareOpen} room={shareRoom} />
<Toaster position="bottom-right" />

<style>
	.navwrap {
		width: min(var(--max), 92vw);
		margin-inline: auto;
	}
	.label {
		font: 500 10.5px var(--mono);
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: var(--mute);
	}
	.label b {
		font-weight: 500;
		color: var(--ink);
		margin-left: 4px;
	}
	.sq {
		display: inline-block;
		width: 8px;
		height: 8px;
		background: var(--accent);
	}
	kbd {
		display: inline-block;
		min-width: 16px;
		padding: 1px 5px;
		border: 1px solid var(--line-strong);
		font: 500 10px var(--mono);
		text-align: center;
		color: inherit;
		opacity: 0.85;
	}
	button {
		font-family: inherit;
		cursor: pointer;
	}
	button:disabled {
		opacity: 0.4;
		cursor: not-allowed;
	}
	.primary,
	.ghost,
	.danger {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 8px;
		padding: 10px 16px;
		font: 500 12px var(--mono);
		letter-spacing: 0.05em;
		text-transform: uppercase;
		text-decoration: none;
		border: 1px solid transparent;
		transition:
			background-color 0.2s,
			color 0.2s,
			border-color 0.2s,
			transform 0.1s;
	}
	.primary:active:not(:disabled),
	.ghost:active:not(:disabled) {
		transform: translateY(1px);
	}
	.sm {
		padding: 6px 10px;
		font-size: 10.5px;
	}
	.primary {
		background: var(--accent);
		color: #fff;
	}
	.primary:hover:not(:disabled) {
		filter: brightness(1.06);
	}
	.primary kbd {
		border-color: rgb(255 255 255 / 0.5);
	}
	.ghost {
		background: none;
		border-color: var(--line-strong);
		color: var(--ink-2);
	}
	.ghost:hover:not(:disabled) {
		border-color: var(--ink);
		color: var(--ink);
	}
	.danger {
		background: var(--seal);
		color: #fff;
	}
	.danger-t {
		color: var(--seal) !important;
	}
	.danger-t:hover {
		border-color: var(--seal) !important;
	}
	.icon-btn {
		display: inline-grid;
		place-items: center;
		width: 28px;
		height: 28px;
		background: none;
		border: 1px solid var(--line-strong);
		color: var(--ink-2);
		transition:
			border-color 0.2s,
			color 0.2s,
			transform 0.25s var(--ease);
	}
	.icon-btn:hover {
		border-color: var(--ink);
		color: var(--ink);
	}
	.icon-btn.on {
		transform: rotate(45deg);
		border-color: var(--accent);
		color: var(--accent);
	}
	input:not([type='checkbox']),
	textarea {
		width: 100%;
		background: var(--card);
		border: 1px solid var(--line-strong);
		color: var(--ink);
		font: 300 15px/1.5 var(--sans);
		padding: 10px 12px;
		outline: none;
		transition: border-color 0.2s;
	}
	input:focus,
	textarea:focus {
		border-color: var(--ink);
	}

	/* ---------- login ---------- */
	.login {
		display: grid;
		place-items: center;
		min-height: calc(100vh - 80px);
		padding: 24px;
	}
	.card {
		position: relative;
		width: min(420px, 100%);
		padding: 32px;
		background: var(--card);
		border: 1px solid var(--line-strong);
	}
	.tick {
		position: absolute;
		width: 24px;
		height: 24px;
		border: solid var(--accent);
	}
	.tl {
		top: -1px;
		left: -1px;
		border-width: 2px 0 0 2px;
	}
	.br {
		bottom: -1px;
		right: -1px;
		border-width: 0 2px 2px 0;
	}
	.kicker {
		display: flex;
		align-items: center;
		gap: 10px;
		margin: 0;
		font: 500 10.5px var(--mono);
		letter-spacing: 0.1em;
		text-transform: uppercase;
		color: var(--mute);
	}
	.login h1 {
		margin: 14px 0 22px;
		font: 400 32px/1.1 var(--sans);
		letter-spacing: -0.03em;
	}
	.login form {
		display: grid;
		gap: 10px;
	}
	.login label {
		font: 500 10.5px var(--mono);
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: var(--mute);
	}
	.back {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		margin-top: 22px;
		font: 500 10.5px var(--mono);
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: var(--mute);
		text-decoration: none;
	}
	.back:hover {
		color: var(--ink);
	}
	.err {
		margin: 0;
		color: var(--seal);
		font: 12px var(--mono);
	}

	/* ---------- console ---------- */
	.console {
		width: min(1440px, 96vw);
		margin: 0 auto;
		border: 1px solid var(--line-strong);
		background: var(--paper);
	}
	.topbar {
		display: flex;
		flex-wrap: wrap;
		justify-content: space-between;
		align-items: center;
		gap: 10px 20px;
		padding: 10px 16px;
		border-bottom: 1px solid var(--line-strong);
		background: var(--card);
	}
	.tb-left,
	.tb-right {
		display: flex;
		align-items: center;
		gap: 10px;
	}
	.tb-right form {
		margin: 0;
	}
	.pill {
		padding: 2px 8px;
		background: var(--accent);
		color: #fff;
		font: 500 10.5px var(--mono);
		letter-spacing: 0.05em;
		text-transform: uppercase;
	}
	.keys {
		display: flex;
		align-items: center;
		gap: 4px;
		font: 10.5px var(--mono);
		color: var(--mute);
	}
	@media (max-width: 1180px) {
		.keys {
			display: none;
		}
	}
	.banner {
		display: flex;
		justify-content: space-between;
		margin: 0;
		padding: 8px 16px;
		background: var(--seal);
		color: #fff;
		font: 12px var(--mono);
	}
	.banner button {
		background: none;
		border: 0;
		color: inherit;
	}
	.panes {
		display: grid;
		grid-template-columns: 250px minmax(300px, 400px) minmax(0, 1fr);
		height: calc(100vh - 140px);
		min-height: 560px;
	}
	.panes > * {
		min-width: 0;
		overflow-y: auto;
	}
	.pane-head {
		display: flex;
		justify-content: space-between;
		align-items: center;
		padding: 12px 14px;
		border-bottom: 1px solid var(--line);
	}

	/* rooms pane */
	.rooms {
		border-right: 1px solid var(--line-strong);
	}
	.new {
		display: grid;
		gap: 8px;
		padding: 14px;
		border-bottom: 1px solid var(--line);
		background: var(--card);
		animation: drop 0.25s var(--ease);
	}
	@keyframes drop {
		from {
			opacity: 0;
			transform: translateY(-6px);
		}
	}
	.new input {
		font-size: 14px;
		padding: 8px 10px;
	}
	.check {
		display: flex;
		align-items: center;
		gap: 6px;
		font: 11px var(--mono);
		color: var(--mute);
	}
	.check input {
		accent-color: var(--accent);
	}
	.row {
		display: flex;
		gap: 6px;
	}
	.rooms ul {
		list-style: none;
		margin: 0;
		padding: 0;
	}
	.room {
		position: relative;
		display: grid;
		gap: 6px;
		width: 100%;
		padding: 12px 40px 12px 14px;
		background: none;
		border: 0;
		border-bottom: 1px solid var(--line);
		border-left: 2px solid transparent;
		color: var(--ink);
		text-align: left;
		transition: background-color 0.2s;
	}
	.room:hover {
		background: var(--card);
	}
	.room.on {
		background: var(--card);
		border-left-color: var(--accent);
	}
	.rn {
		font: 400 15px/1.3 var(--sans);
	}
	.rm {
		display: flex;
		flex-wrap: wrap;
		gap: 4px;
	}
	.b {
		font: normal 500 9.5px var(--mono);
		letter-spacing: 0.05em;
		text-transform: uppercase;
		padding: 1px 5px;
		border: 1px solid var(--line-strong);
		color: var(--mute);
	}
	.b.cur {
		color: var(--accent);
		border-color: var(--accent);
	}
	.b.live {
		color: var(--ok);
		border-color: var(--ok);
	}
	.b.pub {
		color: var(--ink);
		border-color: var(--ink);
	}
	.count {
		position: absolute;
		right: 12px;
		top: 12px;
		min-width: 20px;
		padding: 1px 5px;
		background: var(--accent);
		color: #fff;
		font: 500 10.5px var(--mono);
		text-align: center;
	}
	.muted {
		padding: 14px;
		font: 12px var(--mono);
		color: var(--mute);
	}

	/* queue pane */
	.queue {
		display: flex;
		flex-direction: column;
		border-right: 1px solid var(--line-strong);
	}
	.room-head {
		display: grid;
		gap: 12px;
		padding: 16px;
		border-bottom: 1px solid var(--line-strong);
	}
	.title {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		width: fit-content;
		max-width: 100%;
		padding: 0;
		background: none;
		border: 0;
		color: var(--ink);
		font: 400 22px/1.15 var(--sans);
		letter-spacing: -0.02em;
		text-align: left;
	}
	.title :global(svg) {
		flex: none;
		color: var(--mute);
		opacity: 0;
		transition: opacity 0.2s;
	}
	.title:hover :global(svg) {
		opacity: 1;
	}
	.rename {
		display: flex;
		gap: 6px;
	}
	.rename input {
		font-size: 16px;
		padding: 6px 10px;
	}
	.switches {
		display: flex;
		flex-wrap: wrap;
		gap: 6px 14px;
	}
	.switch {
		display: inline-flex;
		align-items: center;
		gap: 7px;
		padding: 0;
		background: none;
		border: 0;
		color: var(--mute);
		font: 500 10.5px var(--mono);
		letter-spacing: 0.06em;
		text-transform: uppercase;
		transition: color 0.2s;
	}
	.switch.on {
		color: var(--ink);
	}
	.track {
		position: relative;
		width: 26px;
		height: 14px;
		border: 1px solid var(--line-strong);
		transition:
			background-color 0.25s,
			border-color 0.25s;
	}
	.knob {
		position: absolute;
		top: 2px;
		left: 2px;
		width: 8px;
		height: 8px;
		background: var(--mute);
		transition:
			transform 0.25s var(--ease),
			background-color 0.25s;
	}
	.switch.on .track {
		background: var(--accent);
		border-color: var(--accent);
	}
	.switch.on .knob {
		background: #fff;
		transform: translateX(12px);
	}
	.room-actions {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 6px;
	}
	.confirm {
		font: 11px var(--mono);
		color: var(--seal);
	}
	.tabs {
		display: flex;
		border-bottom: 1px solid var(--line);
	}
	.tabs button {
		flex: 1;
		padding: 10px 4px;
		background: none;
		border: 0;
		border-bottom: 2px solid transparent;
		margin-bottom: -1px;
		color: var(--mute);
		font: 500 10.5px var(--mono);
		letter-spacing: 0.05em;
		text-transform: uppercase;
		transition:
			color 0.2s,
			border-color 0.25s;
	}
	.tabs button:hover {
		color: var(--ink);
	}
	.tabs button.on {
		color: var(--ink);
		border-bottom-color: var(--accent);
	}
	.tabs span {
		margin-left: 3px;
		opacity: 0.6;
	}
	.search {
		display: flex;
		align-items: center;
		gap: 8px;
		padding: 0 14px;
		border-bottom: 1px solid var(--line);
		color: var(--mute);
	}
	.search input {
		border: 0;
		background: none;
		padding: 9px 0;
		font-size: 13.5px;
	}
	.list {
		list-style: none;
		margin: 0;
		padding: 0;
		overflow-y: auto;
		flex: 1;
	}
	.row-li {
		position: relative;
	}
	.row-acts {
		position: absolute;
		right: 10px;
		bottom: 9px;
		display: flex;
		gap: 4px;
		opacity: 0;
		transform: translateX(4px);
		transition:
			opacity 0.2s,
			transform 0.25s var(--ease);
	}
	.row-li:hover .row-acts,
	.row-li:focus-within .row-acts,
	.row-acts.armed {
		opacity: 1;
		transform: none;
	}
	@media (hover: none) {
		.row-acts {
			opacity: 1;
			transform: none;
		}
	}
	.ra {
		display: inline-flex;
		align-items: center;
		gap: 4px;
		height: 26px;
		min-width: 26px;
		justify-content: center;
		padding: 0 6px;
		background: var(--paper);
		border: 1px solid var(--line-strong);
		color: var(--ink-2);
		font: 500 10px var(--mono);
		letter-spacing: 0.05em;
		text-transform: uppercase;
		transition:
			border-color 0.2s,
			color 0.2s,
			background-color 0.2s;
	}
	.ra:hover {
		border-color: var(--ink);
		color: var(--ink);
	}
	.ra.del:hover {
		border-color: var(--seal);
		color: var(--seal);
	}
	.armed .ra.del {
		background: var(--seal);
		border-color: var(--seal);
		color: #fff;
	}
	.hid-tag {
		padding: 0 4px;
		border: 1px solid var(--line-strong);
		text-transform: uppercase;
		font-size: 9.5px;
	}
	.item {
		position: relative;
		display: grid;
		gap: 5px;
		width: 100%;
		padding: 12px 14px 13px 16px;
		background: none;
		border: 0;
		border-bottom: 1px solid var(--line);
		color: var(--ink);
		text-align: left;
		transition: background-color 0.15s;
	}
	.item::before {
		content: '';
		position: absolute;
		left: 0;
		top: 0;
		bottom: 0;
		width: 2px;
		background: var(--accent);
		transform: scaleY(0);
		transition: transform 0.25s var(--ease);
	}
	.item:hover {
		background: var(--card);
	}
	.item.on {
		background: var(--card);
	}
	.item.on::before {
		transform: scaleY(1);
	}
	.item.saved {
		animation: flash 1.2s var(--ease);
	}
	@keyframes flash {
		from {
			background: rgb(18 161 80 / 0.16);
		}
	}
	.item.hid {
		opacity: 0.55;
	}
	.im {
		display: flex;
		align-items: center;
		gap: 8px;
		font: 10.5px var(--mono);
		color: var(--mute);
	}
	.alias {
		color: var(--accent);
	}
	.draft {
		padding: 0 4px;
		border: 1px dashed var(--accent);
		color: var(--accent);
		text-transform: uppercase;
		font-size: 9.5px;
	}
	.dot {
		margin-left: auto;
		width: 7px;
		height: 7px;
		background: var(--accent);
	}
	.dot.answered {
		background: var(--ok);
	}
	.dot.hidden-dot {
		background: var(--mute);
	}
	.it {
		font: 400 14.5px/1.45 var(--sans);
		display: -webkit-box;
		-webkit-line-clamp: 2;
		line-clamp: 2;
		-webkit-box-orient: vertical;
		overflow: hidden;
		overflow-wrap: anywhere;
	}
	.ia {
		font-size: 13px;
		line-height: 1.45;
		color: var(--mute);
		display: -webkit-box;
		-webkit-line-clamp: 1;
		line-clamp: 1;
		-webkit-box-orient: vertical;
		overflow: hidden;
	}
	.empty {
		padding: 28px 16px;
		font: 12px var(--mono);
		color: var(--mute);
		text-align: center;
	}
	.empty.big {
		padding: 60px 20px;
	}

	/* answer pane */
	.pane {
		background:
			linear-gradient(to right, var(--grid) 1px, transparent 1px) 0 0 / 48px 48px,
			linear-gradient(to bottom, var(--grid) 1px, transparent 1px) 0 0 / 48px 48px,
			var(--paper);
	}
	.pane-inner {
		max-width: 760px;
		padding: 22px clamp(18px, 3vw, 40px) 40px;
		animation: enter 0.3s var(--ease);
	}
	@keyframes enter {
		from {
			opacity: 0;
			transform: translateY(6px);
		}
	}
	.pane-top {
		display: flex;
		justify-content: space-between;
		align-items: center;
	}
	.nav {
		display: flex;
		gap: 4px;
	}
	.meta {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
		margin-top: 14px;
		font: 11px var(--mono);
		color: var(--mute);
	}
	.sep {
		opacity: 0.5;
	}
	.warn {
		color: var(--seal);
	}
	.question {
		margin: 14px 0 26px;
		font: 400 clamp(21px, 2.2vw, 28px) / 1.35 var(--sans);
		letter-spacing: -0.02em;
		white-space: pre-wrap;
		overflow-wrap: anywhere;
	}
	.editor {
		position: relative;
		background: var(--card);
		border: 1px solid var(--line-strong);
		transition: border-color 0.2s;
	}
	.editor:focus-within {
		border-color: var(--ink);
	}
	.editor.dirty::before {
		content: '';
		position: absolute;
		left: -1px;
		top: -1px;
		bottom: -1px;
		width: 2px;
		background: var(--accent);
	}
	.ed-head {
		display: flex;
		justify-content: space-between;
		padding: 10px 14px;
		border-bottom: 1px solid var(--line);
	}
	.cnt {
		font: 10.5px var(--mono);
		color: var(--mute);
	}
	.cnt.over {
		color: var(--seal);
	}
	.editor textarea {
		display: block;
		border: 0;
		background: none;
		resize: none;
		min-height: 160px;
		padding: 14px;
		font: 300 16.5px/1.6 var(--sans);
	}
	.ed-foot {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 8px;
		padding: 10px;
		border-top: 1px solid var(--line);
	}
	.saved-note {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		margin-left: auto;
		font: 11px var(--mono);
		color: var(--ok);
	}
	.tools {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 6px;
		margin-top: 16px;
	}
	.pane-empty {
		display: grid;
		justify-items: start;
		gap: 6px;
		padding: 60px clamp(18px, 3vw, 40px);
	}
	.big-num {
		font: 300 72px/1 var(--sans);
		letter-spacing: -0.04em;
	}
	.pane-empty p {
		margin: 10px 0 0;
		color: var(--mute);
		font-size: 14px;
	}

	@media (max-width: 980px) {
		.panes {
			grid-template-columns: 1fr;
			height: auto;
		}
		.panes > * {
			overflow: visible;
		}
		.rooms,
		.queue {
			border-right: 0;
			border-bottom: 1px solid var(--line-strong);
		}
		.rooms ul {
			display: flex;
			overflow-x: auto;
		}
		.room {
			min-width: 200px;
			border-right: 1px solid var(--line);
		}
		.list {
			max-height: 55vh;
		}
	}
</style>
