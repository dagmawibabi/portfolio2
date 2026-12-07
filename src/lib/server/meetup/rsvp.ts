// Server side of the 2026 meetup RSVP flow.
//
// A ticket's id (a Mongo ObjectId) is what the QR code holds. ObjectIds made close together are
// nearly sequential, so they can be guessed from one another: anything reachable by id alone
// must never include contact details. Email and phone are only shown to the admin.
import { error } from '@sveltejs/kit';
import mongoose from 'mongoose';
import { dbConnect } from '$lib/db/db';
import Rsvp, { RSVP_TYPES } from '$lib/db/models/rsvp';

export const CAPACITY = 200;

type RsvpDoc = {
	_id: { toString(): string };
	fullname: string;
	email?: string | null;
	phone?: string | null;
	occupation?: string | null;
	attendanceType: string;
	link?: string | null;
	teammates?: string[] | null;
	isAccepted?: boolean | null;
	hasConfirmed?: boolean | null;
	createdAt?: Date | null;
};

export type TicketStatus = 'pending' | 'accepted' | 'confirmed';

/** What anyone holding the ticket link may see. */
export function toTicket(doc: RsvpDoc) {
	const status: TicketStatus = doc.isAccepted
		? doc.hasConfirmed
			? 'confirmed'
			: 'accepted'
		: 'pending';
	return {
		id: doc._id.toString(),
		fullname: doc.fullname,
		occupation: doc.occupation ?? '',
		attendanceType: doc.attendanceType,
		status
	};
}
export type Ticket = ReturnType<typeof toTicket>;

/** Everything, for the admin views only. */
export function toAdminRecord(doc: RsvpDoc) {
	return {
		...toTicket(doc),
		email: doc.email ?? '',
		phone: doc.phone ?? '',
		link: doc.link ?? '',
		teammates: doc.teammates ?? [],
		createdAt: doc.createdAt ? new Date(doc.createdAt).toISOString() : ''
	};
}
export type AdminRecord = ReturnType<typeof toAdminRecord>;

async function connect() {
	try {
		await dbConnect();
	} catch {
		error(503, 'The guest list is unavailable right now. Try again in a moment.');
	}
}

export async function findTicketDoc(id: string) {
	if (!mongoose.Types.ObjectId.isValid(id)) error(404, 'No ticket found');
	await connect();
	let doc;
	try {
		doc = await Rsvp.findById(id);
	} catch (e) {
		// Never report a database hiccup as "no ticket": at the door that reads as a fake ticket
		console.error('[meetup] ticket lookup failed', e);
		error(503, "Tickets can't be checked right now. Try again in a moment.");
	}
	if (!doc) error(404, 'No ticket found');
	return doc;
}

export async function rsvpCount() {
	await connect();
	return Rsvp.countDocuments().catch(() => 0);
}

export async function rsvpStats() {
	await connect();
	const [registered, accepted, confirmed] = await Promise.all([
		Rsvp.countDocuments(),
		Rsvp.countDocuments({ isAccepted: true }),
		Rsvp.countDocuments({ isAccepted: true, hasConfirmed: true })
	]);
	return { registered, accepted, confirmed };
}

export { connect as connectRsvpDb };

// ---- registration input -------------------------------------------------------------------

export type RsvpInput = {
	fullname: string;
	email: string;
	phone: string;
	occupation: string;
	attendanceType: string;
	link: string;
	teammates: string[];
};

const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '');

/** Only these fields are ever read from the client; acceptance and confirmation are not. */
export function readRsvp(body: unknown): RsvpInput {
	const r = (body && typeof body === 'object' ? (body as Record<string, unknown>) : {}) as Record<string, unknown>;
	const teammates = Array.isArray(r.teammates) ? r.teammates : str(r.teammates).split(',');
	return {
		fullname: str(r.fullname),
		email: str(r.email).toLowerCase(),
		phone: str(r.phone),
		occupation: str(r.occupation),
		attendanceType: str(r.attendanceType),
		link: str(r.link),
		teammates: teammates.map(str).filter(Boolean).slice(0, 10)
	};
}

export function validateRsvp(input: RsvpInput): string | null {
	if (/[\u0000-\u001F]/.test(input.fullname) || input.fullname.length < 2 || input.fullname.length > 80)
		return 'Enter your full name.';
	if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email) || input.email.length > 160)
		return 'Enter a valid email.';
	if (input.phone.replace(/\D/g, '').length < 8 || input.phone.length > 30)
		return 'Enter a valid phone number.';
	if (input.occupation.length < 2 || input.occupation.length > 80) return 'Enter what you do.';
	if (!(RSVP_TYPES as readonly string[]).includes(input.attendanceType))
		return 'Choose how you are coming.';
	if (input.attendanceType === 'Showcasing') {
		try {
			const url = new URL(input.link);
			if (!['http:', 'https:'].includes(url.protocol) || input.link.length > 300) throw 0;
		} catch {
			return 'Add a full link to your project (https://…).';
		}
		if (!input.teammates.length) return 'List the teammates who are coming.';
	} else {
		input.link = '';
		input.teammates = [];
	}
	return null;
}
