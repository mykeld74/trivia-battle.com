import { describe, expect, it } from 'vitest'
import { mixFor, pickExact, pickMix, scaleMix, setMix } from './question-mix'

const make = (difficulty: string, count: number) => Array<string>(count).fill(difficulty)

const tally = (round: string[]) =>
	['easy', 'medium', 'hard'].map((difficulty) => round.filter((q) => q === difficulty).length)

describe('question mix', () => {
	it('weights every length to medium with one hard question', () => {
		expect(mixFor(15)).toEqual({ easy: 4, medium: 10, hard: 1 })
		expect(mixFor(10)).toEqual({ easy: 3, medium: 6, hard: 1 })
		expect(mixFor(5)).toEqual({ easy: 1, medium: 3, hard: 1 })
	})

	it('takes that mix from the pools', () => {
		const pools = { easy: make('easy', 15), medium: make('medium', 15), hard: make('hard', 15) }
		expect(tally(pickMix(pools, 15))).toEqual([4, 10, 1])
	})

	it('fills a shortage with medium or easy before any more hard', () => {
		const pools = { easy: make('easy', 2), medium: make('medium', 15), hard: make('hard', 15) }
		expect(tally(pickMix(pools, 15))).toEqual([2, 12, 1])
	})

	it('still fills the round from hard when nothing else is left', () => {
		const pools = { easy: [], medium: make('medium', 3), hard: make('hard', 15) }
		expect(tally(pickMix(pools, 5))).toEqual([0, 3, 2])
	})

	it('gives exactly the chosen counts', () => {
		const pools = { easy: make('easy', 15), medium: make('medium', 15), hard: make('hard', 1) }
		expect(tally(pickExact(pools, { easy: 3, medium: 10, hard: 2 }))).toEqual([3, 10, 1])
	})

	it('keeps the round length when a count changes', () => {
		const mix = { easy: 4, medium: 10, hard: 1 }
		expect(setMix(mix, 'hard', 3)).toEqual({ easy: 4, medium: 8, hard: 3 })
		expect(setMix(mix, 'easy', 0)).toEqual({ easy: 0, medium: 14, hard: 1 })
		expect(setMix(mix, 'medium', 15)).toEqual({ easy: 0, medium: 15, hard: 0 })
		expect(setMix(mix, 'medium', 8)).toEqual({ easy: 6, medium: 8, hard: 1 })
		expect(setMix(mix, 'hard', 15)).toEqual({ easy: 0, medium: 0, hard: 15 })
	})

	it('resizes a chosen mix to a shorter round', () => {
		expect(scaleMix({ easy: 3, medium: 10, hard: 2 }, 5)).toEqual({ easy: 1, medium: 3, hard: 1 })
		expect(scaleMix({ easy: 0, medium: 0, hard: 15 }, 10)).toEqual({ easy: 0, medium: 0, hard: 10 })
		expect(scaleMix({ easy: 15, medium: 0, hard: 0 }, 5)).toEqual({ easy: 5, medium: 0, hard: 0 })
	})
})
