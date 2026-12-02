import { json, error } from '@sveltejs/kit';
import { askDb, coarse, randomId } from '$lib/server/ask/db';
import { cleanText, requireAdmin, PRIVATE_HEADERS } from '$lib/server/ask/core';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ cookies }) => {
	requireAdmin(cookies);
	const { Room, Question } = await askDb();
	const rooms = await Room.find().sort({ createdAt: -1, _id: 1 }).lean();
	const counts = await Question.aggregate<{ _id: string; total: number; waiting: number }>([
		{ $group: { _id: '$room', total: { $sum: 1 }, waiting: { $sum: { $cond: [{ $and: [{ $eq: ['$answer', null] }, { $ne: ['$hidden', true] }] }, 1, 0] } } } }
	]);
	const by = new Map(counts.map((c) => [c._id, c]));
	return json(
		{
			rooms: rooms.map((r) => ({
				slug: r._id,
				name: r.name,
				open: r.open,
				public: r.public,
				current: r.current,
				createdAt: r.createdAt.toISOString(),
				total: by.get(r._id)?.total ?? 0,
				waiting: by.get(r._id)?.waiting ?? 0
			}))
		},
		{ headers: PRIVATE_HEADERS }
	);
};

export const POST: RequestHandler = async ({ request, cookies }) => {
	requireAdmin(cookies);
	const body = (await request.json().catch(() => null)) as { name?: unknown; current?: unknown } | null;
	const name = cleanText(body?.name, 80);
	if (!name) error(400, 'Give the room a name');
	const { Room } = await askDb();
	const slug = randomId(6);
	if (body?.current === true) await Room.updateMany({ current: true }, { current: false });
	await Room.create({ _id: slug, name, open: true, public: false, current: body?.current === true, createdAt: coarse() });
	return json({ slug }, { headers: PRIVATE_HEADERS });
};
