<script lang="ts">
	import { ArrowRight } from 'lucide-svelte';
	import { Circle } from 'svelte-loading-spinners';
	import TicketQr from './ticket_qr.svelte';

	let { count }: { count: number } = $props();

	// 'Showcasing' and 'Events' are switched off for 2026; add them back here to reopen them
	const TYPES = ['Attending', 'Guest', 'Creator', 'Hackathon'] as const;

	let fullname = $state('');
	let email = $state('');
	let phone = $state('');
	let occupation = $state('');
	let attendanceType = $state('');
	let link = $state('');
	let teammates = $state('');
	let submitting = $state(false);
	let error = $state('');
	let ticketId = $state('');

	function validate() {
		if (fullname.trim().length < 2) return 'Enter your full name.';
		if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return 'Enter a valid email.';
		if (phone.replace(/\D/g, '').length < 8) return 'Enter a valid phone number.';
		if (occupation.trim().length < 2) return 'Enter what you do.';
		if (!attendanceType) return 'Choose how you are coming.';
		if (attendanceType === 'Showcasing' && (!link.trim() || !teammates.trim()))
			return 'Add your project link and teammates.';
		return '';
	}

	async function submit(e: SubmitEvent) {
		e.preventDefault();
		error = validate();
		if (error) return;

		submitting = true;
		try {
			const res = await fetch('/api/register', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({
					rsvp: { fullname, email, phone, occupation, attendanceType, link, teammates }
				})
			});
			const data = await res.json().catch(() => ({}));
			if (!res.ok) {
				error = data.error ?? 'Something went wrong. Try again.';
				return;
			}
			ticketId = data.ticket.id;
		} catch {
			error = 'Could not reach the server. Check your connection and try again.';
		} finally {
			submitting = false;
		}
	}

	function scrollToThankYou(e: MouseEvent) {
		e.preventDefault();
		document.querySelector('#thank_you')?.scrollIntoView({ behavior: 'smooth' });
	}

	const field =
		'w-full border-b border-dashed border-white/50 bg-transparent px-2 py-3 outline-none transition-colors placeholder:text-neutral-500 hover:border-solid focus:border-solid focus:border-white md:w-3/4';
</script>

<div id="registration" class="relative min-h-screen snap-start">
	<div class="flex min-h-screen flex-col justify-center gap-y-5 px-4 py-16 text-left text-white md:px-14">
		{#if ticketId}
			<div class="flex w-fit flex-col items-start gap-4">
				<div class="font-lexend text-5xl">You're in!</div>
				<p class="max-w-md text-sm text-neutral-300">
					Save this QR code, it's your ticket. We've also sent a confirmation to {email}.
				</p>
				<div class="rounded-2xl bg-white p-4 text-black"><TicketQr id={ticketId} /></div>
				<div class="flex flex-wrap items-center gap-4">
					<a href="/meetup/{ticketId}" class="text-sm font-semibold uppercase hover:text-emerald-400">Open my ticket</a>
					<a
						href="#thank_you"
						onclick={scrollToThankYou}
						class="flex w-fit items-center gap-x-1 rounded-full bg-white py-2 pr-4 pl-6 font-semibold text-black uppercase transition-all hover:gap-x-2 hover:bg-emerald-500 hover:pr-3"
					>
						Continue <ArrowRight size={20} />
					</a>
				</div>
			</div>
		{:else}
			<form class="flex flex-col gap-y-4" onsubmit={submit} novalidate>
				<h2 class="font-lexend text-2xl font-semibold">Register</h2>

				<label class="sr-only" for="rsvp-name">Full name</label>
				<input id="rsvp-name" bind:value={fullname} autocomplete="name" maxlength="80" required placeholder="Full name (eg. Dagmawi Babi)" class={field} />
				<label class="sr-only" for="rsvp-email">Email</label>
				<input id="rsvp-email" type="email" bind:value={email} autocomplete="email" maxlength="160" required placeholder="Email (eg. babi@gmail.com)" class={field} />
				<label class="sr-only" for="rsvp-phone">Phone number</label>
				<input id="rsvp-phone" type="tel" bind:value={phone} autocomplete="tel" maxlength="30" required placeholder="Phone number (eg. 0912345678)" class={field} />
				<label class="sr-only" for="rsvp-occupation">Occupation</label>
				<input id="rsvp-occupation" bind:value={occupation} autocomplete="organization-title" maxlength="80" required placeholder="Occupation (eg. Software Engineer, Google)" class={field} />

				<fieldset class="mt-3 w-full md:w-3/4">
					<legend class="mb-2 text-sm text-neutral-400">I'm coming as</legend>
					<div class="grid grid-cols-2 gap-1 sm:grid-cols-4">
						{#each TYPES as type}
							<label
								class="cursor-pointer border border-dashed py-2 text-center text-sm transition-all hover:border-solid hover:bg-neutral-700 has-checked:border-solid has-checked:bg-white has-checked:font-semibold has-checked:text-black has-focus-visible:ring-2 has-focus-visible:ring-emerald-500"
							>
								<input type="radio" name="attendanceType" value={type} bind:group={attendanceType} class="sr-only" />
								{type}
							</label>
						{/each}
					</div>
				</fieldset>

				{#if attendanceType === 'Showcasing'}
					<input bind:value={link} type="url" placeholder="Project link (website, GitHub, App Store…)" class={field} />
					<input bind:value={teammates} placeholder="Teammates coming (eg. John Doe, Jane Doe)" class={field} />
				{/if}

				{#if error}
					<p class="text-sm text-red-300" role="alert">{error}</p>
				{/if}

				<div class="mt-3 flex flex-col items-start gap-x-4 gap-y-4 md:flex-row md:items-center">
					<button
						type="submit"
						disabled={submitting}
						class="flex w-fit cursor-pointer items-center gap-x-1 rounded-full bg-white py-2 pr-4 pl-6 font-semibold text-black uppercase transition-all hover:gap-x-2 hover:bg-emerald-500 hover:pr-3 disabled:cursor-wait disabled:opacity-70"
					>
						{#if submitting}
							Registering <Circle size={18} color="black" />
						{:else}
							Register <ArrowRight size={20} />
						{/if}
					</button>
					<p class="text-sm text-neutral-500">{count} people have registered so far</p>
				</div>
			</form>
		{/if}
	</div>
</div>
