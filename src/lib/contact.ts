import { z } from 'zod'

/** What someone can report through the contact form. */
export const CONTACT_TOPICS = {
	answer: 'Wrong answer or question',
	problem: 'Something isn’t working',
	account: 'My account or group',
	feature: 'Feature request',
	other: 'Something else'
} as const

export type ContactTopic = keyof typeof CONTACT_TOPICS

export const MESSAGE_MAX = 4000

export const contactSchema = z.object({
	topic: z.enum(Object.keys(CONTACT_TOPICS) as [ContactTopic, ...ContactTopic[]], {
		message: 'Choose what this is about'
	}),
	name: z.string().trim().min(1, 'Enter your name').max(100),
	email: z.string().trim().pipe(z.email('Enter an email address we can reply to')),
	question: z.string().trim().max(500, 'Keep the question under 500 characters'),
	message: z
		.string()
		.trim()
		.min(10, 'Tell us a little more (at least 10 characters)')
		.max(MESSAGE_MAX, `Keep the message under ${MESSAGE_MAX} characters`)
})

export type ContactReport = z.infer<typeof contactSchema>

export function isContactTopic(value: string | null): value is ContactTopic {
	return value !== null && Object.hasOwn(CONTACT_TOPICS, value)
}
