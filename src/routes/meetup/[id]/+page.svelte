<script lang="ts">
	import { enhance } from '$app/forms';
	import { ArrowRight } from 'lucide-svelte';
	import MeetupShell from '../../../components/meetup_components/meetup_shell.svelte';
	import TicketCard from '../../../components/meetup_components/ticket_card.svelte';

	let { data, form } = $props();
	let confirming = $state(false);
	const t = $derived(data.ticket);
</script>

<MeetupShell title={t.fullname}>
	<TicketCard {...t}>
		{#if t.status === 'accepted'}
			<form
				method="POST"
				action="?/confirm"
				class="mt-4"
				use:enhance={() => {
					confirming = true;
					return async ({ update }) => {
						await update();
						confirming = false;
					};
				}}
			>
				<button
					class="flex cursor-pointer items-center gap-1 rounded-full bg-black py-2 pr-4 pl-5 text-sm font-semibold text-white uppercase transition-all hover:gap-2 hover:bg-emerald-600 disabled:cursor-wait disabled:opacity-60"
					disabled={confirming}
				>
					{confirming ? 'Confirming…' : "Confirm I'm coming"}
					<ArrowRight size={16} />
				</button>
			</form>
		{/if}
		{#if form?.error}
			<p class="mt-3 text-sm text-red-600" role="alert">{form.error}</p>
		{/if}
	</TicketCard>
</MeetupShell>
