// Display labels shared by the /books page and its components.
import type { Status } from '../../../routes/books/+page.server';

export const STATUS_LABEL: Record<Status, string> = {
	read: 'Read',
	reading: 'Reading',
	'gave-up': 'Set aside',
	shared: 'Shared'
};

/** Where a book's own page lives. */
export const bookHref = (key: string) => `/books/${key}`;
