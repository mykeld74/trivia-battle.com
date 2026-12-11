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

/**
 * Email clients ignore most modern CSS, so this sticks to what works everywhere: table layout,
 * inline styles, bgcolor attributes and a table-cell button. Colours are set on every element
 * (never inherited) so clients that recolour for dark mode have little left to guess at.
 */
function renderHtml({ heading, body, action }: AccountEmail): string {
	const font = 'font-family:Helvetica,Arial,sans-serif;'
	const button = action
		? `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:24px 0">
<tr><td align="center" bgcolor="#f5c542" style="background-color:#f5c542;border-radius:8px">
<a href="${escapeHtml(action.url)}" target="_blank" style="${font}display:inline-block;padding:12px 24px;font-size:16px;font-weight:bold;line-height:20px;color:#16131f !important;text-decoration:none !important;border-radius:8px"><span style="color:#16131f;text-decoration:none">${escapeHtml(action.label)}</span></a>
</td></tr></table>
<p style="${font}margin:0;font-size:13px;line-height:19px;color:#6b6680">Or paste this link into your browser:<br><span style="word-break:break-all;color:#6b6680">${escapeHtml(action.url)}</span></p>`
		: ''
	return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light only"><meta name="supported-color-schemes" content="light only">
<title>${escapeHtml(heading)}</title></head>
<body bgcolor="#f4f2f8" style="margin:0;padding:0;background-color:#f4f2f8">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#f4f2f8" style="background-color:#f4f2f8">
<tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="520" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:520px">
<tr><td style="${font}padding:0 0 16px 4px;font-size:15px;font-weight:bold;letter-spacing:1px;color:#16131f">TRIVIA <span style="color:#b8860b">BATTLE</span></td></tr>
<tr><td bgcolor="#ffffff" style="background-color:#ffffff;border-radius:12px;padding:28px">
<h1 style="${font}margin:0 0 12px;font-size:22px;line-height:28px;color:#16131f">${escapeHtml(heading)}</h1>
<p style="${font}margin:0;font-size:16px;line-height:24px;color:#16131f">${escapeHtml(body)}</p>
${button}
</td></tr>
<tr><td style="${font}padding:20px 4px 0;font-size:12px;line-height:18px;color:#6b6680">If you didn't ask for this, you can ignore this email.</td></tr>
</table></td></tr></table></body></html>`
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
