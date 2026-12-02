<script lang="ts">
	import type { Snippet } from 'svelte';
	let { index, label, title, id, children }: { index: string; label: string; title?: string; id?: string; children?: Snippet } =
		$props();
</script>

<header class="sh">
	<div class="tag"><span class="i">{index}</span><span class="l">{label}</span></div>
	{#if title}<h2 {id}>{title}</h2>{/if}
	{#if children}<div class="side">{@render children()}</div>{/if}
</header>

<style>
	.sh {
		display: grid;
		grid-template-columns: minmax(0, 3fr) minmax(0, 6fr) minmax(0, 3fr);
		align-items: end;
		gap: 12px 24px;
		padding: 14px 0 18px;
		border-top: 1px solid var(--ink);
	}
	.tag {
		display: flex;
		gap: 10px;
		font: 500 11px var(--mono);
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: var(--mute);
		align-self: start;
	}
	.i {
		color: var(--accent);
	}
	h2 {
		margin: 0;
		font: 400 clamp(22px, 2.4vw, 30px) / 1.15 var(--sans);
		letter-spacing: -0.02em;
	}
	.side {
		justify-self: end;
	}
	@media (max-width: 760px) {
		.sh {
			grid-template-columns: 1fr;
		}
		.side {
			justify-self: start;
		}
	}
</style>
