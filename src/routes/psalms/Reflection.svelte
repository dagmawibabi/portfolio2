<!-- The reflection editor for one psalm. Remount it (with {#key}) to switch psalms, so undo never
     reaches back into another psalm's text. -->
<script lang="ts">
	import { onMount, untrack } from 'svelte';
	import { Editor } from '@tiptap/core';
	import StarterKit from '@tiptap/starter-kit';
	import { Placeholder } from '@tiptap/extensions';
	import {
		Bold,
		Heading1,
		Heading2,
		Italic,
		List,
		ListOrdered,
		Quote,
		Redo2,
		Strikethrough,
		Underline,
		Undo2
	} from 'lucide-svelte';

	type Props = {
		psalm: number;
		html: string;
		/** False when the browser refused the last save */
		saved: boolean;
		onchange: (psalm: number, html: string) => void;
	};
	let { psalm, html, saved, onchange }: Props = $props();

	let element: HTMLDivElement;
	// Tiptap changes in place, so each transaction hands the toolbar a new wrapper to react to
	let live = $state.raw<{ editor: Editor } | null>(null);

	// The saved text this editor already shows
	let known = untrack(() => html);

	const read = (editor: Editor) => (editor.getText().trim() ? editor.getHTML() : '');

	onMount(() => {
		const own = psalm;
		const editor = new Editor({
			element,
			extensions: [
				StarterKit.configure({
					heading: { levels: [2, 3] },
					link: false,
					code: false,
					codeBlock: false
				}),
				Placeholder.configure({ placeholder: 'What stood out to you?' })
			],
			content: html,
			editorProps: {
				attributes: {
					role: 'textbox',
					'aria-multiline': 'true',
					'aria-label': `Your reflection on Psalm ${own}`
				}
			},
			onTransaction: ({ editor }) => (live = { editor }),
			onUpdate: ({ editor }) => {
				known = read(editor);
				onchange(own, known);
			}
		});
		live = { editor };
		return () => editor.destroy();
	});

	// Written in another tab: show it here too. Only a change to the saved text may trigger this;
	// depending on the editor as well would loop whenever it tidies the HTML it's given.
	$effect(() => {
		const incoming = html;
		untrack(() => {
			const editor = live?.editor;
			if (!editor || incoming === known) return;
			known = incoming;
			if (!editor.isFocused) editor.commands.setContent(incoming, { emitUpdate: false });
		});
	});

	const tools = [
		{
			label: 'Heading',
			icon: Heading1,
			active: (e: Editor) => e.isActive('heading', { level: 2 }),
			run: (e: Editor) => e.chain().focus().toggleHeading({ level: 2 }).run()
		},
		{
			label: 'Subheading',
			icon: Heading2,
			active: (e: Editor) => e.isActive('heading', { level: 3 }),
			run: (e: Editor) => e.chain().focus().toggleHeading({ level: 3 }).run()
		},
		{
			label: 'Bold',
			icon: Bold,
			active: (e: Editor) => e.isActive('bold'),
			run: (e: Editor) => e.chain().focus().toggleBold().run()
		},
		{
			label: 'Italic',
			icon: Italic,
			active: (e: Editor) => e.isActive('italic'),
			run: (e: Editor) => e.chain().focus().toggleItalic().run()
		},
		{
			label: 'Underline',
			icon: Underline,
			active: (e: Editor) => e.isActive('underline'),
			run: (e: Editor) => e.chain().focus().toggleUnderline().run()
		},
		{
			label: 'Strikethrough',
			icon: Strikethrough,
			active: (e: Editor) => e.isActive('strike'),
			run: (e: Editor) => e.chain().focus().toggleStrike().run()
		},
		{
			label: 'Quote',
			icon: Quote,
			active: (e: Editor) => e.isActive('blockquote'),
			run: (e: Editor) => e.chain().focus().toggleBlockquote().run()
		},
		{
			label: 'Bulleted list',
			icon: List,
			active: (e: Editor) => e.isActive('bulletList'),
			run: (e: Editor) => e.chain().focus().toggleBulletList().run()
		},
		{
			label: 'Numbered list',
			icon: ListOrdered,
			active: (e: Editor) => e.isActive('orderedList'),
			run: (e: Editor) => e.chain().focus().toggleOrderedList().run()
		}
	];
</script>

<section class="reflection" aria-label="Your reflection">
	<!-- Keep the text selected while a tool is pressed -->
	<!-- svelte-ignore a11y_interactive_supports_focus -->
	<div
		class="tools"
		role="toolbar"
		aria-label="Text formatting"
		onmousedown={(e) => e.preventDefault()}
	>
		{#each tools as tool (tool.label)}
			<button
				aria-label={tool.label}
				title={tool.label}
				aria-pressed={!!live && tool.active(live.editor)}
				onclick={() => live && tool.run(live.editor)}
			>
				<tool.icon size={18} />
			</button>
		{/each}
		<button
			aria-label="Undo"
			title="Undo"
			disabled={!live?.editor.can().undo()}
			onclick={() => live?.editor.chain().focus().undo().run()}><Undo2 size={18} /></button
		>
		<button
			aria-label="Redo"
			title="Redo"
			disabled={!live?.editor.can().redo()}
			onclick={() => live?.editor.chain().focus().redo().run()}><Redo2 size={18} /></button
		>
	</div>

	<div class="paper" bind:this={element}></div>

	<p class="status" class:problem={!saved} role="status">
		{#if !saved}
			Your browser isn't letting this page save. Copy your reflection somewhere safe.
		{:else if html}
			Saved in this browser
		{/if}
	</p>
</section>

<style>
	.reflection {
		display: flex;
		flex: 1;
		flex-direction: column;
		min-width: 0;
		min-height: 0;
	}
	.tools {
		display: flex;
		margin: 0 12px;
		padding: 2px 0;
		border-block: 1px solid var(--line);
	}
	button {
		display: grid;
		place-items: center;
		flex: 0 1 38px;
		min-width: 0;
		height: 40px;
		cursor: pointer;
	}
	button:hover:not(:disabled) {
		background: var(--hover);
	}
	button[aria-pressed='true'] {
		background: var(--fg);
		color: var(--bg);
	}
	button:disabled {
		opacity: 0.25;
		cursor: default;
	}
	button:focus-visible {
		outline: 2px solid var(--fg);
		outline-offset: -3px;
	}
	.status {
		min-height: 36px;
		padding: 8px 28px;
		color: var(--dim);
		font-size: 13px;
	}
	.status.problem {
		color: var(--fg);
		font-weight: 600;
	}

	.paper {
		display: flex;
		flex: 1;
		min-height: 0;
		overflow-y: auto;
		overscroll-behavior: contain;
		cursor: text;
	}
	.paper :global(.tiptap) {
		flex: 1;
		min-width: 0;
		height: max-content;
		min-height: 100%;
		padding: 24px 28px 40px;
		outline: none;
		font-size: 18px;
		line-height: 1.6;
		overflow-wrap: anywhere;
	}
	.paper :global(.tiptap > * + *) {
		margin-top: 12px;
	}
	.paper :global(h2) {
		font-size: 26px;
		font-weight: 600;
		line-height: 1.25;
		letter-spacing: -0.025em;
	}
	.paper :global(h3) {
		font-size: 20px;
		font-weight: 600;
		line-height: 1.35;
	}
	.paper :global(.tiptap > * + :is(h2, h3)) {
		margin-top: 24px;
	}
	.paper :global(strong) {
		font-weight: 600;
	}
	.paper :global(u) {
		text-underline-offset: 3px;
	}
	.paper :global(blockquote) {
		padding-left: 18px;
		border-left: 3px solid var(--fg);
	}
	.paper :global(ul) {
		padding-left: 24px;
		list-style: disc;
	}
	.paper :global(ol) {
		padding-left: 24px;
		list-style: decimal;
	}
	.paper :global(hr) {
		margin-block: 24px;
		border-color: var(--line);
	}
	.paper :global(p.is-editor-empty:first-child::before) {
		float: left;
		height: 0;
		color: var(--dim);
		content: attr(data-placeholder);
		pointer-events: none;
	}
</style>
