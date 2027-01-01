// The /psalms reading calendar: one psalm a day, progress kept in the reader's own browser,
// and the text fetched from the free HelloAO Bible API, or YouVersion for the versions it lacks.
import { isYouVersion, listVersions, loadYouVersionPsalm } from './youversion';

export const TOTAL = 150;
/** Day of Psalm 1 in the channel's series; readers can pick their own. */
export const DEFAULT_START = '2027-01-01';
export const DEFAULT_VERSION = 'BSB';
const STORAGE_KEY = 'psalms';
const API = 'https://bible.helloao.org/api';

// ---------- versions ----------
export type Version = { id: string; name: string; lang: string; short?: string; notice?: string };
export type Language = { code: string; name: string; versions: Version[] };

// HelloAO versions whose licence allows showing them here. withYouVersion() adds the rest.
export const LANGUAGES: Language[] = [
	{
		code: 'am',
		name: 'አማርኛ (Amharic)',
		versions: [
			{
				id: 'amh_amh',
				name: 'መጽሐፍ ቅዱስ 1962',
				lang: 'am',
				// The Bible Society of Ethiopia asks for this statement wherever the text is used
				notice:
					'Copyright © 1962, 2003 United Bible Societies. Used for non-commercial purposes only; commercial use requires written permission from the Bible Society of Ethiopia.'
			}
		]
	},
	{
		code: 'en',
		name: 'English',
		versions: [
			{ id: 'BSB', name: 'Berean Standard Bible', lang: 'en', short: 'BSB' },
			{ id: 'eng_kjv', name: 'King James Version', lang: 'en', short: 'KJV' },
			{ id: 'ENGWEBP', name: 'World English Bible', lang: 'en', short: 'WEB' },
			{
				id: 'eng_leb',
				name: 'Lexham English Bible',
				lang: 'en',
				short: 'LEB',
				notice: 'Lexham English Bible. Copyright Logos Bible Software.'
			},
			{
				id: 'eng_lsv',
				name: 'Literal Standard Version',
				lang: 'en',
				short: 'LSV',
				notice: 'Literal Standard Version, from eBible.org.'
			},
			{
				id: 'eng_fbv',
				name: 'Free Bible Version',
				lang: 'en',
				short: 'FBV',
				notice: 'Free Bible Version, from eBible.org.'
			},
			{ id: 'eng_asv', name: 'American Standard Version', lang: 'en', short: 'ASV' },
			{ id: 'eng_bbe', name: 'Bible in Basic English', lang: 'en', short: 'BBE' },
			{ id: 'eng_ylt', name: "Young's Literal Translation", lang: 'en', short: 'YLT' }
		]
	},
	{
		code: 'om',
		name: 'Afaan Oromoo',
		versions: [
			{
				id: 'gaz_bib',
				name: 'Kitaaba Qulqulluu',
				lang: 'om',
				notice: 'Kitaaba Qulqulluu, Biblica, from eBible.org.'
			},
			{
				id: 'gaz_ebi',
				name: 'ክታበ ቁልቁሉ',
				lang: 'om-Ethi',
				notice: 'ክታበ ቁልቁሉ, Biblica, from eBible.org.'
			}
		]
	},
	{
		code: 'so',
		name: 'Soomaali',
		versions: [
			{
				id: 'som_sim',
				name: 'Kitaabka Quduuska Ah',
				lang: 'so',
				notice: 'Kitaabka Quduuska Ah, from eBible.org. For non-commercial use.'
			}
		]
	}
];

const VERSIONS = new Set(LANGUAGES.flatMap((l) => l.versions).map((v) => v.id));

export function findVersion(languages: Language[], id: string): Version {
	const all = languages.flatMap((l) => l.versions);
	return all.find((v) => v.id === id) ?? all.find((v) => v.id === DEFAULT_VERSION)!;
}

