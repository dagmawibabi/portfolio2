import data from '$lib/channel/blogs.json';
import type { Blog } from '../../components/channel_components/blogs/blogs';
import type { PageServerLoad } from './$types';

export const prerender = true;

export const load: PageServerLoad = () => ({ entries: data.entries as unknown as Blog[] });
