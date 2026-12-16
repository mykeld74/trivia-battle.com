import { db } from '$lib/db'
import { sql } from 'drizzle-orm'
import {
	ALL_DIFFICULTIES,
	defaultSetupFor,
	GAME_LIMITS,
	maxQuestionsForRound,
	roundKey,
	type GameSetupDefaults,
	type GroupLimits,
	type RoundDraft
} from '$lib/game-setup'
import type { RoundSetting } from '$lib/partykit-events'

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))

function toDraft(setting: Partial<RoundSetting> & { difficulty?: string | null }): RoundDraft {
	const difficulties = setting.difficulties?.length
		? setting.difficulties
		: setting.difficulty
			? [setting.difficulty]
			: ALL_DIFFICULTIES
	return {
		category: setting.category ?? '',
		difficulties: difficulties.filter((value) => ALL_DIFFICULTIES.includes(value))
	}
}

/**
 * The settings from the last game this person set up in this group, so the form starts there.
 * Players who have since left the group are dropped. Falls back to the house defaults.
 */
export async function lastSetupFor(
	orgId: string,
	userId: string,
	memberIds: string[],
	limits: GroupLimits = GAME_LIMITS
): Promise<GameSetupDefaults> {
	const result = await db.execute(sql`
		SELECT g.id, g.rounds, g.questions_per_round, g.timer_seconds, g.round_settings,
			g.category, g.difficulty,
			ARRAY(SELECT gp.user_id FROM game_players gp WHERE gp.game_id = g.id) AS player_ids
		FROM games g
		WHERE g.org_id = ${orgId} AND g.host_user_id = ${userId}
			-- only games from the rounds-based setup form; older games predate rounds
			AND g.round_settings IS NOT NULL
		ORDER BY g.created_at DESC
		LIMIT 1
	`)
	const last = result.rows[0]
	const fallback = defaultSetupFor(limits)
	if (!last) return fallback

	const rounds = clamp(Number(last.rounds) || 1, 1, limits.maxRounds)
	let questionsPerRound = clamp(
		Number(last.questions_per_round) || fallback.questionsPerRound,
		limits.minQuestionsPerRound,
		maxQuestionsForRound(limits, rounds)
	)
	while (rounds * questionsPerRound > limits.maxTotalQuestions) questionsPerRound -= 1

	const stored = Array.isArray(last.round_settings) ? (last.round_settings as RoundSetting[]) : []
	const storedFallback = toDraft({
		category: (last.category as string | null) ?? null,
		difficulty: (last.difficulty as string | null) ?? null
	})
	const roundDrafts = Array.from({ length: rounds }, (_, index) =>
		stored[index]
			? toDraft(stored[index])
			: { ...storedFallback, difficulties: [...storedFallback.difficulties] }
	)

	const members = new Set(memberIds)
	const playerIds = ((last.player_ids as string[] | null) ?? []).filter(
		(id) => id !== userId && members.has(id)
	)

	return {
		rounds,
		questionsPerRound,
		timerSeconds: clamp(
			Number(last.timer_seconds) || fallback.timerSeconds,
			limits.minTimerSeconds,
			limits.maxTimerSeconds
		),
		sameForAll:
			rounds > 1 && roundDrafts.every((draft) => roundKey(draft) === roundKey(roundDrafts[0])),
		roundDrafts,
		playerIds,
		fromLastGame: true
	}
}
