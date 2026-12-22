// Share cards for a whole /ask room: its title, date and link, in the same look as the Q&A cards.
// A picture can't be clicked, so the link is always printed in full. Room slugs are
// case-sensitive: never set the link in uppercase.
import { createQrSvgDataUrl } from '@svelte-put/qr';
import config from '$lib/blog-config.json';
import { drawBlock, layout, loadImage, type TextStyle } from '$lib/share-card';
import {
	ACCENT,
	MONO,
	SANS,
	askHost,
	drawFooter,
	drawGrid,
	hline,
	label,
	loadQAAssets,
	setupCard,
	shortDate,
	ticks,
	type BaseScene,
	type QAAssets,
	type ShareRatio,
	type ShareTheme
} from './share-card';

export type RoomTemplate = 'sheet' | 'signal' | 'ticket' | 'terminal';

export const ROOM_TEMPLATES: { id: RoomTemplate; label: string; themed: boolean }[] = [
	{ id: 'sheet', label: 'Sheet', themed: true },
	{ id: 'signal', label: 'Signal', themed: false },
	{ id: 'ticket', label: 'Ticket', themed: true },
	{ id: 'terminal', label: 'Terminal', themed: false }
];

export interface ShareRoom {
	slug: string;
	name: string;
	date: string | null; // when it opened, or was held
	open: boolean;
	public: boolean;
	past: boolean; // a Telegram-era session
}

export interface RoomOptions {
	template: RoomTemplate;
	ratio: ShareRatio;
	theme: ShareTheme;
	showDate: boolean;
	showStatus: boolean;
}

export interface RoomAssets extends QAAssets {
	qr: HTMLImageElement;
}

export const roomUrl = (slug: string) => `${config.shareUrl}/ask/${slug}`;

export const roomMessage = (r: ShareRoom) =>
	r.open ? `Ask me anything, anonymously: ${r.name}` : r.public ? `${r.name}: read the questions and answers` : r.name;

export const loadRoomAssets = async (slug: string): Promise<RoomAssets> => {
	const qr = createQrSvgDataUrl({ data: roomUrl(slug), margin: 0, width: 640, height: 640, moduleFill: '#111113', anchorOuterFill: '#111113', anchorInnerFill: '#111113' });
	const [base, image] = await Promise.all([loadQAAssets(), loadImage(qr)]);
	return { ...base, qr: image };
};

// ---------------------------------------------------------------------------------------------

interface Scene extends BaseScene {
	room: ShareRoom;
	opts: RoomOptions;
	assets: RoomAssets;
}

const linkText = (s: Scene) => `${askHost}/${s.room.slug}`;
const statusText = (s: Scene) => (!s.opts.showStatus ? '' : s.room.past ? 'Archive' : s.room.open ? 'Taking questions' : 'Closed');
const dateText = (s: Scene) => (s.opts.showDate ? shortDate(s.room.date) : '');
const invite = (s: Scene) =>
	s.room.open ? 'Ask me anything, anonymously.' : s.room.public ? 'Read the questions and answers.' : 'Closed for new questions.';

/** The room's name as large as it can be: shrinks until no line is wider than the box and all of it fits. */
const fitTitle = (s: Scene, style: TextStyle, width: number, height: number) => {
	const min = style.size * 0.3;
	let size = style.size;
	for (;;) {
		const maxLines = size <= min ? Math.max(1, Math.floor(height / (size * (style.lineHeight ?? 1.25)))) : undefined;
		const block = layout(s.ctx, s.room.name, { ...style, size, tracking: (style.tracking ?? 0) * (size / style.size), maxLines }, width);
		if (size <= min || (block.width <= width && block.height <= height)) return block;
		size = Math.max(min, size * 0.95);
	}
};

/** One line, shrunk to fit the width rather than cut: a shortened link is no use. */
const fitLine = (s: Scene, content: string, style: TextStyle, width: number) => {
	let block = layout(s.ctx, content, style, Infinity);
	if (block.width > width) block = layout(s.ctx, content, { ...style, size: (style.size * width) / block.width }, Infinity);
	return block;
};

/** Whose room it is on the left, its date on the right. */
const footer = (s: Scene, y: number, left: number, right: number) => {
	drawFooter(s, '', y, s.c.ink, s.c.mute, s.c.logo, left, right);
	const date = layout(s.ctx, dateText(s), { family: SANS, size: 28 * s.u, weight: 400, color: s.c.ink }, right - left);
	if (date.lines.length) drawBlock(s.ctx, date, right, y + (56 * s.u - date.lh) / 2, 'right');
};

