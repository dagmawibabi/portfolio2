import Rsvp from '$lib/db/models/rsvp';
import { isAdmin } from '$lib/pass/admin';
import { connectRsvpDb, toAdminRecord } from '$lib/server/meetup/rsvp';

// Admin only: find someone's ticket by phone number (for guests who lost their QR code).
// Phone numbers are easy to guess, so this used to expose anyone's details.
export async function load({ params, cookies }) {
	if (!isAdmin(cookies)) return { locked: true as const, record: null };
	await connectRsvpDb();
	const doc = await Rsvp.findOne({ phone: params.number.trim() });
	return { locked: false as const, record: doc ? toAdminRecord(doc) : null };
}
