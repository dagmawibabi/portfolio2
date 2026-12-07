<script lang="ts">
	import { enhance } from '$app/forms';
	import { Check } from 'lucide-svelte';
	import { page } from '$app/state';
	import MeetupShell from '../../../../components/meetup_components/meetup_shell.svelte';
	import TicketCard from '../../../../components/meetup_components/ticket_card.svelte';
	import AdminLocked from '../../../../components/meetup_components/admin_locked.svelte';
	import AdminDetails from '../../../../components/meetup_components/admin_details.svelte';

	let { data, form } = $props();
	let busy = $state(false);
</script>

<MeetupShell title="Review guest">
	{#if data.locked}
		<AdminLocked />
	{:else if !data.record}
		<div class="text-center">
			<h1 class="text-2xl font-semibold">No registration found</h1>
			<p class="mt-2 text-sm text-neutral-400">Nothing is saved under {page.params.email}.</p>
		</div>
	{:else}
		{@const r = data.record}
		<TicketCard {...r} showQr={false}>
			<AdminDetails {...r} />
			{#if r.status === 'pending'}
				<form
					method="POST"
					action="?/accept"
					class="mt-5"
					use:enhance={() => {
						busy = true;
						return async ({ update }) => {
							await update();
							busy = false;
						};
					}}
				>
					<button
						class="flex cursor-pointer items-center gap-2 rounded-full bg-black px-5 py-2 text-sm font-semibold text-white uppercase transition-colors hover:bg-emerald-600 disabled:cursor-wait disabled:opacity-60"
						disabled={busy}
					>
						<Check size={16} />
						{busy ? 'Accepting…' : 'Accept & email'}
					</button>
				</form>
			{/if}
			{#if form?.message}
				<p class="mt-3 text-sm text-neutral-700" role="status">{form.message}</p>
			{/if}
			<a href="/meetup/{r.id}" class="mt-4 inline-block text-xs text-neutral-500 underline hover:text-black">Open their ticket</a>
		</TicketCard>
	{/if}
</MeetupShell>