/** The link in a solid bar. Returns its height. */
const linkBar = (s: Scene, x: number, y: number, w: number, fill: string, ink: string) => {
	const { ctx, u } = s;
	const h = 96 * u;
	const inner = 32 * u;
	const arrow = 34 * u;
	ctx.fillStyle = fill;
	ctx.fillRect(x, y, w, h);
	const link = fitLine(s, linkText(s), { family: MONO, size: 34 * u, weight: 500, color: ink }, w - inner * 2 - arrow - 24 * u);
	drawBlock(ctx, link, x + inner, y + (h - link.lh) / 2);
	// arrow, drawn so it doesn't depend on a font having one
	const ax = x + w - inner;
	const cy = y + h / 2;
	ctx.save();
	ctx.strokeStyle = ink;
	ctx.lineWidth = 3.5 * u;
	ctx.beginPath();
	ctx.moveTo(ax - arrow, cy);
	ctx.lineTo(ax, cy);
	ctx.moveTo(ax - 13 * u, cy - 13 * u);
	ctx.lineTo(ax, cy);
	ctx.lineTo(ax - 13 * u, cy + 13 * u);
	ctx.stroke();
	ctx.restore();
	return h;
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

	ctx.fillStyle = c.accent;
	ctx.fillRect(left, pad + 6 * u, 16 * u, 16 * u);
	const head = layout(ctx, 'Ask / Room', label(s, '', c.mute), width * 0.5);
	drawBlock(ctx, head, left + 34 * u, pad + 14 * u - head.lh / 2);
	const status = statusText(s);
	if (status) drawBlock(ctx, layout(ctx, status, label(s, '', c.accent), width * 0.5), right, pad + 14 * u - head.lh / 2, 'right');
	hline(s, left, right, pad + 52 * u, c.ink, 2);

	const footY = H - pad - 56 * u;
	footer(s, footY, left, right);
	const barY = footY - 36 * u - 96 * u;
	linkBar(s, left, barY, width, c.accent, '#ffffff');

	const top = pad + 52 * u + 44 * u;
	const bottom = barY - 44 * u;
	const sub = layout(ctx, invite(s), { family: SANS, size: 38 * u, weight: 300, color: c.ink2, maxLines: 1 }, width);
	const gap = 32 * u;
	const title = fitTitle(s, { family: SANS, size: (s.land ? 128 : 168) * u, weight: 400, color: c.ink, lineHeight: 1.04, tracking: -6 * u }, width, bottom - top - sub.height - gap * 2);
	const y = top + Math.max(0, (bottom - top - title.height - sub.height - gap * 2) * 0.42);
	drawBlock(ctx, title, left, y);
	hline(s, left, right, y + title.height + gap, c.lineStrong, 1.5, [8, 8]);
	drawBlock(ctx, sub, left, y + title.height + gap * 2);
};

// 2. Signal: orange field, the title set as big as it goes, sitting on the link
const drawSignal = (s: Scene) => {
	const { ctx, W, H, u, pad } = s;
	const ink = '#0b0b0c';
	const soft = 'rgba(11,11,12,0.72)';
	ctx.fillStyle = ACCENT;
	ctx.fillRect(0, 0, W, H);
	drawGrid(s, 'rgba(0,0,0,0.07)');
	const left = pad;
	const right = W - pad;
	const width = right - left;

	drawBlock(ctx, layout(ctx, statusText(s) || 'Ask / Room', label(s, '', ink), width * 0.55), left, pad);
	const date = dateText(s);
	if (date) drawBlock(ctx, layout(ctx, date, label(s, '', ink), width * 0.45), right, pad, 'right');
	hline(s, left, right, pad + 48 * u, ink, 3);

	const footY = H - pad - 56 * u;
	drawFooter(s, '', footY, ink, soft, 'black', left, right);
	const barY = footY - 36 * u - 96 * u;
	linkBar(s, left, barY, width, ink, '#f2f2f0');

	const top = pad + 48 * u + 40 * u;
	const sub = layout(ctx, invite(s), { family: SANS, size: 38 * u, weight: 400, color: ink, maxLines: 1 }, width);
	const subY = barY - 36 * u - sub.height;
	const title = fitTitle(s, { family: SANS, size: (s.land ? 150 : 210) * u, weight: 500, color: ink, lineHeight: 0.98, tracking: -9 * u }, width, subY - 24 * u - top);
	drawBlock(ctx, title, left, subY - 24 * u - title.height);
	drawBlock(ctx, sub, left, subY);
};

