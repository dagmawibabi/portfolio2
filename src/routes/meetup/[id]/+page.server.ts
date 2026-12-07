import { fail } from '@sveltejs/kit';
import { findTicketDoc, toTicket } from '$lib/server/meetup/rsvp';

export async function load({ params }) {
	return { ticket: toTicket(await findTicketDoc(params.id)) };
}

export const actions = {
	// Confirming is a POST from the button on the ticket, so link previews and scanners can't do it
	confirm: async ({ params }) => {
		const doc = await findTicketDoc(params.id);
		if (!doc.isAccepted) return fail(409, { error: 'This ticket has not been accepted yet.' });
		if (!doc.hasConfirmed) {
			doc.hasConfirmed = true;
			await doc.save();
		}
		return { confirmed: true };
	}
};
