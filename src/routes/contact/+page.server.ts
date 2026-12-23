import { fail } from '@sveltejs/kit'
import { auth } from '$lib/auth'
import { CONTACT_TOPICS, contactSchema, isContactTopic } from '$lib/contact'
import { sendAdminEmail } from '$lib/server/email'
import { withinLimit } from '$lib/server/rate-limit'
import { passedTurnstile, turnstileSiteKey } from '$lib/server/turnstile'
import type { Actions, PageServerLoad } from './$types'

export const load: PageServerLoad = async ({ request, url }) => {
	const session = await auth.api.getSession({ headers: request.headers })
	const topic = url.searchParams.get('topic')
	return {
		topic: isContactTopic(topic) ? topic : null,
		siteKey: turnstileSiteKey(),
		// Enough for the form, and for the app header a signed-in person keeps on this page.
		user: session
			? {
					name: session.user.name,
					email: session.user.email,
					image: session.user.image,
					role: session.user.role,
					emailVerified: session.user.emailVerified
				}
			: null
	}
}

export const actions: Actions = {
	default: async ({ request, platform }) => {
		const form = await request.formData()
		const field = (name: string) => String(form.get(name) ?? '')
		// Hidden from people; only bots fill it in. They're told it worked, and nothing is sent.
		if (field('website')) return { sent: true }

		const session = await auth.api.getSession({ headers: request.headers })
		const values = {
			topic: field('topic'),
			name: field('name'),
			// A signed-in person can't write as somebody else.
			email: session?.user.email ?? field('email'),
			question: field('question'),
			message: field('message')
		}
		const parsed = contactSchema.safeParse(values)
		if (!parsed.success) {
			return fail(400, { values, message: parsed.error.issues[0].message })
		}

		const ip = request.headers.get('cf-connecting-ip') ?? 'unknown'
		if (!(await withinLimit(platform?.env.CONTACT_LIMITER, ip))) {
			return fail(429, { values, message: 'Too many messages. Wait a minute and try again.' })
		}

		const token = field('cf-turnstile-response')
		if (!(await passedTurnstile(token, request.headers.get('cf-connecting-ip')))) {
			return fail(400, { values, message: 'The spam check didn’t pass. Try again.' })
		}

		const { topic, name, email, question, message } = parsed.data
		try {
			await sendAdminEmail({
				subject: `[Contact] ${CONTACT_TOPICS[topic]}`,
				heading: CONTACT_TOPICS[topic],
				details: [
					['From', `${name} <${email}>`],
					['Account', session ? session.user.id : 'not signed in'],
					['Browser', request.headers.get('user-agent') ?? 'unknown'],
					...(topic === 'answer' && question
						? [['Question', question] satisfies [string, string]]
						: [])
				],
				message,
				replyTo: email
			})
		} catch (cause) {
			console.error('Sending a contact report failed:', cause)
			return fail(502, { values, message: "Your message didn't send. Try again in a moment." })
		}
		return { sent: true }
	}
}
