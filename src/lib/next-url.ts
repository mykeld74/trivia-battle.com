/** A post-sign-in destination from `?next=`, limited to paths on this site. */
export function safeNext(raw: string | null | undefined, fallback = '/dashboard'): string {
	if (!raw || !raw.startsWith('/') || raw.startsWith('//') || raw.startsWith('/\\')) return fallback
	return raw
}
