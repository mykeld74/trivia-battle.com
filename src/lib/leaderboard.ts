/** Shared leaderboard types and formatting (safe to import on the client). */

export type LeaderboardRow = {
	userId: string
	displayName: string
	gamesPlayed: number
	totalScore: number
	correctAnswers: number | null
	questionsTracked: number
}

export type PeriodKind = 'season' | 'preset' | 'custom'

export type PeriodSummary = {
	key: string
	label: string
	kind: PeriodKind
	rangeLabel: string
	isHidden?: boolean
	isCurrent?: boolean
}

/** Ranks for scores already sorted high to low; ties share one (1, 2, 2, 4). */
export function sharedRanks(scores: number[]): number[] {
	return scores.map((score) => scores.indexOf(score) + 1)
}

export function accuracyLabel(row: LeaderboardRow): string {
	if (!row.questionsTracked || row.correctAnswers === null) return '—'
	return `${Math.round((row.correctAnswers / row.questionsTracked) * 100)}%`
}

const dateFormat = new Intl.DateTimeFormat('en-US', {
	month: 'short',
	day: 'numeric',
	year: 'numeric',
	timeZone: 'UTC'
})

export function formatDate(value: Date | string | null | undefined): string {
	if (!value) return ''
	const date = typeof value === 'string' ? new Date(value) : value
	return Number.isNaN(date.getTime()) ? '' : dateFormat.format(date)
}

/** yyyy-mm-dd for <input type="date"> values (UTC). */
export function toDateInput(value: Date | string | null | undefined): string {
	if (!value) return ''
	const date = typeof value === 'string' ? new Date(value) : value
	return Number.isNaN(date.getTime()) ? '' : date.toISOString().slice(0, 10)
}
