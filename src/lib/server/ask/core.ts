// Shared rules for /ask: validation, receipts, proof-of-work, aliases, admin session.
import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import { env } from '$env/dynamic/private';
import { error, type Cookies } from '@sveltejs/kit';
import { POW_BITS, POW_WINDOW_MIN, powInput, leadingZeroBits, aliasFrom } from '$lib/ask/shared';

export const sha256hex = (s: string) => createHash('sha256').update(s).digest('hex');

/** An asker secret: 32 random bytes as base64url (43 chars). */
export const isSecret = (s: unknown): s is string => typeof s === 'string' && /^[A-Za-z0-9_-]{43}$/.test(s);
export const isReceipt = (s: unknown): s is string => typeof s === 'string' && /^[0-9a-f]{64}$/.test(s);
export const isSlug = (s: unknown): s is string => typeof s === 'string' && /^[A-Za-z0-9_-]{4,24}$/.test(s);
export const isId = isSlug;

export function cleanText(s: unknown, max: number) {
	if (typeof s !== 'string') return null;
	// strip control chars except newlines/tabs, collapse runs of blank lines
	const t = s.replace(/[\u0000-\u0008\u000B-\u001F\u007F]/g, '').replace(/\n{3,}/g, '\n\n').trim();
	return t && t.length <= max ? t : null;
}

/**
 * Anti-spam without identifying anyone: instead of rate-limiting by IP (which means
 * keeping IPs), every question carries a small proof-of-work tied to its own text and
 * the current minute. Cheap for one honest question, expensive for a flood.
 */
export function checkPow(room: string, text: string, minute: unknown, nonce: unknown) {
	if (typeof minute !== 'number' || typeof nonce !== 'number' || !Number.isSafeInteger(nonce)) return false;
	const now = Math.floor(Date.now() / 60_000);
	if (minute < now - POW_WINDOW_MIN || minute > now + 1) return false;
	const digest = createHash('sha256').update(powInput(room, minute, text, nonce)).digest();
	return leadingZeroBits(digest) >= POW_BITS;
}

/** What the owner sees for an asker who opted into a stable alias. Derived, never stored. */
export const aliasOf = (receipt: string) => aliasFrom(createHash('sha256').update('alias|' + receipt).digest());

// ---------- admin ----------

const COOKIE = 'ask_admin';

function sessionValue() {
	const token = env.ASK_ADMIN_TOKEN;
	if (!token || token.length < 16) return null;
	return createHmac('sha256', token).update('ask-admin-session-v1').digest('base64url');
}

const safeEq = (a: string, b: string) => {
	const x = Buffer.from(a);
	const y = Buffer.from(b);
	return x.length === y.length && timingSafeEqual(x, y);
};

export function isAdmin(cookies: Cookies) {
	const want = sessionValue();
	const got = cookies.get(COOKIE);
	return !!want && !!got && safeEq(got, want);
}

export function requireAdmin(cookies: Cookies) {
	if (!isAdmin(cookies)) error(401, 'Not signed in');
}

export function login(cookies: Cookies, token: string, secure: boolean) {
	const real = env.ASK_ADMIN_TOKEN;
	const want = sessionValue();
	if (!real || !want || !safeEq(token, real)) return false;
	cookies.set(COOKIE, want, { path: '/', httpOnly: true, sameSite: 'strict', secure, maxAge: 60 * 60 * 24 * 30 });
	return true;
}

export const logout = (cookies: Cookies) => cookies.delete(COOKIE, { path: '/' });

/** Responses that touch an asker's questions must never be cached anywhere. */
export const PRIVATE_HEADERS = {
	'cache-control': 'no-store, private',
	'referrer-policy': 'no-referrer'
};
