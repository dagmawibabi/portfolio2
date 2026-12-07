<script lang="ts">
	import type { Snippet } from 'svelte';
	import { BadgeCheck, Clock, Hourglass } from 'lucide-svelte';
	import logo from '$lib/assets/logo/logo_black.png';
	import TicketQr from './ticket_qr.svelte';

	type Status = 'pending' | 'accepted' | 'confirmed';
	let {
		id,
		fullname,
		occupation,
		attendanceType,
		status,
		showQr = true,
		children
	}: {
		id: string;
		fullname: string;
		occupation: string;
		attendanceType: string;
		status: Status;
		showQr?: boolean;
		children?: Snippet;
	} = $props();

	const STATUS = {
		confirmed: { label: 'Confirmed', note: "You're all set. Can't wait to see you!", icon: BadgeCheck, tone: 'bg-emerald-500 text-black' },
		accepted: { label: 'Accepted', note: 'Your seat is held. Confirm below so we know you are coming.', icon: Clock, tone: 'bg-amber-300 text-black' },
		pending: { label: 'Not accepted', note: "Sorry, we've reached maximum capacity.", icon: Hourglass, tone: 'bg-neutral-800 text-white' }
	} as const;
	const s = $derived(STATUS[status]);
	const code = $derived(id.slice(-6).toUpperCase());
</script>

<article class="font-lexend w-full max-w-md overflow-hidden rounded-2xl bg-white text-black shadow-2xl shadow-black/40">
	<!-- status: the first thing door staff see after scanning -->
	<div class="flex items-center gap-2 px-6 py-3 text-sm font-semibold {s.tone}" role="status">
		<s.icon size={18} />
		{s.label}
	</div>

	<div class="px-6 pt-5 pb-6">
		<div class="flex items-center justify-between gap-3 text-xs tracking-wide text-neutral-500 uppercase">
			<span class="flex items-center gap-2">
				<img src={logo} alt="" width="22" height="22" />
				Dagmawi Babi's Meetup · 2026
			</span>
			<span class="font-mono">#{code}</span>
		</div>

		<h1 class="mt-5 text-3xl leading-tight font-semibold break-words">{fullname}</h1>
		{#if occupation}
			<p class="mt-1 text-neutral-600">{occupation}</p>
		{/if}
		<span class="mt-3 inline-block rounded-full border border-black px-3 py-0.5 text-xs font-semibold tracking-wide uppercase">
			{attendanceType}
		</span>

		<p class="mt-5 text-sm text-neutral-600">{s.note}</p>
		{@render children?.()}
	</div>

	{#if showQr}
		<!-- perforation -->
		<div class="relative">
			<div class="absolute top-1/2 -left-3 size-6 -translate-y-1/2 rounded-full bg-neutral-900"></div>
			<div class="absolute top-1/2 -right-3 size-6 -translate-y-1/2 rounded-full bg-neutral-900"></div>
			<div class="mx-6 border-t-2 border-dashed border-neutral-200"></div>
		</div>
		<div class="px-6 pt-5 pb-6">
			<TicketQr {id} />
		</div>
	{/if}
</article>
