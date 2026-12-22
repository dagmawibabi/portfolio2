<script lang="ts">
	// Share one question and its answer as an image.
	import { toast } from 'svelte-sonner';
	import CardDialog from './CardDialog.svelte';
	import { drawQACard, loadQAAssets, qaUrl, QA_TEMPLATES, type QAAssets, type QAOptions, type ShareQA } from '$lib/ask/share-card';
	import type { DrawCard } from './share-dialog';

	let { open = $bindable(false), qa }: { open?: boolean; qa: ShareQA | null } = $props();

	let assets = $state.raw<QAAssets | null>(null);
	$effect(() => {
		if (!open || assets) return;
		loadQAAssets()
			.then((a) => (assets = a))
			.catch(() => toast.error("Couldn't prepare the share card"));
	});

	const title = $derived(qa?.questions[0] ?? '');
	const draw = $derived.by<DrawCard | null>(() => {
		const [q, a] = [qa, assets];
		return q && a ? (canvas, options, scale) => drawQACard(canvas, q, options as unknown as QAOptions, a, scale) : null;
	});
</script>

<CardDialog
	bind:open
	store="ask-share-card"
	defaults={{ template: 'sheet', ratio: 'story', theme: 'light', showDate: true, showSession: true, showNumber: true, showLink: true }}
	templates={QA_TEMPLATES}
	toggles={[
		{ key: 'showNumber', label: 'Number' },
		{ key: 'showSession', label: 'Session' },
		{ key: 'showDate', label: 'Date' },
		{ key: 'showLink', label: 'Link' }
	]}
	heading="Share this answer"
	subject={title}
	link={qa ? qaUrl(qa.id) : ''}
	message={`“${title}” — asked anonymously, answered by Dagmawi Babi`}
	postText={`“${title}”`}
	file={`ask-${qa?.id ?? 'qa'}`}
	{draw}
/>
