/**
 * Sends account emails and contact form reports through Resend (https://resend.com/docs/api-reference/emails/send-email).
 * Without RESEND_API_KEY (local development) the email is printed to the server console instead,
 * so links can still be followed.
 */
import { env } from '$env/dynamic/private'
import { renderHtml, renderText, type EmailContent } from './email-template'

type AccountEmail = Pick<EmailContent, 'heading' | 'body' | 'action'> & {
	to: string
	subject: string
}
type AdminEmail = Omit<EmailContent, 'footer'> & { subject: string; replyTo?: string }

const DEFAULT_FROM = 'Trivia Battle <no-reply@trivia-battle.com>'
const UNMONITORED = 'This is an unmonitored mailbox, so replies won’t be seen.'

type Message = {
	to: string
	subject: string
	text: string
	html?: string
	replyTo?: string
}

async function deliver({ replyTo, to, ...message }: Message): Promise<void> {
	const response = await fetch('https://api.resend.com/emails', {
		method: 'POST',
		headers: {
			authorization: `Bearer ${env.RESEND_API_KEY}`,
			'content-type': 'application/json'
		},
		body: JSON.stringify({
			from: env.EMAIL_FROM || DEFAULT_FROM,
			to: [to],
			reply_to: replyTo,
			...message
		})
	})
	if (!response.ok) {
		throw new Error(`Resend refused the email (${response.status}): ${await response.text()}`)
	}
}

export async function sendAccountEmail({ to, subject, ...email }: AccountEmail): Promise<void> {
	if (!env.RESEND_API_KEY) {
		console.info(`[email] To ${to}: ${subject}${email.action ? `\n  ${email.action.url}` : ''}`)
		return
	}
	const content = {
		...email,
		footer: `${UNMONITORED} If you didn’t expect this email, you can ignore it.`
	}
	await deliver({ to, subject, html: renderHtml(content), text: renderText(content) })
}

/**
 * Emails the people who run the site: contact form reports and new sign-ups. With replyTo,
 * replying goes to whoever wrote it.
 */
export async function sendAdminEmail({ subject, replyTo, ...email }: AdminEmail): Promise<void> {
	// CONTACT_EMAIL if set, otherwise the first site admin.
	const to = env.CONTACT_EMAIL || env.ADMIN_EMAILS?.split(',')[0]?.trim()
	const note = replyTo ? 'Replying goes to the person who wrote this.' : UNMONITORED
	const content = { ...email, footer: `Sent by Trivia Battle to the site’s admin. ${note}` }
	const text = renderText(content)
	if (!env.RESEND_API_KEY) {
		console.info(`[email] To ${to || '(no recipient)'}: ${subject}\n${text}`)
		return
	}
	if (!to) throw new Error('Set CONTACT_EMAIL or ADMIN_EMAILS to receive site emails')
	await deliver({ to, subject, replyTo, html: renderHtml(content), text })
}
