// Types and helpers for /blogs (data: src/lib/channel/blogs.json, built by scripts/channel/build_blogs.py).
import type { Segment } from '$lib/channel';

/** u url, h host, t title, d description, img preview image, s site name, by author, w word count */
export type BlogLink = { u: string; h: string; t?: string; d?: string; img?: string; s?: string; by?: string; w?: number };

export type Topic = 'tech' | 'work' | 'life' | 'faith' | 'letters';

export type Blog = {
	id: number;
	date: string;
	title: string;
	links: BlogLink[];
	body: Segment[];
	topic: Topic;
	community?: boolean;
	authors?: string[];
	tags?: string[];
	r: number;
};

/** The paper's sections. No colour coding: sections read like a newspaper's, in small caps. */
export const TOPICS: { id: Topic; label: string; short: string }[] = [
	{ id: 'tech', label: 'Technology', short: 'Tech' },
	{ id: 'work', label: 'Work & Business', short: 'Work' },
	{ id: 'life', label: 'Life & Culture', short: 'Life' },
	{ id: 'faith', label: 'Faith', short: 'Faith' },
	{ id: 'letters', label: 'Letters', short: 'Letters' }
];
export const topicOf = (t: Topic) => TOPICS.find((x) => x.id === t)!;

/** Minutes to read at ~230 words a minute; undefined when we couldn't measure the page. */
export const readMins = (b: Blog) => (b.links[0]?.w ? Math.max(1, Math.round(b.links[0].w / 230)) : undefined);

export const favicon = (host: string, size = 64) => `https://www.google.com/s2/favicons?domain=${host}&sz=${size}`;

/** Who wrote it: the community member he credited, else the page's author, else the site. */
export function byline(b: Blog) {
	const l = b.links[0];
	if (b.community && b.authors?.length) return b.authors[0];
	if (l?.by && !/^https?:/.test(l.by)) return l.by;
	return l?.s ?? l?.h?.replace(/^(www|m)\./, '') ?? 'Telegram';
}

export const siteName = (b: Blog) => {
	const l = b.links[0];
	return l?.s && l.s.length < 28 ? l.s : (l?.h ?? 't.me').replace(/^(www|m)\./, '');
};

const URLISH = /^(https?:\/\/)?[\w-]+(\.[\w-]+)+(\/\S*)?$/i;

/** His note on the piece: the post without bare links, the "• " bullets they hang off, or a repeat of the title. */
export function note(b: Blog): Segment[] {
	const out: Segment[] = [];
	const head = b.title.toLowerCase().slice(0, 24);
	for (const s of b.body) {
		// bare URLs, and links whose text just repeats the title, are already the headline
		if (s[0] === 'a' && (URLISH.test(s[1].trim()) || s[1].trim().toLowerCase().startsWith(head))) {
			const last = out.at(-1);
			if (last?.[0] === 't') last[1] = last[1].replace(/[•·]\s*$/, '');
			continue;
		}
		const last = out.at(-1);
		if (s[0] === 't' && last?.[0] === 't') last[1] += s[1];
		else out.push([...s] as Segment);
	}
	const title = b.title.toLowerCase();
	for (const s of out)
		if (s[0] === 't')
			s[1] = s[1]
				.split('\n')
				.filter((l) => {
					const t = l.trim().replace(/^[•·]\s*/, '');
					return t !== '' ? !(t.length < 90 && title.startsWith(t.toLowerCase().slice(0, 24))) && !/^[•·]$/.test(t) : true;
				})
				.join('\n')
				.replace(/\n{3,}/g, '\n\n');
	if (out[0]?.[0] === 't') out[0][1] = out[0][1].trimStart();
	if (out.at(-1)?.[0] === 't') out.at(-1)![1] = out.at(-1)![1].trimEnd();
	return out.filter((s) => s[1].trim());
}

export const noteText = (b: Blog) =>
	note(b)
		.map((s) => s[1])
		.join('')
		.replace(/\s+/g, ' ')
		.trim();

export function searchText(b: Blog) {
	const l = b.links[0];
	return [b.title, noteText(b), l?.d, l?.s, l?.by, l?.h, ...(b.authors ?? []), ...(b.tags ?? [])]
		.filter(Boolean)
		.join(' ')
		.toLowerCase();
}
