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
}

const toRoom = (r: Pick<RoomDoc, '_id' | 'name' | 'open' | 'public'>): PublicRoom => ({
	slug: r._id,
	name: r.name,
	open: r.open,
	public: r.public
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

/** One room's page: the room, its public Q&A (only if public) and its counts, in one round trip. */
export async function roomPage(slug: string) {
	const { Room } = await askDb();
	const [r, rows] = await Promise.all([Room.findById(slug).lean(), visibleQuestions([slug])]);
	if (!r) return null;
	return { room: toRoom(r), qa: r.public ? rows.slice(0, 500).map(toQA) : [], stats: statsOf(rows) };
}

/** The /ask landing: the current room with its counts, and every public room with its Q&A. Two round trips. */
export async function landing() {
	const { Room } = await askDb();
	const rooms = await Room.find({ $or: [{ current: true }, { public: true }] })
		.sort({ createdAt: -1 })
		.lean();
	const rows = await visibleQuestions(rooms.map((r) => r._id));
	const by = new Map<string, Row[]>();
	for (const q of rows) by.set(q.room, [...(by.get(q.room) ?? []), q]);

	const cur = rooms.find((r) => r.current) ?? null;
	return {
		room: cur ? toRoom(cur) : null,
		stats: statsOf(cur ? (by.get(cur._id) ?? []) : []),
		rooms: rooms
			.filter((r) => r.public)
			.map((r) => ({ ...toRoom(r), createdAt: r.createdAt.toISOString(), qa: (by.get(r._id) ?? []).slice(0, 500).map(toQA) }))
	};
}
