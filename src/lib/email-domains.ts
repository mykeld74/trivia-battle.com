/** Mailbox providers anyone can sign up with, so they can never grant automatic membership. */
const PUBLIC_MAIL_DOMAINS = new Set([
	'gmail.com',
	'googlemail.com',
	'yahoo.com',
	'ymail.com',
	'outlook.com',
	'hotmail.com',
	'live.com',
	'msn.com',
	'icloud.com',
	'me.com',
	'mac.com',
	'aol.com',
	'proton.me',
	'protonmail.com',
	'gmx.com',
	'mail.com',
	'zoho.com'
])

/** Cleans a comma- or space-separated list into unique lowercase domains. */
export function parseDomains(text: string): string[] {
	const domains = text
		.split(/[\s,;]+/)
		.map((entry) => entry.trim().toLowerCase().replace(/^@/, ''))
		.filter((entry) =>
			/^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/.test(entry)
		)
	return [...new Set(domains)]
}

export const isPublicMailDomain = (domain: string): boolean => PUBLIC_MAIL_DOMAINS.has(domain)

export const emailDomain = (email: string): string => email.toLowerCase().split('@').at(-1) ?? ''
