import { json } from '@sveltejs/kit';
import { rsvpStats } from '$lib/server/meetup/rsvp';

// Totals only, no names or contacts
export async function GET() {
	const { registered, accepted, confirmed } = await rsvpStats();
	return json({ rsvpCount: registered, isAccepted: accepted, hasConfirmed: confirmed });
}
