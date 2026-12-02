<script lang="ts">
	// Landing-page summary of the rooms this browser has asked in. The questions themselves
	// live on each room's page; this is just the way back to them.
	import { ArrowRight } from 'lucide-svelte';
	import { fetchMine, loadVault, allSecrets } from '$lib/ask/client';
	import { live } from '$lib/ask/live';
	import type { MyQuestion } from '$lib/ask/shared';
	import SectionHead from './SectionHead.svelte';

	let { index = '02' }: { index?: string } = $props();

	let mine = $state<MyQuestion[]>([]);
	let has = $state(false);

	async function load() {
		has = allSecrets(loadVault()).length > 0;
		if (!has) return;
		try {
			mine = await fetchMine();
		} catch {
			/* keep what we had */
		}
	}
	$effect(() => {
		load();
	});
	live(() => load());

	const rooms = $derived.by(() => {
		const by = new Map<string, { slug: string; name: string; asked: number; answered: number; last: string }>();
		for (const q of mine) {
			const r = by.get(q.room) ?? { slug: q.room, name: q.roomName, asked: 0, answered: 0, last: q.createdAt };
			r.asked++;
			if (q.answer) r.answered++;
			if (q.createdAt > r.last) r.last = q.createdAt;
			by.set(q.room, r);
		}
		return [...by.values()].sort((a, b) => b.last.localeCompare(a.last));
	});
	const pad = (n: number) => String(n).padStart(2, '0');
</script>

{#if has && rooms.length}
	<section class="mine" aria-labelledby="myrooms-h">
		<SectionHead {index} label="Your questions" title="Rooms you’ve asked in" id="myrooms-h">
			<span class="sub">only this browser can see this</span>
		</SectionHead>
		<ul>
			{#each rooms as r (r.slug)}
				<li>
					<a href="/ask/{r.slug}" data-sveltekit-preload-code="eager">
						<span class="name">{r.name}</span>
						<span class="meta">{pad(r.asked)} asked</span>
						<span class="meta" class:ok={r.answered > 0}>{pad(r.answered)} answered</span>
						<span class="go">Open <span class="arr"><ArrowRight size={14} /></span></span>
					</a>
				</li>
			{/each}
		</ul>
	</section>
{/if}

<style>
	.mine {
		margin-top: 72px;
	}
	.sub {
		font: 11px var(--mono);
		color: var(--mute);
		white-space: nowrap;
	}
	ul {
		list-style: none;
		margin: 0;
		padding: 0;
		border-top: 1px solid var(--line-strong);
	}
	a {
		position: relative;
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto auto auto;
		align-items: center;
		gap: 24px;
		padding: 18px 4px;
		border-bottom: 1px solid var(--line);
		color: inherit;
		text-decoration: none;
		transition: background-color 0.2s;
	}
	a::before {
		content: '';
		position: absolute;
		left: 0;
		bottom: -1px;
		height: 1px;
		width: 0;
		background: var(--accent);
		transition: width 0.45s var(--ease);
	}
	a:hover {
		background: linear-gradient(to right, var(--accent-soft), transparent 50%);
	}
	a:hover::before {
		width: 100%;
	}
	.name {
		font: 400 19px var(--sans);
		letter-spacing: -0.015em;
	}
	.meta,
	.go {
		font: 500 10.5px var(--mono);
		letter-spacing: 0.06em;
		text-transform: uppercase;
		color: var(--mute);
	}
	.meta.ok {
		color: var(--ok);
	}
	.go {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		color: var(--ink);
	}
	.arr {
		display: inline-flex;
		transition: transform 0.25s var(--ease);
	}
	a:hover .arr {
		transform: translateX(4px);
	}
	@media (max-width: 640px) {
		a {
			grid-template-columns: 1fr auto;
			gap: 6px 16px;
		}
		.name {
			grid-column: 1 / -1;
		}
	}
</style>
