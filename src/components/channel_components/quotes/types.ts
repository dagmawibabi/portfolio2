// Shape of src/lib/channel/quotes.json (built by scripts/channel/build_quotes.py).

export type QuoteCat = 'quote' | 'mine' | 'movie' | 'yearbook' | 'proverb';
export type Topic = 'faith' | 'love' | 'drive' | 'humour' | 'deep';

export type Quote = {
	id: number;
	/** YYYY-MM-DD */
	date: string;
	text: string;
	/** author / speaker */
	by?: string;
	/** film, book, show or origin */
	src?: string;
	/** the owner's own words around the quote ("Heard a beautiful quote just now") */
	note?: string;
	cat: QuoteCat;
	lang: 'am' | 'en';
	/** total reactions */
	r: number;
	topics?: Topic[];
	/** the post also carried an image */
	img?: boolean;
};

export const CAT_LABEL: Record<QuoteCat, string> = {
	quote: 'Collected',
	mine: 'His own',
	movie: 'Screen',
	yearbook: 'Yearbook',
	proverb: 'Proverbs'
};

export const TOPIC_LABEL: Record<Topic, string> = {
	faith: 'Faith',
	love: 'Love',
	drive: 'Drive',
	humour: 'Humour',
	deep: 'Deep'
};

/** "— C.S. Lewis, Mere Christianity" style credit, or null for unattributed quotes. */
export function credit(q: Quote) {
	if (q.by && q.src) return `${q.by}, ${q.src}`;
	return q.by ?? q.src ?? null;
}

/** Plain-text form used for copying. */
export function quoteText(q: Quote, url: string) {
	const c = credit(q);
	return `“${q.text}”${c ? `\n— ${c}` : ''}\n${url}`;
}

/** Type scale step: short quotes set big, long ones small, so the wall has rhythm. */
export function sizeOf(q: Quote): 'xl' | 'lg' | 'md' | 'sm' {
	const n = q.text.length * (q.lang === 'am' ? 1.6 : 1);
	if (n < 60) return 'xl';
	if (n < 120) return 'lg';
	if (n < 230) return 'md';
	return 'sm';
}
