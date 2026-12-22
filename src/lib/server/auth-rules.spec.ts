import { describe, expect, it } from 'vitest'
import { safeNext } from '$lib/next-url'
import { isOwnPicture, isValidSlug, joinSettingsProblem, nameProblem } from './auth-rules'

const owner = { email: 'a@acme.com', emailVerified: true, siteAdmin: false, role: 'owner' }

describe('automatic joining settings', () => {
	it('lets an owner claim only their own confirmed domain', () => {
		expect(joinSettingsProblem({ autoApproveDomains: ['acme.com'] }, owner)).toBeNull()
		expect(joinSettingsProblem({ autoApproveDomains: ['other.com'] }, owner)).toContain('acme.com')
		expect(
			joinSettingsProblem({ autoApproveDomains: ['acme.com'] }, { ...owner, emailVerified: false })
		).not.toBeNull()
	})

	it('is for owners only', () => {
		expect(joinSettingsProblem({}, { ...owner, role: 'admin' })).not.toBeNull()
	})
})

describe('typed values', () => {
	it('limits names, pictures and addresses', () => {
		expect(nameProblem('x'.repeat(61))).not.toBeNull()
		expect(isOwnPicture('https://tracker.example/p.png', 'u1')).toBe(false)
		expect(isOwnPicture('/avatars/u1/a.webp', 'u1')).toBe(true)
		expect(isValidSlug('new')).toBe(false)
		expect(isValidSlug('../admin')).toBe(false)
	})

	it('keeps the after-sign-in destination on this site', () => {
		expect(safeNext('/\t/evil.example')).toBe('/dashboard')
		expect(safeNext('//evil.example')).toBe('/dashboard')
		expect(safeNext('/orgs/a')).toBe('/orgs/a')
	})
})
