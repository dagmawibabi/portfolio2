<script lang="ts">
	import { onMount } from 'svelte';
	import { ArrowRight, Check, RefreshCw } from 'lucide-svelte';
	import { sendQuestion, loadVault, setMode, newAlias, aliasForSecret, newSecret, saveVault, type Vault } from '$lib/ask/client';
	import { MAX_QUESTION, POW_BITS } from '$lib/ask/shared';

	let { room, onsent }: { room: { slug: string; name: string; open: boolean }; onsent?: () => void } = $props();

	let text = $state('');
	let busy = $state(false);
	let tries = $state(0);
	let err = $state('');
	let sentFlash = $state(false);
	let vault = $state<Vault>({ mode: 'rotate', stable: null, keys: [] });
	let alias = $state('');
	let spin = $state(false);

	onMount(() => {
		vault = loadVault();
		refreshAlias();
	});

	async function refreshAlias() {
		alias = vault.stable ? await aliasForSecret(vault.stable) : '';
	}

	function pick(mode: Vault['mode']) {
		vault = setMode(mode);
		if (mode === 'stable' && !vault.stable) {
			vault.stable = newSecret();
			saveVault(vault);
		}
		refreshAlias();
	}

	function rotateAlias() {
		vault = newAlias();
		spin = true;
		setTimeout(() => (spin = false), 500);
		refreshAlias();
	}

	const left = $derived(MAX_QUESTION - text.length);
	const fill = $derived(Math.min(1, text.length / MAX_QUESTION));
	const canSend = $derived(!busy && text.trim().length > 0 && left >= 0 && room.open);
	// expected tries ≈ 2^bits; ease the bar so it never looks stuck
	const sealed = $derived(1 - Math.exp(-tries / 2 ** POW_BITS));

	async function send() {
		if (!canSend) return;
		busy = true;
		err = '';
		tries = 0;
		try {
			vault = await sendQuestion(room.slug, text.trim(), (n) => (tries = n));
			text = '';
			sentFlash = true;
			setTimeout(() => (sentFlash = false), 2400);
			onsent?.();
		} catch (e) {
			err = (e as Error).message;
		} finally {
			busy = false;
		}
	}

	function onkey(e: KeyboardEvent) {
		if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) send();
	}
</script>

<form
	class="composer"
	class:busy
	class:closed={!room.open}
	onsubmit={(e) => {
		e.preventDefault();
		send();
	}}
