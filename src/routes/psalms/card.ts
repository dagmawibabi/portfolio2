// The share card for one psalm: logo, key verse, progress through the five books, and the psalm's
// number. Drawn on a canvas at twice 1920 by 1080, in black on white or white on black.
import { TOTAL, type Passage, type Version } from '$lib/psalms';
import { LOGO_PATH, LOGO_RING } from './logo';

export type Theme = 'light' | 'dark';

const WIDTH = 1920;
const HEIGHT = 1080;
const SCALE = 2;
const MARGIN = 80;
const FONT = "Archivo, 'Noto Sans Ethiopic', system-ui, sans-serif";
const COLORS = {
	light: { bg: '#fff', fg: '#000', dim: '#666', ahead: '#a8a8a8' },
	dark: { bg: '#000', fg: '#fff', dim: '#a3a3a3', ahead: '#5c5c5c' }
};
/** First and last psalm of each of the five books */
const BOOKS = [
	[1, 41],
	[42, 72],
	[73, 89],
	[90, 106],
	[107, TOTAL]
];

// ---------- the verse ----------
// The verse shown for each psalm, ten psalms to a row
// prettier-ignore
const KEY_VERSES = [
	2, 12, 3, 8, 3, 9, 17, 9, 10, 16,
	7, 6, 5, 2, 2, 11, 8, 2, 14, 7,
	13, 24, 1, 1, 4, 3, 1, 7, 11, 5,
	24, 8, 22, 8, 9, 7, 4, 15, 7, 1,
	13, 1, 5, 8, 6, 10, 7, 14, 15, 15,
	10, 8, 6, 4, 22, 3, 7, 11, 16, 12,
	2, 8, 3, 10, 11, 20, 1, 19, 13, 4,
	5, 19, 26, 12, 1, 4, 11, 4, 9, 3,
	10, 3, 18, 10, 10, 11, 3, 1, 1, 12,
	1, 1, 4, 19, 6, 1, 11, 4, 5, 5,
	1, 12, 2, 24, 4, 1, 9, 4, 26, 4,
	10, 4, 3, 7, 1, 1, 2, 24, 105, 1,
	2, 1, 1, 8, 2, 3, 1, 1, 4, 5,
	2, 7, 1, 2, 3, 26, 4, 8, 14, 13,
	3, 5, 8, 15, 18, 2, 3, 13, 4, 6
];

