// The preview shown when a room's link is posted somewhere: its title, date and link.
import { error, redirect } from '@sveltejs/kit';
import { pastSessions, sessionTitle } from '$lib/ask/past';
import { isSlug } from '$lib/server/ask/core';
import { renderAskOg } from '$lib/server/ask/og';
import { roomInfo } from '$lib/server/ask/public';
import type { RequestHandler } from './$types';

async function find(slug: string) {
	if (/^\d+$/.test(slug)) {
		const s = pastSessions.find((x) => String(x.id) === slug);
		return s ? { name: sessionTitle(s), date: s.date, tag: 'Archive', line: 'Read the questions and answers.' } : null;
	}
	const r = isSlug(slug) ? await roomInfo(slug) : null;
	if (!r) return null;
	return {
		name: r.name,
		date: r.createdAt,
		tag: r.open ? 'Taking questions' : 'Closed',
		line: r.open ? 'Ask me anything, anonymously.' : r.public ? 'Read the questions and answers.' : 'Closed for new questions.'
	};
}

/** The image font only has Latin letters: drop emoji, and give up on names in other scripts. */
function drawable(name: string) {
	const t = name.replace(/[\p{Extended_Pictographic}\p{Emoji_Modifier}\p{Regional_Indicator}\u200d\ufe0f]/gu, '').replace(/\s+/g, ' ').trim();
	return t && /^[\u0020-\u007e\u00a0-\u00ff\u2013\u2014\u2018-\u201d\u2022\u2026]+$/.test(t) ? t : undefined;
}

export const GET: RequestHandler = async ({ params }) => {
	const room = await find(params.slug);
	if (!room) error(404, 'No such room');
	const title = drawable(room.name);
	let png: Uint8Array<ArrayBuffer>;
	try {
		png = await renderAskOg({
			title,
			line: title ? room.line : undefined,
			tag: room.tag,
			date: new Intl.DateTimeFormat('en', { day: '2-digit', month: 'short', year: 'numeric' }).format(new Date(room.date)),
			path: params.slug
		});
	} catch (e) {
		console.error('[ask] room preview failed:', (e as Error).message);
		redirect(302, '/ask/og.png');
	}
	// short: a room can be renamed or closed
	return new Response(png, { headers: { 'Content-Type': 'image/png', 'Cache-Control': 'public, max-age=300, s-maxage=300' } });
};
