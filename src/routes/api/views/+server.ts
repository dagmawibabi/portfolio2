import { json, error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import PageView from '$lib/db/models/page_view';
import { getAllBlogs } from '$lib/blogs';

export const prerender = false;

// Only known pages can be counted, so the collection can't be filled with junk keys
const known = new Set(['portfolio', ...getAllBlogs().map(({ slug }) => `blog:${slug}`)]);
const isKey = (k: unknown): k is string => typeof k === 'string' && known.has(k);

const noStore = { 'cache-control': 'no-store' };

/** GET /api/views?keys=portfolio,blog:foo → { counts: { portfolio: 12, 'blog:foo': 3 } } */
export const GET: RequestHandler = async ({ url }) => {
	const keys = (url.searchParams.get('keys') ?? '').split(',').filter(isKey).slice(0, 200);
	const counts: Record<string, number> = Object.fromEntries(keys.map((k) => [k, 0]));
	if (keys.length) {
		try {
			const docs = await PageView.find({ _id: { $in: keys } }).lean();
			for (const d of docs) counts[d._id] = d.views;
		} catch (e) {
			console.error('[views] read failed', e);
			error(503, 'View counts are unavailable');
		}
	}
	return json({ counts }, { headers: noStore });
};

/** POST { key } → counts one visit and returns { views } */
export const POST: RequestHandler = async ({ request }) => {
	const body = await request.json().catch(() => null);
	const key = body?.key;
	if (!isKey(key)) error(400, 'Unknown page');
	try {
		const doc = await PageView.findOneAndUpdate(
			{ _id: key },
			{ $inc: { views: 1 } },
			{ upsert: true, new: true }
		).lean();
		return json({ views: doc?.views ?? 1 }, { headers: noStore });
	} catch (e) {
		console.error('[views] write failed', e);
		error(503, 'View counts are unavailable');
	}
};
