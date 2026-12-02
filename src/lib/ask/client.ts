// Browser side of /ask anonymity.
//
// There is no account and no persistent id. Each question is sealed with a fresh random
// secret that only this browser keeps; the server stores sha256(secret). That hash is the
// only thing tying a question to anyone, and two questions sealed with different secrets
// can't be linked to each other — the "id" changes with every question.
//
// An asker can opt out of that ("keep one alias"): their questions then share one secret,
// so the owner sees them as a single pseudonymous voice (e.g. "quiet-otter-42") and can
// follow a conversation. It's still not tied to a person, only to this browser.
//
// The vault keeps secrets only — no rooms, texts or times — so the device holds as little as possible.
import { browser } from '$app/environment';
import { POW_BITS, leadingZeroBits, powInput, aliasFrom, type MyQuestion } from './shared';

const KEY = 'ask-vault-v1';

export interface Vault {
	mode: 'rotate' | 'stable';
	stable: string | null;
	keys: string[]; // one-time secrets, and any retired stable secrets
}

const empty = (): Vault => ({ mode: 'rotate', stable: null, keys: [] });

export function loadVault(): Vault {
	if (!browser) return empty();
	try {
		const v = JSON.parse(localStorage.getItem(KEY) ?? 'null');
		if (v && Array.isArray(v.keys)) return { mode: v.mode === 'stable' ? 'stable' : 'rotate', stable: v.stable ?? null, keys: v.keys };
	} catch {
		/* fall through */
	}
	return empty();
}

export function saveVault(v: Vault) {
	if (v.keys.length === 0 && !v.stable && v.mode === 'rotate') localStorage.removeItem(KEY);
	else localStorage.setItem(KEY, JSON.stringify(v));
}

export const allSecrets = (v: Vault) => [...new Set([...(v.stable ? [v.stable] : []), ...v.keys])];

export function newSecret() {
	const b = crypto.getRandomValues(new Uint8Array(32));
	return btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

const enc = new TextEncoder();
const digest = async (s: string) => new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(s)));
const hex = (b: Uint8Array) => [...b].map((x) => x.toString(16).padStart(2, '0')).join('');

export const receiptOf = async (secret: string) => hex(await digest(secret));

/** The alias the owner would see for a stable secret — computed the same way the server does. */
export async function aliasForSecret(secret: string) {
	return aliasFrom(await digest('alias|' + (await receiptOf(secret))));
}

/** Solve the anti-spam puzzle for this exact question. */
export async function solvePow(room: string, text: string, onProgress?: (tries: number) => void) {
	const minute = Math.floor(Date.now() / 60_000);
	const BATCH = 512;
	for (let base = 0; ; base += BATCH) {
		const tries = Array.from({ length: BATCH }, (_, i) => base + i);
		const hashes = await Promise.all(tries.map((n) => digest(powInput(room, minute, text, n))));
		const hit = hashes.findIndex((h) => leadingZeroBits(h) >= POW_BITS);
		if (hit >= 0) return { minute, nonce: base + hit };
		onProgress?.(base + BATCH);
	}
}

async function api<T>(url: string, method: string, body: unknown): Promise<T> {
	const res = await fetch(url, {
		method,
		headers: { 'content-type': 'application/json' },
		body: JSON.stringify(body),
		credentials: 'omit',
		cache: 'no-store',
		referrerPolicy: 'no-referrer'
	});
	const data = await res.json().catch(() => ({}));
	if (!res.ok) throw new Error(data?.message ?? 'Something went wrong');
	return data as T;
}

/** Seal and send a question. Returns the updated vault (already saved). */
export async function sendQuestion(room: string, text: string, onProgress?: (tries: number) => void) {
	const v = loadVault();
	let secret: string;
	if (v.mode === 'stable') {
		if (!v.stable) v.stable = newSecret();
		secret = v.stable;
	} else {
		secret = newSecret();
	}
	const { minute, nonce } = await solvePow(room, text, onProgress);
	await api('/api/ask/questions', 'POST', {
		room,
		text,
		receipt: await receiptOf(secret),
		stable: v.mode === 'stable',
		minute,
		nonce
	});
	// only remember the secret once the question really exists
	if (v.mode === 'rotate') v.keys.push(secret);
	saveVault(v);
	return v;
}

export async function fetchMine(): Promise<MyQuestion[]> {
	const secrets = allSecrets(loadVault());
	if (!secrets.length) return [];
	return (await api<{ questions: MyQuestion[] }>('/api/ask/mine', 'POST', { secrets })).questions;
}

/** Take back one question. */
export async function retract(id: string) {
	await api('/api/ask/mine', 'DELETE', { secrets: allSecrets(loadVault()), id });
}

export function setMode(mode: Vault['mode']) {
	const v = loadVault();
	v.mode = mode;
	saveVault(v);
	return v;
}

/** Retire the current alias: later questions get a new one; old ones stay readable here. */
export function newAlias() {
	const v = loadVault();
	if (v.stable) v.keys.push(v.stable);
	v.stable = newSecret();
	saveVault(v);
	return v;
}

export function forgetAll() {
	localStorage.removeItem(KEY);
	return empty();
}
