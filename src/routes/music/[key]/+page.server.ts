import { error } from '@sveltejs/kit';
import { allSongs } from '$lib/channel/music';
import type { Song } from '../+page.server';
import type { PageServerLoad } from './$types';

// Prerendering every song generates two Vercel routing rules per page and exceeds its route limit.
export const prerender = false;

const songs = allSongs;
const last = (s: Song) => s.posts[s.posts.length - 1].date;
// the order the crates show by default: newest first
const ordered = [...songs].sort((a, b) => last(b).localeCompare(last(a)));
const index = new Map(ordered.map((s, i) => [s.key, i]));

const artistOf = (s: Song) => s.artist?.toLowerCase().trim() ?? '';

export const load: PageServerLoad = ({ params }) => {
	const i = index.get(params.key);
	if (i === undefined) error(404, 'No such song on the shelf');
	const song = ordered[i];
	const n = ordered.length;

	const byArtist = song.artist
		? ordered.filter((s) => s !== song && artistOf(s) === artistOf(song)).slice(0, 12)
		: [];
	const taken = new Set([song.key, ...byArtist.map((s) => s.key)]);
	// songs shared around the same time, nearest first
	const nearby = ordered
		.map((s, j) => ({ s, d: Math.abs(j - i) }))
		.filter(({ s }) => !taken.has(s.key))
		.sort((a, b) => a.d - b.d)
		.slice(0, 10)
		.sort((a, b) => last(b.s).localeCompare(last(a.s)))
		.map(({ s }) => s);

	return {
		song,
		position: i + 1,
		total: n,
		prev: ordered[(i - 1 + n) % n],
		next: ordered[(i + 1) % n],
		byArtist,
		artistTotal: song.artist ? ordered.filter((s) => artistOf(s) === artistOf(song)).length : 0,
		nearby,
		keys: ordered.map((s) => s.key)
	};
};
