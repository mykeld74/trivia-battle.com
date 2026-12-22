/**
 * Writes the scores a player can post elsewhere. Everything here runs in the browser: the app
 * posts nothing itself, the player chooses where the text goes.
 */
import { sharedRanks, type PeriodSummary } from '$lib/leaderboard'

/** Enough for a podium and a bit more, and still short enough for X and Bluesky. */
const TOP = 5

export type Scorer = {
	userId: string
	displayName: string
	score: number
}

const EMAIL = /[^\s<>()[\]"',;:]+@[^\s<>()[\]"',;:]*[^\s<>()[\]"',;:.!?]/g

/** Some display names fall back to the email address, which must never be shared. */
export function redactEmails(text: string): string {
	return text.replace(EMAIL, 'A player')
}

export type BoardRow = {
	rank: number
	name: string
	score: number
	/** The sharing player's own line. */
	mine: boolean
}

/** What the shared picture shows. */
export type Scoreboard = {
	group: string
	caption: string
	rows: BoardRow[]
}

/** The top of the board, plus the sharing player's own line when they're further down. */
function board(group: string, caption: string, scorers: Scorer[], userId: string): Scoreboard {
	const sorted = [...scorers].sort((a, b) => b.score - a.score)
	const ranks = sharedRanks(sorted.map((row) => row.score))
	const rows = sorted.map((row, index) => ({
		rank: ranks[index],
		name: redactEmails(row.displayName),
		score: row.score,
		mine: row.userId === userId
	}))
	const shown = rows.slice(0, TOP)
	const mine = rows.slice(TOP).find((row) => row.mine)
	if (mine) shown.push(mine)
	return { group: redactEmails(group), caption, rows: shown }
}

export const points = (score: number) => `${score.toLocaleString('en-US')} pts`

export function headline({ group, caption }: Scoreboard): string {
	return `🏆 ${group} trivia ${caption}`
}

export function gameBoard(game: {
	group: string
	date: string
	userId: string
	rows: Scorer[]
	speedScoring?: boolean
}): Scoreboard {
	const caption = `game, ${game.date}${game.speedScoring ? ' (speed scoring)' : ''}`
	return board(game.group, caption, game.rows, game.userId)
}

/** Names the period by its dates, so the post still makes sense when it's read later. */
export function periodPhrase({ key, label, kind, rangeLabel }: PeriodSummary): string {
	if (kind === 'season') return label
	if (kind === 'custom') return rangeLabel
	const start = rangeLabel.split(' – ')[0]
	if (key === 'week') return `week of ${start}`
	if (key === 'month') {
		return new Date(start).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
	}
	if (key === 'year') return start.slice(-4)
	return 'all time'
}

export function leaderboardBoard(source: {
	group: string
	period: PeriodSummary
	userId: string
	rows: { userId: string; displayName: string; totalScore: number }[]
}): Scoreboard {
	return board(
		source.group,
		`leaderboard (${periodPhrase(source.period)})`,
		source.rows.map((row) => ({ ...row, score: row.totalScore })),
		source.userId
	)
}

/**
 * Share pages that need no API keys or stored tokens. Slack has none, so it's served by copy and
 * paste; Facebook only accepts a link, so its text is copied for pasting too.
 */
export function shareLinks(text: string, url: string) {
	const both = encodeURIComponent(`${text}\n${url}`)
	const link = encodeURIComponent(url)
	return [
		{ name: 'X', href: `https://twitter.com/intent/tweet?text=${both}` },
		{ name: 'Bluesky', href: `https://bsky.app/intent/compose?text=${both}` },
		{ name: 'Threads', href: `https://www.threads.net/intent/post?text=${both}` },
		{ name: 'LinkedIn', href: `https://www.linkedin.com/feed/?shareActive=true&text=${both}` },
		{ name: 'WhatsApp', href: `https://wa.me/?text=${both}` },
		{
			name: 'Facebook',
			href: `https://www.facebook.com/sharer/sharer.php?u=${link}`,
			copyFirst: true
		}
	]
}
