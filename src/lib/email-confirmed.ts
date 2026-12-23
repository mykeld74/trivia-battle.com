/** Marks the page a confirmation link lands on, so the site can say the address is confirmed. */
export const CONFIRMED_PARAM = 'emailConfirmed'

/** Adds the mark to the destination inside Better Auth's verification link. */
export function markConfirmationLink(link: string): string {
	const url = new URL(link)
	const next = new URL(url.searchParams.get('callbackURL') || '/', url.origin)
	next.searchParams.set(CONFIRMED_PARAM, '1')
	url.searchParams.set(
		'callbackURL',
		next.origin === url.origin ? next.pathname + next.search + next.hash : next.href
	)
	return url.href
}

/** True when this page was reached by a confirmation link that worked. */
export function wasJustConfirmed(url: URL): boolean {
	return url.searchParams.has(CONFIRMED_PARAM) && !url.searchParams.has('error')
}