/** Adds YouVersion's versions. A language it can't list just keeps the ones above. */
export function withYouVersion(): Promise<Language[]> {
	return Promise.all(
		LANGUAGES.map(async (language) => {
			const extra = await listVersions(language.code).catch(() => []);
			const versions = [...language.versions, ...extra];
			return { ...language, versions: versions.sort((a, b) => a.name.localeCompare(b.name)) };
		})
	);
}

// ---------- text ----------
export type Line = { text: string; indent: boolean; aside: boolean };
export type Block =
	| { type: 'heading' | 'subtitle'; text: string }
	| { type: 'break' }
	| { type: 'verse'; number: number | string; lines: Line[] };

type Piece =
	| string
	| { text?: string; poem?: number; descriptive?: boolean; lineBreak?: boolean; noteId?: number };
type Content = { type: string; number?: number; content?: Piece[] };

/** Turns one verse's pieces into display lines, dropping footnote markers. */
function toLines(pieces: Piece[]): Line[] {
	const lines: Line[] = [];
	let fresh = true; // the next piece starts a new line
	let afterNote = false;
	for (const piece of pieces) {
		const p = typeof piece === 'string' ? { text: piece } : piece;
		if (p.noteId !== undefined) {
			afterNote = true;
			continue;
		}
		if (!p.text) {
			if (p.lineBreak) fresh = true;
			continue;
		}
		const last = lines.at(-1);
		// A footnote in the middle of a phrase splits it in two; join it back together
		const splitByNote = afterNote && !!last && !/[\p{P}]$/u.test(last.text);
		const hebrewLetter = /^[\u0590-\u05ff]/.test(p.text);
		const startsLine =
			fresh || !last || hebrewLetter || last.aside || ((!!p.poem || p.descriptive) && !splitByNote);
		if (startsLine) {
			lines.push({
				text: p.text,
				indent: (p.poem ?? 1) > 1,
				aside: !!p.descriptive || hebrewLetter
			});
		} else {
			last!.text += ` ${p.text}`;
		}
		fresh = false;
		afterNote = false;
	}
	// The Literal Standard Version writes its line breaks as ||
	return lines.flatMap((line) =>
		line.text
			.split('||')
			.map((text) => ({ ...line, text: text.trim() }))
			.filter((l) => l.text)
	);
}

function toBlocks(content: Content[]): Block[] {
	const blocks: Block[] = [];
	for (const c of content) {
		if (c.type === 'verse') {
			blocks.push({ type: 'verse', number: c.number!, lines: toLines(c.content ?? []) });
		} else if (c.type === 'line_break') {
			blocks.push({ type: 'break' });
		} else if (c.type === 'heading' || c.type === 'hebrew_subtitle') {
			const text = (c.content ?? [])
				.map((p) => (typeof p === 'string' ? p : (p.text ?? '')))
				.join(' ')
				.trim();
			if (text) blocks.push({ type: c.type === 'heading' ? 'heading' : 'subtitle', text });
		}
	}
	return blocks;
}

const cache = new Map<string, Block[]>();
export type Passage = { blocks: Block[]; notice?: string };

export async function loadPsalm(version: Version, psalm: number): Promise<Passage> {
	if (isYouVersion(version.id)) return loadYouVersionPsalm(version.id, psalm);
	const { notice } = version;
	const key = `${version.id}/PSA/${psalm}`;
	const hit = cache.get(key);
	if (hit) return { blocks: hit, notice };
	const res = await fetch(`${API}/${key}.json`, { signal: AbortSignal.timeout(20000) });
	if (!res.ok) throw new Error(`Bible API answered ${res.status}`);
	const blocks = toBlocks((await res.json()).chapter.content);
	cache.set(key, blocks);
	return { blocks, notice };
}

// ---------- dates (UTC throughout, so clock changes can't shift a day) ----------
const DAY = 86400000;
const toMs = (iso: string) => Date.parse(`${iso}T00:00:00Z`);
const toIso = (ms: number) => new Date(ms).toISOString().slice(0, 10);

