// Helpers shared by the /music page and its components.
import { hash } from '$lib/channel';
import type { Song, SongPost } from '../../../routes/music/+page.server';

/** Normalised artist name, used for the ?artist= filter. */
export const artistKey = (a: string) => a.toLowerCase().replace(/[^a-z0-9ሀ-᎟]/g, '');

export const loved = (s: Song) => s.posts.reduce((a, p) => a + p.reactions, 0);
export const lastPost = (s: Song) => s.posts[s.posts.length - 1];
export const firstPost = (s: Song) => s.posts[0];
export const lastDate = (s: Song) => lastPost(s).date;

const query = (s: Song) => [s.title, s.artist].filter(Boolean).join(' ');
export const listenLinks = (s: Song) => [
	{ label: 'YouTube Music', href: `https://music.youtube.com/search?q=${encodeURIComponent(query(s))}` },
	{ label: 'Spotify', href: `https://open.spotify.com/search/${encodeURIComponent(query(s))}` },
	{ label: 'YouTube', href: `https://www.youtube.com/results?search_query=${encodeURIComponent(query(s))}` }
];

// ---------------------------------------------------------------- YouTube playback

/** found: matched by search rather than linked in a post */
export type Playable = { kind: 'video' | 'playlist'; id: string; url: string; found?: boolean };

/** A YouTube video or playlist link, or null for channels and anything else. */
export function parseYouTube(href: string): Playable | null {
	let u: URL;
	try {
		u = new URL(href);
	} catch {
		return null;
	}
	const host = u.hostname.replace(/^(www|m|music)\./, '');
	const ok = (id: string | null | undefined) => (id && /^[\w-]{6,}$/.test(id) ? id : null);
	let id: string | null = null;
	if (host === 'youtu.be') id = ok(u.pathname.slice(1).split('/')[0]);
	else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
		if (u.pathname === '/watch') id = ok(u.searchParams.get('v'));
		else {
			const m = u.pathname.match(/^\/(?:shorts|embed|live)\/([\w-]+)/);
			if (m) id = ok(m[1]);
			else if (u.pathname === '/playlist') {
				const list = ok(u.searchParams.get('list'));
				return list ? { kind: 'playlist', id: list, url: href } : null;
			}
		}
	}
	return id ? { kind: 'video', id, url: href } : null;
}

const norm = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');

/** The YouTube videos/playlists posted for a song. When one post links several songs
 *  ("Title\n• link" per line), only the links under this song's title are kept. */
export function playables(s: Song): Playable[] {
	const out = new Map<string, Playable>();
	const title = norm(s.title);
	for (const p of s.posts) {
		const found: { pl: Playable; label: string }[] = [];
		p.segments.forEach((seg, i) => {
			if (seg[0] !== 'a' || !seg[2]) return;
			const pl = parseYouTube(seg[2]);
			if (!pl) return;
			// the last non-bullet line of text right before the link
			const prev = i > 0 && p.segments[i - 1][0] === 't' ? p.segments[i - 1][1] : '';
			const lines = prev.split('\n').map((l) => l.replace(/^[\s•·\-–—]+/, '').trim()).filter(Boolean);
			found.push({ pl, label: norm(lines[lines.length - 1] ?? '') });
		});
		const mine = found.length > 1 && title ? found.filter((f) => f.label.includes(title)) : [];
		for (const f of mine.length ? mine : found) out.set(f.pl.kind + f.pl.id, f.pl);
	}
	// no link in the posts: the closest match found on YouTube
	if (!out.size && s.yt) return [{ kind: 'video', id: s.yt.id, url: `https://www.youtube.com/watch?v=${s.yt.id}`, found: true }];
	return [...out.values()];
}

export const embedUrl = (p: Playable) =>
	p.kind === 'video'
		? `https://www.youtube-nocookie.com/embed/${p.id}?autoplay=1&rel=0&modestbranding=1&playsinline=1`
		: `https://www.youtube-nocookie.com/embed/videoseries?list=${p.id}&autoplay=1&rel=0&modestbranding=1&playsinline=1`;

export const thumbUrl = (p: Playable) => (p.kind === 'video' ? `https://i.ytimg.com/vi/${p.id}/hqdefault.jpg` : null);

export const fmtDur =(sec: number | null) =>
	sec ? `${Math.floor(sec / 60)}:${String(Math.round(sec % 60)).padStart(2, '0')}` : null;

/** Plain text of a post, for search and previews. */
export const postText = (p: SongPost) => p.segments.map((s) => s[1]).join('');

/** The post that says the most about a song (longest body), falling back to the latest. */
export function bestPost(s: Song) {
	let best = lastPost(s);
	let len = postText(best).length;
	for (const p of s.posts) {
		const l = postText(p).length;
		if (l > len) {
			best = p;
			len = l;
		}
	}
	return best;
}

// Generated sleeves: a small set of quiet inks, tinted by the song's hash.
const INKS = [
	['#1c1917', '#f4ede1'],
	['#ebe3d3', '#1c1917'],
	['#2a2420', '#ff6a3d'],
	['#ff6a3d', '#1a1412'],
	['#3a3330', '#e9dcc4'],
	['#d9cdb8', '#3b2a22'],
	['#141210', '#d9b679'],
	['#5a4a40', '#f6efe4']
];
export function ink(key: string) {
	const h = hash(key);
	const [bg, fg] = INKS[h % INKS.length];
	return { bg, fg, pattern: (h >>> 4) % 4, angle: (h >>> 8) % 360 };
}

export const KIND_LABEL: Record<string, string> = {
	lyrics: 'Lyrics',
	dedication: 'Dedication',
	cover: 'Cover',
	theme: 'Theme song',
	spiritual: 'Worship'
};
