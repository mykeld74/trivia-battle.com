import { sendAdminEmail } from './email'

type NewUser = { id: string; name: string; email: string; emailVerified: boolean }

/**
 * Tells the site's admin that somebody new has signed up. A failure is only logged: the account
 * already exists by now, and the person signing up shouldn't see an error because of this.
 */
export async function notifyNewSignUp(user: NewUser, siteOrigin: string): Promise<void> {
	try {
		await sendAdminEmail({
			subject: '[Trivia Battle] New sign-up',
			heading: 'New sign-up',
			details: [
				['Name', user.name || '(none)'],
				['Email', user.email],
				['Email confirmed', user.emailVerified ? 'yes' : 'not yet']
			],
			action: { label: 'View account', url: `${siteOrigin}/admin/users/${user.id}` }
		})
	} catch (cause) {
		console.error('Sending the new sign-up notice failed:', cause)
	}
}
