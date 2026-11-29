import data from '$lib/channel/books.json';
import type { Segment } from '$lib/channel';
import type { PageServerLoad } from './$types';

export const prerender = true;

export type BookPost = {
	id: number;
	date: string;
	/** post body */
	s: Segment[];
	/** total reactions */
	r: number;
	/** shared file extension (epub, pdf…) */
	f?: string;
	/** 'photo' when the post had a picture */
	m?: string;
};

export type BookMeta = {
	url: string | null;
	cover: string | null;
	year: number | null;
	pages: number | null;
	authors: string[];
	subjects: string[];
	editions: number | null;
	rating: number | null;
};

export type Status = 'read' | 'reading' | 'gave-up' | 'shared';
export type Format = 'audio' | 'ebook' | 'print';

export type Book = {
	key: string;
	title: string;
	author: string | null;
	kind: 'book' | 'comic';
	shelf: string;
	status: Status;
	formats: Format[];
	posts: BookPost[];
	meta: BookMeta | null;
	fav?: boolean;
	own?: boolean;
};

export const load: PageServerLoad = () => ({
	books: data.books as unknown as Book[],
	notes: data.notes as unknown as BookPost[]
});
