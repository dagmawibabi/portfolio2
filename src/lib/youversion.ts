// Bible versions from the YouVersion Platform API, for the ones HelloAO can't offer (NIV, the
// New Amharic Standard Version). Each has a publisher licence to accept at
// platform.youversion.com; the API lists only what our app key may show, so a version appears
// here by itself once its licence is accepted.
//
// Responses are left to the browser's HTTP cache: YouVersion allows reuse only for as long as
// its Cache-Control says.
import { env } from '$env/dynamic/public';
import type { Block, Line, Version } from './psalms';

const API = 'https://api.youversion.com/v1';
const PREFIX = 'yv:';

// Already offered through HelloAO, or (42, Catholic Public Domain) numbered the Vulgate way,
// which would put most psalms on the wrong day.
const SKIP = new Set([12, 42, 206, 1932, 2660, 3034]);

type Bible = {
	id: number;
	title: string;
	localized_title: string | null;
	localized_abbreviation: string | null;
	copyright: string | null;
	promotional_content: string | null;
	books: string[];
};

export const isYouVersion = (id: string) => /^yv:\d+$/.test(id);

async function get<T>(path: string): Promise<T | null> {
	const res = await fetch(`${API}/${path}`, {
		headers: { 'X-YVP-App-Key': env.PUBLIC_YOUVERSION_APP_KEY ?? '' },
		signal: AbortSignal.timeout(20000)
	});
	if (res.status === 204) return null; // nothing in this language
	if (!res.ok) throw new Error(`YouVersion answered ${res.status}`);
	return res.json();
}

/** The versions our key may show in one language. */
export async function listVersions(lang: string): Promise<Version[]> {
	if (!env.PUBLIC_YOUVERSION_APP_KEY) return [];
	const list = await get<{ data: Bible[] }>(`bibles?language_ranges[]=${lang}&page_size=99`);
	return (list?.data ?? [])
		.filter((b) => b.books.includes('PSA') && !SKIP.has(b.id))
		.map((b) => ({
			id: PREFIX + b.id,
			name: b.localized_title || b.title,
			short: b.localized_abbreviation ?? undefined,
			lang
		}));
}

export async function loadYouVersionPsalm(version: string, psalm: number) {
	const id = version.slice(PREFIX.length);
	const [passage, bible] = await Promise.all([
		get<{ content: string }>(
			`bibles/${id}/passages/PSA.${psalm}?format=html&include_headings=true`
		),
		get<Bible>(`bibles/${id}`)
	]);
	if (!passage || !bible) throw new Error('YouVersion sent no text');
	const notice =
		bible.copyright?.trim() ||
		bible.promotional_content?.trim() ||
		`${bible.localized_title || bible.title}, from YouVersion.`;
	return { blocks: parse(passage.content), notice };
}

/** Reads YouVersion's passage HTML (one <div> per line, USFM class names) as plain text. */
function parse(html: string): Block[] {
	const root = new DOMParser().parseFromString(html, 'text/html').body.firstElementChild;
	const blocks: Block[] = [];
	let verse: Extract<Block, { type: 'verse' }> | null = null;

	for (const div of root?.children ?? []) {
		const style = div.classList[0] ?? '';
		if (style === 'b') {
			blocks.push({ type: 'break' });
			continue;
		}

		// Split the line wherever a new verse starts inside it
		const parts: { number: string | null; text: string }[] = [{ number: null, text: '' }];
		const walk = (node: Node) => {
			if (node instanceof Element) {
				if (node.classList.contains('yv-n')) return; // footnote
				if (node.classList.contains('yv-vlbl')) {
					parts.push({ number: node.textContent!.trim(), text: '' });
					return;
				}
				// "nd" marks the divine name, printed as LORD
				if (node.classList.contains('nd')) {
					parts.at(-1)!.text += node.textContent!.toUpperCase();
					return;
				}
				node.childNodes.forEach(walk);
			} else {
				parts.at(-1)!.text += node.textContent ?? '';
			}
		};
		div.childNodes.forEach(walk);

		const isHeading = div.classList.contains('yv-h');
		const isTitle = style === 'd';
		for (const part of parts) {
			const text = part.text.replace(/\s+/g, ' ').trim();
			if (part.number !== null) {
				verse = { type: 'verse', number: part.number, lines: [] };
				blocks.push(verse);
			}
			if (!text) continue;
			if (part.number === null && (isHeading || isTitle)) {
				const main = /^(ms|s|qa)/.test(style);
				blocks.push({ type: main ? 'heading' : 'subtitle', text });
				continue;
			}
			// A verse that carries on after a heading gets a new, unnumbered block
			if (!verse || blocks.at(-1)!.type === 'heading' || blocks.at(-1)!.type === 'subtitle') {
				verse = { type: 'verse', number: '', lines: [] };
				blocks.push(verse);
			}
			const line: Line = { text, indent: /^(q[23r]|qm[23]|li2)$/.test(style), aside: isTitle };
			verse.lines.push(line);
		}
	}
	return blocks;
}