// Some versions run the psalm's title into verse 1
const TITLE =
	/^(?:—\s*)?(?:\[SET\][^”]*”|(?:an? (?:psalm|song|instruction)|to the overseer|to him that excelleth|with stringed|by (?:david|solomon|sons)|['“](?:concerning|do not destroy|destroy not))[^.]*\.['”]?)\s*/i;

/** Whether a verse block is this verse. Some versions join verses, as in "3-4". */
export function isVerse(block: number | string, verse: number) {
	const [first, last = first] = String(block).split(/\D+/).map(Number);
	return !!first && first <= verse && verse <= last;
}

/**
 * One verse in the version being read, tidied to stand alone: the one the reader chose, or the
 * psalm's key verse. Null if it's missing.
 */
export function cardVerse(
	passage: Passage,
	psalm: number,
	chosen: number | null = null,
	wanted = chosen ?? KEY_VERSES[psalm - 1]
): { text: string; reference: string } | null {
	const { blocks } = passage;
	const at = blocks.findIndex((b) => b.type === 'verse' && isVerse(b.number, wanted));
	const start = blocks[at];
	if (start?.type !== 'verse') return null;

	const lines = [...start.lines];
	// A verse interrupted by a heading or a gap carries on without a number
	for (const b of blocks.slice(at + 1)) {
		if (b.type !== 'verse') continue;
		if (b.number !== '') break;
		lines.push(...b.lines);
	}
	let text = lines
		.filter((l) => !l.aside)
		.map((l) => l.text)
		.join(' ')
		.replace(/\s+/g, ' ')
		.replace(/[⸤⸥¶]/g, '')
		// Archivo's own ʼ is too narrow and runs into the letters beside it
		.replace(/ʼ/g, '’');
	if (wanted === 1) {
		text = text.replace(/^\D*\b1\s+/, '');
		while (TITLE.test(text)) text = text.replace(TITLE, '');
	}
	text = text.replace(/\s*[[(]?(?:\bSelah|\bSelaah|ሴላ)[.።\])]*\s*$/i, '').trim();
	// The blessing that ends Psalm 2:12 is the part to share
	if (psalm === 2 && !chosen) text = text.match(/[.!።]\s+([^.!።]+[.!።]?)$/)?.[1] ?? text;
	// A quotation that opened or closes in another verse
	if (text.includes('“') !== text.includes('”')) text = text.replace(/[“”]/g, '');
	text = text.replace(/[\s,;:፥፤፣—–-]+$/, '');
	// Where the title counts as a verse of its own, the psalm starts at the next one
	if (!text) return cardVerse(passage, psalm, chosen, wanted + 1);
	return { text, reference: `Psalm ${psalm}:${start.number}` };
}

// ---------- drawing ----------
type Style = { size: number; weight?: number; tracking?: number };
type Run = { text: string; size: number };

/** "LORD" is printed as a capital and small capitals */
const toRuns = (text: string, size: number): Run[] =>
	text
		.split(/((?<=\bL)ORD\b)/)
		.filter(Boolean)
		.map((part) => ({ text: part, size: part === 'ORD' ? size * 0.8 : size }));

/** Draws one line of text, or only measures it when there's no colour. Returns its width. */
function write(
	ctx: CanvasRenderingContext2D,
	text: string,
	x: number,
	y: number,
	{ size, weight = 400, tracking = 0 }: Style,
	color?: string
) {
	let left = x;
	for (const run of toRuns(text, size)) {
		ctx.font = `${weight} ${run.size}px ${FONT}`;
		const spacing = tracking * size;
		const letters = [...run.text];
		if (color) {
			// Letter by letter, because Safari has no letterSpacing. Measuring up to and including
			// each letter keeps the kerning.
			ctx.fillStyle = color;
			let before = '';
			letters.forEach((letter, i) => {
				before += letter;
				const offset = ctx.measureText(before).width - ctx.measureText(letter).width;
				ctx.fillText(letter, left + offset + i * spacing, y);
			});
		}
		left += ctx.measureText(run.text).width + letters.length * spacing;
	}
	return left - x;
}

/** Breaks text into the fewest lines that fit, then evens out their lengths. */
function wrap(text: string, max: number, width: (text: string) => number) {
	const words = text.replace(/\bO (?=LORD|Lord)/g, 'O\u00a0').split(' ');
	const fill = (limit: number) => {
		const lines = [words[0]];
		for (const word of words.slice(1)) {
			const longer = `${lines.at(-1)} ${word}`;
			if (width(longer) <= limit) lines[lines.length - 1] = longer;
			else lines.push(word);
		}
		return lines;
	};
	const count = fill(max).length;
	let low = Math.max(...words.map(width));
	let high = max;
	while (high - low > 2) {
		const middle = (low + high) / 2;
		if (fill(middle).length > count) low = middle;
		else high = middle;
	}
	return fill(high);
}

/** Where CSS would put the baseline of Archivo in a line box of this height */
const baseline = (size: number, height: number) => (height - 1.088 * size) / 2 + 0.878 * size;

function drawVerse(
	ctx: CanvasRenderingContext2D,
	verse: { text: string; reference: string },
	notice: string | undefined,
	leading: number,
	colors: (typeof COLORS)[Theme]
) {
	const x = 960;
	const max = WIDTH - MARGIN - x;
	const small: Style = { size: 17 };
	const notices = notice ? wrap(notice, max, (t) => write(ctx, t, 0, 0, small)) : [];
	const below = 26 + 37 + (notices.length ? 12 + notices.length * 23 : 0);

	// The largest size that stays clear of the progress marks
	let size = 66;
	let lines: string[];
	for (; ; size -= 2) {
		const style = { size, tracking: -0.025 };
		lines = wrap(verse.text, max, (t) => write(ctx, t, 0, 0, style));
		if (size <= 28 || lines.length * size * leading + below <= 445) break;
	}

	let y = 84;
	for (const line of lines) {
		const style = { size, tracking: -0.025 };
		write(ctx, line, x, y + baseline(size, size * leading), style, colors.fg);
		y += size * leading;
	}
	y += 26;
	write(ctx, verse.reference, x, y + baseline(34, 37), { size: 34 }, colors.dim);
	y += 37 + 12;
	for (const line of notices) {
		write(ctx, line, x, y + baseline(17, 23), small, colors.dim);
		y += 23;
	}
}

function drawProgress(
	ctx: CanvasRenderingContext2D,
	psalm: number,
	colors: (typeof COLORS)[Theme]
) {
	const bottom = HEIGHT - 448;
	const width = WIDTH - 2 * MARGIN;
	const gap = 18;
	const step = (width - 3 - gap * (BOOKS.length - 1)) / (TOTAL - 1);
	BOOKS.forEach(([first, last], book) => {
		const at = (n: number) => (n - 1) * step + book * gap;
		for (let n = first; n <= last; n++) {
			ctx.fillStyle = n <= psalm ? colors.fg : colors.ahead;
			if (n === psalm) {
				const x = Math.min(Math.max(at(n) - 2.5, 0), width - 8);
				ctx.fillRect(MARGIN + x, bottom - 76, 8, 76);
			} else {
				ctx.fillRect(MARGIN + at(n), bottom - 34, 3, 34);
			}
		}
		const y = bottom + 12 + baseline(23, 23);
		write(ctx, `${first}–${last}`, MARGIN + at(first), y, { size: 23 }, colors.dim);
	});
}

/** Makes the card as a PNG. */
export async function makeCard(
	psalm: number,
	passage: Passage,
	version: Version,
	chosen: number | null,
	theme: Theme
): Promise<Blob> {
	const colors = COLORS[theme];
	const verse = cardVerse(passage, psalm, chosen);
	// Canvas text doesn't wait for web fonts
	await Promise.all([
		document.fonts.load(`400 66px ${FONT}`, `Psalm ${verse?.text} ${version.name}`),
		document.fonts.load(`600 330px ${FONT}`, 'Psalm Reflections 0123456789')
	]);

	const canvas = document.createElement('canvas');
	canvas.width = WIDTH * SCALE;
	canvas.height = HEIGHT * SCALE;
	const ctx = canvas.getContext('2d')!;
	ctx.scale(SCALE, SCALE);
	ctx.fillStyle = colors.bg;
	ctx.fillRect(0, 0, WIDTH, HEIGHT);

	ctx.save();
	ctx.translate(MARGIN, 72);
	ctx.scale(88 / 229.92, 88 / 229.92);
	ctx.fillStyle = ctx.strokeStyle = colors.fg;
	ctx.fill(new Path2D(LOGO_PATH), 'evenodd');
	ctx.lineWidth = LOGO_RING.width;
	ctx.beginPath();
	ctx.arc(LOGO_RING.x, LOGO_RING.y, LOGO_RING.r, 0, 2 * Math.PI);
	ctx.stroke();
	ctx.restore();
	const name: Style = { size: 38, weight: 600, tracking: -0.02 };
	write(ctx, 'Psalm Reflections', 179, 72 + baseline(38, 88), name, colors.fg);

	if (verse) {
		const reference = `${verse.reference} ${version.short ?? version.name}`;
		// Publishers that ask for a copyright line get it wherever their text appears
		const notice = /©|copyright/i.test(passage.notice ?? '') ? passage.notice : undefined;
		const leading = /^(am|om-Ethi)$/.test(version.lang) ? 1.4 : 1.2;
		drawVerse(ctx, { ...verse, reference }, notice, leading, colors);
	}
	drawProgress(ctx, psalm, colors);

	const title: Style = { size: 330, weight: 600, tracking: -0.03 };
	const top = HEIGHT - 72 - 297;
	write(ctx, `Psalm ${psalm}`, 55, top + baseline(330, 297), title, colors.fg);

	return new Promise((resolve, reject) =>
		canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('No image'))), 'image/png')
	);
}
