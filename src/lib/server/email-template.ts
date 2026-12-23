/**
 * The look of every email the site sends. Email clients ignore most modern CSS, so this sticks to
 * what works everywhere: table layout, inline styles, bgcolor attributes and a table-cell button.
 * Colours are set on every element (never inherited) so clients that recolour for dark mode have
 * little left to guess at. Everything passed in is escaped here, including what strangers typed.
 */

export type EmailContent = {
	heading: string
	body?: string
	/** Label and value pairs, shown as a list. */
	details?: [label: string, value: string][]
	/** Somebody's own words, shown in a panel with their line breaks kept. */
	message?: string
	action?: { label: string; url: string }
	footer: string
}

// Always the live site: a mail client can't load an image from a developer's computer.
const LOGO_URL = 'https://trivia-battle.com/email-logo.png'
const FONT = 'font-family:Helvetica,Arial,sans-serif;'
const INK = `class="ink" style="${FONT}color:#141218;`
const MUTED = `class="muted" style="${FONT}color:#625b6b;`

const DARK_STYLES = `:root{color-scheme:light dark;supported-color-schemes:light dark}
.ink a{color:inherit !important}
@media (prefers-color-scheme:dark){
.bg{background-color:#0f0e13 !important}
.card{background-color:#1f1d27 !important;border-color:#2e2b38 !important;border-top-color:#ffc83d !important}
.panel{background-color:#17161d !important}
.ink,.ink *{color:#f5efe3 !important}
.muted,.muted *{color:#a39fb0 !important}
.gold{color:#ffc83d !important}
.btn{background-color:#ffc83d !important;background-image:linear-gradient(#ffc83d,#ffc83d) !important}
.btn a,.btn span{color:#0f0e13 !important}
}
[data-ogsc] .ink,[data-ogsc] .ink *{color:#f5efe3 !important}
[data-ogsc] .muted,[data-ogsc] .muted *{color:#a39fb0 !important}
[data-ogsc] .gold{color:#ffc83d !important}
[data-ogsb] .btn{background-color:#ffc83d !important}
[data-ogsc] .btn a,[data-ogsc] .btn span{color:#0f0e13 !important}`

function escapeHtml(text: string): string {
	return text.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`)
}

function paragraph(text: string): string {
	return `<p ${INK}margin:0;font-size:16px;line-height:24px">${escapeHtml(text)}</p>`
}

function detailList(details: [string, string][]): string {
	const rows = details.map(
		([
			label,
			value
		]) => `<tr><td ${MUTED}padding:10px 0 0;font-size:12px;line-height:16px;text-transform:uppercase;letter-spacing:1px">${escapeHtml(label)}</td></tr>
<tr><td ${INK}padding:2px 0 0;font-size:16px;line-height:22px;word-break:break-word">${escapeHtml(value)}</td></tr>`
	)
	return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:8px">${rows.join('\n')}</table>`
}

function messagePanel(message: string): string {
	const lines = escapeHtml(message).replace(/\r?\n/g, '<br>')
	return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:20px">
<tr><td class="panel ink" bgcolor="#f5efe3" style="${FONT}background-color:#f5efe3;border-left:3px solid #ffc83d;padding:14px 16px;font-size:15px;line-height:23px;color:#141218;word-break:break-word">${lines}</td></tr></table>`
}

function button({ label, url }: { label: string; url: string }): string {
	return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:24px 0">
<tr><td align="center" class="btn" bgcolor="#ffc83d" style="background-color:#ffc83d;background-image:linear-gradient(#ffc83d,#ffc83d);border-radius:8px">
<a href="${escapeHtml(url)}" target="_blank" style="${FONT}display:inline-block;padding:12px 24px;font-size:16px;font-weight:bold;line-height:20px;color:#0f0e13 !important;text-decoration:none !important;border-radius:8px"><span style="color:#0f0e13;text-decoration:none">${escapeHtml(label)}</span></a>
</td></tr></table>
<p ${MUTED}margin:0;font-size:13px;line-height:19px">Or paste this link into your browser:<br><span style="word-break:break-all">${escapeHtml(url)}</span></p>`
}

export function renderHtml({ heading, body, details, message, action, footer }: EmailContent) {
	const content = [
		body && paragraph(body),
		details && detailList(details),
		message && messagePanel(message),
		action && button(action)
	]
		.filter(Boolean)
		.join('\n')
	return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light dark"><meta name="supported-color-schemes" content="light dark">
<style>
${DARK_STYLES}
</style>
<title>${escapeHtml(heading)}</title></head>
<body class="bg" bgcolor="#f5efe3" style="margin:0;padding:0;background-color:#f5efe3">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" class="bg" bgcolor="#f5efe3" style="background-color:#f5efe3">
<tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="520" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:520px">
<tr><td style="padding:0 0 16px">
<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
<td style="padding-right:12px"><img src="${LOGO_URL}" width="44" height="44" alt="" style="display:block;border:0;border-radius:10px"></td>
<td ${INK}font-size:18px;font-weight:bold;letter-spacing:2px">TRIVIA <span class="gold" style="color:#8a5a00">BATTLE</span></td>
</tr></table></td></tr>
<tr><td class="card" bgcolor="#fffdf8" style="background-color:#fffdf8;border:1px solid #ddd3c1;border-top:4px solid #ffc83d;border-radius:12px;padding:28px">
<h1 ${INK}margin:0 0 12px;font-size:22px;line-height:28px">${escapeHtml(heading)}</h1>
${content}
</td></tr>
<tr><td ${MUTED}padding:20px 4px 0;font-size:12px;line-height:18px">${escapeHtml(footer)}</td></tr>
</table></td></tr></table></body></html>`
}

export function renderText({ heading, body, details, message, action, footer }: EmailContent) {
	return [
		heading,
		body,
		details?.map(([label, value]) => `${label}: ${value}`).join('\n'),
		message,
		action && `${action.label}: ${action.url}`,
		footer
	]
		.filter(Boolean)
		.join('\n\n')
}
