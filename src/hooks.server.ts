import { dbConnect } from '$lib/db/db';
import { DbUnavailable } from '$lib/server/ask/db';
// import { type Handle } from "@sveltejs/kit";

// /babitube renders on the client and defaults to dark, so paint its background before the app loads.
const BABITUBE_THEME_SCRIPT = `<script>try{if(JSON.parse(localStorage.getItem('babitube-prefs')||'{}').theme!=='light')document.documentElement.style.background='#0f0f0f'}catch(e){document.documentElement.style.background='#0f0f0f'}</script>`;

// Connect DB
// export const handle: Handle = async ({ event, resolve }) => {
export async function handle({ event, resolve }) {
	// /ask has its own database (ASK_MONGO_URI) and never uses the main connection, so it
	// shouldn't wait on it either
	const path = event.url.pathname;
	const isAsk = path === '/ask' || path.startsWith('/ask/') || path.startsWith('/api/ask/');
	if (!isAsk) {
		try {
			await dbConnect();
		} catch (error) {
			console.error('DB connection error:', error);
		}
	}

	if (event.url.pathname === '/babitube' || event.url.pathname.startsWith('/babitube/')) {
		return resolve(event, {
			transformPageChunk: ({ html }) => html.replace('</head>', `${BABITUBE_THEME_SCRIPT}</head>`)
		});
	}

	return resolve(event);
}

// Unexpected errors: keep the generic message, except when /ask's database is unreachable,
// where saying so is more useful than "Internal Error".
export function handleError({ error }: { error: unknown }) {
	if (error instanceof DbUnavailable) return { message: error.message };
	console.error(error);
	return { message: 'Internal Error' };
}
