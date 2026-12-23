import { beforeEach, describe, expect, it, vi } from 'vitest'
import { sendAdminEmail } from './email'
import { notifyNewSignUp } from './signup-notice'

vi.mock('./email', () => ({ sendAdminEmail: vi.fn() }))

const user = { id: 'u1', name: 'Sam', email: 'sam@example.com', emailVerified: false }

describe('notifyNewSignUp', () => {
	beforeEach(() => {
		vi.mocked(sendAdminEmail).mockReset()
	})

	it('sends the new account’s details with a link to it', async () => {
		await notifyNewSignUp(user, 'https://example.com')
		const [{ details, action }] = vi.mocked(sendAdminEmail).mock.calls[0]
		expect(details).toContainEqual(['Email', 'sam@example.com'])
		expect(action?.url).toBe('https://example.com/admin/users/u1')
	})

	it('never fails the sign-up when the email can’t be sent', async () => {
		vi.mocked(sendAdminEmail).mockRejectedValue(new Error('Resend is down'))
		vi.spyOn(console, 'error').mockImplementation(() => {})
		await expect(notifyNewSignUp(user, 'https://example.com')).resolves.toBeUndefined()
	})
})