// 3. Ticket: an admission stub, with the link as a QR code on the tear-off part
const drawTicket = (s: Scene) => {
	const { ctx, W, H, u, pad, c } = s;
	const dark = s.opts.theme === 'dark';
	ctx.fillStyle = c.bg;
	ctx.fillRect(0, 0, W, H);
	drawGrid(s, c.grid);

	const x = pad * 0.8;
	const w = W - x * 2;
	// a very tall ticket looks stretched, so on stories it floats with room around it
	const h = Math.min(H - x * 2, w * 1.5);
	const y = (H - h) / 2;
	const r = 26 * u;
	const inner = 48 * u;
	const stub = s.land ? Math.min(h * 0.62, w * 0.36) : h * 0.36;
	const cut = s.land ? x + w - stub : y + h - stub; // where the perforation runs

	// outline with a notch bitten out at each end of the perforation
	ctx.beginPath();
	ctx.moveTo(x, y);
	if (s.land) ctx.arc(cut, y, r, Math.PI, 0, true);
	ctx.lineTo(x + w, y);
	if (!s.land) ctx.arc(x + w, cut, r, -Math.PI / 2, Math.PI / 2, true);
	ctx.lineTo(x + w, y + h);
	if (s.land) ctx.arc(cut, y + h, r, 0, Math.PI, true);
	ctx.lineTo(x, y + h);
	if (!s.land) ctx.arc(x, cut, r, Math.PI / 2, -Math.PI / 2, true);
	ctx.closePath();
	ctx.fillStyle = dark ? c.panel : '#ffffff';
	ctx.fill();
	ctx.strokeStyle = c.lineStrong;
	ctx.lineWidth = 2 * u;
	ctx.stroke();

	ctx.save();
	ctx.strokeStyle = c.lineStrong;
	ctx.lineWidth = 3 * u;
	ctx.setLineDash([10 * u, 10 * u]);
	ctx.beginPath();
	if (s.land) {
		ctx.moveTo(cut, y + r + 8 * u);
		ctx.lineTo(cut, y + h - r - 8 * u);
	} else {
		ctx.moveTo(x + r + 8 * u, cut);
		ctx.lineTo(x + w - r - 8 * u, cut);
	}
	ctx.stroke();
	ctx.restore();

	// main part
	const left = x + inner;
	const right = (s.land ? cut : x + w) - inner;
	const width = right - left;
	const mainBottom = (s.land ? y + h : cut) - inner;
	ctx.fillStyle = c.accent;
	ctx.fillRect(left, y + inner + 6 * u, 16 * u, 16 * u);
	const head = layout(ctx, 'Admit anyone', label(s, '', c.mute), width * 0.5);
	drawBlock(ctx, head, left + 34 * u, y + inner);
	const status = statusText(s);
	if (status) drawBlock(ctx, layout(ctx, status, label(s, '', c.accent), width * 0.5), right, y + inner, 'right');

	const footY = mainBottom - 56 * u;
	footer(s, footY, left, right);
	const top = y + inner + head.height + 36 * u;
	const sub = layout(ctx, invite(s), { family: SANS, size: 32 * u, weight: 300, color: c.ink2, maxLines: 1 }, width);
	const subY = footY - 40 * u - sub.height;
	const title = fitTitle(s, { family: SANS, size: (s.land ? 104 : 136) * u, weight: 400, color: c.ink, lineHeight: 1.04, tracking: -4.5 * u }, width, subY - 20 * u - top);
	drawBlock(ctx, title, left, top + Math.max(0, (subY - 20 * u - top - title.height) * 0.4));
	drawBlock(ctx, sub, left, subY);

	// stub: QR on a white tile (its quiet zone), and the same link in words
	const quiet = 22 * u;
	const tile = (px: number, py: number, size: number) => {
		ctx.fillStyle = '#ffffff';
		ctx.fillRect(px, py, size, size);
		ctx.imageSmoothingEnabled = false;
		ctx.drawImage(s.assets.qr, px + quiet, py + quiet, size - quiet * 2, size - quiet * 2);
		ctx.imageSmoothingEnabled = true;
	};
	const linkStyle: TextStyle = { family: MONO, size: 28 * u, weight: 500, color: c.ink };
	if (s.land) {
		const sx = cut + inner;
		const sw = stub - inner * 2;
		const link = fitLine(s, linkText(s), linkStyle, sw);
		const size = Math.min(sw, h - inner * 2 - link.height - 24 * u);
		const sy = y + (h - size - 24 * u - link.height) / 2;
		tile(sx + (sw - size) / 2, sy, size);
		drawBlock(ctx, link, sx + sw / 2, sy + size + 24 * u, 'center');
	} else {
		const size = Math.min(stub - inner * 2, width * 0.42);
		const sy = cut + (stub - size) / 2;
		tile(left, sy, size);
		const tx = left + size + 36 * u;
		const tw = right - tx;
		const scan = layout(ctx, s.room.open ? 'Scan to ask' : 'Scan to open', { family: SANS, size: 46 * u, minSize: 28 * u, weight: 400, color: c.ink, lineHeight: 1.1, maxLines: 1 }, tw);
		const link = fitLine(s, linkText(s), linkStyle, tw);
		const ty = sy + (size - scan.height - 16 * u - link.height) / 2;
		drawBlock(ctx, scan, tx, ty);
		drawBlock(ctx, link, tx, ty + scan.height + 16 * u);
	}
};

