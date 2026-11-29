import data from '$lib/channel/quotes.json';
import type { PageServerLoad } from './$types';
import type { Quote } from '../../components/channel_components/quotes/types';

export const prerender = true;

export type { Quote } from '../../components/channel_components/quotes/types';

export const load: PageServerLoad = () => ({
	quotes: data.quotes as Quote[]
});
