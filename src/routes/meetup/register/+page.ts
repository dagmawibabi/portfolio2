export async function load({ fetch }) {
	const res = await fetch('/api/register');
	const { rsvpCount } = res.ok ? await res.json() : { rsvpCount: 0 };
	return { rsvpCount: rsvpCount as number };
}
