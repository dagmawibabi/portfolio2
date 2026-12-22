// Open Graph images for /ask (1200×630), rendered with satori. Most are made at build time like the
// blog's, but rooms are made on request, so the files are read through SvelteKit (`read`), which
// ships them with the server function.
import { read } from '$app/server';
import light300 from '@fontsource/lexend/files/lexend-latin-300-normal.woff?url';
import regular400 from '@fontsource/lexend/files/lexend-latin-400-normal.woff?url';
import medium500 from '@fontsource/lexend/files/lexend-latin-500-normal.woff?url';
import logoUrl from '$lib/assets/logo/DagmawiBabiLogo.png?url';
import satori from 'satori';
import { Resvg } from '@resvg/resvg-js';
import config from '$lib/blog-config.json';

const W = 1200;
const H = 630;

const bytes = async (url: string) => Buffer.from(await read(url).arrayBuffer());

let assets: Promise<{ light: Buffer; regular: Buffer; medium: Buffer; logo: string }> | null = null;
const load = () =>
	(assets ??= Promise.all([bytes(light300), bytes(regular400), bytes(medium500), bytes(logoUrl)]).then(
		([light, regular, medium, logo]) => ({ light, regular, medium, logo: `data:image/png;base64,${logo.toString('base64')}` }),
		(e) => {
			assets = null; // try again next time
			throw e;
		}
	));

type Style = Record<string, string | number>;
type Child = Node | string | null | false;
interface Node {
	type: string;
	key: null;
	props: { style?: Style; children?: Child[]; [k: string]: unknown };
}
const h = (type: string, props: Node['props'], ...children: Child[]): Node => ({
	type,
	key: null,
	props: { ...props, children: children.filter((c) => c !== null && c !== false) }
});
const cut = (t: string, n: number) => (t.length > n ? `${t.slice(0, n).trimEnd()}…` : t);

const host = new URL(config.shareUrl).host.replace(/^www\./, '');

const INK = '#111113';
const MUTE = '#75757c';
const LINE = 'rgba(17,17,19,0.14)';
const ACCENT = '#ff4d12';

const label = (text: string, color = MUTE) =>
	h('div', { style: { display: 'flex', fontSize: 18, fontWeight: 500, letterSpacing: 3, textTransform: 'uppercase', color } }, text);

/** Grid sheet: label row, the question, a dashed rule, the answer, footer. */
export async function renderAskOg(opts: { question?: string; answer?: string; tag?: string; title?: string; line?: string; date?: string; path?: string }) {
	const { light, regular, medium, logo } = await load();
	const question = opts.question ? cut(opts.question, 150) : null;
	const qSize = !question ? 0 : question.length > 100 ? 40 : question.length > 50 ? 48 : 58;

	const titleLen = opts.title?.length ?? 0;
	const titleSize = titleLen > 50 ? 64 : titleLen > 24 ? 78 : 92;

	// faint 12-column grid
	const grid = Array.from({ length: 11 }, (_, i) =>
		h('div', { style: { position: 'absolute', top: 0, bottom: 0, left: ((i + 1) * W) / 12, width: 1, backgroundColor: 'rgba(17,17,19,0.05)' } })
	);

	const body = question
		? [
				h('div', { style: { display: 'flex', fontSize: qSize, fontWeight: 400, lineHeight: 1.18, letterSpacing: -1.2, color: INK } }, question),
				h('div', { style: { display: 'flex', marginTop: 30, borderTop: `2px dashed ${LINE}` } }),
				h(
					'div',
					{ style: { display: 'flex', marginTop: 24, gap: 18 } },
					h('div', { style: { display: 'flex', fontSize: 18, fontWeight: 500, color: ACCENT, paddingTop: 6 } }, 'A'),
					h('div', { style: { display: 'flex', fontSize: 28, fontWeight: 300, lineHeight: 1.45, color: '#3a3a3f' } }, cut(opts.answer ?? '', 170))
				)
			]
		: [
				h('div', { style: { display: 'flex', fontSize: titleSize, fontWeight: 400, lineHeight: 1.08, letterSpacing: titleSize * -0.043, color: INK } }, opts.title ?? 'Ask me anything.'),
				h('div', { style: { display: 'flex', marginTop: 18, fontSize: 30, fontWeight: 300, color: MUTE } }, opts.line ?? 'Anonymous questions. No accounts, no tracking.')
			];

	const tree = h(
		'div',
		{ style: { display: 'flex', position: 'relative', width: W, height: H, backgroundColor: '#f3f3f1', fontFamily: 'Lexend' } },
		...grid,
		h(
			'div',
			{ style: { display: 'flex', flexDirection: 'column', position: 'absolute', top: 56, left: 72, right: 72, bottom: 48 } },
			h(
				'div',
				{ style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingBottom: 16, borderBottom: `2px solid ${INK}` } },
				h('div', { style: { display: 'flex', alignItems: 'center', gap: 14 } }, h('div', { style: { width: 14, height: 14, backgroundColor: ACCENT } }), label('Ask / Anonymous')),
				opts.date || opts.tag
					? h('div', { style: { display: 'flex', gap: 28 } }, opts.date ? label(opts.date) : null, opts.tag ? label(opts.tag, ACCENT) : null)
					: null
			),
			h('div', { style: { display: 'flex', flexDirection: 'column', flexGrow: 1, justifyContent: 'center' } }, ...body),
			h(
				'div',
				{ style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingTop: 20, borderTop: `1.5px solid ${LINE}` } },
				h(
					'div',
					{ style: { display: 'flex', alignItems: 'center', gap: 14 } },
					h('img', { src: logo, width: 44, height: 44 }),
					h('div', { style: { display: 'flex', fontSize: 24, fontWeight: 500, color: INK } }, config.name)
				),
				opts.path
					? // room slugs are case-sensitive, so this one isn't set in capitals
						h('div', { style: { display: 'flex', fontSize: 24, fontWeight: 500, color: ACCENT } }, `${host}/ask/${opts.path}`)
					: label(`${host}/ask`)
			)
		)
	);

	const svg = await satori(tree as Parameters<typeof satori>[0], {
		width: W,
		height: H,
		fonts: [
			{ name: 'Lexend', data: light, weight: 300, style: 'normal' },
			{ name: 'Lexend', data: regular, weight: 400, style: 'normal' },
			{ name: 'Lexend', data: medium, weight: 500, style: 'normal' }
		]
	});
	return new Uint8Array(new Resvg(svg, { fitTo: { mode: 'width', value: W } }).render().asPng());
}
