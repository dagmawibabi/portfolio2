import { fail, redirect } from '@sveltejs/kit';
import { isAdmin, login, logout } from '$lib/server/ask/core';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ cookies, setHeaders }) => {
	setHeaders({ 'cache-control': 'no-store', 'x-robots-tag': 'noindex' });
	return { admin: isAdmin(cookies) };
};

export const actions: Actions = {
	login: async ({ request, cookies, url }) => {
		const token = String((await request.formData()).get('token') ?? '');
		if (!login(cookies, token, url.protocol === 'https:')) return fail(401, { wrong: true });
		redirect(303, '/ask/admin');
	},
	logout: async ({ cookies }) => {
		logout(cookies);
		redirect(303, '/ask/admin');
	}
};
