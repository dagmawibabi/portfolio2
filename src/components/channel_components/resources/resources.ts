// Types and client-safe helpers for the /resources link library (data: src/lib/channel/resources.json,
// built by scripts/channel/build_resources.py).
import type { Segment } from '$lib/channel';

/** u: url, h: host, l: label as written in the post, t/d/s: the page's title, description, site name. */
export type ResourceLink = { u: string; h: string; l: string; t?: string; d?: string; s?: string };

export type Resource = {
	id: number;
	date: string;
	title: string;
	body: Segment[];
	links: ResourceLink[];
	topics: string[];
	tags?: string[];
	/** reactions, summed with any re-shares */
	r: number;
	/** later posts that shared the same link(s) again */
	re?: number[];
	img?: boolean;
};

export const TOPIC_ORDER = ['AI', 'Dev', 'Design', 'Learning', 'Product', 'Faith', 'Ethiopia', 'Fun'] as const;

export const TOPIC_BLURB: Record<string, string> = {
	AI: 'Models, SDKs, evals and how LLMs work',
	Dev: 'Tools, libraries and infra I actually use',
	Design: 'Icons, fonts, colour and inspiration',
	Learning: 'Courses, talks, books and roadmaps',
	Product: 'Shipping, startups, newsletters',
	Faith: 'Bible study, sermons and theology',
	Ethiopia: 'Made here, or made for here',
	Fun: 'Delightful corners of the web'
};

/** A playable YouTube link (from resource_videos.json, built by scripts/channel/build_resource_videos.py). */
export type Video = {
	type: 'video' | 'playlist' | 'channel';
	id?: string;
	list?: string;
	start?: number;
	title?: string;
	author?: string;
	thumb?: string;
	avatar?: string;
	path?: string;
};

/** Embeddable only when we know what to play: a video id, or a playlist (channels use their uploads). */
export const playable = (v: Video | undefined): v is Video => !!v && (v.type === 'video' ? !!v.id : !!v.list);

export function videoThumb(v: Video, size: 'sm' | 'lg' = 'lg') {
	if (v.type === 'video' && v.id) return `https://i.ytimg.com/vi/${v.id}/${size === 'sm' ? 'mqdefault' : 'hqdefault'}.jpg`;
	return v.thumb ?? v.avatar ?? '';
}

export function videoEmbed(v: Video) {
	const p = new URLSearchParams({ autoplay: '1', rel: '0', modestbranding: '1', playsinline: '1' });
	if (v.type === 'video') {
		if (v.start) p.set('start', String(v.start));
		return `https://www.youtube-nocookie.com/embed/${v.id}?${p}`;
	}
	p.set('list', v.list!);
	return `https://www.youtube-nocookie.com/embed/videoseries?${p}`;
}

/** What kind of thing an entry points at, read from its main link and tags. */
export const KINDS = [
	{ id: 'site', label: 'Sites & tools' },
	{ id: 'repo', label: 'Repos' },
	{ id: 'video', label: 'Videos' },
	{ id: 'read', label: 'Reading' },
	{ id: 'course', label: 'Courses' },
	{ id: 'font', label: 'Fonts' },
	{ id: 'ext', label: 'Extensions' },
	{ id: 'tg', label: 'Telegram' }
] as const;
export type Kind = (typeof KINDS)[number]['id'];

export function kindOf(r: Resource): Kind {
	const h = (r.links[0]?.h ?? 't.me').replace(/^(www|m)\./, '');
	const tags = (r.tags ?? []).map((t) => t.toLowerCase());
	if (tags.includes('fonts') || /fonts?\./.test(h)) return 'font';
	if (tags.includes('extensions') || /addons\.mozilla|chromewebstore|chrome\.google|marketplace\.visualstudio/.test(h)) return 'ext';
	if (/youtube\.com|youtu\.be|tiktok\.com|vimeo\.com/.test(h)) return 'video';
	if (/github\.com|gitlab\.com|huggingface\.co/.test(h)) return 'repo';
	if (tags.some((t) => ['tutorials', 'courses', 'roadmaps', 'cheatsheets', 'guides'].includes(t)) || /coursera|udemy|edx\.|freecodecamp|roadmap\.sh/.test(h)) return 'course';
	if (tags.some((t) => ['books', 'blogs', 'newsletters'].includes(t)) || /medium\.com|substack|telegra\.ph|arxiv|\.pdf$/.test(h)) return 'read';
	if (h === 't.me' || h === 'telegram.me' || !r.links.length) return 'tg';
	return 'site';
}

