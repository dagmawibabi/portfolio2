<script lang="ts">
	import { page } from '$app/state';
	import MeetupShell from '../../../../components/meetup_components/meetup_shell.svelte';
	import TicketCard from '../../../../components/meetup_components/ticket_card.svelte';
	import AdminLocked from '../../../../components/meetup_components/admin_locked.svelte';
	import AdminDetails from '../../../../components/meetup_components/admin_details.svelte';

	let { data } = $props();
</script>

<MeetupShell title="Find a ticket">
	{#if data.locked}
		<AdminLocked />
	{:else if !data.record}
		<div class="text-center">
			<h1 class="text-2xl font-semibold">No ticket found</h1>
			<p class="mt-2 text-sm text-neutral-400">No registration uses {page.params.number}.</p>
		</div>
	{:else}
		<TicketCard {...data.record}>
			<AdminDetails {...data.record} />
		</TicketCard>
	{/if}
</MeetupShell>
