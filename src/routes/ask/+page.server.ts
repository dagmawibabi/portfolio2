import { pastSessions } from '$lib/ask/past';
import { landing } from '$lib/server/ask/public';
import type { PageServerLoad } from './$types';

export type { PastAnswer, PastSession } from '$lib/ask/past';

export const load: PageServerLoad = async ({ setHeaders }) => {
	setHeaders({ 'cache-control': 'no-store', 'referrer-policy': 'no-referrer' });
	let live: Awaited<ReturnType<typeof landing>> = { room: null, stats: { asked: 0, answered: 0 }, rooms: [] };
	let offline = false;
	try {
		live = await landing();
	} catch (e) {
		console.error('[ask] database unavailable:', (e as Error).message);
		offline = true;
	}
	return {
		...live,
		past: pastSessions,
		offline
	};
};
