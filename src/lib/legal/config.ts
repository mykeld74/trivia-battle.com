/**
 * Who runs Trivia Battle, as named in the Terms of Use and Privacy Policy.
 * Check these before publishing: the legal pages read every value from here.
 */
export const LEGAL = {
	siteName: 'Trivia Battle',
	domain: 'trivia-battle.com',
	operator: 'Big Bearded Dev',
	contactEmail: 'support@trivia-battle.com',
	governingState: 'Colorado',
	effectiveDate: 'December 10, 2026'
} as const

/** A paragraph (inline links as [text](https://…)) or a bulleted list. */
export type LegalBlock = string | { list: string[] }

export type LegalSection = {
	heading: string
	blocks: LegalBlock[]
}

export type LegalDocument = {
	slug: 'terms' | 'privacy'
	title: string
	updated: string
	summary: string
	sections: LegalSection[]
}
