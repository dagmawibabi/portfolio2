import { json } from '@sveltejs/kit';
import { Resend } from 'resend';
import Rsvp from '$lib/db/models/rsvp';
import { registeredEmail } from '$lib/server/meetup/emails';
import { connectRsvpDb, readRsvp, rsvpCount, toTicket, validateRsvp } from '$lib/server/meetup/rsvp';

/** GET → { rsvpCount }. Ticket pages load their own data server-side. */
export async function GET() {
	return json({ rsvpCount: await rsvpCount() }, { headers: { 'cache-control': 'no-store' } });
}

/** POST { rsvp } → { ticket } (201), or { error } */
export async function POST({ request }) {
	const body = await request.json().catch(() => null);
	const input = readRsvp(body?.rsvp);
	const problem = validateRsvp(input);
	if (problem) return json({ error: problem }, { status: 400 });

	await connectRsvpDb();
	// Never hand back an existing record: anyone could type someone else's email
	if (await Rsvp.exists({ email: input.email })) {
		return json(
			{ error: 'This email is already registered. Check your inbox for the confirmation email.' },
			{ status: 409 }
		);
	}

	let doc;
	try {
		doc = await Rsvp.create({ ...input, isAccepted: false, hasConfirmed: false });
	} catch (e) {
		console.error('[meetup] registration failed', e);
		return json({ error: 'Your registration could not be saved. Try again.' }, { status: 500 });
	}

	if (process.env.RESEND_API_KEY) {
		try {
			const { error } = await new Resend(process.env.RESEND_API_KEY).emails.send({
				from: 'meetup@dagmawi.dev',
				to: [doc.email],
				subject: "Dagmawi Babi's Meetup",
				html: registeredEmail
			});
			if (error) console.error('[meetup] registration email failed', error);
		} catch (e) {
			console.error('[meetup] registration email failed', e);
		}
	}

	return json({ ticket: toTicket(doc) }, { status: 201 });
}
