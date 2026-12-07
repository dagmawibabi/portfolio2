import mongoose, { Schema, type InferSchemaType } from 'mongoose';

// Every type the 2026 form has offered, so older records still validate
export const RSVP_TYPES = ['Attending', 'Guest', 'Creator', 'Hackathon', 'Showcasing', 'Events'] as const;

const RsvpSchema = new Schema(
	{
		fullname: { type: String, required: true, trim: true, maxlength: 80 },
		email: { type: String, required: true, lowercase: true, trim: true, maxlength: 160, index: true },
		phone: { type: String, trim: true, maxlength: 30, index: true },
		occupation: { type: String, trim: true, maxlength: 80 },
		attendanceType: { type: String, required: true, enum: RSVP_TYPES },
		link: { type: String, trim: true, maxlength: 300 },
		teammates: { type: [String], default: [] },
		isAccepted: { type: Boolean, default: false },
		hasConfirmed: { type: Boolean, default: false }
	},
	{ timestamps: true, collection: 'rsvp2026' }
);

export type Rsvp = InferSchemaType<typeof RsvpSchema>;

export default mongoose.models.Rsvp || mongoose.model<Rsvp>('Rsvp', RsvpSchema);
