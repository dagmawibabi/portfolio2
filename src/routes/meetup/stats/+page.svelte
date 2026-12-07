<script lang="ts">
	import MeetupShell from '../../../components/meetup_components/meetup_shell.svelte';

	let { data } = $props();
	const rows = $derived([
		{ label: 'Registered', value: data.stats.registered, note: 'signed up through the form' },
		{ label: 'Accepted', value: data.stats.accepted, note: `of ${data.capacity} seats` },
		{ label: 'Confirmed', value: data.stats.confirmed, note: 'accepted and said they are coming' }
	]);
	const pct = (n: number) => Math.min(100, Math.round((n / data.capacity) * 100));
</script>

<MeetupShell title="Stats">
	<div class="w-full max-w-xl">
		<p class="text-xs tracking-wide text-neutral-400 uppercase">Dagmawi Babi's Meetup · 2026</p>
		<h1 class="mt-1 text-3xl font-semibold">Registrations</h1>

		<div class="mt-8 grid gap-3 sm:grid-cols-3">
			{#each rows as row}
				<div class="rounded-xl border border-white/10 bg-white/5 p-4">
					<div class="text-xs tracking-wide text-neutral-400 uppercase">{row.label}</div>
					<div class="mt-1 text-4xl font-semibold tabular-nums">{row.value.toLocaleString('en-US')}</div>
					<div class="mt-1 text-xs text-neutral-500">{row.note}</div>
				</div>
			{/each}
		</div>

		<div class="mt-6">
			<div class="flex justify-between text-xs text-neutral-400">
				<span>Seats filled</span><span class="tabular-nums">{data.stats.confirmed} / {data.capacity}</span>
			</div>
			<div class="mt-2 h-2 overflow-hidden rounded-full bg-white/10">
				<div class="h-full bg-emerald-500/40" style="width:{pct(data.stats.accepted)}%">
					<div class="h-full bg-emerald-500" style="width:{data.stats.accepted ? (data.stats.confirmed / data.stats.accepted) * 100 : 0}%"></div>
				</div>
			</div>
			<p class="mt-2 text-xs text-neutral-500">Light: accepted · Solid: confirmed</p>
		</div>

		{#if data.admin}
			<form
				class="mt-10 flex gap-2"
				onsubmit={(e) => {
					e.preventDefault();
					const v = new FormData(e.currentTarget).get('email')?.toString().trim();
					if (v) location.href = `/meetup/stats/${encodeURIComponent(v)}`;
				}}
			>
				<input
					name="email"
					type="email"
					required
					placeholder="Look up a guest by email"
					class="flex-1 border-b border-dashed border-white/40 bg-transparent px-2 py-2 text-sm outline-none placeholder:text-neutral-500 focus:border-solid"
				/>
				<button class="rounded-full bg-white px-4 py-1.5 text-xs font-semibold text-black uppercase hover:bg-emerald-500">Find</button>
			</form>
		{/if}
	</div>
</MeetupShell>
