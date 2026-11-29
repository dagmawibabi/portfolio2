// Types and small helpers shared by /sermons and /sermons/[key].
import type { Segment } from '$lib/channel';

export type Kind = 'sermon' | 'testimony' | 'teaching' | 'trailer';

export type SermonPost = { id: number; date: string; s: Segment[]; r: number };

export type Sermon = {
	key: string;
	title: string;
	speaker: string | null;
	kind: Kind;
	lang: 'am' | 'en';
	/** YouTube video id, when the sermon lives on YouTube */
	yt: string | null;
	/** "channel/post" of a Telegram post that carries the sermon itself */
	tg: string | null;
	media: 'video' | 'audio';
	untitled: boolean;
	yt_title: string | null;
	channel: string | null;
	/** length in seconds */
	len: number | null;
	views: number | null;
	published: string | null;
	desc: string | null;
	post: SermonPost;
};

export const KIND_LABEL: Record<Kind, string> = {
	sermon: 'Sermon',
	testimony: 'Testimony',
	teaching: 'Teaching',
	trailer: 'Trailer'
};
export const LANG_LABEL = { am: 'Amharic', en: 'English' } as const;

export const sermonHref = (key: string) => `/sermons/${key}`;
export const ytWatch = (id: string) => `https://www.youtube.com/watch?v=${id}`;
export const ytThumb = (id: string, size: 'hq' | 'max' = 'hq') =>
	`https://i.ytimg.com/vi/${id}/${size === 'max' ? 'maxresdefault' : 'hqdefault'}.jpg`;
export const tgUrl = (ref: string) => `https://t.me/${ref}`;

/** 3412 -> "56 min", 5667 -> "1 h 34 min", 52 -> "52 sec" */
export function fmtLen(s: number | null) {
	if (!s) return null;
	if (s < 90) return `${s} sec`;
	const m = Math.round(s / 60);
	return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}`;
}

/** 3412 -> "56:52", as on a video thumbnail */
export function clock(s: number | null) {
	if (!s) return null;
	const h = Math.floor(s / 3600);
	const m = Math.floor((s % 3600) / 60);
	const sec = String(s % 60).padStart(2, '0');
	return h ? `${h}:${String(m).padStart(2, '0')}:${sec}` : `${m}:${sec}`;
}

/** The post's own words, without the list of links it shared or the lines naming the given titles. */
export function noteText(p: SermonPost, titles: string[] = []) {
	const named = titles.map((t) => t.toLowerCase());
	return p.s
		.filter((s) => s[0] !== 'a')
		.map((s) => s[1])
		.join('')
		.split('\n')
		.map((l) => l.replace(/^[\s•▶️]+$/u, '').trim())
		.filter((l) => l && !named.some((t) => l.toLowerCase().startsWith(t)))
		.join(' ')
		.replace(/\s+/g, ' ')
		.trim();
}
