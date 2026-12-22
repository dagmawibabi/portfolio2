// Share cards for /ask Q&As, drawn on a <canvas> like the blog's ($lib/share-card), so every
// style / size / toggle previews instantly and exports as a PNG with no server round trip.
// The look follows /ask: hairline grid, mono labels, square corners, one orange accent.
import config from '$lib/blog-config.json';
import logoBlackUrl from '$lib/assets/logo/DagmawiBabiLogo5.png';
import logoWhiteUrl from '$lib/assets/logo/DagmawiBabiLogo4.png';
import {
	SHARE_RATIOS,
	drawBlock,
	drawLogo,
	drawStack,
	layout,
	loadImage,
	loadShareFonts,
	stackHeight,
	type ShareRatio,
	type ShareTheme,
	type StackItem,
	type TextStyle
} from '$lib/share-card';

export { SHARE_RATIOS };
export type { ShareRatio, ShareTheme };

export type QATemplate = 'sheet' | 'signal' | 'terminal' | 'quote';

export const QA_TEMPLATES: { id: QATemplate; label: string; themed: boolean }[] = [
	{ id: 'sheet', label: 'Sheet', themed: true },
	{ id: 'signal', label: 'Signal', themed: false },
	{ id: 'terminal', label: 'Terminal', themed: false },
	{ id: 'quote', label: 'Quote', themed: true }
];

export interface ShareQA {
	id: string; // permalink id
	questions: string[];
	answer: string;
	date: string | null;
	session: string | null;
	number: number | null; // position in its session
}

export interface QAOptions {
	template: QATemplate;
	ratio: ShareRatio;
	theme: ShareTheme;
	showDate: boolean;
	showSession: boolean;
	showNumber: boolean;
	showLink: boolean;
}

export interface QAAssets {
	logoBlack: HTMLImageElement;
	logoWhite: HTMLImageElement;
}

export const qaUrl = (id: string) => `${config.shareUrl}/ask/q/${id}`;
export const askHost = `${new URL(config.shareUrl).host.replace(/^www\./, '')}/ask`;

export const loadQAAssets = async (): Promise<QAAssets> => {
	const [logoBlack, logoWhite] = await Promise.all([loadImage(logoBlackUrl), loadImage(logoWhiteUrl), loadShareFonts()]);
	return { logoBlack, logoWhite };
};

// ---------------------------------------------------------------------------------------------

export const SANS = '"ShareSans", "Lexend", system-ui, sans-serif';
export const MONO = '"Cascadia Mono", "SF Mono", Menlo, Consolas, "Liberation Mono", monospace';
export const ACCENT = '#ff4d12';

interface Palette {
	bg: string;
	ink: string;
	ink2: string;
	mute: string;
	line: string;
	lineStrong: string;
	grid: string;
	panel: string;
	accent: string;
	logo: 'black' | 'white';
}

const LIGHT: Palette = {
	bg: '#f3f3f1',
	ink: '#111113',
	ink2: '#3a3a3f',
	mute: '#75757c',
	line: 'rgba(17,17,19,0.12)',
	lineStrong: 'rgba(17,17,19,0.28)',
	grid: 'rgba(17,17,19,0.05)',
	panel: '#eaeae7',
	accent: ACCENT,
	logo: 'black'
};
const DARK: Palette = {
	bg: '#0b0b0c',
	ink: '#f2f2f0',
	ink2: '#c6c6c2',
	mute: '#85858b',
	line: 'rgba(242,242,240,0.12)',
	lineStrong: 'rgba(242,242,240,0.28)',
	grid: 'rgba(242,242,240,0.045)',
	panel: '#141416',
	accent: '#ff6a33',
	logo: 'white'
};

/** What every /ask card draws with; the Q&A and room cards add their own content on top. */
export interface BaseScene {
	ctx: CanvasRenderingContext2D;
	W: number;
	H: number;
	u: number;
	pad: number;
	land: boolean;
	assets: QAAssets;
	c: Palette;
}

interface Scene extends BaseScene {
	qa: ShareQA;
	opts: QAOptions;
}

const pad2 = (n: number) => String(n).padStart(2, '0');
export const shortDate = (iso: string | null) =>
	iso ? new Intl.DateTimeFormat('en', { day: '2-digit', month: 'short', year: 'numeric' }).format(new Date(iso)) : '';

const text = (s: Scene, content: string, style: TextStyle, maxWidth: number, x: number, align: CanvasTextAlign, gap: number): StackItem | null => {
	if (!content) return null;
	const block = layout(s.ctx, content, style, maxWidth);
	return { height: block.height, gap, draw: (y) => drawBlock(s.ctx, block, x, y, align) };
};

