/** Choices the setup screen offers, and its one-tap lineup. */
import type { RoundDraft } from './game-setup'

export const LENGTH_CHOICES = [5, 10, 15]

export const SURPRISE_ROUNDS = 3

/** Different categories at random. */
export function surpriseRounds(
	count: number,
	categories: string[],
	random: () => number = Math.random
): RoundDraft[] {
	const pool = [...categories]
	return Array.from({ length: count }, () => {
		const [category = ''] = pool.splice(Math.floor(random() * pool.length), 1)
		return { category, mix: null }
	})
}
