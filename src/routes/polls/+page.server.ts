import data from '$lib/channel/polls.json';
import type { Poll } from '../../components/channel_components/polls/poll';
import type { PageServerLoad } from './$types';

export const prerender = true;

export type { Poll };

export const load: PageServerLoad = () => ({ polls: data.polls as unknown as Poll[] });