// 4. Terminal: a shell session
const drawTerminal = (s: Scene) => {
	const { ctx, W, H, u, pad } = s;
	const ink = '#f2f2f0';
	const mute = '#85858b';
	const rule = 'rgba(242,242,240,0.16)';
	ctx.fillStyle = '#0b0b0c';
	ctx.fillRect(0, 0, W, H);
	drawGrid(s, 'rgba(242,242,240,0.035)');
	const left = pad;
	const right = W - pad;
	const width = right - left;
	const f = { x: left - 24 * u, y: pad - 24 * u, w: width + 48 * u, h: H - pad * 2 + 48 * u };
	ctx.strokeStyle = rule;
	ctx.lineWidth = 2 * u;
	ctx.strokeRect(f.x, f.y, f.w, f.h);
	ticks(s, f.x, f.y, f.w, f.h, ACCENT);

	drawBlock(ctx, layout(ctx, '~/ask', { family: MONO, size: 22 * u, color: mute }, width), left, pad);
	for (let i = 0; i < 3; i++) {
		ctx.fillStyle = i === 0 ? ACCENT : 'rgba(242,242,240,0.25)';
		ctx.fillRect(right - (i * 26 + 14) * u, pad + 6 * u, 14 * u, 14 * u);
	}
	hline(s, f.x, f.x + f.w, pad + 48 * u, rule, 2);

	const footY = H - pad - 56 * u;
	drawFooter(s, '', footY, ink, mute, 'white', left, right);

	const small = { family: MONO, size: 26 * u, color: mute, lineHeight: 1.4 } satisfies TextStyle;
	const rows = [
		['status', statusText(s).toLowerCase()],
		[s.room.past ? 'held' : 'opened', dateText(s)],
		['link', linkText(s)]
	].filter(([, v]) => v);
	const rowH = 48 * u;
	const keyW = 150 * u;
	const cursorH = 34 * u;

	const top = pad + 48 * u + 40 * u;
	const bottom = footY - 36 * u;
	const cmd = layout(ctx, '$ ask --anonymous --room', small, width);
	const fixed = cmd.height + 24 * u + 36 * u + rows.length * rowH + 20 * u + cursorH;
	const title = fitTitle(s, { family: MONO, size: (s.land ? 84 : 104) * u, weight: 500, color: ink, lineHeight: 1.12, tracking: -3 * u }, width, bottom - top - fixed);

	let y = top + Math.max(0, (bottom - top - fixed - title.height) * 0.3);
	drawBlock(ctx, cmd, left, y);
	y += cmd.height + 24 * u;
	drawBlock(ctx, title, left, y);
	y += title.height + 36 * u;
	for (const [key, value] of rows) {
		drawBlock(ctx, layout(ctx, key, small, keyW), left, y);
		drawBlock(ctx, fitLine(s, value, { ...small, size: 30 * u, weight: 500, color: key === 'link' ? ACCENT : ink }, width - keyW), left + keyW, y);
		y += rowH;
	}
	ctx.fillStyle = ACCENT;
	ctx.fillRect(left, y + 20 * u, 18 * u, cursorH);
};

const TEMPLATES: Record<RoomTemplate, (s: Scene) => void> = {
	sheet: drawSheet,
	signal: drawSignal,
	ticket: drawTicket,
	terminal: drawTerminal
};

export const drawRoomCard = (canvas: HTMLCanvasElement, room: ShareRoom, opts: RoomOptions, assets: RoomAssets, scale = 1) => {
	const base = setupCard(canvas, opts.ratio, opts.theme, assets, scale);
	if (base) TEMPLATES[opts.template]({ ...base, assets, room, opts });
};
