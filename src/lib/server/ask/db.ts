// /ask lives on its own MongoDB cluster (ASK_MONGO_URI), separate from the site's main
// connection in $lib/db/db.ts, so it gets its own mongoose connection and models.
//
// Anonymity rules this file encodes — keep them when changing the schemas:
//  • No field ever holds anything about the asker: no IP, user agent, cookie, account or device id.
//  • `_id` is a random string, NOT an ObjectId: an ObjectId embeds the exact second it was made.
//  • Times are coarsened (see `coarse`) so a question can't be matched to the moment someone was online.
//    Order comes from `seq`, a plain counter, instead.
//  • `receipt` is sha256 of a secret only the asker's browser holds. Nothing else links a question to anyone.
//  • No mongoose `timestamps` (they're exact) and no versionKey.
import mongoose, { Schema, type Connection, type Model } from 'mongoose';
import { env } from '$env/dynamic/private';
import { randomBytes } from 'node:crypto';
import { Resolver } from 'node:dns/promises';

export interface RoomDoc {
	_id: string; // the public slug
	name: string;
	open: boolean; // accepting questions
	public: boolean; // questions + answers visible to everyone
	current: boolean; // featured: first on /ask, and shown there even when closed
	createdAt: Date;
}

export interface QuestionDoc {
	_id: string;
	room: string;
	seq: number;
	text: string;
	receipt: string; // sha256(hex) of the asker's secret
	stable: boolean; // asker opted into a persistent alias
	answer: string | null;
	hidden: boolean;
	createdAt: Date; // coarse
	answeredAt: Date | null; // coarse
}

interface CounterDoc {
	_id: string;
	n: number;
}

const RoomSchema = new Schema<RoomDoc>(
	{
		_id: { type: String, required: true },
		name: { type: String, required: true, maxlength: 80 },
		open: { type: Boolean, default: true },
		public: { type: Boolean, default: false },
		current: { type: Boolean, default: false },
		createdAt: { type: Date, required: true }
	},
	{ versionKey: false, collection: 'rooms' }
);

const QuestionSchema = new Schema<QuestionDoc>(
	{
		_id: { type: String, required: true },
		room: { type: String, required: true, index: true },
		seq: { type: Number, required: true },
		text: { type: String, required: true, maxlength: 1000 },
		receipt: { type: String, required: true, index: true },
		stable: { type: Boolean, default: false },
		answer: { type: String, default: null, maxlength: 5000 },
		hidden: { type: Boolean, default: false },
		createdAt: { type: Date, required: true },
		answeredAt: { type: Date, default: null }
	},
	{ versionKey: false, collection: 'questions' }
);
QuestionSchema.index({ room: 1, seq: -1 });

const CounterSchema = new Schema<CounterDoc>({ _id: String, n: Number }, { versionKey: false, collection: 'counters' });

type Models = { conn: Connection; Room: Model<RoomDoc>; Question: Model<QuestionDoc>; Counter: Model<CounterDoc> };

// survive Vite HMR without opening a new pool on every reload
const g = globalThis as unknown as { __askDb?: Promise<Models> };

/**
 * `mongodb+srv://` URIs need a DNS SRV lookup before connecting, and some networks' DNS servers
 * time out on those. If that happens, resolve the SRV/TXT records through public resolvers and
 * connect with the equivalent plain `mongodb://` seed list instead.
 */
async function directUri(srvUri: string) {
	const url = new URL(srvUri);
	const resolver = new Resolver({ timeout: 5000, tries: 2 });
	resolver.setServers(['1.1.1.1', '8.8.8.8', '9.9.9.9']);
	const [srv, txt] = await Promise.all([
		resolver.resolveSrv(`_mongodb._tcp.${url.hostname}`),
		resolver.resolveTxt(url.hostname).catch(() => [] as string[][])
	]);
	const params = new URLSearchParams(txt.flat().join('&'));
	url.searchParams.forEach((v, k) => params.set(k, v));
	if (!params.has('tls') && !params.has('ssl')) params.set('tls', 'true');
	const auth = url.username ? `${url.username}:${url.password}@` : '';
	const hosts = srv.map((r) => `${r.name}:${r.port}`).join(',');
	return `mongodb://${auth}${hosts}${url.pathname || '/'}?${params}`;
}

const isDnsFailure = (e: unknown) => {
	const err = e as { code?: string; message?: string };
	return /querySrv|queryTxt/.test(err?.message ?? '') || ['ETIMEOUT', 'ECONNREFUSED', 'ESERVFAIL', 'ENOTFOUND'].includes(err?.code ?? '');
};

async function connect(uri: string): Promise<Models> {
	const opts = { dbName: 'ask', appName: 'ask', serverSelectionTimeoutMS: 30_000, connectTimeoutMS: 30_000 };
	let conn: Connection;
	try {
		conn = await mongoose.createConnection(uri, opts).asPromise();
	} catch (e) {
		if (!uri.startsWith('mongodb+srv://') || !isDnsFailure(e)) throw e;
		console.warn('[ask] SRV lookup failed, retrying through public DNS');
		conn = await mongoose.createConnection(await directUri(uri), opts).asPromise();
	}
	return {
		conn,
		Room: conn.model<RoomDoc>('Room', RoomSchema),
		Question: conn.model<QuestionDoc>('Question', QuestionSchema),
		Counter: conn.model<CounterDoc>('Counter', CounterSchema)
	};
}

export function askDb(): Promise<Models> {
	if (!g.__askDb) {
		const uri = env.ASK_MONGO_URI;
		if (!uri) throw new Error('ASK_MONGO_URI is not defined');
		g.__askDb = connect(uri).catch((e) => {
			// don't cache a failed connection: the next request tries again
			g.__askDb = undefined;
			throw new DbUnavailable(e);
		});
	}
	return g.__askDb;
}

/** Thrown when the /ask database can't be reached; hooks turn it into a 503 with a plain message. */
export class DbUnavailable extends Error {
	constructor(cause: unknown) {
		super("Can't reach the database right now. Check your connection and try again.", { cause });
		this.name = 'DbUnavailable';
	}
}

/** Round a time down to 10 minutes. */
export const coarse = (d = new Date()) => new Date(Math.floor(d.getTime() / 600_000) * 600_000);

export const randomId = (bytes = 9) => randomBytes(bytes).toString('base64url');

export async function nextSeq(room: string) {
	const { Counter } = await askDb();
	const c = await Counter.findOneAndUpdate({ _id: `q:${room}` }, { $inc: { n: 1 } }, { upsert: true, new: true });
	return c!.n;
}
