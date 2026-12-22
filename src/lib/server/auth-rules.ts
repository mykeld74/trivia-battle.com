/** Limits on what people can type into their account and groups. Pure, so they are easy to test. */
import { emailDomain, isPublicMailDomain } from '$lib/email-domains'

export const MAX_NAME_LENGTH = 60

/** Why this display or group name can't be used, or null when it can. */
export function nameProblem(name: unknown): string | null {
	if (typeof name !== 'string' || !name.trim()) return 'Enter a name.'
	if (name.length > MAX_NAME_LENGTH) return `Keep the name to ${MAX_NAME_LENGTH} characters.`
	return null
}

/** A picture may only be removed or set to one this person uploaded here. */
export function isOwnPicture(image: unknown, userId: string): boolean {
	if (image === null || image === undefined) return true
	return typeof image === 'string' && image.startsWith(`/avatars/${userId}/`)
}

export function isValidSlug(slug: unknown): boolean {
	return typeof slug === 'string' && slug !== 'new' && /^[a-z0-9-]{1,60}$/.test(slug)
}

type Editor = { email: string; emailVerified: boolean; siteAdmin: boolean; role: string }

/**
 * Why these group settings can't be saved. Automatic joining puts strangers' accounts in the group
 * and shows their email to it, so an owner may only claim the domain of their own verified address.
 */
export function joinSettingsProblem(metadata: unknown, editor: Editor): string | null {
	if (editor.role !== 'owner') return 'Only the group owner can change these settings.'
	const domains = (metadata as { autoApproveDomains?: unknown } | null)?.autoApproveDomains
	if (domains === undefined) return null
	if (!Array.isArray(domains)) return 'Check the domain list.'
	if (editor.siteAdmin) return null
	const own = editor.emailVerified ? emailDomain(editor.email) : ''
	const allowed = own && !isPublicMailDomain(own) ? own : null
	const refused = domains.find((domain) => domain !== allowed)
	if (refused === undefined) return null
	return allowed
		? `You can only add your own email domain, ${allowed}.`
		: 'To use automatic joining, sign in with a confirmed email address at your own domain.'
}