const compact = (items: (StackItem | null | false)[]) => items.filter((i): i is StackItem => !!i);

/** Text split on its line breaks into paragraphs, sharing a budget of lines (the last one ellipsized). */
const paragraphs = (s: Scene, content: string, style: TextStyle, maxWidth: number, x: number, align: CanvasTextAlign, gap: number, budget: number): StackItem[] => {
	const items: StackItem[] = [];
	let left = budget;
	for (const para of content.split(/\n+/).map((p) => p.trim()).filter(Boolean)) {
		if (left <= 0) break;
		const block = layout(s.ctx, para, { ...style, minSize: style.size, maxLines: left }, maxWidth);
		left -= block.lines.length;
		items.push({ height: block.height, gap: items.length ? (style.size * (style.lineHeight ?? 1.25)) * 0.55 : gap, draw: (y) => drawBlock(s.ctx, block, x, y, align) });
	}
	return items;
};

/**
 * Fit the body into maxHeight. Text is never cut while shrinking can still make it fit:
 * first everything shrinks together (down to MIN_K; answers use √k so they stay larger than the
 * question), then — only for very long Q&As — the
 * answer and then the questions lose lines, the last visible line ellipsized.
 * `budget` is the answer's line budget, `qLines` the most lines a single question may take.
 */
const MIN_K = 0.4;
const fitBody = (build: (k: number, budget: number, qLines: number) => StackItem[], maxHeight: number) => {
	let k = 1;
	let budget = 200;
	let qLines = 60;
	let items = build(k, budget, qLines);
	while (stackHeight(items) > maxHeight) {
		if (k > MIN_K) k = Math.max(MIN_K, k * 0.95);
		else if (budget > 6) budget = Math.min(budget, 60) - 1;
		else if (qLines > 4) qLines -= 1;
		else if (budget > 2) budget -= 1;
		else break;
		items = build(k, budget, qLines);
	}
	return items;
};

/** The questions, numbered when there's more than one. */
const questionItems = (s: Scene, k: number, qLines: number, style: (k: number) => TextStyle, x: number, width: number, gap: number, align: CanvasTextAlign = 'left') => {
	const many = s.qa.questions.length > 1;
	const numW = many && align === 'left' ? 64 * s.u * k : 0;
	return s.qa.questions.map((q, i) => {
		const st = style(k);
		const block = layout(s.ctx, q, { ...st, minSize: st.size, maxLines: qLines }, width - numW);
		return {
			height: block.height,
			gap: i ? gap * 0.7 : gap,
			draw: (y: number) => {
				if (numW) {
					const num = layout(s.ctx, pad2(i + 1), { family: MONO, size: st.size * 0.42, weight: 500, color: s.c.accent }, numW);
					drawBlock(s.ctx, num, x, y + (block.lh - num.lh) / 2);
				}
				drawBlock(s.ctx, block, align === 'center' ? x : x + numW, y, align);
			}
		} satisfies StackItem;
	});
};

export const hline = (s: BaseScene, x1: number, x2: number, y: number, color: string, width = 1.5, dash: number[] = []) => {
	const { ctx, u } = s;
	ctx.save();
	ctx.strokeStyle = color;
	ctx.lineWidth = width * u;
	ctx.setLineDash(dash.map((d) => d * u));
	ctx.beginPath();
	ctx.moveTo(x1, y);
	ctx.lineTo(x2, y);
	ctx.stroke();
	ctx.restore();
};

export const drawGrid = (s: BaseScene, color: string, cols = 12) => {
	const { ctx, W, H } = s;
	ctx.save();
	ctx.strokeStyle = color;
	ctx.lineWidth = Math.max(1, s.u);
	const step = W / cols;
	for (let x = step; x < W; x += step) {
		ctx.beginPath();
		ctx.moveTo(Math.round(x) + 0.5, 0);
		ctx.lineTo(Math.round(x) + 0.5, H);
		ctx.stroke();
	}
	for (let y = step; y < H; y += step) {
		ctx.beginPath();
		ctx.moveTo(0, Math.round(y) + 0.5);
		ctx.lineTo(W, Math.round(y) + 0.5);
		ctx.stroke();
	}
	ctx.restore();
};

export const label = (s: BaseScene, content: string, color: string, size = 22) =>
	({ family: MONO, size: size * s.u, weight: 500, color, tracking: 2.4 * s.u, upper: true, maxLines: 1 }) satisfies TextStyle;

