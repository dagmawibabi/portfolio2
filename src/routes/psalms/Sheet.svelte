<script lang="ts">
	import { untrack } from 'svelte';
	import { BookOpen, ChevronLeft, ChevronRight, Check, PenLine, Share, X } from 'lucide-svelte';
	import {
		TOTAL,
		findVersion,
		formatDate,
		loadPsalm,
		type Language,
		type Passage
	} from '$lib/psalms';
	import { isVerse } from './card';
	import ShareCards from './ShareCards.svelte';

	type Props = {
		psalm: number | null;
		date: string;
		done: boolean;
		version: string;
		languages: Language[];
		/** False while the YouVersion list is still on its way */
		ready: boolean;
		reflection: string;
		saved: boolean;
		onreflect: (psalm: number, html: string) => void;
		ontoggle: () => void;
		onversion: (id: string) => void;
		ongo: (psalm: number) => void;
		onclose: () => void;
	};
	let {
		psalm,
		date,
		done,
		version,
		languages,
		ready,
		reflection,
		saved,
		onreflect,
		ontoggle,
		onversion,
		ongo,
		onclose
	}: Props = $props();

	let dialog: HTMLDialogElement;
	let scroller: HTMLDivElement;
	let passage = $state.raw<Passage | null>(null);
	let failed = $state(false);
	let attempt = $state(0);
	let writing = $state(false);
	let sharing = $state(false);
	/** The verse picked for the share card; without one the card uses the psalm's key verse */
	let chosen = $state<number | null>(null);
	let pressedBackdrop = false;

	// The editor is a big download, so it only loads once someone reflects
	const editor = () => import('./Reflection.svelte');
	let loading = $state.raw<ReturnType<typeof editor> | null>(null);

	$effect(() => {
		if (writing && !loading) loading = editor();
	});

	// Where there's room for both, open a psalm with its reflection beside it
	$effect(() => {
		if (!psalm) writing = false;
		else if (untrack(() => reflection) && matchMedia('(min-width: 900px)').matches) writing = true;
	});

	const current = $derived(findVersion(languages, version));
	const currentId = $derived(current.id);
	// Don't show the default version while the reader's own choice may still turn up
	const waiting = $derived(!ready && currentId !== version);

	$effect(() => {
		if (psalm && !dialog.open) dialog.showModal();
		else if (!psalm && dialog.open) dialog.close();
	});

	$effect(() => {
		void psalm;
		chosen = null;
	});

	// Each block's verse, as a verse interrupted by a heading carries on without a number
	const verseOf = $derived.by(() => {
		let verse = 0;
		return (passage?.blocks ?? []).map((b) => {
			if (b.type === 'verse' && b.number !== '') verse = parseInt(String(b.number));
			return verse;
		});
	});
	const isChosen = (i: number) => {
		const block = passage?.blocks[i];
		if (!chosen || block?.type !== 'verse') return false;
		return block.number === '' ? verseOf[i] === chosen : isVerse(block.number, chosen);
	};
	const lastChosen = $derived(passage?.blocks.findLastIndex((_, i) => isChosen(i)) ?? -1);

	/** Under a verse at the bottom of the sheet, the button would open out of sight */
	const reveal = (node: HTMLElement) => node.scrollIntoView({ block: 'nearest' });

	function choose(i: number) {
		// Dragging over the text to select it isn't a click on the verse
		if (getSelection()?.isCollapsed === false) return;
		chosen = isChosen(i) ? null : verseOf[i] || null;
	}

	$effect(() => {
		void attempt;
		if (!psalm) return;
		void currentId; // reload for a new version, not when the list merely refreshes
		passage = null;
		failed = false;
		scroller.scrollTop = 0;
		if (waiting) return;
		let stale = false;
		loadPsalm(
			untrack(() => current),
			psalm
		).then(
			(p) => !stale && (passage = p),
			() => !stale && (failed = true)
		);
		return () => (stale = true);
	});

	function onkeydown(e: KeyboardEvent) {
		// Arrow keys belong to the version list and the editor while they're in use
		if (!psalm || (e.target as HTMLElement).closest('select, .reflection')) return;
		if (e.key === 'ArrowLeft' && psalm > 1) ongo(psalm - 1);
		if (e.key === 'ArrowRight' && psalm < TOTAL) ongo(psalm + 1);
	}
</script>

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
<dialog
	bind:this={dialog}
	aria-labelledby="psalm-title"
	{onclose}
	{onkeydown}
	class:writing
	onpointerdown={(e) => (pressedBackdrop = e.target === dialog)}
	onclick={(e) => {
		// Selecting text and letting go outside the sheet isn't a click on the backdrop
		if (e.target === dialog && pressedBackdrop) dialog.close();
	}}
