// One Q&A on its own page, so a shared link opens on exactly that answer.
// Telegram-era answers (numeric ids) are static and prerendered; answers from public rooms
// (random ids) are looked up live, and only if the room is public, the question isn't
// hidden and it has been answered.
import { error } from '@sveltejs/kit';
import { findPast, pastSessions, sessionTitle } from '$lib/ask/past';
import { postUrl } from '$lib/channel';
import { askDb } from '$lib/server/ask/db';
import { isId } from '$lib/server/ask/core';
import type { EntryGenerator, PageServerLoad } from './$types';

export const prerender = 'auto';

export const entries: EntryGenerator = () =>
	pastSessions.flatMap((s) => s.answers.map((a) => ({ id: String(a.id) })));

export interface QAPage {
	id: string;
	questions: string[];
	answer: string;
	date: string | null;
	session: string;
	sessionHref: string;
	number: number | null;
	source: string | null;
	og: string;
	prev: string | null;
	next: string | null;
	more: { id: string; question: string; answer: string }[];
}

export const load: PageServerLoad = async ({ params }): Promise<{ qa: QAPage }> => {
	if (/^\d+$/.test(params.id)) {
		const hit = findPast(Number(params.id));
		if (!hit) error(404, 'No such answer');
		const { session, answer, index } = hit;
		const list = session.answers;
		const more = [1, 2, 3, 4]
			.map((d) => list[(index + d) % list.length])
			.filter((a) => a.id !== answer.id)
			.slice(0, 4)
			.map((a) => ({ id: String(a.id), question: a.questions[0], answer: a.answer }));
		return {
			qa: {
				id: String(answer.id),
				questions: answer.questions,
				answer: answer.answer,
				date: answer.date,
				session: sessionTitle(session),
				sessionHref: `/ask/${session.id}`,
				number: index + 1,
				source: postUrl(answer.id),
				og: `/ask/q/${answer.id}/og.png`,
				prev: index > 0 ? String(list[index - 1].id) : null,
				next: index < list.length - 1 ? String(list[index + 1].id) : null,
				more
			}
		};
	}

	if (!isId(params.id)) error(404, 'No such answer');
	const { Question, Room } = await askDb();
	const q = await Question.findOne({ _id: params.id, hidden: false, answer: { $ne: null } }).lean();
	const room = q ? await Room.findById(q.room).lean() : null;
	if (!q || !room?.public) error(404, 'No such answer');
	const siblings = await Question.find({ room: room._id, hidden: false, answer: { $ne: null }, _id: { $ne: q._id } }, { text: 1, answer: 1 })
		.sort({ seq: -1 })
		.limit(4)
		.lean();
	return {
		qa: {
			id: q._id,
			questions: [q.text],
			answer: q.answer!,
			date: q.createdAt.toISOString(),
			session: room.name,
			sessionHref: `/ask/${room._id}`,
			number: null,
			source: null,
			og: '/ask/og.png',
			prev: null,
			next: null,
			more: siblings.map((x) => ({ id: x._id, question: x.text, answer: x.answer! }))
		}
	};
};
