import { describe, expect, it } from 'vitest'
import { buildRounds, PREBUILT_SIZE, type PoolQuestion } from './prebuilt'

const make = (difficulty: string, count: number): PoolQuestion[] =>
	Array.from({ length: count }, (_, i) => ({
		id: `${difficulty}-${i}`,
		difficulty,
		correctAnswer: `${difficulty} answer ${i}`
	}))

const tally = (round: string[], difficulty: string) =>
	round.filter((id) => id.startsWith(difficulty)).length

describe('pre-built rounds', () => {
	it('makes 15 question rounds of 4 easy, 10 medium and 1 hard without repeats', () => {
		const rounds = buildRounds([...make('easy', 20), ...make('medium', 40), ...make('hard', 9)], 3)
		expect(rounds).toHaveLength(3)
		for (const round of rounds) {
			expect(round).toHaveLength(PREBUILT_SIZE)
			expect([tally(round, 'easy'), tally(round, 'medium'), tally(round, 'hard')]).toEqual([
				4, 10, 1
			])
		}
		expect(new Set(rounds.flat()).size).toBe(45)
	})

	it('fills a shortage of easy with medium, never with hard', () => {
		const [round] = buildRounds([...make('easy', 2), ...make('medium', 30), ...make('hard', 9)], 1)
		expect([tally(round, 'easy'), tally(round, 'medium'), tally(round, 'hard')]).toEqual([2, 12, 1])
	})

	it('stops when a round cannot be filled', () => {
		expect(buildRounds([...make('medium', 30)], 5)).toEqual([])
		expect(buildRounds([...make('medium', 20), ...make('hard', 5)], 5)).toHaveLength(1)
	})

	it('does not make a round that is mostly easy', () => {
		expect(buildRounds([...make('easy', 30), ...make('medium', 7), ...make('hard', 2)], 2)).toEqual(
			[]
		)
	})

	it('keeps two questions with the same answer out of one round', () => {
		const pool = [...make('medium', 14), ...make('hard', 1)]
		pool[1].correctAnswer = pool[0].correctAnswer
		expect(buildRounds(pool, 1)).toEqual([])
	})
})
