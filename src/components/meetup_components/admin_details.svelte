<script lang="ts">
	import { Link, Mail, Phone, Users } from 'lucide-svelte';

	let {
		email,
		phone,
		link,
		teammates,
		createdAt
	}: { email: string; phone: string; link: string; teammates: string[]; createdAt: string } =
		$props();
	const registered = $derived(
		createdAt ? new Date(createdAt).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' }) : ''
	);
</script>

<dl class="mt-5 grid gap-2 border-t border-neutral-200 pt-4 text-sm">
	<div class="flex items-center gap-2"><Mail size={15} class="text-neutral-400" /><a class="hover:underline" href="mailto:{email}">{email}</a></div>
	{#if phone}<div class="flex items-center gap-2"><Phone size={15} class="text-neutral-400" /><a class="hover:underline" href="tel:{phone}">{phone}</a></div>{/if}
	{#if link}<div class="flex items-center gap-2"><Link size={15} class="text-neutral-400" /><a class="truncate hover:underline" href={link} target="_blank" rel="noopener noreferrer nofollow">{link}</a></div>{/if}
	{#if teammates.length}<div class="flex items-center gap-2"><Users size={15} class="text-neutral-400" />{teammates.join(', ')}</div>{/if}
	{#if registered}<div class="text-xs text-neutral-500">Registered {registered}</div>{/if}
</dl>