>
	<div class="sheet">
		<header>
			<div>
				<h2 id="psalm-title">Psalm {psalm}</h2>
				<p class="dim">{formatDate(date, { weekday: 'long', month: 'long', day: 'numeric' })}</p>
			</div>
			<div class="corner">
				<button class="share" disabled={!passage} onclick={() => (sharing = true)}>
					<Share size={18} /> Share
				</button>
				<button class="icon" aria-label="Close" onclick={() => dialog.close()}>
					<X size={22} />
				</button>
			</div>
		</header>

		<div class="body">
			<div class="reading">
				<select
					aria-label="Bible version"
					value={current.id}
					onchange={(e) => onversion(e.currentTarget.value)}
				>
					{#each languages as language (language.name)}
						<optgroup label={language.name}>
							{#each language.versions as v (v.id)}
								<option value={v.id}>{v.name}</option>
							{/each}
						</optgroup>
					{/each}
				</select>

				<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
				<div class="text" bind:this={scroller} tabindex="0" role="region" aria-label="Psalm text">
					{#if failed}
						<p>This psalm couldn't be loaded. Check your connection.</p>
						<button class="retry" onclick={() => attempt++}>Try again</button>
					{:else if !passage}
						<p class="dim" role="status">Loading…</p>
					{:else}
						<div lang={current.lang}>
							{#each passage.blocks as block, i (i)}
								{#if block.type === 'verse'}
									<!-- The number is the button for keyboards; the whole verse is the one to tap -->
									<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
									<div class="verse" class:chosen={isChosen(i)} onclick={() => choose(i)}>
										{#if block.number !== ''}
											<button
												class="number"
												aria-label="Verse {block.number}"
												aria-pressed={isChosen(i)}>{block.number}</button
											>
										{/if}
										{#each block.lines as line, j (j)}
											<p class:indent={line.indent} class:aside={line.aside}>{line.text}</p>
										{/each}
									</div>
									{#if i === lastChosen}
										<button class="use" use:reveal onclick={() => (sharing = true)}>
											<Share size={16} /> Share this verse
										</button>
									{/if}
								{:else if block.type === 'heading'}
									<h3>{block.text}</h3>
								{:else if block.type === 'subtitle'}
									<p class="aside">{block.text}</p>
								{:else}
									<div class="break"></div>
								{/if}
							{/each}
						</div>
						{#if passage.notice}<p class="notice">{passage.notice}</p>{/if}
					{/if}
				</div>
			</div>

			{#if writing && psalm && loading}
				<div class="writing-pane">
					{#await loading}
						<p class="pane-note dim" role="status">Loading…</p>
					{:then { default: Reflection }}
						{#key psalm}
							<Reflection {psalm} html={reflection} {saved} onchange={onreflect} />
						{/key}
					{:catch}
						<div class="pane-note">
							<p>The editor couldn't be loaded. Check your connection.</p>
							<button class="retry" onclick={() => (loading = editor())}>Try again</button>
						</div>
					{/await}
				</div>
			{/if}
		</div>

		<footer>
			<button
				class="icon"
				aria-label="Previous psalm"
				disabled={psalm === 1}
				onclick={() => psalm && ongo(psalm - 1)}><ChevronLeft size={22} /></button
			>
			<button class="mark" class:done aria-pressed={done} onclick={ontoggle}>
				{#if done}<Check size={18} /> Done{:else}Mark as done{/if}
			</button>
			<button class="reflect" aria-pressed={writing} onclick={() => (writing = !writing)}>
				<!-- On a phone the editor replaces the psalm, so the button leads back to it -->
				<span class="pen"><PenLine size={18} /> Reflect</span>
				<span class="book"><BookOpen size={18} /> Read</span>
			</button>
			<button
				class="icon"
				aria-label="Next psalm"
				disabled={psalm === TOTAL}
				onclick={() => psalm && ongo(psalm + 1)}><ChevronRight size={22} /></button
			>
		</footer>
	</div>
</dialog>

<!-- Outside the sheet, so its keys and clicks stay its own -->
{#if sharing && psalm && passage}
	<ShareCards
		{psalm}
		{passage}
		version={current}
		verse={chosen}
		onclose={() => (sharing = false)}
	/>
{/if}

<style>
	dialog {
		position: fixed;
		inset: 0 0 0 auto;
		width: min(480px, 100vw);
		height: 100dvh;
		max-width: none;
		max-height: none;
		margin: 0;
		padding: 0;
		border: 0;
		background: var(--bg);
		color: var(--fg);
		translate: 100% 0;
		transition:
			translate 0.28s cubic-bezier(0.22, 1, 0.36, 1),
			width 0.28s cubic-bezier(0.22, 1, 0.36, 1),
			overlay 0.28s allow-discrete,
			display 0.28s allow-discrete;
	}
	dialog[open] {
		translate: 0 0;
	}
	dialog::backdrop {
		background: rgb(0 0 0 / 0);
		transition:
			background 0.28s,
			overlay 0.28s allow-discrete,
			display 0.28s allow-discrete;
	}
	dialog[open]::backdrop {
		background: rgb(0 0 0 / 0.45);
	}
	@starting-style {
		dialog[open] {
			translate: 100% 0;
		}
		dialog[open]::backdrop {
			background: rgb(0 0 0 / 0);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		dialog,
		dialog::backdrop {
			transition: none;
		}
	}

	.sheet {
		display: flex;
		flex-direction: column;
		height: 100%;
		border-left: 1px solid var(--line);
	}
	header {
		display: flex;
		justify-content: space-between;
		align-items: flex-start;
		padding: 28px 20px 18px 28px;
	}
	h2 {
		font-size: 34px;
		font-weight: 600;
		line-height: 1.1;
		letter-spacing: -0.03em;
	}
	header p {
		margin-top: 6px;
		font-size: 15px;
	}
	.corner {
		display: flex;
		gap: 4px;
	}
	.share {
		display: flex;
		align-items: center;
		gap: 8px;
		height: 48px;
		padding: 0 14px;
		font-size: 16px;
		font-weight: 500;
	}
	.share:hover:not(:disabled) {
		background: var(--hover);
	}
	.share:disabled {
		opacity: 0.25;
		cursor: default;
	}
	.dim,
	.aside,
	.notice {
		color: var(--dim);
	}

	.body {
		display: flex;
		flex: 1;
		min-height: 0;
	}
	.reading {
		display: flex;
		flex: 1;
		flex-direction: column;
		min-width: 0;
	}
	.writing-pane {
		display: flex;
		flex: 1;
		min-width: 0;
	}
	.pane-note {
		padding: 24px 28px;
	}
	@media (min-width: 900px) {
		dialog.writing {
			width: min(1040px, 100vw);
		}
		.writing .reading {
			flex: 0 0 440px;
		}
		.writing-pane {
			border-left: 1px solid var(--line);
		}
	}
	@media (max-width: 899px) {
		.writing .reading {
			display: none;
		}
	}

	select {
		margin: 0 28px;
		padding: 10px 0;
		border: 0;
		border-block: 1px solid var(--line);
		border-radius: 0;
		background: var(--bg);
		color: var(--fg);
		font: inherit;
		font-size: 15px;
		cursor: pointer;
	}

	.text {
		flex: 1;
		overflow-y: auto;
		overscroll-behavior: contain;
		padding: 24px 28px 40px;
		font-size: 18px;
		line-height: 1.6;
	}
	[lang='am'],
	[lang='om-Ethi'] {
		line-height: 1.85;
	}
	h3 {
		margin: 20px 0 10px;
		font-weight: 600;
		line-height: 1.35;
	}
	h3:first-child {
		margin-top: 0;
	}
	.aside {
		margin-bottom: 8px;
		font-size: 15px;
	}
	.break {
		height: 14px;
	}
	.break:first-child {
		display: none;
	}
	.verse {
		position: relative;
		padding: 3px 12px 3px 44px;
		margin: 0 -12px;
		cursor: pointer;
	}
	.verse:hover,
	.verse.chosen {
		background: var(--hover);
	}
	.verse.chosen {
		box-shadow: inset 3px 0 var(--fg);
	}
	.use {
		display: flex;
		align-items: center;
		gap: 8px;
		height: 44px;
		margin: 8px 0 12px 32px;
		padding: 0 16px;
		border: 1.5px solid var(--fg);
		font-size: 15px;
		font-weight: 500;
	}
	.use:hover {
		background: var(--hover);
	}
	.number {
		position: absolute;
		left: 12px;
		color: var(--dim);
		font-size: 13px;
		line-height: 29px;
		font-variant-numeric: tabular-nums;
	}
	.indent {
		padding-left: 20px;
	}
	.notice {
		margin-top: 28px;
		font-size: 13px;
		line-height: 1.5;
	}
	.retry {
		margin-top: 10px;
		text-decoration: underline;
		text-underline-offset: 4px;
	}

	footer {
		display: flex;
		gap: 8px;
		padding: 14px 20px calc(14px + env(safe-area-inset-bottom));
		border-top: 1px solid var(--line);
	}
	button {
		cursor: pointer;
	}
	.icon {
		display: grid;
		place-items: center;
		width: 48px;
		height: 48px;
		flex: none;
	}
	.icon:hover:not(:disabled) {
		background: var(--hover);
	}
	.icon:disabled {
		opacity: 0.25;
		cursor: default;
	}
	.mark,
	.reflect {
		flex: 1;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 8px;
		height: 48px;
		border: 1.5px solid var(--fg);
		font-size: 16px;
		font-weight: 500;
	}
	.reflect span {
		display: flex;
		align-items: center;
		gap: 8px;
	}
	.reflect .book {
		display: none;
	}
	@media (max-width: 899px) {
		.reflect[aria-pressed='true'] .pen {
			display: none;
		}
		.reflect[aria-pressed='true'] .book {
			display: flex;
		}
	}
	@media (min-width: 900px) {
		.reflect[aria-pressed='true'] {
			background: var(--hover);
		}
	}
	.reflect:hover,
	.mark:hover {
		background: var(--hover);
	}
	.mark.done {
		background: var(--fg);
		color: var(--bg);
	}
	:is(button, select, .text):focus-visible {
		outline: 2px solid var(--fg);
		outline-offset: -4px;
	}
	.mark.done:focus-visible {
		outline-color: var(--bg);
	}
</style>
