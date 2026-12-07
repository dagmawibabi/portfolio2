import { isAdmin } from '$lib/pass/admin';
import { CAPACITY, rsvpStats } from '$lib/server/meetup/rsvp';

export async function load({ cookies }) {
	return { stats: await rsvpStats(), capacity: CAPACITY, admin: isAdmin(cookies) };
}
