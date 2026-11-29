// Labels, icons and small formatters shared by the /places components.
import {
	UtensilsCrossed,
	Coffee,
	IceCreamCone,
	BedDouble,
	ShoppingBag,
	Gauge,
	Trees,
	Landmark,
	Ticket,
	GraduationCap,
	Church,
	Building2,
	MountainSnow,
	MapPin
} from 'lucide-svelte';
import type { Kind, Place } from '../../../routes/places/+page.server';

export const KINDS: Record<Kind, { label: string; plural: string; icon: typeof MapPin }> = {
	restaurant: { label: 'Restaurant', plural: 'Restaurants', icon: UtensilsCrossed },
	café: { label: 'Café', plural: 'Cafés', icon: Coffee },
	dessert: { label: 'Sweets', plural: 'Sweets', icon: IceCreamCone },
	hotel: { label: 'Hotel', plural: 'Hotels', icon: BedDouble },
	mall: { label: 'Mall', plural: 'Malls', icon: ShoppingBag },
	activity: { label: 'Activity', plural: 'Activities', icon: Gauge },
	park: { label: 'Park', plural: 'Parks', icon: Trees },
	museum: { label: 'Museum', plural: 'Museums', icon: Landmark },
	landmark: { label: 'Landmark', plural: 'Landmarks', icon: Landmark },
	venue: { label: 'Venue', plural: 'Venues', icon: Ticket },
	campus: { label: 'Campus', plural: 'Campuses', icon: GraduationCap },
	church: { label: 'Church', plural: 'Churches', icon: Church },
	city: { label: 'City', plural: 'Cities', icon: Building2 },
	nature: { label: 'Nature', plural: 'Nature', icon: MountainSnow }
};

export const kindOf = (k: string) => KINDS[k as Kind] ?? { label: k, plural: k, icon: MapPin };

export const pinned = (p: Place) => p.lat !== null && p.lng !== null;

/** 9.0270° N, 38.7502° E */
export function coords(p: Place) {
	if (!pinned(p)) return null;
	const lat = p.lat!,
		lng = p.lng!;
	return `${Math.abs(lat).toFixed(4)}° ${lat >= 0 ? 'N' : 'S'}, ${Math.abs(lng).toFixed(4)}° ${lng >= 0 ? 'E' : 'W'}`;
}

export function osmUrl(p: Place) {
	if (!pinned(p)) return `https://www.openstreetmap.org/search?query=${encodeURIComponent(`${p.name}, ${p.city}`)}`;
	return `https://www.openstreetmap.org/?mlat=${p.lat}&mlon=${p.lng}#map=${p.approx ? 15 : 18}/${p.lat}/${p.lng}`;
}

export function googleUrl(p: Place) {
	if (p.gmaps) return p.gmaps;
	const q = p.approx || !pinned(p) ? `${p.name}, ${p.area ? p.area + ', ' : ''}${p.city}` : `${p.lat},${p.lng}`;
	return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;
}

export const tgLabel = (id: number) => `t.me/Dagmawi_Babi/${id}`;

export const firstLine = (p: Place) => {
	for (const post of p.posts) {
		const t = post.segments
			.filter((s) => s[0] !== 'a')
			.map((s) => s[1])
			.join('')
			.replace(/\s+/g, ' ')
			.trim();
		if (t.length > 12) return t;
	}
	return '';
};