/** Corner ticks, like the cards on /ask. */
export const ticks = (s: BaseScene, x: number, y: number, w: number, h: number, color: string, len = 34) => {
	const { ctx, u } = s;
	const l = len * u;
	ctx.save();
	ctx.strokeStyle = color;
	ctx.lineWidth = 4 * u;
	ctx.beginPath();
	ctx.moveTo(x, y + l);
	ctx.lineTo(x, y);
	ctx.lineTo(x + l, y);
	ctx.moveTo(x + w - l, y + h);
	ctx.lineTo(x + w, y + h);
	ctx.lineTo(x + w, y + h - l);
	ctx.stroke();
	ctx.restore();
};

const headerLeft = (s: Scene) => (s.opts.showSession && s.qa.session ? s.qa.session : 'Ask / Anonymous');
const headerRight = (s: Scene) => (s.opts.showNumber && s.qa.number ? `Q.${pad2(s.qa.number)}` : '');
const footerMeta = (s: Scene) => [s.opts.showDate && shortDate(s.qa.date), s.opts.showLink && askHost].filter(Boolean).join('   ·   ');

/** Logo + name on the left, `meta` on the right. Returns its height. */
export const drawFooter = (s: BaseScene, meta: string, y: number, ink: string, mute: string, logo: 'black' | 'white', left: number, right: number) => {
	const { ctx, u } = s;
	const size = 56 * u;
	ctx.save();
	ctx.globalAlpha = 0.9;
	drawLogo(ctx, logo === 'white' ? s.assets.logoWhite : s.assets.logoBlack, left, y, size);
	ctx.restore();
	const name = layout(ctx, config.name, { family: SANS, size: 28 * u, weight: 500, color: ink, maxLines: 1 }, 600 * u);
	drawBlock(ctx, name, left + size + 18 * u, y + (size - name.lh) / 2);
	if (meta) {
		const m = layout(ctx, meta, label(s, meta, mute, 20), right - left - size - name.width - 60 * u);
		drawBlock(ctx, m, right, y + (size - m.lh) / 2, 'right');
	}
	return size;
};

// 1. Grid sheet: the /ask page as a card
const drawSheet = (s: Scene) => {
	const { ctx, W, H, u, pad, c } = s;
	ctx.fillStyle = c.bg;
	ctx.fillRect(0, 0, W, H);
	drawGrid(s, c.grid);

	const left = pad;
	const right = W - pad;
	const width = right - left;

	// header
	const headY = pad;
	ctx.fillStyle = c.accent;
	ctx.fillRect(left, headY + 6 * u, 16 * u, 16 * u);
	const hl = layout(ctx, headerLeft(s), label(s, '', c.mute), width * 0.7);
	drawBlock(ctx, hl, left + 34 * u, headY + 14 * u - hl.lh / 2);
	const hr = headerRight(s);
	if (hr) drawBlock(ctx, layout(ctx, hr, label(s, '', c.accent), 300 * u), right, headY + 14 * u - (22 * u * 1.25) / 2, 'right');
	hline(s, left, right, headY + 52 * u, c.ink, 2);

	// footer
	const footH = 56 * u;
	const footY = H - pad - footH;
	hline(s, left, right, footY - 30 * u, c.lineStrong, 1.5);
	drawFooter(s, footerMeta(s), footY, c.ink, c.mute, c.logo, left, right);

	// body
	const top = headY + 52 * u + 56 * u;
	const bottom = footY - 30 * u - 56 * u;
	const many = s.qa.questions.length > 1;
	const items = fitBody(
		(k, budget, qLines) =>
			compact([
				...questionItems(s, k, qLines, (k) => ({ family: SANS, size: (many ? 46 : s.land ? 60 : 72) * u * k, weight: 400, color: c.ink, lineHeight: 1.18, tracking: -1.2 * u }), left, width, 0),
				{ height: 2 * u, gap: 48 * u * k, draw: (y) => hline(s, left, right, y, c.lineStrong, 1.5, [8, 8]) },
				text(s, 'A', label(s, '', c.accent, 22 * k), 60 * u, left, 'left', 40 * u * k),
				...paragraphs(s, s.qa.answer, { family: SANS, size: 38 * u * Math.sqrt(k), weight: 300, color: c.ink2, lineHeight: 1.5 }, width, left, 'left', 14 * u * k, budget)
			]),
		bottom - top
	);
	drawStack(items, top + Math.max(0, (bottom - top - stackHeight(items)) * 0.35));
};

