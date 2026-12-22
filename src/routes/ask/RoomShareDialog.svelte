<script lang="ts">
	// Share a room as an image: its title, date and link.
	import { toast } from 'svelte-sonner';
	import CardDialog from './CardDialog.svelte';
	import { drawRoomCard, loadRoomAssets, roomMessage, roomUrl, ROOM_TEMPLATES, type RoomAssets, type RoomOptions, type ShareRoom } from '$lib/ask/room-card';
	import type { DrawCard } from './share-dialog';

	let { open = $bindable(false), room }: { open?: boolean; room: ShareRoom | null } = $props();

	// the QR code belongs to one room, so its assets are kept with the slug they were made for
	let loaded = $state.raw<{ slug: string; assets: RoomAssets } | null>(null);
	const slug = $derived(room?.slug ?? null);
	$effect(() => {
		if (!open || !slug || loaded?.slug === slug) return;
		const wanted = slug;
		loadRoomAssets(wanted)
			.then((assets) => {
				if (wanted === slug) loaded = { slug: wanted, assets };
			})
			.catch(() => toast.error("Couldn't prepare the share card"));
	});

	const draw = $derived.by<DrawCard | null>(() => {
		const [r, l] = [room, loaded];
		return r && l?.slug === r.slug ? (canvas, options, scale) => drawRoomCard(canvas, r, options as unknown as RoomOptions, l.assets, scale) : null;
	});
	const message = $derived(room ? roomMessage(room) : '');
</script>

<CardDialog
	bind:open
	store="ask-room-share-card"
	defaults={{ template: 'sheet', ratio: 'story', theme: 'light', showDate: true, showStatus: true }}
	templates={ROOM_TEMPLATES}
	toggles={[
		{ key: 'showDate', label: 'Date' },
		{ key: 'showStatus', label: 'Status' }
	]}
	heading="Share this room"
	subject={room?.name ?? ''}
	link={room ? roomUrl(room.slug) : ''}
	{message}
	postText={message}
	file={`ask-room-${room?.slug ?? ''}`}
	{draw}
/>
