// Types and maths for /polls. The data comes from scripts/channel/build_polls.py.
import type { Segment } from '$lib/channel';

export type Category = 'channel' | 'faith' | 'tech' | 'life' | 'games' | 'society' | 'ethiopia' | 'world';

export type PollContext = { id: number; date: string; rel: 'reply' | 'before' | 'after'; s: Segment[] };

export type Poll = {
	id: number;
	date: string;
	q: string;
	/** [option text, votes] */
	o: [string, number][];
	/** total voters (multi-choice polls can have more votes than voters) */
	n: number;
	cat: Category;
	/** the option(s) Dagmawi picked himself */
	mine?: number[];
	multi?: 1;
	closed?: 1;
	/** "Results" / 🍿 options that exist only to peek at the results */
	peek?: number[];
	spicy?: 1;
	note?: Segment[];
	r?: number;
	emoji?: string[];
	fwd?: string;
	ctx?: PollContext[];
};

export const CATEGORIES: { id: Category; label: string; blurb: string }[] = [
	{ id: 'channel', label: 'The channel', blurb: 'What to post, when to launch, how am I doing' },
	{ id: 'faith', label: 'Faith', blurb: 'Bible quizzes, church confessions, big questions' },
	{ id: 'tech', label: 'Tech & AI', blurb: 'Stacks, editors, operating systems and AI' },
	{ id: 'games', label: 'Would you rather', blurb: 'Dilemmas, trolley problems and party games' },
	{ id: 'life', label: 'Life', blurb: 'Moods, friendships, habits and the little things' },
	{ id: 'society', label: 'Society', blurb: 'Gender, identity and the arguments around them' },
	{ id: 'ethiopia', label: 'Ethiopia', blurb: 'Universities, banks, politics and home' },
	{ id: 'world', label: 'World & sport', blurb: 'Wars, elections, finals and outer space' }
];
export const catLabel = (c: Category) => CATEGORIES.find((x) => x.id === c)?.label ?? c;

export const pct = (p: Poll, v: number) => (p.n ? (v / p.n) * 100 : 0);
export const fmtPct = (x: number) => (x > 0 && x < 1 ? '<1' : String(Math.round(x))) + '%';

/** Indexes of options that are real answers (not "show results" peeks). */
export const realIdx = (p: Poll) => p.o.map((_, i) => i).filter((i) => !p.peek?.includes(i));

/** Indexes of the leading option(s); more than one means a tie. Empty when nobody voted. */
export function winners(p: Poll) {
	const idx = realIdx(p);
	const top = Math.max(0, ...idx.map((i) => p.o[i][1]));
	return top ? idx.filter((i) => p.o[i][1] === top) : [];
}

/** Gap between the top two real options, in percentage points of voters. */
export function gap(p: Poll) {
	const v = realIdx(p)
		.map((i) => p.o[i][1])
		.sort((a, b) => b - a);
	return v.length < 2 ? 100 : pct(p, v[0] - v[1]);
}

/** Share of voters the winner got. */
export const topShare = (p: Poll) => {
	const w = winners(p);
	return w.length ? pct(p, p.o[w[0]][1]) : 0;
};

export const pollText = (p: Poll) =>
	[p.q, ...p.o.map((o) => o[0]), ...(p.note ?? []).map((s) => s[1])].join(' ').toLowerCase();
