<script lang="ts">
	import type { PublicQA } from '$lib/ask/shared';
	import QACard from './QACard.svelte';

	let { qa, onshare = null }: { qa: PublicQA[]; onshare?: ((q: PublicQA) => void) | null } = $props();
	const answered = $derived(qa.filter((q) => q.answer));
	const waiting = $derived(qa.filter((q) => !q.answer));
	let showWaiting = $state(false);
</script>

<div class="cards">
	{#each answered as q (q.id)}
		<QACard questions={[q.text]} answer={q.answer} permalink="/ask/q/{q.id}" onshare={onshare ? () => onshare(q) : null} />
	{/each}
</div>
{#if waiting.length}
	<button class="toggle" aria-expanded={showWaiting} onclick={() => (showWaiting = !showWaiting)}>
		<span class="plus" class:open={showWaiting}></span>
		{waiting.length} still waiting for an answer
	</button>
	{#if showWaiting}
		<div class="cards">
			{#each waiting as q (q.id)}
				<QACard questions={[q.text]} answer={null} />
			{/each}
		</div>
	{/if}
{/if}
{#if !qa.length}<p class="empty">No questions yet.</p>{/if}

<style>
	.cards {
		columns: 2 320px;
		column-gap: 12px;
	}
	.toggle {
		display: inline-flex;
		align-items: center;
		gap: 10px;
		margin: 6px 0 12px;
		padding: 0;
		background: none;
		border: 0;
		color: var(--mute);
		font: 500 11px var(--mono);
		letter-spacing: 0.06em;
		text-transform: uppercase;
		cursor: pointer;
		transition: color 0.2s;
	}
	.toggle:hover {
		color: var(--ink);
	}
	.plus {
		position: relative;
		width: 11px;
		height: 11px;
	}
	.plus::before,
	.plus::after {
		content: '';
		position: absolute;
		inset: 5px 0 auto;
		height: 1px;
		background: currentColor;
		transition: transform 0.3s var(--ease);
	}
	.plus::after {
		transform: rotate(90deg);
	}
	.plus.open::after {
		transform: rotate(0deg);
	}
	.empty {
		color: var(--mute);
		font: 12px var(--mono);
	}
</style>
