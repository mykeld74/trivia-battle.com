import { describe, expect, it } from 'vitest'
import { contactSchema, isContactTopic, MESSAGE_MAX } from './contact'

const report = {
	topic: 'answer',
	name: ' Sam ',
	email: ' sam@example.com ',
	question: '',
	message: 'The answer to the ohm question looks wrong.'
}

describe('contactSchema', () => {
	it('accepts a report and trims it', () => {
		expect(contactSchema.parse(report)).toMatchObject({ name: 'Sam', email: 'sam@example.com' })
	})

	it('refuses an unknown topic, a bad email and a message that is too short or long', () => {
		for (const bad of [
			{ topic: 'nope' },
			{ email: 'sam' },
			{ message: 'short' },
			{ message: 'x'.repeat(MESSAGE_MAX + 1) }
		]) {
			expect(contactSchema.safeParse({ ...report, ...bad }).success).toBe(false)
		}
	})

	it('only treats real topics as topics', () => {
		expect(isContactTopic('problem')).toBe(true)
		expect(isContactTopic('toString')).toBe(false)
		expect(isContactTopic(null)).toBe(false)
	})
})
