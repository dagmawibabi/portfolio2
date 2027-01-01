<!-- One psalm's share card in light and dark, each ready to copy, download or send. -->
<script lang="ts">
	import { onMount } from 'svelte';
	import { Check, Copy, Download, Share, X } from 'lucide-svelte';
	import type { Passage, Version } from '$lib/psalms';
	import { makeCard, type Theme } from './card';

	type Props = {
		psalm: number;
		passage: Passage;
		version: Version;
		/** The verse the reader picked, or null for the psalm's key verse */
		verse: number | null;
		onclose: () => void;
	};
	let { psalm, passage, version, verse, onclose }: Props = $props();

	type Card = { theme: Theme; file: File; url: string };
	const THEMES: Theme[] = ['light', 'dark'];

	let dialog: HTMLDialogElement;
	let cards = $state.raw<Card[]>([]);
	let failed = $state(false);
	let copied = $state<Theme | null>(null);
	let message = $state('');
	let canCopy = $state(false);
	let canShare = $state(false);
	let pressedBackdrop = false;

	onMount(() => {
		dialog.showModal();
		canCopy = typeof ClipboardItem !== 'undefined' && !!navigator.clipboard?.write;
		let gone = false;
		make();
		return () => {
			gone = true;
			cards.forEach((c) => URL.revokeObjectURL(c.url));
		};

		async function make() {
			try {
				const files = await Promise.all(
					THEMES.map(async (theme) => {
						const blob = await makeCard(psalm, passage, version, verse, theme);
						const name = `psalm-${String(psalm).padStart(3, '0')}-${theme}.png`;
						return new File([blob], name, { type: 'image/png' });
					})
				);
				if (gone) return;
				canShare = !!navigator.canShare?.({ files: [files[0]] });
				cards = files.map((file, i) => ({
					theme: THEMES[i],
					file,
					url: URL.createObjectURL(file)
				}));
			} catch {
				failed = true;
			}
		}
	});

	async function copy(card: Card) {
		message = '';
		try {
			await navigator.clipboard.write([new ClipboardItem({ 'image/png': card.file })]);
			copied = card.theme;
			setTimeout(() => (copied = null), 2000);
		} catch {
			message = "Your browser wouldn't copy the image. Download it instead.";
		}
	}

	async function share(card: Card) {
		message = '';
		try {
			await navigator.share({ files: [card.file] });
		} catch (error) {
			if ((error as Error).name !== 'AbortError') {
				message = "The image couldn't be shared. Download it instead.";
			}
		}
	}
</script>

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
<dialog
	bind:this={dialog}
	aria-labelledby="share-title"
	{onclose}
	onpointerdown={(e) => (pressedBackdrop = e.target === dialog)}
	onclick={(e) => {
		if (e.target === dialog && pressedBackdrop) dialog.close();
	}}
>
	<div class="panel">
		<header>
			<h2 id="share-title">Share Psalm {psalm}{verse ? `:${verse}` : ''}</h2>
			<button class="close" aria-label="Close" onclick={() => dialog.close()}
				><X size={22} /></button
			>
		</header>

		{#if failed}
			<p role="alert">The images couldn't be made. Close this and try again.</p>
		{:else}
			<div class="cards">
				{#each THEMES as theme, i (theme)}
					{@const card = cards[i]}
					{@const label = theme === 'light' ? 'Light' : 'Dark'}
					<section aria-label={label}>
						<div class="preview {theme}">
							{#if card}
								<img src={card.url} alt="Psalm {psalm} card, {theme}" width="3840" height="2160" />
							{/if}
						</div>
						<div class="actions">
							{#if canCopy}
								<button disabled={!card} onclick={() => copy(card)}>
									{#if copied === theme}<Check size={18} /> Copied{:else}<Copy size={18} /> Copy{/if}
								</button>
							{/if}
							<a href={card?.url} download={card?.file.name} aria-disabled={!card}>
								<Download size={18} /> Download
							</a>
							{#if canShare}
								<button onclick={() => share(card)}><Share size={18} /> Share</button>
							{/if}
						</div>
					</section>
				{/each}
			</div>
		{/if}
		<p class="message" role="status">{message}</p>
	</div>
</dialog>

<style>
	dialog {
		width: min(1120px, calc(100vw - 32px));
		max-width: none;
		max-height: calc(100dvh - 32px);
		margin: auto;
		padding: 0;
		border: 1px solid var(--line);
		background: var(--bg);
		color: var(--fg);
		overflow-y: auto;
		overscroll-behavior: contain;
	}
	dialog::backdrop {
		background: rgb(0 0 0 / 0.45);
	}
	.panel {
		padding: 20px 28px 12px;
	}
	header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		margin-bottom: 16px;
	}
	h2 {
		font-size: 26px;
		font-weight: 600;
		letter-spacing: -0.03em;
	}
	.close {
		display: grid;
		place-items: center;
		width: 48px;
		height: 48px;
		margin-right: -13px;
	}
	.cards {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 28px;
	}
	.preview {
		aspect-ratio: 16 / 9;
		border: 1px solid var(--line);
	}
	.preview.light {
		background: #fff;
	}
	.preview.dark {
		background: #000;
	}
	img {
		display: block;
		width: 100%;
		height: 100%;
	}
	.actions {
		display: flex;
		gap: 8px;
		margin-top: 12px;
	}
	.actions > * {
		display: flex;
		flex: 1;
		align-items: center;
		justify-content: center;
		gap: 8px;
		height: 48px;
		border: 1.5px solid var(--fg);
		font-size: 16px;
		font-weight: 500;
	}
	button {
		cursor: pointer;
	}
	:is(button, a):hover:not(:disabled) {
		background: var(--hover);
	}
	button:disabled,
	a[aria-disabled='true'] {
		opacity: 0.25;
		cursor: default;
	}
	:is(button, a):focus-visible {
		outline: 2px solid var(--fg);
		outline-offset: -4px;
	}
	.message {
		min-height: 24px;
		margin-top: 12px;
		font-size: 15px;
	}
	@media (max-width: 760px) {
		.panel {
			padding: 12px 16px;
		}
		.cards {
			grid-template-columns: 1fr;
		}
		.actions > * {
			flex: 1 1 auto;
			gap: 6px;
			font-size: 15px;
		}
	}
</style>
