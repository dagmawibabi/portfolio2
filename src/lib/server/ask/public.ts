// Read-side queries for the public /ask pages. Never returns receipts or anything else about askers.
//
// The database is far away (one round trip ≈ 350 ms from Addis), so these are shaped to need as
// few sequential round trips as possible: queries that don't depend on each other run together,
// and counts are worked out from rows already fetched rather than with extra queries.
import { askDb, type QuestionDoc, type RoomDoc } from './db';
import type { PublicQA } from '$lib/ask/shared';

export interface PublicRoom {
	slug: string;
	name: string;
	open: boolean;
	public: boolean;
	createdAt: string;
}

const toRoom = (r: Pick<RoomDoc, '_id' | 'name' | 'open' | 'public' | 'createdAt'>): PublicRoom => ({
	slug: r._id,
	name: r.name,
	open: r.open,
	public: r.public,
	createdAt: r.createdAt.toISOString()
});

type Row = Pick<QuestionDoc, '_id' | 'room' | 'text' | 'answer' | 'createdAt'>;
const toQA = (q: Row): PublicQA => ({ id: q._id, text: q.text, answer: q.answer, createdAt: q.createdAt.toISOString() });
const statsOf = (rows: Row[]) => ({ asked: rows.length, answered: rows.filter((q) => q.answer).length });

/** Visible (non-hidden) questions for some rooms, newest first. One query. */
async function visibleQuestions(rooms: string[]) {
	if (!rooms.length) return [] as Row[];
	const { Question } = await askDb();
	return Question.find({ room: { $in: rooms }, hidden: false }, { room: 1, text: 1, answer: 1, createdAt: 1 })
		.sort({ seq: -1 })
		.limit(2000)
		.lean<Row[]>();
}

/** One room's page: the room, its public Q&A (only if public), its counts and the other open rooms, in one round trip. */
export async function roomPage(slug: string) {
	const { Room } = await askDb();
	const [r, rows, others] = await Promise.all([
		Room.findById(slug).lean(),
		visibleQuestions([slug]),
		Room.find({ open: true, _id: { $ne: slug } }, { name: 1 })
			.sort({ current: -1, createdAt: -1 })
			.lean()
	]);
	if (!r) return null;
	return { room: toRoom(r), qa: r.public ? rows.slice(0, 500).map(toQA) : [], stats: statsOf(rows), others: others.map((o) => ({ slug: o._id, name: o.name })) };
}

/** Just the room, for its link preview. */
export async function roomInfo(slug: string) {
	const { Room } = await askDb();
	const r = await Room.findById(slug).lean();
	return r ? toRoom(r) : null;
}

/**
 * The /ask landing, in two round trips:
 *  • live: every open room (plus the featured one, even if closed) with its counts. Open ones come
 *    first, the featured one at the top, then newest first
 *  • rooms: every public room with its Q&A
 */
export async function landing() {
	const { Room } = await askDb();
	const rooms = await Room.find({ $or: [{ open: true }, { current: true }, { public: true }] })
		.sort({ createdAt: -1 })
		.lean();
	const rows = await visibleQuestions(rooms.map((r) => r._id));
	const by = new Map<string, Row[]>();
	for (const q of rows) by.set(q.room, [...(by.get(q.room) ?? []), q]);

	return {
		live: rooms
			.filter((r) => r.open || r.current)
			.sort((a, b) => Number(b.open) - Number(a.open) || Number(b.current) - Number(a.current))
			.map((r) => ({ ...toRoom(r), stats: statsOf(by.get(r._id) ?? []) })),
		rooms: rooms
			.filter((r) => r.public)
			.map((r) => ({ ...toRoom(r), qa: (by.get(r._id) ?? []).slice(0, 500).map(toQA) }))
	};
}
