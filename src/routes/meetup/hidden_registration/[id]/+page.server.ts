import { redirect } from '@sveltejs/kit';

// Every ticket lives at /meetup/[id]; this older address forwards there
export function load({ params }) {
	redirect(308, `/meetup/${encodeURIComponent(params.id)}`);
}