// 2. Signal: orange field, black question, answer on a black slab
const drawSignal = (s: Scene) => {
	const { ctx, W, H, u, pad } = s;
	ctx.fillStyle = ACCENT;
	ctx.fillRect(0, 0, W, H);
	drawGrid(s, 'rgba(0,0,0,0.07)');

	const left = pad;
	const right = W - pad;
	const width = right - left;
	const ink = '#0b0b0c';

	const hl = layout(ctx, headerLeft(s), label(s, '', 'rgba(11,11,12,0.7)'), width * 0.7);
	drawBlock(ctx, hl, left, pad);
	const hr = headerRight(s);
	if (hr) drawBlock(ctx, layout(ctx, hr, label(s, '', ink), 300 * u), right, pad, 'right');
	hline(s, left, right, pad + 48 * u, ink, 3);

	const footH = 56 * u;
	const footY = H - pad - footH;
	drawFooter(s, footerMeta(s), footY, ink, 'rgba(11,11,12,0.7)', 'black', left, right);

	const top = pad + 48 * u + 50 * u;
	const bottom = footY - 50 * u;
	const inner = 44 * u;
	const many = s.qa.questions.length > 1;

	const build = (k: number, budget: number, qLines: number) => {
		const qs = questionItems(s, k, qLines, (k) => ({ family: SANS, size: (many ? 50 : s.land ? 66 : 84) * u * k, weight: 500, color: ink, lineHeight: 1.1, tracking: -2 * u }), left, width, 0);
		const paras = paragraphs(s, s.qa.answer, { family: SANS, size: 36 * u * Math.sqrt(k), weight: 300, color: '#f2f2f0', lineHeight: 1.5 }, width - inner * 2, left + inner, 'left', 0, budget);
		const ansH = stackHeight(paras);
		const tag = layout(ctx, 'Answer', label(s, '', ACCENT, 20 * k), 300 * u);
		const slabH = inner + tag.height + 18 * u * k + ansH + inner;
		return [
			...qs,
			{
				height: slabH,
				gap: 52 * u * k,
				draw: (y: number) => {
					ctx.fillStyle = ink;
					ctx.fillRect(left, y, width, slabH);
					drawBlock(ctx, tag, left + inner, y + inner);
					drawStack(paras, y + inner + tag.height + 18 * u * k);
				}
			}
		] as StackItem[];
	};
	const items = fitBody(build, bottom - top);
	drawStack(items, top + Math.max(0, (bottom - top - stackHeight(items)) * 0.4));
};

// 3. Terminal: a shell session
const drawTerminal = (s: Scene) => {
	const { ctx, W, H, u, pad } = s;
	const bg = '#0b0b0c';
	ctx.fillStyle = bg;
	ctx.fillRect(0, 0, W, H);
	drawGrid(s, 'rgba(242,242,240,0.035)');

	const left = pad;
	const right = W - pad;
	const width = right - left;
	const frame = { x: left - 24 * u, y: pad - 24 * u, w: width + 48 * u, h: H - pad * 2 + 48 * u };
	ctx.strokeStyle = 'rgba(242,242,240,0.16)';
	ctx.lineWidth = 2 * u;
	ctx.strokeRect(frame.x, frame.y, frame.w, frame.h);
	ticks(s, frame.x, frame.y, frame.w, frame.h, ACCENT);

	// title bar
	const bar = layout(ctx, `~/ask ${headerRight(s) ? '· ' + headerRight(s).toLowerCase() : ''}`.trim(), { family: MONO, size: 22 * u, color: '#85858b', maxLines: 1 }, width);
	drawBlock(ctx, bar, left, pad);
	for (let i = 0; i < 3; i++) {
		ctx.fillStyle = i === 0 ? ACCENT : 'rgba(242,242,240,0.25)';
		ctx.fillRect(right - (i * 26 + 14) * u, pad + 6 * u, 14 * u, 14 * u);
	}
	hline(s, frame.x, frame.x + frame.w, pad + 48 * u, 'rgba(242,242,240,0.16)', 2);

	const footH = 56 * u;
	const footY = H - pad - footH;
	drawFooter(s, footerMeta(s), footY, '#f2f2f0', '#85858b', 'white', left, right);

	const top = pad + 48 * u + 48 * u;
	const bottom = footY - 44 * u;
	const items = fitBody(
		(k, budget, qLines) =>
			compact([
				text(s, '$ ask --anonymous', { family: MONO, size: 24 * u * k, color: '#85858b', maxLines: 1 }, width, left, 'left', 0),
				...s.qa.questions.map((q, i) =>
					text(s, `> ${q}`, { family: MONO, size: (s.qa.questions.length > 1 ? 32 : 40) * u * k, weight: 500, color: '#f2f2f0', lineHeight: 1.4, maxLines: qLines }, width, left, 'left', (i ? 18 : 26) * u * k)
				),
				text(s, '$ answer', { family: MONO, size: 24 * u * k, color: ACCENT, maxLines: 1 }, width, left, 'left', 48 * u * k),
				...paragraphs(s, s.qa.answer, { family: MONO, size: 32 * u * Math.sqrt(k), color: '#c6c6c2', lineHeight: 1.55 }, width, left, 'left', 18 * u * k, budget),
				{ height: 34 * u * k, gap: 10 * u * k, draw: (y) => { ctx.fillStyle = ACCENT; ctx.fillRect(left, y + 4 * u, 18 * u * k, 30 * u * k); } }
			]),
		bottom - top
	);
	drawStack(items, top);
};

