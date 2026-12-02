// Code shared by the /ask browser client and server.

export const MAX_QUESTION = 1000;
export const MAX_ANSWER = 5000;

/** Proof-of-work difficulty: ~65k sha256 tries on average, a second or two in a browser. */
export const POW_BITS = 16;
/** How many minutes old a solved puzzle may be when it arrives. */
export const POW_WINDOW_MIN = 5;

export const powInput = (room: string, minute: number, text: string, nonce: number) =>
	`ask|${room}|${minute}|${nonce}|${text}`;

export function leadingZeroBits(bytes: Uint8Array) {
	let n = 0;
	for (const b of bytes) {
		if (b === 0) {
			n += 8;
			continue;
		}
		return n + Math.clz32(b) - 24;
	}
	return n;
}

const ADJ = [
	'quiet', 'amber', 'brave', 'curious', 'distant', 'gentle', 'hidden', 'lucky', 'misty', 'nimble',
	'olive', 'patient', 'restless', 'silver', 'sleepy', 'stormy', 'sunny', 'velvet', 'wandering', 'wild',
	'cobalt', 'dusty', 'golden', 'humble', 'ivory', 'jolly', 'lunar', 'mellow', 'noble', 'rusty', 'shy', 'tidy'
];
const NOUN = [
	'otter', 'heron', 'lantern', 'comet', 'fox', 'willow', 'pebble', 'sparrow', 'harbor', 'meadow',
	'falcon', 'ember', 'river', 'moth', 'cedar', 'koala', 'badger', 'orchid', 'lynx', 'raven',
	'tortoise', 'acorn', 'ibex', 'kestrel', 'maple', 'nomad', 'pilot', 'quill', 'seal', 'thistle', 'walrus', 'yak'
];

/** A readable name from a hash: "quiet-otter-42". */
export const aliasFrom = (h: Uint8Array) => `${ADJ[h[0] % ADJ.length]}-${NOUN[h[1] % NOUN.length]}-${h[2] % 100}`;

/** What the browser shows for a question (asker side). */
export interface MyQuestion {
	id: string;
	room: string;
	roomName: string;
	text: string;
	answer: string | null;
	createdAt: string;
	answeredAt: string | null;
}

/** Public Q&A row. */
export interface PublicQA {
	id: string;
	text: string;
	answer: string | null;
	createdAt: string;
}
