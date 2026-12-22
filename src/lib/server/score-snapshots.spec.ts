import { describe, expect, it } from 'vitest'
import { isScoreImage, snapshotKey } from './score-snapshots'

function png(width: number, height: number, length = 24): ArrayBuffer {
	const bytes = new Uint8Array(length)
	bytes.set([137, 80, 78, 71, 13, 10, 26, 10])
	const view = new DataView(bytes.buffer)
	view.setUint32(16, width)
	view.setUint32(20, height)
	return bytes.buffer
}

describe('score snapshots', () => {
	it('accepts only a small PNG of the preview size', () => {
		expect(isScoreImage(png(1200, 630))).toBe(true)
		expect(isScoreImage(png(4000, 4000))).toBe(false)
		expect(isScoreImage(png(1200, 630, 600 * 1024))).toBe(false)
		expect(isScoreImage(new TextEncoder().encode('<svg onload="x()"></svg>      ').buffer)).toBe(
			false
		)
	})

	it('refuses ids that could reach other objects', () => {
		expect(snapshotKey('org1', 'abc-123')).toBe('scores/org1/abc-123.png')
		expect(snapshotKey('..', 'abc')).toBeNull()
		expect(snapshotKey('org1', 'a/b')).toBeNull()
	})
})
