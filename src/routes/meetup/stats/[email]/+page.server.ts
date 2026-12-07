import { fail } from '@sveltejs/kit';
import { Resend } from 'resend';
import Rsvp from '$lib/db/models/rsvp';
import { isAdmin } from '$lib/pass/admin';
import { acceptedEmail } from '$lib/server/meetup/emails';
import { connectRsvpDb, toAdminRecord } from '$lib/server/meetup/rsvp';

// Admin only: look up one registration by email and accept it.
// Opening the page no longer accepts anyone; the Accept button (a POST) does.
async function find(email: string) {
	await connectRsvpDb();
	return Rsvp.findOne({ email: email.trim().toLowerCase() });
}

export async function load({ params, cookies }) {
	if (!isAdmin(cookies)) return { locked: true as const, record: null };
	const doc = await find(params.email);
	return { locked: false as const, record: doc ? toAdminRecord(doc) : null };
}

export const actions = {
	accept: async ({ params, cookies }) => {
		if (!isAdmin(cookies)) return fail(401, { message: 'Unlock the admin list first.' });
		const doc = await find(params.email);
		if (!doc) return fail(404, { message: 'No registration under that email.' });
		if (doc.isAccepted) return { message: 'Already accepted.' };

		doc.isAccepted = true;
		await doc.save();

		let emailed = false;
		if (process.env.RESEND_API_KEY) {
			try {
				const { error } = await new Resend(process.env.RESEND_API_KEY).emails.send({
					from: 'meetup@dagmawi.dev',
					to: [doc.email],
					subject: "Dagmawi Babi's Meetup",
					html: acceptedEmail
				});
				emailed = !error;
				if (error) console.error('[meetup] acceptance email failed', error);
			} catch (e) {
				console.error('[meetup] acceptance email failed', e);
			}
		}
		return {
			message: emailed
				? 'Accepted, and the acceptance email is sent.'
				: 'Accepted. The email did not send, so tell them another way.'
		};
	}
};
