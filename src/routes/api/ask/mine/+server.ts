// An asker's own questions, looked up by the secrets their browser keeps. The secrets are hashed
// and matched in memory for this one request; nothing about the lookup is written anywhere.
import { json, error } from '@sveltejs/kit';
import { askDb } from '$lib/server/ask/db';
import { isId, isSecret, sha256hex, PRIVATE_HEADERS } from '$lib/server/ask/core';
import type { MyQuestion } from '$lib/ask/shared';
import type { RequestHandler } from './$types';

const MAX = 500;

export const POST: RequestHandler = async ({ request }) => {
	const body = await request.json().catch(() => null);
	const secrets = (body as { secrets?: unknown })?.secrets;
	if (!Array.isArray(secrets) || secrets.length > MAX || !secrets.every(isSecret)) error(400, 'Bad request');
	if (!secrets.length) return json({ questions: [] }, { headers: PRIVATE_HEADERS });

	const { Question, Room } = await askDb();
	const qs = await Question.find({ receipt: { $in: [...new Set(secrets.map(sha256hex))] } })
		.sort({ createdAt: -1, seq: -1 })
		.lean();
	const rooms = new Map(
		(await Room.find({ _id: { $in: [...new Set(qs.map((q) => q.room))] } }, { name: 1 }).lean()).map((r) => [r._id, r.name])
	);
	const questions: MyQuestion[] = qs.map((q) => ({
		id: q._id,
		room: q.room,
		roomName: rooms.get(q.room) ?? 'A closed room',
		text: q.text,
		answer: q.answer,
		createdAt: q.createdAt.toISOString(),
		answeredAt: q.answeredAt?.toISOString() ?? null
	}));
	return json({ questions }, { headers: PRIVATE_HEADERS });
};

/** Take a question back. Only whoever holds its secret can. */
export const DELETE: RequestHandler = async ({ request }) => {
	const body = (await request.json().catch(() => null)) as { secrets?: unknown; id?: unknown } | null;
	const secrets = body?.secrets;
	if (!Array.isArray(secrets) || secrets.length > MAX || !secrets.every(isSecret) || !isId(body?.id)) error(400, 'Bad request');
	const { Question } = await askDb();
	const r = await Question.deleteOne({ _id: body.id, receipt: { $in: secrets.map(sha256hex) } });
	if (!r.deletedCount) error(404, 'Not found');
	return json({ ok: true }, { headers: PRIVATE_HEADERS });
};
