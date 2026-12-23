import { describe, expect, it } from 'vitest'
import { renderHtml, renderText } from './email-template'

const email = {
	heading: 'Something isn’t working',
	details: [['From', 'Sam <sam@example.com>']] satisfies [string, string][],
	message: '<img src=x>\nsecond line',
	action: { label: 'View', url: 'https://example.com/a' },
	footer: 'Footer'
}

describe('email template', () => {
	it('never renders markup somebody typed', () => {
		const html = renderHtml(email)
		expect(html).not.toContain('<img src=x>')
		expect(html).toContain('second line')
		expect(html).toContain('Sam &#60;sam@example.com&#62;')
	})

	it('has everything in the plain-text version too', () => {
		const text = renderText(email)
		expect(text).toContain('From: Sam <sam@example.com>')
		expect(text).toContain('second line')
		expect(text).toContain('View: https://example.com/a')
	})
})
