import { describe, expect, it } from 'vitest'
// The game server's scoring, tested here so it runs with the website's tests.
import { pointsForDifficulty, speedPoints } from '../../game/src/state'

describe('speed scoring', () => {
	it('gives full points for the first two seconds', () => {
		expect(speedPoints(100, 0, 10)).toBe(100)
		expect(speedPoints(100, 2000, 10)).toBe(100)
	})

	it('falls in a straight line to half at the buzzer', () => {
		expect(speedPoints(100, 6000, 10)).toBe(75)
		expect(speedPoints(100, 10_000, 10)).toBe(50)
	})

	it('stretches the same curve over a longer timer', () => {
		expect(speedPoints(100, 16_000, 30)).toBe(75)
		expect(speedPoints(100, 30_000, 30)).toBe(50)
	})

	it('never goes below half, even inside the network grace period', () => {
		expect(speedPoints(100, 10_500, 10)).toBe(50)
	})

	it('rounds to whole points for every difficulty', () => {
		expect(speedPoints(pointsForDifficulty('easy'), 10_000, 10)).toBe(38)
		expect(speedPoints(pointsForDifficulty('hard'), 6000, 10)).toBe(94)
	})
})
