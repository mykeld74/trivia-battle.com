import { beforeEach, describe, expect, it, vi } from 'vitest'
import { sendAdminEmail } from './email'
import { sendSignUpDigest } from './signup-digest'

const rows = vi.hoisted(() => ({ value: [] as object[] }))
vi.mock('./email', () => ({ sendAdminEmail: vi.fn() }))
vi.mock('$lib/db', () => ({
	db: { select: () => ({ from: () => ({ where: () => ({ orderBy: () => rows.value }) }) }) }
}))

const put = vi.fn()
const bucket = { get: async () => null, put } as unknown as R2Bucket
const now = new Date('2026-12-28T15:00:00Z')

describe('sendSignUpDigest', () => {
	beforeEach(() => {
		vi.mocked(sendAdminEmail).mockReset()
		put.mockReset()
	})

	it('lists everyone in one email and remembers when it was sent', async () => {
		rows.value = [
			{ name: 'Sam', email: 'sam@example.com', emailVerified: true },
			{ name: '', email: 'kim@example.com', emailVerified: false }
		]
		expect(await sendSignUpDigest(bucket, 'https://example.com', now)).toBe(2)
		expect(sendAdminEmail).toHaveBeenCalledTimes(1)
		const [{ details }] = vi.mocked(sendAdminEmail).mock.calls[0]
		expect(details).toContainEqual(['(no name)', 'kim@example.com (not confirmed)'])
		expect(put).toHaveBeenCalledWith(expect.any(String), now.toISOString())
	})

	it('sends nothing when nobody signed up', async () => {
		rows.value = []
		await sendSignUpDigest(bucket, 'https://example.com', now)
		expect(sendAdminEmail).not.toHaveBeenCalled()
	})

	it('keeps the old time when the email fails, so nobody is missed', async () => {
		rows.value = [{ name: 'Sam', email: 'sam@example.com', emailVerified: true }]
		vi.mocked(sendAdminEmail).mockRejectedValue(new Error('Resend is down'))
		await expect(sendSignUpDigest(bucket, 'https://example.com', now)).rejects.toThrow()
		expect(put).not.toHaveBeenCalled()
	})
})