>
	<div class="meter" style:--fill={fill} class:warn={left < 100}></div>
	<label class="sr" for="q-{room.slug}">Your question</label>
	<textarea
		id="q-{room.slug}"
		bind:value={text}
		onkeydown={onkey}
		placeholder={room.open ? 'Ask anything. I won’t know it was you.' : 'This room isn’t taking questions right now.'}
		disabled={!room.open || busy}
		rows="4"
		maxlength={MAX_QUESTION + 200}
	></textarea>

	<div class="bar">
		<fieldset class="who" disabled={busy || !room.open} style:--x={vault.mode === 'stable' ? 1 : 0}>
			<legend class="sr">How you appear</legend>
			<span class="thumb" aria-hidden="true"></span>
			<label class:on={vault.mode === 'rotate'}>
				<input type="radio" name="mode-{room.slug}" checked={vault.mode === 'rotate'} onchange={() => pick('rotate')} />
				New ID each time
			</label>
			<label class:on={vault.mode === 'stable'}>
				<input type="radio" name="mode-{room.slug}" checked={vault.mode === 'stable'} onchange={() => pick('stable')} />
				Keep one alias
			</label>
		</fieldset>

		<span class="count" class:over={left < 0}>{String(Math.max(left, -999)).padStart(4, '0')}</span>

		<button type="submit" class="send" class:done={sentFlash} disabled={!canSend && !sentFlash && !busy} aria-busy={busy}>
			{#if busy}
				<span>Sealing</span><span class="mono">{Math.round(sealed * 100)}%</span>
			{:else if sentFlash}
				<span>Sent</span><Check size={16} />
			{:else}
				<span>Send anonymously</span><span class="arrow"><ArrowRight size={16} /></span>
			{/if}
		</button>
	</div>
	<div class="seal" style:--p={busy ? sealed : sentFlash ? 1 : 0} class:on={busy || sentFlash}></div>

	<p class="hint">
		{#if vault.mode === 'stable' && alias}
			<span>I’ll see you as <b class="alias">{alias}</b>. Not linked to you, only to this browser.</span>
			<button type="button" class="link" onclick={rotateAlias} disabled={busy}>
				<span class:spin><RefreshCw size={12} /></span> New alias
			</button>
		{:else}
			<span>Every question gets its own throwaway key. Even I can’t tell if two came from the same person.</span>
		{/if}
		<kbd>Ctrl ↵</kbd>
	</p>
	{#if err}<p class="err" role="alert">{err}</p>{/if}
</form>

<style>
	.composer {
		position: relative;
		background: var(--card);
		border: 1px solid var(--line-strong);
		transition: border-color 0.25s var(--ease);
	}
	.composer:focus-within {
		border-color: var(--ink);
	}
	.closed {
		opacity: 0.6;
	}
	/* character meter drawn along the top edge */
	.meter {
		position: absolute;
		left: -1px;
		right: -1px;
		top: -1px;
		height: 2px;
		transform-origin: left;
		transform: scaleX(var(--fill));
		background: var(--ink);
		transition:
			transform 0.25s var(--ease),
			background-color 0.2s;
	}
	.meter.warn {
		background: var(--accent);
	}
	textarea {
		display: block;
		width: 100%;
		resize: vertical;
		min-height: 140px;
		background: transparent;
		border: 0;
		outline: none;
		color: var(--ink);
		font: 300 20px/1.5 var(--sans);
		letter-spacing: -0.01em;
		padding: 18px 18px 12px;
	}
	textarea::placeholder {
		color: var(--mute);
	}
	.composer textarea:focus-visible {
		outline: none;
	}
	.bar {
		display: flex;
		flex-wrap: wrap;
		align-items: stretch;
		border-top: 1px solid var(--line);
	}
	.who {
		position: relative;
		display: grid;
		grid-template-columns: 1fr 1fr;
		margin: 0;
		padding: 0;
		border: 0;
		border-right: 1px solid var(--line);
	}
	.thumb {
		position: absolute;
		inset: 0 auto 0 0;
		width: 50%;
		background: var(--ink);
		transform: translateX(calc(var(--x) * 100%));
		transition: transform 0.35s var(--ease);
	}
	.who label {
		position: relative;
		z-index: 1;
		display: grid;
		place-items: center;
		padding: 12px 16px;
		font: 500 11px var(--mono);
		letter-spacing: 0.05em;
		text-transform: uppercase;
		color: var(--mute);
		cursor: pointer;
		white-space: nowrap;
		transition: color 0.25s;
	}
	.who label:hover:not(.on) {
		color: var(--ink);
	}
	.who label.on {
		color: var(--paper);
	}
	.who input {
		position: absolute;
		opacity: 0;
		inset: 0;
		cursor: pointer;
	}
	.who label:has(input:focus-visible) {
		outline: 1.5px solid var(--accent);
		outline-offset: -4px;
	}
	.count {
		display: grid;
		place-items: center;
		padding: 0 16px;
		margin-left: auto;
		font: 11px var(--mono);
		color: var(--mute);
		font-variant-numeric: tabular-nums;
		border-left: 1px solid var(--line);
	}
	.count.over {
		color: var(--seal);
	}
	.send {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 10px;
		min-width: 210px;
		padding: 14px 20px;
		border: 0;
		background: var(--accent);
		color: #fff;
		font: 500 14px var(--sans);
		cursor: pointer;
		transition:
			background-color 0.2s,
			opacity 0.2s;
	}
	.send:active:not(:disabled) {
		transform: translateY(1px);
	}
	.send:disabled {
		background: var(--paper-2);
		color: var(--mute);
		cursor: not-allowed;
	}
	.busy .send {
		background: var(--ink);
		color: var(--paper);
		cursor: progress;
	}
	.send.done {
		background: var(--ok);
		color: #fff;
	}
	.arrow {
		display: inline-flex;
		transition: transform 0.3s var(--ease);
	}
	.send:hover:not(:disabled) .arrow {
		transform: translateX(4px);
	}
	/* sealing progress along the bottom edge */
	.seal {
		height: 2px;
		margin: 0 -1px;
		transform-origin: left;
		transform: scaleX(var(--p));
		background: var(--accent);
		opacity: 0;
		transition:
			transform 0.2s linear,
			opacity 0.3s;
	}
	.seal.on {
		opacity: 1;
	}
	.hint {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 6px 14px;
		margin: 0;
		padding: 12px 18px 14px;
		border-top: 1px solid var(--line);
		font-size: 13px;
		color: var(--mute);
		line-height: 1.5;
	}
	.alias {
		font: 500 12px var(--mono);
		color: var(--ink);
		background: var(--accent-soft);
		padding: 1px 6px;
	}
	.link {
		display: inline-flex;
		align-items: center;
		gap: 5px;
		background: none;
		border: 0;
		padding: 0;
		color: var(--accent);
		cursor: pointer;
		font: 500 11px var(--mono);
		text-transform: uppercase;
		letter-spacing: 0.05em;
	}
	.link span {
		display: inline-flex;
	}
	.spin {
		animation: spin 0.5s var(--ease);
	}
	@keyframes spin {
		to {
			transform: rotate(360deg);
		}
	}
	kbd {
		margin-left: auto;
		font: 10.5px var(--mono);
		color: var(--mute);
		border: 1px solid var(--line-strong);
		padding: 2px 6px;
	}
	.err {
		margin: 0;
		padding: 10px 18px;
		border-top: 1px solid var(--line);
		color: var(--seal);
		font: 12px var(--mono);
	}
	.mono {
		font-family: var(--mono);
		font-size: 12px;
		font-variant-numeric: tabular-nums;
	}
	.sr {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip: rect(0 0 0 0);
		white-space: nowrap;
	}
	@media (max-width: 640px) {
		.who {
			width: 100%;
			border-right: 0;
			border-bottom: 1px solid var(--line);
		}
		.count {
			margin-left: 0;
			border-left: 0;
		}
		.send {
			flex: 1;
			min-width: 0;
		}
		kbd {
			display: none;
		}
	}
</style>
