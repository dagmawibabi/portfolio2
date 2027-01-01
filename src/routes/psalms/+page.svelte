<script lang="ts">
	import '@fontsource/archivo/400.css';
	import '@fontsource/archivo/500.css';
	import '@fontsource/archivo/600.css';
	import '@fontsource/archivo/400-italic.css';
	import '@fontsource/archivo/600-italic.css';
	import '@fontsource/noto-sans-ethiopic/400.css';
	import '@fontsource/noto-sans-ethiopic/600.css';
	import { onMount } from 'svelte';
	import { mode, toggleMode } from 'mode-watcher';
	import {
		LANGUAGES,
		TOTAL,
		buildMonths,
		dateOf,
		emptyProgress,
		formatDate,
		isProgressKey,
		mergeProgress,
		parseProgress,
		readProgress,
		saveProgress,
		todayIso,
		withYouVersion
	} from '$lib/psalms';
	import Logo from './Logo.svelte';
	import Sheet from './Sheet.svelte';

	const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
	const title = 'Psalm Reflections';
	const description = 'One psalm a day. Read it, write a reflection, and mark it done.';

	let progress = $state(emptyProgress());
	let today = $state('');
	let open = $state<number | null>(null);
	let message = $state('');
	let saved = $state(true);
	let languages = $state.raw(LANGUAGES);
	let ready = $state(false);
	let fileInput: HTMLInputElement;

	const months = $derived(buildMonths(progress.start));
	const count = $derived(Object.keys(progress.done).length);

	onMount(() => {
		progress = readProgress() ?? progress;
		today = todayIso();
		withYouVersion().then((list) => {
			languages = list;
			ready = true;
		});
		// A page left open overnight should still point at the right day
		const refresh = () => (today = todayIso());
		// Keep two open tabs from overwriting each other
		const sync = (e: StorageEvent) => {
			if (isProgressKey(e.key)) progress = readProgress() ?? emptyProgress();
		};
		document.addEventListener('visibilitychange', refresh);
		window.addEventListener('storage', sync);
		return () => {
			document.removeEventListener('visibilitychange', refresh);
			window.removeEventListener('storage', sync);
		};
	});

	function save() {
		saved = saveProgress($state.snapshot(progress));
		message = saved
			? ''
			: "Your browser isn't letting this page save. Export your progress to keep it.";
	}

	function toggle(psalm: number) {
		if (progress.done[psalm]) delete progress.done[psalm];
		else progress.done[psalm] = todayIso();
		save();
	}

	function reflect(psalm: number, html: string) {
		if (html) progress.reflections[psalm] = html;
		else delete progress.reflections[psalm];
		save();
	}

	function exportData() {
		const blob = new Blob([JSON.stringify($state.snapshot(progress), null, 2)], {
			type: 'application/json'
		});
		const link = document.createElement('a');
		link.href = URL.createObjectURL(blob);
		link.download = `psalms-${todayIso()}.json`;
		link.click();
		setTimeout(() => URL.revokeObjectURL(link.href), 1000);
	}

	async function importData() {
		const file = fileInput.files?.[0];
		fileInput.value = '';
		if (!file) return;
		const imported = parseProgress(await file.text());
		if (!imported) {
			message = "That file isn't a Psalms export.";
			return;
		}
		progress = mergeProgress($state.snapshot(progress), imported);
		save();
		const notes = Object.keys(progress.reflections).length;
		if (!message) {
			message = `Imported. ${count} of ${TOTAL} done, ${notes} ${notes === 1 ? 'reflection' : 'reflections'}.`;
		}
	}
</script>

<svelte:head>
	<title>{title}</title>
	<meta name="description" content={description} />
	<link rel="canonical" href="https://dagmawibabi.com/psalms" />
	<meta property="og:title" content={title} />
	<meta property="og:description" content={description} />
	<meta property="og:type" content="website" />
	<meta property="og:url" content="https://dagmawibabi.com/psalms" />
	<meta property="og:image" content="https://dagmawibabi.com/psalms-og.png" />
	<meta property="og:image:width" content="1200" />
	<meta property="og:image:height" content="675" />
	<meta name="twitter:card" content="summary_large_image" />
</svelte:head>

