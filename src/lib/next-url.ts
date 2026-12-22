/** A post-sign-in destination from `?next=`, limited to paths on this site. */
export function safeNext(raw: string | null | undefined, fallback = '/dashboard'): string {
	if (!raw || !raw.startsWith('/') || raw.startsWith('//') || raw.startsWith('/\\')) return fallback
	// Browsers drop tabs and line breaks, which would turn "/<tab>/other.site" into "//other.site".
	// eslint-disable-next-line no-control-regex
	if (/[\u0000-\u001f\u007f]/.test(raw)) return fallback
	return raw
}
