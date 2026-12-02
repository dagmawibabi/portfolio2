import { json, error } from '@sveltejs/kit';
import { askDb } from '$lib/server/ask/db';
import { aliasOf, cleanText, isSlug, requireAdmin, PRIVATE_HEADERS } from '$lib/server/ask/core';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ params, cookies }) => {
	requireAdmin(cookies);
	if (!isSlug(params.slug)) error(404, 'Not found');
	const { Room, Question } = await askDb();
	const room = await Room.findById(params.slug).lean();
	if (!room) error(404, 'Not found');
	const qs = await Question.find({ room: room._id }).sort({ seq: -1 }).lean();
	return json(
		{
			questions: qs.map((q) => ({
				id: q._id,
				seq: q.seq,
				text: q.text,
				answer: q.answer,
				hidden: q.hidden,
				// a stable alias only exists if the asker asked for one; one-time askers stay unlinkable
				alias: q.stable ? aliasOf(q.receipt) : null,
				createdAt: q.createdAt.toISOString(),
				answeredAt: q.answeredAt?.toISOString() ?? null
			}))
		},
		{ headers: PRIVATE_HEADERS }
	);
};

export const PATCH: RequestHandler = async ({ params, request, cookies }) => {
	requireAdmin(cookies);
	if (!isSlug(params.slug)) error(404, 'Not found');
	const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
	if (!body) error(400, 'Bad request');
	const set: Record<string, unknown> = {};
	if ('name' in body) {
		const name = cleanText(body.name, 80);
		if (!name) error(400, 'Name must be 1–80 characters');
		set.name = name;
	}
	for (const k of ['open', 'public', 'current'] as const) {
		if (k in body) {
			if (typeof body[k] !== 'boolean') error(400, `${k} must be true or false`);
			set[k] = body[k];
		}
	}
	const { Room } = await askDb();
	if (set.current === true) await Room.updateMany({ _id: { $ne: params.slug }, current: true }, { current: false });
	const r = await Room.updateOne({ _id: params.slug }, { $set: set });
	if (!r.matchedCount) error(404, 'Not found');
	return json({ ok: true }, { headers: PRIVATE_HEADERS });
};

export const DELETE: RequestHandler = async ({ params, cookies }) => {
	requireAdmin(cookies);
	if (!isSlug(params.slug)) error(404, 'Not found');
	const { Room, Question, Counter } = await askDb();
	await Question.deleteMany({ room: params.slug });
	await Counter.deleteOne({ _id: `q:${params.slug}` });
	await Room.deleteOne({ _id: params.slug });
	return json({ ok: true }, { headers: PRIVATE_HEADERS });
};