<div class="page">
	<header>
		<span class="logo"><Logo /></span>
		<h1>Psalm Reflections</h1>
		<p>{count} <span class="dim">of {TOTAL} done</span></p>
	</header>

	<main>
		{#each months as month (month.key)}
			<section aria-labelledby={month.key}>
				<h2 id={month.key}>{month.name}</h2>
				<div class="grid">
					{#each WEEKDAYS as weekday (weekday)}
						<span class="weekday">{weekday}</span>
					{/each}
					{#each month.days as { iso, day, psalm }, i (iso)}
						{@const column = i === 0 ? month.offset + 1 : undefined}
						{#if psalm}
							<button
								class="day"
								class:done={progress.done[psalm]}
								class:today={iso === today}
								class:reflected={progress.reflections[psalm]}
								style:grid-column-start={column}
								aria-current={iso === today ? 'date' : undefined}
								aria-label="Psalm {psalm}, {formatDate(iso, {
									month: 'long',
									day: 'numeric'
								})}{progress.done[psalm] ? ', done' : ''}{progress.reflections[psalm]
									? ', has a reflection'
									: ''}"
								onclick={() => (open = psalm)}
							>
								<span class="date">{day}</span>
								<span class="psalm">{psalm}</span>
							</button>
						{:else}
							<div class="day empty" style:grid-column-start={column}>
								<span class="date">{day}</span>
							</div>
						{/if}
					{/each}
				</div>
			</section>
		{/each}
	</main>

	<footer>
		<p class="verse">
			But they delight in the law of the L<small>ORD</small>, meditating on it day and night.
			<span class="dim">Psalm 1:2, NLT</span>
		</p>
		<div class="tools">
			<label>
				Start date
				<input
					type="date"
					required
					value={progress.start}
					onchange={(e) => {
						const value = e.currentTarget.value;
						// Typing a year passes through values like 0002; wait for a real one
						if (value < '2000' || value > '2100') return;
						progress.start = value;
						save();
					}}
				/>
			</label>
			<button onclick={exportData}>Export</button>
			<button onclick={() => fileInput.click()}>Import</button>
			<button onclick={toggleMode}>{mode.current === 'dark' ? 'Light' : 'Dark'}</button>
			<input
				bind:this={fileInput}
				type="file"
				accept=".json,application/json"
				hidden
				onchange={importData}
			/>
		</div>
		<p class="message" role="status">{message}</p>
	</footer>

	<Sheet
		psalm={open}
		date={dateOf(progress.start, open ?? 1)}
		done={!!open && !!progress.done[open]}
		version={progress.version}
		{languages}
		{ready}
		reflection={(open && progress.reflections[open]) || ''}
		{saved}
		onreflect={reflect}
		ontoggle={() => open && toggle(open)}
		onversion={(id) => {
			progress.version = id;
			save();
		}}
		ongo={(psalm) => (open = psalm)}
		onclose={() => (open = null)}
	/>
</div>

<style>
	.page {
		--bg: #fff;
		--fg: #000;
		--dim: #666;
		--done-dim: #b5b5b5;
		--line: #bdbdbd;
		--hover: #f0f0f0;
		min-height: 100dvh;
		padding: clamp(24px, 4vw, 72px) clamp(16px, 4vw, 80px);
		background: var(--bg);
		color: var(--fg);
		font-family: 'Archivo', 'Noto Sans Ethiopic', system-ui, sans-serif;
		font-variant-numeric: tabular-nums;
	}
	:global(.dark) .page {
		--bg: #000;
		--fg: #fff;
		--dim: #a3a3a3;
		--done-dim: #555;
		--line: #4a4a4a;
		--hover: #1c1c1c;
		color-scheme: dark;
	}
	.dim {
		color: var(--dim);
	}

	header {
		display: flex;
		align-items: center;
		gap: 16px;
		font-size: clamp(17px, 1.9vw, 30px);
		letter-spacing: -0.02em;
	}
	header p {
		margin-left: auto;
		white-space: nowrap;
	}
	h1 {
		font-weight: 600;
	}
	.logo {
		flex: none;
		width: clamp(32px, 3.4vw, 56px);
	}

	main {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(min(100%, 340px), 1fr));
		gap: 56px clamp(32px, 3.4vw, 64px);
		margin-top: clamp(40px, 4.5vw, 72px);
	}
	h2 {
		margin-bottom: 18px;
		font-size: clamp(28px, 2.4vw, 40px);
		font-weight: 600;
		line-height: 1.1;
		letter-spacing: -0.03em;
	}
	.grid {
		display: grid;
		grid-template-columns: repeat(7, minmax(0, 1fr));
	}
	.weekday,
	.date {
		color: var(--dim);
		font-size: 13px;
		line-height: 1;
	}
	.weekday {
		padding: 0 0 10px 6px;
	}
	/* A small dot marks the days with a reflection */
	.day.reflected::after {
		position: absolute;
		top: 12px;
		right: 8px;
		width: 6px;
		height: 6px;
		border-radius: 50%;
		background: currentColor;
		content: '';
	}
	.day {
		position: relative;
		display: flex;
		flex-direction: column;
		gap: 12px;
		height: 84px;
		padding: 9px 0 0 6px;
		border-top: 1px solid var(--line);
		text-align: left;
	}
	button.day {
		cursor: pointer;
	}
	.psalm {
		font-size: clamp(22px, 1.9vw, 30px);
		font-weight: 500;
		line-height: 1;
		letter-spacing: -0.035em;
	}
	button.day:hover {
		background: var(--hover);
	}
	.day.today {
		box-shadow: inset 0 3px var(--fg);
	}
	.day.today .date {
		color: var(--fg);
		font-weight: 600;
	}
	.day.done,
	.day.done:hover {
		background: var(--fg);
		color: var(--bg);
	}
	.day.done .date {
		color: var(--done-dim);
	}
	.day.done.today .date {
		color: var(--bg);
	}
	.day:focus-visible {
		outline: 2px solid var(--fg);
		outline-offset: 2px;
		z-index: 1;
	}

	footer {
		display: flex;
		flex-wrap: wrap;
		justify-content: space-between;
		gap: 20px 40px;
		margin-top: 64px;
		font-size: 16px;
	}
	.verse {
		letter-spacing: -0.01em;
	}
	.verse small {
		font-size: 0.8em;
	}
	.verse .dim {
		margin-left: 6px;
		white-space: nowrap;
	}
	.tools {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 4px 24px;
		color: var(--dim);
	}
	.tools button,
	.tools label {
		min-height: 32px;
	}
	.tools label {
		display: flex;
		align-items: center;
		gap: 8px;
	}
	.tools button {
		cursor: pointer;
	}
	.tools button:hover,
	.tools input {
		color: var(--fg);
	}
	.tools input[type='date'] {
		background: none;
		font: inherit;
	}
	.tools :is(button, input):focus-visible {
		outline: 2px solid var(--fg);
		outline-offset: 2px;
	}
	.message {
		flex-basis: 100%;
		min-height: 1.5em;
	}
</style>
