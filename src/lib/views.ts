// Client side of the page view counter (/api/views). Blog pages are prerendered, so counts are
// fetched in the browser. A browser counts once per page per day; later visits only read.

const SEEN = 'views-seen';
const DAY = 24 * 60 * 60 * 1000;

const readSeen = (): Record<string, number> => {
	try {
		return JSON.parse(localStorage.getItem(SEEN) ?? '{}');
	} catch {
		return {};
	}
};

/** Counts this visit (at most once a day per browser) and returns the page's total, or null. */
export async function trackView(key: string): Promise<number | null> {
	const seen = readSeen();
	const now = Date.now();
	try {
		if (seen[key] && now - seen[key] < DAY) {
			return (await getViews([key]))[key] ?? null;
		}
		const res = await fetch('/api/views', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ key })
		});
		if (!res.ok) return null;
		const { views } = await res.json();
		seen[key] = now;
		localStorage.setItem(SEEN, JSON.stringify(seen));
		return views;
	} catch {
		return null;
	}
}

/** Totals for several pages at once; pages never visited come back as 0. */
export async function getViews(keys: string[]): Promise<Record<string, number>> {
	if (!keys.length) return {};
	try {
		const res = await fetch(`/api/views?keys=${encodeURIComponent(keys.join(','))}`);
		if (!res.ok) return {};
		return (await res.json()).counts ?? {};
	} catch {
		return {};
	}
}

export const formatViews = (n: number) =>
	`${n.toLocaleString('en-US')} ${n === 1 ? 'view' : 'views'}`;
