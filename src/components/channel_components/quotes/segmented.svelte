<script lang="ts" generics="T extends string">
	// Segmented control with a sliding pill that follows the selected option.
	let {
		options,
		value = $bindable(),
		label,
		size = 'md'
	}: {
		options: { v: T; label: string; count?: number; eth?: boolean }[];
		value: T;
		label: string;
		size?: 'sm' | 'md';
	} = $props();

	let el: HTMLDivElement | undefined = $state();
	let pill = $state({ x: 0, w: 0 });

	function place() {
		const b = el?.querySelector<HTMLElement>(`[data-v="${CSS.escape(value)}"]`);
		if (b) pill = { x: b.offsetLeft, w: b.offsetWidth };
	}
	$effect(() => {
		void value;
		void options.length;
		place();
	});
	$effect(() => {
		if (!el || typeof ResizeObserver === 'undefined') return;
		const ro = new ResizeObserver(place);
		ro.observe(el);
		document.fonts?.ready.then(place);
		return () => ro.disconnect();
	});

	function onKey(e: KeyboardEvent) {
		if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
		e.preventDefault();
		const i = options.findIndex((o) => o.v === value);
		const n = options[(i + (e.key === 'ArrowRight' ? 1 : -1) + options.length) % options.length];
		value = n.v;
		el?.querySelector<HTMLElement>(`[data-v="${CSS.escape(n.v)}"]`)?.focus();
	}
</script>

<div class="seg {size}" role="radiogroup" aria-label={label} bind:this={el} onkeydown={onKey} tabindex="-1">
	<span class="pill" class:ready={pill.w > 0} style="--x:{pill.x}px;--w:{pill.w}px" aria-hidden="true"></span>
	{#each options as o (o.v)}
		<button
			type="button"
			role="radio"
			aria-checked={value === o.v}
			tabindex={value === o.v ? 0 : -1}
			data-v={o.v}
			class:on={value === o.v}
			class:eth={o.eth}
			onclick={() => (value = o.v)}
		>
			{o.label}{#if o.count !== undefined}<span class="n">{o.count}</span>{/if}
		</button>
	{/each}
</div>

<style>
	.seg {
		position: relative;
		display: inline-flex;
		flex-shrink: 0;
		padding: 3px;
		border-radius: 999px;
		border: 1px solid var(--line);
		background: var(--wash);
		outline: none;
	}
	.pill {
		position: absolute;
		top: 3px;
		bottom: 3px;
		left: 0;
		width: var(--w);
		transform: translateX(var(--x));
		border-radius: 999px;
		background: var(--ink);
		opacity: 0;
		transition:
			transform 0.45s cubic-bezier(0.3, 1.25, 0.4, 1),
			width 0.45s cubic-bezier(0.3, 1.25, 0.4, 1);
	}
	.pill.ready {
		opacity: 1;
	}
	button {
		position: relative;
		z-index: 1;
		display: inline-flex;
		align-items: baseline;
		gap: 6px;
		height: 32px;
		padding: 0 14px;
		border: 0;
		border-radius: 999px;
		background: none;
		color: var(--muted);
		font: 500 13px/32px var(--sans);
		white-space: nowrap;
		cursor: pointer;
		transition:
			color 0.3s,
			transform 0.15s var(--ease);
	}
	.sm button {
		height: 28px;
		padding: 0 11px;
		font-size: 12px;
		line-height: 28px;
	}
	button:hover {
		color: var(--ink);
	}
	button:active {
		transform: scale(0.94);
	}
	button.on {
		color: var(--bg);
	}
	button:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: 2px;
	}
	.eth {
		font-family: var(--eth);
	}
	.n {
		font: 400 10px/1 var(--mono);
		opacity: 0.6;
	}
	@media (prefers-reduced-motion: reduce) {
		.pill {
			transition: none;
		}
	}
</style>
