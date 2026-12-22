import { describe, expect, it } from 'vitest'
import {
	gameBoard,
	headline,
	leaderboardBoard,
	periodPhrase,
	redactEmails,
	shareLinks
} from './share-scores'

const player = (userId: string, score: number, displayName = userId) => ({
	userId,
	displayName,
	score
})
const game = { group: 'Acme', date: 'Dec 22, 2026' }

describe('shared scores', () => {
	it('never includes an email address', () => {
		expect(redactEmails('ann.b+x@mail.example.co.uk won.')).toBe('A player won.')
		const rows = [player('a', 900, 'ann@example.com')]
		expect(gameBoard({ ...game, userId: 'a', rows }).rows[0].name).toBe('A player')
	})

	it('lists the board in order, with ties sharing a rank', () => {
		const rows = [player('Cy', 500), player('Ann', 900), player('Bo', 900)]
		const board = gameBoard({ ...game, userId: 'Cy', rows })
		expect(board.rows.map((row) => `${row.rank} ${row.name}`)).toEqual(['1 Ann', '1 Bo', '3 Cy'])
		expect(headline(board)).toBe('🏆 Acme trivia game, Dec 22, 2026')
	})

	it('shows the top five, plus the sharer when they are further down', () => {
		const rows = Array.from({ length: 9 }, (_, i) => player(`p${i + 1}`, 900 - i * 100))
		const names = (userId: string) =>
			gameBoard({ ...game, userId, rows }).rows.map((row) => row.name)
		expect(names('p1')).toEqual(['p1', 'p2', 'p3', 'p4', 'p5'])
		expect(names('p8')).toEqual(['p1', 'p2', 'p3', 'p4', 'p5', 'p8'])
	})

	it('titles the group leaderboard with its period, and is empty without scores', () => {
		const period = {
			key: 'all',
			label: 'All time',
			kind: 'preset' as const,
			rangeLabel: 'Every game ever played'
		}
		const rows = [{ userId: 'a', displayName: 'Ann', totalScore: 1200 }]
		const board = leaderboardBoard({ group: 'Acme', period, userId: 'a', rows })
		expect(headline(board)).toBe('🏆 Acme trivia leaderboard (all time)')
		expect(leaderboardBoard({ group: 'Acme', period, userId: 'a', rows: [] }).rows).toEqual([])
	})

	it('names periods by their dates', () => {
		const preset = (key: string, rangeLabel: string) =>
			periodPhrase({ key, label: '', kind: 'preset', rangeLabel })
		expect(preset('week', 'Dec 21, 2026 – now')).toBe('week of Dec 21, 2026')
		expect(preset('month', 'Dec 1, 2026 – now')).toBe('December 2026')
		expect(preset('year', 'Jan 1, 2026 – now')).toBe('2026')
	})

	it('encodes the post into share links', () => {
		const [x] = shareLinks('A & B #1\nsecond', 'https://example.com')
		expect(new URL(x.href).searchParams.get('text')).toBe('A & B #1\nsecond\nhttps://example.com')
	})
})
