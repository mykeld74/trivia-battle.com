import { describe, expect, it } from 'vitest'
import { surpriseRounds } from './round-picks'

describe('round picks', () => {
	it('picks different categories for a surprise game', () => {
		const rounds = surpriseRounds(2, ['History', 'Music', 'Sports'], () => 0)
		expect(rounds.map((round) => round.category)).toEqual(['History', 'Music'])
	})
})
