import data from '$lib/channel/sermons.json';
import type { Sermon } from '../../components/channel_components/sermons/util';
import type { PageServerLoad } from './$types';

export const prerender = true;

export const load: PageServerLoad = () => ({
	// the list doesn't need the YouTube descriptions
	sermons: (data.sermons as unknown as Sermon[]).map((s) => ({ ...s, desc: null }))
});
