<script lang="ts">
	import { Download } from 'lucide-svelte';
	import { qr } from '@svelte-put/qr/img';
	import logo from '$lib/assets/logo/logo_black.png';

	let { id, size = 220 }: { id: string; size?: number } = $props();

	// The address the door scanner opens; printed tickets point here, so keep it stable
	const url = $derived(`https://dagmawi.dev/meetup/${id}`);
	let img = $state<HTMLImageElement>();

	function download() {
		if (!img?.src) return;
		const a = document.createElement('a');
		a.href = img.src;
		a.download = 'dagmawi-babi-meetup-ticket.png';
		a.click();
	}
</script>

<div class="flex flex-col items-center gap-3">
	<div class="rounded-lg bg-white p-2 ring-1 ring-black/10">
		{#key url}
			<img
				bind:this={img}
				use:qr={{
					data: url,
					logo,
					shape: 'circle',
					anchorInnerFill: 'black',
					anchorOuterFill: 'black',
					moduleFill: 'black',
					backgroundFill: 'white',
					width: size,
					height: size
				}}
				alt="Ticket QR code"
				width={size}
				height={size}
			/>
		{/key}
	</div>
	<button
		type="button"
		onclick={download}
		class="flex cursor-pointer items-center gap-2 rounded-full border border-neutral-300 px-4 py-1.5 text-xs font-semibold tracking-wide text-neutral-700 uppercase transition-colors hover:border-black hover:bg-black hover:text-white"
	>
		<Download size={14} /> Download ticket
	</button>
</div>
