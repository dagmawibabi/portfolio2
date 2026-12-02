// Send a question. The request carries only: room, text, a receipt hash, the alias opt-in,
// and a proof-of-work. Nothing from the request itself (IP, headers, cookies) is read or kept.
import { json, error } from '@sveltejs/kit';
import { askDb, coarse, nextSeq, randomId } from '$lib/server/ask/db';
import { checkPow, cleanText, isReceipt, isSlug, PRIVATE_HEADERS } from '$lib/server/ask/core';
import { MAX_QUESTION } from '$lib/ask/shared';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = async ({ request }) => {
	const body = await request.json().catch(() => null);
	if (!body || typeof body !== 'object') error(400, 'Bad request');

	const { room, receipt, stable, minute, nonce } = body as Record<string, unknown>;
	const text = cleanText((body as Record<string, unknown>).text, MAX_QUESTION);
	if (!isSlug(room)) error(400, 'Unknown room');
	if (!text) error(400, `Write something (up to ${MAX_QUESTION} characters)`);
	if (!isReceipt(receipt)) error(400, 'Bad receipt');
	if (!checkPow(room, text, minute, nonce)) error(400, 'The seal expired, please send again');

	const { Room, Question } = await askDb();
	const r = await Room.findById(room).lean();
	if (!r) error(404, 'Unknown room');
	if (!r.open) error(403, 'This room is closed for new questions');

	// the proof-of-work is replayable for a few minutes, so refuse exact repeats
	if (await Question.exists({ room, text })) error(409, 'That exact question is already in this room');

	const id = randomId();
	await Question.create({
		_id: id,
		room,
		seq: await nextSeq(room),
		text,
		receipt,
		stable: stable === true,
		createdAt: coarse()
	});
	return json({ id }, { headers: PRIVATE_HEADERS });
};
