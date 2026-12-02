// Keeps an open /ask page current: re-runs a refresh when the tab comes back into view and on a
// gentle interval while it's visible, so answers show up without a manual reload.
import { onMount } from 'svelte';

export function live(refresh: () => unknown, everyMs = 15_000) {
	onMount(() => {
		let last = Date.now();
		const run = () => {
			if (document.visibilityState !== 'visible') return;
			last = Date.now();
			refresh();
		};
		// coming back to the tab: refresh at once if it's been a moment
		const onShow = () => Date.now() - last > 2_000 && run();
		const t = setInterval(run, everyMs);
		document.addEventListener('visibilitychange', onShow);
		window.addEventListener('focus', onShow);
		return () => {
			clearInterval(t);
			document.removeEventListener('visibilitychange', onShow);
			window.removeEventListener('focus', onShow);
		};
	});
}
