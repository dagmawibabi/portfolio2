// The /music songs, with the YouTube video found for each by scripts/channel/build_youtube.py.
import data from './music.json';
import youtube from './music_youtube.json';
import type { Song, Note, YouTubeMatch } from '../../routes/music/+page.server';

const yt = youtube as Record<string, YouTubeMatch>;

export const allSongs: Song[] = (data.songs as unknown as Song[]).map((s) => (yt[s.key] ? { ...s, yt: yt[s.key] } : s));
export const allNotes = data.notes as unknown as Note[];
