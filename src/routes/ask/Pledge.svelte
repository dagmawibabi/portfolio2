<script lang="ts">
	import { reveal } from '../../components/channel_components/motion';

	const ITEMS = [
		['Nothing about you is saved', 'No account, no cookie, no IP address, no device fingerprint. The server stores the question’s text and nothing else.'],
		['Your key never leaves you', 'Each question is sealed with a random key made in your browser. The server keeps a one-way fingerprint of it, so only you can read the answer later.'],
		['Your ID changes every time', 'Every question gets a fresh key by default, so even I can’t tell whether two came from the same person. Prefer a thread? Keep one made-up alias instead.'],
		['No timestamps to match', 'Times are rounded to ten minutes and ids are random, so nobody can line a question up with when you were online.'],
		['Spam stopped with math', 'Your browser solves a small puzzle before sending: cheap for one question, expensive for a flood. No rate limits by IP.'],
		['No third parties', 'No web fonts, no analytics, and nothing on this page loads from another site.']
	];
</script>

<div class="grid">
	{#each ITEMS as [t, d], i (t)}
		<div class="cell" use:reveal={i * 60}>
			<span class="i">{String(i + 1).padStart(2, '0')}</span>
			<h3>{t}</h3>
			<p>{d}</p>
		</div>
	{/each}
</div>

<style>
	/* hairline grid: the 1px gaps show the line colour behind the cells */
	.grid {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 1px;
		background: var(--line-strong);
		border: 1px solid var(--line-strong);
	}
	@media (max-width: 900px) {
		.grid {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
	}
	@media (max-width: 560px) {
		.grid {
			grid-template-columns: 1fr;
		}
	}
	.cell {
		position: relative;
		padding: 22px 22px 26px;
		background: var(--paper);
		transition: background-color 0.3s;
	}
	.cell::after {
		content: '';
		position: absolute;
		left: 0;
		top: 0;
		height: 2px;
		width: 0;
		background: var(--accent);
		transition: width 0.5s var(--ease);
	}
	.cell:hover {
		background: var(--card);
	}
	.cell:hover::after {
		width: 100%;
	}
	.i {
		font: 500 11px var(--mono);
		color: var(--accent);
	}
	h3 {
		margin: 22px 0 8px;
		font: 500 17px/1.3 var(--sans);
		letter-spacing: -0.01em;
	}
	p {
		margin: 0;
		font-size: 14px;
		line-height: 1.6;
		color: var(--mute);
	}
</style>
