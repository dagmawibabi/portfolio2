import data from '$lib/channel/books.json';
import { error } from '@sveltejs/kit';
import type { Book } from '../+page.server';
import type { EntryGenerator, PageServerLoad } from './$types';

export const prerender = true;

const books = data.books as unknown as Book[];
const last = (b: Book) => b.posts[b.posts.length - 1].date;
// the library's default order: most recently mentioned first
const ordered = [...books].sort((a, b) => last(b).localeCompare(last(a)));
const index = new Map(ordered.map((b, i) => [b.key, i]));
const authorOf = (b: Book) => b.author?.toLowerCase().trim() ?? '';
// books with a real cover and more said about them make better neighbours
const rank = (a: Book, b: Book) =>
	Number(!!b.meta?.cover) - Number(!!a.meta?.cover) || b.posts.length - a.posts.length;

export const entries: EntryGenerator = () => books.map((b) => ({ key: b.key }));

export const load: PageServerLoad = ({ params }) => {
	const i = index.get(params.key);
	if (i === undefined) error(404, 'No such book on the shelf');
	const book = ordered[i];
	const n = ordered.length;

	const byAuthor = book.author
		? ordered.filter((b) => b !== book && authorOf(b) === authorOf(book)).slice(0, 8)
		: [];
	const taken = new Set([book.key, ...byAuthor.map((b) => b.key)]);
	const sameShelf = ordered
		.filter((b) => !taken.has(b.key) && (book.kind === 'comic' ? b.kind === 'comic' : b.shelf === book.shelf))
		.sort(rank)
		.slice(0, 8);

	return {
		book,
		position: i + 1,
		total: n,
		prev: ordered[(i - 1 + n) % n],
		next: ordered[(i + 1) % n],
		byAuthor,
		sameShelf,
		keys: ordered.filter((b) => b.status === 'read').map((b) => b.key)
	};
};
