<script lang="ts">
	import {
		Check,
		ClipboardCopy,
		Copy,
		Download,
		Facebook,
		Instagram,
		Link2,
		Linkedin,
		LoaderCircle,
		MessageCircle,
		Send,
		Share2,
		Twitter
	} from 'lucide-svelte';
	import { toast } from 'svelte-sonner';
	import * as Dialog from '$lib/components/ui/dialog';
	import {
		drawQACard,
		loadQAAssets,
		qaUrl,
		QA_TEMPLATES,
		SHARE_RATIOS,
		type QAAssets,
		type QAOptions,
		type ShareQA,
		type ShareRatio
	} from '$lib/ask/share-card';

	let { open = $bindable(false), qa }: { open?: boolean; qa: ShareQA | null } = $props();

	const STORE = 'ask-share-card';
	let options = $state<QAOptions>({
		template: 'sheet',
		ratio: 'story',
		theme: 'light',
		showDate: true,
		showSession: true,
		showNumber: true,
		showLink: true
	});

	// remember the last style the owner picked
	$effect(() => {
		try {
			Object.assign(options, JSON.parse(localStorage.getItem(STORE) ?? '{}'));
		} catch {
			/* ignore */
		}
	});
	$effect(() => {
		localStorage.setItem(STORE, JSON.stringify(options));
	});

	let assets = $state.raw<QAAssets | null>(null);
	let canvas = $state<HTMLCanvasElement>();
	let thumbs = $state<Record<string, HTMLCanvasElement>>({});
	let copied = $state('');
	let canCopyImage = $state(false);
	let blob: Blob | null = null;
	let renderVersion = 0;

	const link = $derived(qa ? qaUrl(qa.id) : '');
	const themed = $derived(QA_TEMPLATES.find((t) => t.id === options.template)?.themed ?? false);
	const ratio = $derived(SHARE_RATIOS[options.ratio]);
	const title = $derived(qa ? qa.questions[0] : '');

	const toggles = [
		{ key: 'showNumber', label: 'Number' },
		{ key: 'showSession', label: 'Session' },
		{ key: 'showDate', label: 'Date' },
		{ key: 'showLink', label: 'Link' }
	] as const;

	$effect(() => {
		canCopyImage = typeof ClipboardItem !== 'undefined' && !!navigator.clipboard?.write;
	});

	$effect(() => {
		if (!open || assets) return;
		loadQAAssets()
			.then((a) => (assets = a))
			.catch(() => toast.error("Couldn't prepare the share card"));
	});

	$effect(() => {
		if (!canvas || !assets || !qa) return;
		const opts = { ...options };
		const target = canvas;
		const loaded = assets;
		const current = qa;
		const thumbTargets = QA_TEMPLATES.map((t) => [t.id, thumbs[t.id]] as const);
		const frame = requestAnimationFrame(() => {
			drawQACard(target, current, opts, loaded);
			const version = ++renderVersion;
			blob = null;
			target.toBlob((result) => {
				if (version === renderVersion) blob = result;
			}, 'image/png');
			const { width, height } = SHARE_RATIOS[opts.ratio];
			const thumbScale = 220 / Math.max(width, height);
			for (const [template, thumb] of thumbTargets) if (thumb) drawQACard(thumb, current, { ...opts, template }, loaded, thumbScale);
		});
		return () => cancelAnimationFrame(frame);
	});

	const getBlob = () =>
		new Promise<Blob>((resolve, reject) => {
			if (blob) return resolve(blob);
			if (!canvas) return reject(new Error('Nothing to export'));
			canvas.toBlob((r) => (r ? resolve(r) : reject(new Error('Export failed'))), 'image/png');
		});

	const fileName = () => `ask-${qa?.id ?? 'qa'}-${options.template}-${options.ratio}.png`;

	function saveFile(file: Blob, name: string) {
		const url = URL.createObjectURL(file);
		const a = document.createElement('a');
		a.href = url;
		a.download = name;
		a.click();
		setTimeout(() => URL.revokeObjectURL(url), 1000);
	}

	async function download() {
		try {
			saveFile(await getBlob(), fileName());
		} catch {
			toast.error("Couldn't save the image");
		}
	}

	async function share() {
		if (!qa) return;
		const text = `“${title}” — asked anonymously, answered by Dagmawi Babi`;
		try {
			const file = new File([await getBlob()], fileName(), { type: 'image/png' });
			if (navigator.canShare?.({ files: [file] })) {
				await navigator.share({ files: [file], title: 'Ask me anything', text: `${text}\n${link}` });
			} else if (navigator.share) {
				await navigator.share({ title: 'Ask me anything', text, url: link });
			} else {
				await copyText(link, 'link');
			}
		} catch (error) {
			if ((error as Error).name !== 'AbortError') toast.error("Couldn't open the share sheet");
		}
	}

	async function shareToInstagramStory() {
		if (!qa || !assets) return;
		options.ratio = 'story';
		const c = document.createElement('canvas');
		drawQACard(c, qa, { ...options, ratio: 'story' }, assets);
		const b = await new Promise<Blob | null>((r) => c.toBlob(r, 'image/png'));
		if (!b) return toast.error("Couldn't create the story image");
		const file = new File([b], `ask-${qa.id}-${options.template}-story.png`, { type: 'image/png' });
		try {
			if (navigator.canShare?.({ files: [file] })) {
				await navigator.share({ files: [file] });
				return;
			}
		} catch (error) {
			if ((error as Error).name === 'AbortError') return;
		}
		saveFile(file, file.name);
		toast.success('Story image saved', { description: `Add it to your story with a link sticker to ${link.replace(/^https?:\/\//, '')}` });
	}

	async function copyImage() {
		try {
			await navigator.clipboard.write([new ClipboardItem({ 'image/png': getBlob() })]);
			flash('image');
			toast.success('Image copied');
		} catch {
			toast.error("Couldn't copy the image, try downloading it instead");
		}
	}

	async function copyText(value: string, key: string) {
		try {
			await navigator.clipboard.writeText(value);
			flash(key);
			toast.success('Link copied');
		} catch {
			toast.error("Couldn't copy the link");
		}
	}

	function flash(key: string) {
		copied = key;
		setTimeout(() => {
			if (copied === key) copied = '';
		}, 1600);
	}

	const socials = $derived.by(() => {
		const url = encodeURIComponent(link);
		const t = encodeURIComponent(`“${title}”`);
		return [
			{ label: 'X', icon: Twitter, href: `https://x.com/intent/post?text=${t}&url=${url}` },
			{ label: 'Telegram', icon: Send, href: `https://t.me/share/url?url=${url}&text=${t}` },
			{ label: 'LinkedIn', icon: Linkedin, href: `https://www.linkedin.com/sharing/share-offsite/?url=${url}` },
			{ label: 'WhatsApp', icon: MessageCircle, href: `https://wa.me/?text=${t}%20${url}` },
			{ label: 'Facebook', icon: Facebook, href: `https://www.facebook.com/sharer/sharer.php?u=${url}` }
		];
	});
