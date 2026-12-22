// A room's own page. Two kinds share it:
//  • live rooms from the database (random slugs): ask, see your history, read public answers
//  • past Telegram-era AMA sessions (numeric ids = the announcement post): read-only archive
import { error } from '@sveltejs/kit';
import { roomPage } from '$lib/server/ask/public';
import { isSlug } from '$lib/server/ask/core';
import { pastSessions, sessionTitle } from '$lib/ask/past';
import { postUrl } from '$lib/channel';
import type { PageServerLoad } from './$types';

export interface RoomItem {
	id: string;
	questions: string[];
	answer: string | null;
	date: string;
	source: string | null;
	number: number | null;
}

export interface RoomView {
	slug: string;
	name: string;
	open: boolean;
	public: boolean;
	past: boolean;
	prompt: string | null;
	date: string | null; // when a live room opened, or a past session was held
	source: string | null;
}

export const load: PageServerLoad = async ({ params, setHeaders }) => {
	setHeaders({ 'cache-control': 'no-store', 'referrer-policy': 'no-referrer' });

	if (/^\d+$/.test(params.slug)) {
		const s = pastSessions.find((x) => String(x.id) === params.slug);
		if (!s) error(404, 'No such room');
		const items: RoomItem[] = s.answers.map((a, i) => ({
			id: String(a.id),
			questions: a.questions,
			answer: a.answer,
			date: a.date,
			source: postUrl(a.id),
			number: i + 1
		}));
		const room: RoomView = {
			slug: params.slug,
			name: sessionTitle(s),
			open: false,
			public: true,
			past: true,
			prompt: s.prompt,
			date: s.date,
			source: postUrl(s.id)
		};
		return { room, items, stats: { asked: items.length, answered: items.length }, others: [] };
	}

	if (!isSlug(params.slug)) error(404, 'No such room');
	const page = await roomPage(params.slug);
	if (!page) error(404, 'No such room');
	const { qa, stats, others } = page;
	const room: RoomView = { ...page.room, past: false, prompt: null, date: page.room.createdAt, source: null };
	const items: RoomItem[] = qa.map((q) => ({ id: q.id, questions: [q.text], answer: q.answer, date: q.createdAt, source: null, number: null }));
	return { room, items, stats, others };
};
