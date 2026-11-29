// Renders a quote as a 1080×1350 PNG on a <canvas>, entirely in the browser, and downloads it.
import type { Quote } from './types';
import { credit } from './types';

const W = 1080;
const H = 1350;
const PAD = 108;

const SERIF = '"Instrument Serif", "Noto Serif Ethiopic", Georgia, serif';
const ETH = '"Noto Serif Ethiopic", "Instrument Serif", serif';
const MONO = '"JetBrains Mono", ui-monospace, monospace';

function wrap(ctx: CanvasRenderingContext2D, text: string, max: number) {
	const lines: string[] = [];
	for (const para of text.split('\n')) {
		if (!para.trim()) {
			lines.push('');
			continue;
		}
		let line = '';
		for (const word of para.split(/\s+/)) {
			const test = line ? `${line} ${word}` : word;
			if (ctx.measureText(test).width > max && line) {
				lines.push(line);
				line = word;
			} else line = test;
		}
		lines.push(line);
	}
	return lines;
}

export type ImageTheme = 'paper' | 'ink';

export async function renderQuote(q: Quote, theme: ImageTheme, meta: { date: string; url: string }) {
	const face = q.lang === 'am' ? ETH : SERIF;
	// make sure the web fonts are ready before measuring
	try {
		await Promise.all([
			document.fonts.load(`400 80px ${face}`, q.text),
			document.fonts.load(`italic 400 80px ${SERIF}`),
			document.fonts.load(`400 24px ${MONO}`)
		]);
	} catch {
		/* fall back to whatever is available */
	}

	const c = document.createElement('canvas');
	c.width = W;
	c.height = H;
	const ctx = c.getContext('2d')!;
	const ink = theme === 'paper' ? '#14130f' : '#f3efe6';
	const bg = theme === 'paper' ? '#f3efe6' : '#11100d';
	const muted = theme === 'paper' ? 'rgba(20,19,15,0.55)' : 'rgba(243,239,230,0.55)';
	const accent = '#ff4a1c';

	ctx.fillStyle = bg;
	ctx.fillRect(0, 0, W, H);

	// hairline frame
	ctx.strokeStyle = theme === 'paper' ? 'rgba(20,19,15,0.14)' : 'rgba(243,239,230,0.14)';
	ctx.lineWidth = 2;
	ctx.strokeRect(48, 48, W - 96, H - 96);

	// big opening mark
	ctx.fillStyle = accent;
	ctx.font = `400 360px ${SERIF}`;
	ctx.textBaseline = 'alphabetic';
	ctx.fillText('“', PAD - 18, PAD + 250);

	// fit the quote: shrink until it fits the text box
	const top = PAD + 300;
	const bottom = H - PAD - 170;
	const maxW = W - PAD * 2;
	let size = 96;
	let lines: string[] = [];
	let lh = 0;
	for (; size >= 30; size -= 3) {
		ctx.font = `400 ${size}px ${face}`;
		lines = wrap(ctx, q.text, maxW);
		lh = size * (q.lang === 'am' ? 1.45 : 1.12);
		if (lines.length * lh <= bottom - top) break;
	}
	ctx.fillStyle = ink;
	ctx.font = `400 ${size}px ${face}`;
	lines.forEach((l, i) => ctx.fillText(l, PAD, top + size + i * lh));

	// attribution
	const by = credit(q);
	const yBy = Math.min(bottom + 40, top + size + lines.length * lh + 50);
	if (by) {
		ctx.fillStyle = accent;
		ctx.fillRect(PAD, yBy - 14, 56, 3);
		ctx.fillStyle = ink;
		ctx.font = `italic 400 44px ${SERIF}`;
		let s = by;
		while (ctx.measureText(s).width > maxW - 80 && s.length > 4) s = s.slice(0, -2);
		ctx.fillText(s === by ? s : s + '…', PAD + 76, yBy);
	}

	// footer
	ctx.fillStyle = muted;
	ctx.font = `400 24px ${MONO}`;
	ctx.fillText(meta.date.toUpperCase(), PAD, H - PAD);
	const u = meta.url.replace(/^https?:\/\//, '');
	ctx.fillText(u, W - PAD - ctx.measureText(u).width, H - PAD);

	return new Promise<Blob | null>((res) => c.toBlob(res, 'image/png'));
}

export async function downloadQuote(q: Quote, theme: ImageTheme, meta: { date: string; url: string }) {
	const blob = await renderQuote(q, theme, meta);
	if (!blob) throw new Error('canvas export failed');
	const href = URL.createObjectURL(blob);
	const a = document.createElement('a');
	a.href = href;
	a.download = `quote-${q.id}.png`;
	document.body.appendChild(a);
	a.click();
	a.remove();
	setTimeout(() => URL.revokeObjectURL(href), 4000);
}