export function todayIso() {
	const d = new Date();
	return toIso(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
}
export const dateOf = (start: string, psalm: number) => toIso(toMs(start) + (psalm - 1) * DAY);
export const formatDate = (iso: string, options: Intl.DateTimeFormatOptions) =>
	new Date(toMs(iso)).toLocaleDateString('en-US', { ...options, timeZone: 'UTC' });
const isDate = (v: unknown): v is string =>
	typeof v === 'string' &&
	/^\d{4}-\d{2}-\d{2}$/.test(v) &&
	!Number.isNaN(toMs(v)) &&
	toIso(toMs(v)) === v;

export type Day = { iso: string; day: number; psalm: number | null };
export type Month = { key: string; name: string; offset: number; days: Day[] };

/** The months from Psalm 1 to Psalm 150, weeks starting on Monday. */
export function buildMonths(start: string): Month[] {
	const first = toMs(start);
	const end = first + (TOTAL - 1) * DAY;
	const months: Month[] = [];
	const d = new Date(first);
	for (let ms = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1); ms <= end; ms += DAY) {
		const date = new Date(ms);
		const iso = toIso(ms);
		if (date.getUTCDate() === 1) {
			months.push({
				key: iso.slice(0, 7),
				name: formatDate(iso, { month: 'long' }),
				offset: (date.getUTCDay() + 6) % 7,
				days: []
			});
		}
		const psalm = (ms - first) / DAY + 1;
		months.at(-1)!.days.push({ iso, day: date.getUTCDate(), psalm: psalm >= 1 ? psalm : null });
	}
	return months;
}

// ---------- progress ----------
export type Progress = {
	start: string;
	version: string;
	/** Psalm number to the day it was marked */
	done: Record<number, string>;
	/** Psalm number to the reader's own notes, as the editor's HTML */
	reflections: Record<number, string>;
};

export const emptyProgress = (): Progress => ({
	start: DEFAULT_START,
	version: DEFAULT_VERSION,
	done: {},
	reflections: {}
});

const isPsalm = (n: number) => Number.isInteger(n) && n >= 1 && n <= TOTAL;

/** Reads saved or imported data, ignoring anything malformed. Null if it isn't ours at all. */
export function parseProgress(json: string | null): Progress | null {
	try {
		const raw = JSON.parse(json ?? 'null');
		if (!raw || typeof raw.done !== 'object' || !raw.done || Array.isArray(raw.done)) return null;
		const progress = emptyProgress();
		if (isDate(raw.start)) progress.start = raw.start;
		if (VERSIONS.has(raw.version) || isYouVersion(String(raw.version)))
			progress.version = raw.version;
		for (const [key, date] of Object.entries(raw.done)) {
			const n = Number(key);
			if (isPsalm(n) && isDate(date)) progress.done[n] = date;
		}
		// Missing from exports made before reflections existed
		for (const [key, html] of Object.entries(raw.reflections ?? {})) {
			const n = Number(key);
			if (isPsalm(n) && typeof html === 'string' && html) progress.reflections[n] = html;
		}
		return progress;
	} catch {
		return null;
	}
}

/** Adds an import to what's here without losing anything from either side. */
export function mergeProgress(mine: Progress, imported: Progress): Progress {
	const reflections = { ...imported.reflections, ...mine.reflections };
	for (const key of Object.keys(imported.reflections)) {
		const n = Number(key);
		const a = mine.reflections[n] ?? '';
		const b = imported.reflections[n];
		// Two different reflections on one psalm are kept one after the other
		reflections[n] = a.includes(b) ? a : b.includes(a) ? b : `${a}<hr>${b}`;
	}
	return { ...imported, done: { ...imported.done, ...mine.done }, reflections };
}

export function readProgress(): Progress | null {
	try {
		return parseProgress(localStorage.getItem(STORAGE_KEY));
	} catch {
		return null; // storage blocked
	}
}

/** False when the browser refuses to store it (private mode, full disk). */
export function saveProgress(progress: Progress): boolean {
	try {
		localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
		return true;
	} catch {
		return false;
	}
}

export const isProgressKey = (key: string | null) => key === STORAGE_KEY;
