import { allSongs, allNotes } from '$lib/channel/music';
import type { Segment } from '$lib/channel';
import type { PageServerLoad } from './$types';

export const prerender = true;

export type Kind = 'lyrics' | 'dedication' | 'cover' | 'theme' | 'spiritual';

export type SongPost = {
	id: number;
	date: string;
	segments: Segment[];
	reactions: number;
	media: string | null;
};

export type Song = {
	key: string;
	title: string;
	artist: string | null;
	/** iTunes cover art (600×600), or null for a generated sleeve */
	art: string | null;
	album: string | null;
	year: number | null;
	/** track length in seconds, when the audio file was posted */
	dur: number | null;
	kinds: Kind[];
	/** the song's video on YouTube, found by scripts/channel/build_youtube.py */
	yt?: YouTubeMatch;
	/** oldest first */
	posts: SongPost[];
};

export type YouTubeMatch = { id: string; title: string; channel: string };

export type Note = SongPost & { kinds: Kind[] };

export const load: PageServerLoad = () => ({
	songs: allSongs,
	notes: allNotes
});
