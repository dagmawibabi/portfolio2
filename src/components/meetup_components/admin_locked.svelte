<script lang="ts">
	import { Lock } from 'lucide-svelte';
</script>

<div class="flex max-w-sm flex-col items-center gap-4 text-center">
	<div class="rounded-full bg-white/10 p-4"><Lock size={24} /></div>
	<h1 class="text-2xl font-semibold">Admins only</h1>
	<p class="text-sm text-neutral-400">
		This page shows guests' contact details. Unlock the admin list first, then come back.
	</p>
	<a
		href="/pass/admin"
		class="rounded-full bg-white px-5 py-2 text-sm font-semibold text-black uppercase transition-colors hover:bg-emerald-500"
	>
		Unlock
	</a>
</div>
