import data from '$lib/channel/sermons.json';
import { error } from '@sveltejs/kit';
import type { Sermon } from '../../../components/channel_components/sermons/util';
import type { EntryGenerator, PageServerLoad } from './$types';

export const prerender = true;

// newest first, as on /sermons
const sermons = data.sermons as unknown as Sermon[];
const index = new Map(sermons.map((s, i) => [s.key, i]));
const light = (s: Sermon): Sermon => ({ ...s, desc: null });

export const entries: EntryGenerator = () => sermons.map((s) => ({ key: s.key }));

export const load: PageServerLoad = ({ params }) => {
	const i = index.get(params.key);
	if (i === undefined) error(404, 'No such sermon');
	const sermon = sermons[i];
	const n = sermons.length;

	// shared in the same post
	const siblings = sermons.filter((s) => s !== sermon && s.post.id === sermon.post.id).map(light);
	const taken = new Set([sermon.key, ...siblings.map((s) => s.key)]);
	const bySpeaker = sermon.speaker
		? sermons.filter((s) => !taken.has(s.key) && s.speaker === sermon.speaker).map(light)
		: [];
	bySpeaker.forEach((s) => taken.add(s.key));
	// something else to listen to: same kind and language, nearest in time
	const more = sermons
		.map((s, j) => ({ s, d: Math.abs(j - i) }))
		.filter(({ s }) => !taken.has(s.key) && s.kind === sermon.kind && s.lang === sermon.lang)
		.sort((a, b) => a.d - b.d)
		.slice(0, 3)
		.map(({ s }) => light(s));

	return {
		sermon,
		position: i + 1,
		total: n,
		prev: light(sermons[(i - 1 + n) % n]),
		next: light(sermons[(i + 1) % n]),
		siblings,
		bySpeaker,
		more
	};
};