</script>

<Dialog.Root bind:open>
	<Dialog.Content class="ask-share w-[calc(100%-1rem)] max-w-5xl gap-0 overflow-hidden rounded-none border-zinc-300 p-0 dark:border-zinc-800 dark:bg-[#0b0b0c]">
		<div class="flex max-h-[92dvh] flex-col overflow-y-auto md:h-[min(88dvh,820px)] md:flex-row md:overflow-hidden">
			<div class="preview">
				<canvas bind:this={canvas} class:hidden-c={!assets} aria-label="Share card preview"></canvas>
				{#if !assets}<LoaderCircle class="absolute size-6 animate-spin text-zinc-400" />{/if}
				<div class="dims">{ratio.width} × {ratio.height}</div>
			</div>

			<div class="controls">
				<Dialog.Header class="pr-6 text-left">
					<Dialog.Title class="title">Share this answer</Dialog.Title>
					<Dialog.Description class="line-clamp-2 text-sm">{title}</Dialog.Description>
				</Dialog.Header>

				<section>
					<h3>Style</h3>
					<div class="styles">
						{#each QA_TEMPLATES as t (t.id)}
							<button type="button" class="style" class:on={options.template === t.id} onclick={() => (options.template = t.id)} aria-pressed={options.template === t.id}>
								<span class="thumb"><canvas bind:this={thumbs[t.id]}></canvas></span>
								<span class="lbl">{t.label}</span>
							</button>
						{/each}
					</div>
				</section>

				<section>
					<h3>Size</h3>
					<div class="chips">
						{#each Object.entries(SHARE_RATIOS) as [id, size] (id)}
							<button type="button" class="chip" class:on={options.ratio === id} onclick={() => (options.ratio = id as ShareRatio)}>
								{size.label} <span class="dim">{size.hint}</span>
							</button>
						{/each}
					</div>
				</section>

				<section>
					<h3>Include</h3>
					<div class="chips">
						{#each toggles as tg (tg.key)}
							<button type="button" class="chip" class:on={options[tg.key]} aria-pressed={options[tg.key]} onclick={() => (options[tg.key] = !options[tg.key])}>
								{#if options[tg.key]}<Check class="size-3" />{/if}{tg.label}
							</button>
						{/each}
					</div>
				</section>

				{#if themed}
					<section>
						<h3>Theme</h3>
						<div class="chips">
							{#each ['light', 'dark'] as const as theme (theme)}
								<button type="button" class="chip cap" class:on={options.theme === theme} onclick={() => (options.theme = theme)}>{theme}</button>
							{/each}
						</div>
					</section>
				{/if}

				<section class="actions">
					<button type="button" class="primary" disabled={!assets} onclick={download}><Download class="size-4" /> Download</button>
					<button type="button" class="secondary" disabled={!assets} onclick={share}><Share2 class="size-4" /> Share</button>
					{#if canCopyImage}
						<button type="button" class="secondary icon" disabled={!assets} onclick={copyImage} title="Copy image" aria-label="Copy image">
							{#if copied === 'image'}<Check class="size-4 text-emerald-500" />{:else}<ClipboardCopy class="size-4" />{/if}
						</button>
					{/if}
				</section>

				<section>
					<h3>Link</h3>
					<div class="link">
						<Link2 class="size-3.5 shrink-0 opacity-60" />
						<span>{link.replace(/^https?:\/\/(www\.)?/, '')}</span>
						<button type="button" onclick={() => copyText(link, 'link')} aria-label="Copy link">
							{#if copied === 'link'}<Check class="size-3.5 text-emerald-500" />{:else}<Copy class="size-3.5" />{/if}
						</button>
					</div>
					<div class="socials">
						<button type="button" class="story" disabled={!assets} onclick={shareToInstagramStory} title="Share to Instagram stories">
							<Instagram class="size-4" /> Story
						</button>
						{#each socials as s (s.label)}
							<a href={s.href} target="_blank" rel="noopener noreferrer" title={`Share on ${s.label}`} aria-label={`Share on ${s.label}`}>
								<s.icon class="size-4" />
							</a>
						{/each}
					</div>
				</section>
			</div>
		</div>
	</Dialog.Content>
</Dialog.Root>

<style>
	:global(.ask-share) {
		--ink: #111113;
		--mute: #75757c;
		--line: rgb(17 17 19 / 0.12);
		--line-strong: rgb(17 17 19 / 0.28);
		--accent: #ff4d12;
		--bg2: #f3f3f1;
		font-family: ui-sans-serif, system-ui, sans-serif;
	}
	:global(.dark .ask-share) {
		--ink: #f2f2f0;
		--mute: #85858b;
		--line: rgb(242 242 240 / 0.1);
		--line-strong: rgb(242 242 240 / 0.26);
		--accent: #ff6a33;
		--bg2: #141416;
	}
	.preview {
		position: relative;
		display: flex;
		align-items: center;
		justify-content: center;
		height: 46dvh;
		flex-shrink: 0;
		padding: 16px;
		background-color: var(--bg2);
		background-image:
			linear-gradient(to right, var(--line) 1px, transparent 1px),
			linear-gradient(to bottom, var(--line) 1px, transparent 1px);
		background-size: 40px 40px;
	}
	@media (min-width: 768px) {
		.preview {
			height: auto;
			flex: 1;
			padding: 32px;
		}
	}
	.preview canvas {
		max-width: 100%;
		max-height: 100%;
		box-shadow: 0 20px 50px -20px rgb(0 0 0 / 0.35);
		transition: opacity 0.3s;
	}
	.hidden-c {
		opacity: 0;
	}
	.dims {
		position: absolute;
		bottom: 8px;
		left: 50%;
		transform: translateX(-50%);
		padding: 2px 8px;
		font: 500 10.5px ui-monospace, Consolas, monospace;
		letter-spacing: 0.06em;
		color: var(--mute);
		background: var(--bg2);
		border: 1px solid var(--line);
	}
	.controls {
		display: flex;
		flex-direction: column;
		gap: 20px;
		padding: 20px;
		border-top: 1px solid var(--line);
		color: var(--ink);
	}
	@media (min-width: 768px) {
		.controls {
			width: 23rem;
			overflow-y: auto;
			border-top: 0;
			border-left: 1px solid var(--line);
		}
	}
	.controls :global(.title) {
		font-weight: 400;
		letter-spacing: -0.02em;
	}
	h3 {
		margin: 0 0 8px;
		font: 500 10.5px ui-monospace, Consolas, monospace;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: var(--mute);
	}
	.styles {
		display: grid;
		grid-template-columns: repeat(4, minmax(0, 1fr));
		gap: 8px;
	}
	.style {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 5px;
		background: none;
		border: 0;
		padding: 0;
		cursor: pointer;
	}
	.thumb {
		display: flex;
		align-items: center;
		justify-content: center;
		width: 100%;
		height: 84px;
		padding: 4px;
		background: var(--bg2);
		border: 1px solid var(--line);
		transition: border-color 0.2s;
	}
	.thumb canvas {
		max-width: 100%;
		max-height: 100%;
	}
	.style:hover .thumb {
		border-color: var(--line-strong);
	}
	.style.on .thumb {
		border-color: var(--accent);
		box-shadow: inset 0 0 0 1px var(--accent);
	}
	.lbl {
		font-size: 11px;
		color: var(--mute);
	}
	.style.on .lbl {
		color: var(--ink);
	}
	.chips {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
	}
	.chip {
		display: inline-flex;
		align-items: center;
		gap: 4px;
		padding: 5px 10px;
		border: 1px solid var(--line-strong);
		background: none;
		color: var(--mute);
		font-size: 12px;
		cursor: pointer;
		transition:
			border-color 0.2s,
			color 0.2s,
			background-color 0.2s;
	}
	.chip:hover {
		border-color: var(--ink);
		color: var(--ink);
	}
	.chip.on {
		background: var(--ink);
		border-color: var(--ink);
		color: var(--bg2);
	}
	.cap {
		text-transform: capitalize;
	}
	.dim {
		opacity: 0.6;
	}
	.actions {
		display: flex;
		gap: 8px;
	}
	.primary,
	.secondary {
		display: flex;
		flex: 1;
		align-items: center;
		justify-content: center;
		gap: 8px;
		padding: 9px 12px;
		font-size: 14px;
		cursor: pointer;
		transition:
			background-color 0.2s,
			border-color 0.2s;
	}
	.primary {
		background: var(--accent);
		color: #fff;
		border: 1px solid var(--accent);
	}
	.primary:hover:not(:disabled) {
		filter: brightness(1.05);
	}
	.secondary {
		background: none;
		color: var(--ink);
		border: 1px solid var(--line-strong);
	}
	.secondary:hover:not(:disabled) {
		border-color: var(--ink);
	}
	.icon {
		flex: none;
		padding: 9px 11px;
	}
	.primary:disabled,
	.secondary:disabled {
		opacity: 0.5;
		cursor: not-allowed;
	}
	.link {
		display: flex;
		align-items: center;
		gap: 8px;
		padding: 4px 4px 4px 10px;
		border: 1px solid var(--line);
		background: var(--bg2);
		font-size: 12px;
		color: var(--mute);
	}
	.link span {
		flex: 1;
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.link button {
		display: inline-flex;
		padding: 6px;
		background: none;
		border: 0;
		color: var(--mute);
		cursor: pointer;
	}
	.link button:hover {
		color: var(--ink);
	}
	.socials {
		display: flex;
		align-items: center;
		gap: 2px;
		margin-top: 8px;
	}
	.story {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		margin-right: 4px;
		padding: 5px 10px 5px 8px;
		border: 1px solid #f9a8d4;
		background: linear-gradient(to right, #fffbeb, #fdf2f8, #f5f3ff);
		color: #be185d;
		font-size: 12px;
		cursor: pointer;
	}
	:global(.dark) .story {
		border-color: #831843;
		background: linear-gradient(to right, rgb(69 26 3 / 0.3), rgb(80 7 36 / 0.3), rgb(46 16 101 / 0.3));
		color: #f9a8d4;
	}
	.socials a {
		display: inline-flex;
		padding: 8px;
		color: var(--mute);
		transition: color 0.2s;
	}
	.socials a:hover {
		color: var(--ink);
	}
</style>
