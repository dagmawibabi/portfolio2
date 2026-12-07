<script lang="ts">
	import { page } from '$app/state';
	import MeetupShell from '../../components/meetup_components/meetup_shell.svelte';
</script>

<MeetupShell title={page.status === 404 ? 'Not found' : 'Something went wrong'}>
	<div class="max-w-sm text-center">
		<p class="font-mono text-sm text-neutral-500">{page.status}</p>
		<h1 class="mt-2 text-3xl font-semibold">
			{page.status === 404 ? "This ticket doesn't exist" : 'Something went wrong'}
		</h1>
		<p class="mt-3 text-sm text-neutral-400">
			{page.status === 404
				? 'Check the link or scan the QR code again.'
				: (page.error?.message ?? 'Try again in a moment.')}
		</p>
		<a href="/meetup" class="mt-6 inline-block rounded-full bg-white px-5 py-2 text-sm font-semibold text-black uppercase hover:bg-emerald-500">Back to the meetup</a>
	</div>
</MeetupShell>
