import data from '$lib/channel/resources.json';
import videos from '$lib/channel/resource_videos.json';
import type { Resource, Video } from '../../components/channel_components/resources/resources';
import type { PageServerLoad } from './$types';

export const prerender = true;

export type { Resource };

export const load: PageServerLoad = () => ({
	resources: data.resources as unknown as Resource[],
	videos: videos as Record<string, Video>
});
