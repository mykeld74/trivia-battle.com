/**
 * Sends account emails through Resend (https://resend.com/docs/api-reference/emails/send-email).
 * Without RESEND_API_KEY (local development) the email is printed to the server console instead,
 * so links can still be followed.
 */
import { env } from '$env/dynamic/private'

type AccountEmail = { to: string; subject: string; heading: string; body: string; action?: Action }
type Action = { label: string; url: string }

const DEFAULT_FROM = 'Trivia Battle <no-reply@trivia-battle.com>'

function escapeHtml(text: string): string {
	return text.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`)
}

function renderHtml({ heading, body, action }: AccountEmail): string {
	const button = action
		? `<p style="margin:28px 0"><a href="${escapeHtml(action.url)}" style="background:#f5c542;color:#16131f;padding:12px 22px;border-radius:8px;font-weight:700;text-decoration:none">${escapeHtml(action.label)}</a></p>
<p style="color:#6b6680;font-size:13px">Or paste this link into your browser:<br>${escapeHtml(action.url)}</p>`
		: ''
	return `<!doctype html><html><body style="margin:0;background:#f4f2f8;font-family:system-ui,sans-serif;color:#16131f">
<div style="max-width:520px;margin:0 auto;padding:32px 24px">
<p style="font-weight:800;letter-spacing:.04em">TRIVIA <span style="color:#c99a12">BATTLE</span></p>
<div style="background:#fff;border-radius:12px;padding:28px">
<h1 style="font-size:22px;margin:0 0 12px">${escapeHtml(heading)}</h1>
<p style="line-height:1.5">${escapeHtml(body)}</p>${button}
</div>
<p style="color:#6b6680;font-size:12px;margin-top:20px">If you didn't ask for this, you can ignore this email.</p>
</div></body></html>`
}

function renderText({ heading, body, action }: AccountEmail): string {
	return [heading, '', body, action ? `\n${action.label}: ${action.url}` : ''].join('\n')
}

export async function sendAccountEmail(email: AccountEmail): Promise<void> {
	if (!env.RESEND_API_KEY) {
		console.info(
			`[email] To ${email.to}: ${email.subject}${email.action ? `\n  ${email.action.url}` : ''}`
		)
		return
	}
	const response = await fetch('https://api.resend.com/emails', {
		method: 'POST',
		headers: {
			authorization: `Bearer ${env.RESEND_API_KEY}`,
			'content-type': 'application/json'
		},
		body: JSON.stringify({
			from: env.EMAIL_FROM || DEFAULT_FROM,
			to: [email.to],
			subject: email.subject,
			html: renderHtml(email),
			text: renderText(email)
		})
	})
	if (!response.ok) {
		throw new Error(`Resend refused the email (${response.status}): ${await response.text()}`)
	}
}
