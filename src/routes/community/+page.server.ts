import books from '$lib/channel/books.json';
import music from '$lib/channel/music.json';
import cinema from '$lib/channel/cinema.json';
import places from '$lib/channel/places.json';
import polls from '$lib/channel/polls.json';
import quotes from '$lib/channel/quotes.json';
import resources from '$lib/channel/resources.json';
import scripture from '$lib/channel/scripture.json';
import blogs from '$lib/channel/blogs.json';
import sermons from '$lib/channel/sermons.json';
import { listPosts } from '$lib/channel/showcase';
import { launchVideos } from '$lib/launch';
import { catalog } from '$lib/aiscifi/catalog';
import { getAllBlogs } from '$lib/blogs';
import type { PageServerLoad } from './$types';

export const prerender = true;

// Only the numbers leave the server; the collections themselves stay out of this page.
export const load: PageServerLoad = () => ({
	counts: {
		'/books': books.books.length,
		'/music': music.songs.length,
		'/cinema': cinema.films.length,
		'/places': places.places.length,
		'/polls': polls.polls.length,
		'/quotes': quotes.quotes.length,
		'/resources': resources.resources.length,
		// same rule as /scripture: only posts with written words
		'/scripture': scripture.verses.filter((v) => !!v.text && /\p{L}/u.test(v.text)).length,
		'/communityshowcase': listPosts().length,
		'/launch': launchVideos.length,
		'/aiscifi': catalog.length,
		'/blog': getAllBlogs().length,
		'/blogs': blogs.entries.length,
		'/sermons': sermons.sermons.length
	} as Record<string, number>
});
