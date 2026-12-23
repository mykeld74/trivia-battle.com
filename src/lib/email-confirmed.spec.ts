import { describe, expect, it } from 'vitest'
import { markConfirmationLink, wasJustConfirmed } from './email-confirmed'

const link = (callback: string) =>
	`https://example.test/api/auth/verify-email?token=abc&callbackURL=${encodeURIComponent(callback)}`
const callbackOf = (url: string) => new URL(url).searchParams.get('callbackURL')

describe('email confirmation links', () => {
	it('marks the destination and keeps what was already there', () => {
		const marked = markConfirmationLink(link('/accept-invitation/1?x=y'))
		expect(callbackOf(marked)).toBe('/accept-invitation/1?x=y&emailConfirmed=1')
		expect(new URL(marked).searchParams.get('token')).toBe('abc')
	})

	it('only counts a link that worked', () => {
		expect(wasJustConfirmed(new URL('https://example.test/?emailConfirmed=1'))).toBe(true)
		expect(
			wasJustConfirmed(new URL('https://example.test/?emailConfirmed=1&error=token_expired'))
		).toBe(false)
		expect(wasJustConfirmed(new URL('https://example.test/'))).toBe(false)
	})
})