// 4. Quote: centred, minimal, no grid
const drawQuote = (s: Scene) => {
	const { ctx, W, H, u, pad, c } = s;
	ctx.fillStyle = c.bg;
	ctx.fillRect(0, 0, W, H);
	ctx.strokeStyle = c.lineStrong;
	ctx.lineWidth = 2 * u;
	const inset = pad * 0.55;
	ctx.strokeRect(inset, inset, W - inset * 2, H - inset * 2);
	ticks(s, inset, inset, W - inset * 2, H - inset * 2, c.accent, 46);

	const width = Math.min(W - pad * 2.4, s.land ? W * 0.7 : W);
	const cx = W / 2;

	const logoSize = 60 * u;
	const footY = H - pad - logoSize - 40 * u;
	drawLogo(ctx, c.logo === 'white' ? s.assets.logoWhite : s.assets.logoBlack, cx - logoSize / 2, footY, logoSize);
	const meta = footerMeta(s);
	if (meta) drawBlock(ctx, layout(ctx, meta, label(s, '', c.mute, 19), width), cx, footY + logoSize + 18 * u, 'center');

	const top = pad * 1.3;
	const bottom = footY - 40 * u;
	const many = s.qa.questions.length > 1;
	const items = fitBody(
		(k, budget, qLines) =>
			compact([
				text(s, headerLeft(s) + (headerRight(s) ? `  ·  ${headerRight(s)}` : ''), label(s, '', c.mute, 21 * k), width, cx, 'center', 0),
				...s.qa.questions.map((q, i) =>
					text(s, many ? `${pad2(i + 1)}  ${q}` : `“${q}”`, { family: SANS, size: (many ? 34 : 44) * u * k, weight: 400, color: c.ink2, lineHeight: 1.35, maxLines: qLines }, width, cx, 'center', (i ? 16 : 40) * u * k)
				),
				{ height: 4 * u, gap: 48 * u * k, draw: (y) => { ctx.fillStyle = c.accent; ctx.fillRect(cx - 40 * u, y, 80 * u, 4 * u); } },
				...paragraphs(s, s.qa.answer, { family: SANS, size: (s.land ? 54 : 64) * u * k, weight: 400, color: c.ink, lineHeight: 1.25, tracking: -1.2 * u }, width, cx, 'center', 48 * u * k, budget)
			]),
		bottom - top
	);
	drawStack(items, top + Math.max(0, (bottom - top - stackHeight(items)) / 2));
};

const TEMPLATES: Record<QATemplate, (s: Scene) => void> = {
	sheet: drawSheet,
	signal: drawSignal,
	terminal: drawTerminal,
	quote: drawQuote
};

/** Size the canvas and work out the shared measurements. `scale` < 1 draws the same layout into a smaller bitmap. */
export const setupCard = (canvas: HTMLCanvasElement, ratio: ShareRatio, theme: ShareTheme, assets: QAAssets, scale = 1): BaseScene | null => {
	const { width: W, height: H } = SHARE_RATIOS[ratio];
	canvas.width = Math.round(W * scale);
	canvas.height = Math.round(H * scale);
	const ctx = canvas.getContext('2d');
	if (!ctx) return null;
	ctx.setTransform(scale, 0, 0, scale, 0, 0);
	ctx.imageSmoothingQuality = 'high';
	const land = W > H;
	const u = land ? H / 760 : W / 1080;
	return { ctx, W, H, u, pad: (land ? 64 : 84) * u, land, assets, c: theme === 'dark' ? DARK : LIGHT };
};

export const drawQACard = (canvas: HTMLCanvasElement, qa: ShareQA, opts: QAOptions, assets: QAAssets, scale = 1) => {
	const base = setupCard(canvas, opts.ratio, opts.theme, assets, scale);
	if (base) TEMPLATES[opts.template]({ ...base, qa, opts });
};
