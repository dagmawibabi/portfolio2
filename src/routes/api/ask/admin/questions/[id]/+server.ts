import { json, error } from '@sveltejs/kit';
import { askDb, coarse } from '$lib/server/ask/db';
import { cleanText, isId, requireAdmin, PRIVATE_HEADERS } from '$lib/server/ask/core';
import { MAX_ANSWER } from '$lib/ask/shared';
import type { RequestHandler } from './$types';

export const PATCH: RequestHandler = async ({ params, request, cookies }) => {
	requireAdmin(cookies);
	if (!isId(params.id)) error(404, 'Not found');
	const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
	if (!body) error(400, 'Bad request');
	const set: Record<string, unknown> = {};
	if ('answer' in body) {
		if (body.answer === null || body.answer === '') {
			set.answer = null;
			set.answeredAt = null;
		} else {
			const a = cleanText(body.answer, MAX_ANSWER);
			if (!a) error(400, `Answer must be up to ${MAX_ANSWER} characters`);
			set.answer = a;
			set.answeredAt = coarse();
		}
	}
	if ('hidden' in body) {
		if (typeof body.hidden !== 'boolean') error(400, 'hidden must be true or false');
		set.hidden = body.hidden;
	}
	const { Question } = await askDb();
	const r = await Question.updateOne({ _id: params.id }, { $set: set });
	if (!r.matchedCount) error(404, 'Not found');
	return json({ ok: true }, { headers: PRIVATE_HEADERS });
};

export const DELETE: RequestHandler = async ({ params, cookies }) => {
	requireAdmin(cookies);
	if (!isId(params.id)) error(404, 'Not found');
	const { Question } = await askDb();
	await Question.deleteOne({ _id: params.id });
	return json({ ok: true }, { headers: PRIVATE_HEADERS });
};
