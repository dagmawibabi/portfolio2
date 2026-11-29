import data from '$lib/channel/places.json';
import type { Segment } from '$lib/channel';
import type { PageServerLoad } from './$types';

export const prerender = true;

export type Kind =
	| 'restaurant'
	| 'café'
	| 'dessert'
	| 'hotel'
	| 'mall'
	| 'activity'
	| 'park'
	| 'museum'
	| 'landmark'
	| 'venue'
	| 'campus'
	| 'church'
	| 'city'
	| 'nature';

export type PlacePost = { id: number; date: string; segments: Segment[]; reactions: number; media: string | null };

export type Place = {
	key: string;
	name: string;
	kind: Kind;
	area: string | null;
	city: string;
	note: string | null;
	lat: number | null;
	lng: number | null;
	/** pinned at the neighbourhood centre, not the exact spot */
	approx: boolean;
	gmaps: string | null;
	posts: PlacePost[];
};

export const load: PageServerLoad = () => ({
	places: data.places as unknown as Place[]
});