export const favicon =(host: string, size = 64) => `https://www.google.com/s2/favicons?domain=${host}&sz=${size}`;

const URLISH = /^(https?:\/\/)?[\w-]+(\.[\w-]+)+(\/\S*)?$/i;
export const isUrlish = (s: string) => URLISH.test(s.trim());

/** What to call a link on a chip: the post's own words, else the page title, else host + path. */
const GENERIC = /^(open[- ]?source|source( code)?|docs?|here|link|this|repo|site|website|github|blog|read|watch|video)$/i;

export function linkName(l: ResourceLink) {
	if (l.l && l.l.length > 2 && !isUrlish(l.l) && !GENERIC.test(l.l.trim())) return l.l;
	if (l.t) return l.t;
	return shortUrl(l.u);
}

export function shortUrl(u: string) {
	try {
		const x = new URL(u);
		const path = (x.pathname + x.search).replace(/\/$/, '');
		const s = x.hostname.replace(/^(www|m)\./, '') + (path.length > 1 ? path : '');
		return s.length > 48 ? s.slice(0, 46) + '…' : s;
	} catch {
		return u;
	}
}

/** The link the "Open" button follows; entries without a link open their Telegram post. */
export const primary = (r: Resource) => r.links[0];

/** One-paragraph summary for list rows and cards: prose only, bare URLs and bullet stubs dropped. */
export function summary(r: Resource) {
	const text = r.body
		.filter((s) => !(s[0] === 'a' && isUrlish(s[1])))
		.map((s) => s[1])
		.join('');
	const lines = text
		.split('\n')
		.map((l) => l.replace(/^\s*[•·]\s*/, '').trim())
		.filter((l) => l && !/^[\s:—–-]*$/.test(l));
	const s = lines.join(' ').replace(/\s+/g, ' ').trim();
	if (s) return s;
	return primary(r)?.d ?? '';
}

/** The write-up without bare URLs (they're listed as link cards underneath) or the bullets they leave behind. */
export function prose(r: Resource): Segment[] {
	const out: Segment[] = [];
	for (const s of r.body) {
		if (s[0] === 'a' && isUrlish(s[1])) {
			// also drop the "Label\n• " that introduced the link: the link card carries its own name
			const last = out.at(-1);
			if (last?.[0] === 't') {
				const lines = last[1].replace(/[•·]\s*$/, '').replace(/\s+$/, '').split('\n');
				const label = lines.at(-1)?.trim() ?? '';
				if (label && label.length <= 48 && !/[.!?:,]$/.test(label)) lines.pop();
				last[1] = lines.join('\n');
			}
			continue;
		}
		const last = out.at(-1);
		if (s[0] === 't' && last?.[0] === 't') last[1] += s[1];
		else out.push([...s] as Segment);
	}
	for (const s of out)
		if (s[0] === 't')
			s[1] = s[1]
				.split('\n')
				.filter((l) => !/^\s*[•·]\s*$/.test(l))
				.join('\n')
				.replace(/\n{3,}/g, '\n\n');
	if (out[0]?.[0] === 't') out[0][1] = out[0][1].trimStart();
	if (out.at(-1)?.[0] === 't') out.at(-1)![1] = out.at(-1)![1].trimEnd();
	return out.filter((s) => s[1]);
}

export function searchText(r: Resource) {
	return [
		r.title,
		r.body.map((s) => s[1]).join(' '),
		r.topics.join(' '),
		(r.tags ?? []).join(' '),
		r.links.map((l) => `${l.h} ${l.l} ${l.t ?? ''} ${l.s ?? ''}`).join(' ')
	]
		.join(' ')
		.toLowerCase();
}
