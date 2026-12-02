import { error } from '@sveltejs/kit';
import { findPast, pastSessions } from '$lib/ask/past';
import { renderAskOg } from '$lib/server/ask/og';
import type { EntryGenerator, RequestHandler } from './$types';

// Built once per Telegram-era answer; public-room answers use /ask/og.png instead.
export const prerender = true;

export const entries: EntryGenerator = () => pastSessions.flatMap((s) => s.answers.map((a) => ({ id: String(a.id) })));

export const GET: RequestHandler = async ({ params }) => {
	const hit = findPast(Number(params.id));
	if (!hit) error(404, 'No such answer');
	const png = await renderAskOg({
		question: hit.answer.questions.join('  ·  '),
		answer: hit.answer.answer,
		tag: `Q.${String(hit.index + 1).padStart(2, '0')}`
	});
	return new Response(png, { headers: { 'Content-Type': 'image/png', 'Cache-Control': 'public, max-age=86400, s-maxage=604800' } });
};
