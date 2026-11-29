<script lang="ts">
	// A hairline Latin cross, the page's one ornament.
	let { size = 18, class: klass = '' }: { size?: number; class?: string } = $props();
</script>

<svg
	class={klass}
	width={size * 0.7}
	height={size}
	viewBox="0 0 14 20"
	fill="none"
	stroke="currentColor"
	stroke-width="1"
	stroke-linecap="square"
	aria-hidden="true"
>
	<path d="M7 0.5v19M1.5 6h11" />
</svg>
