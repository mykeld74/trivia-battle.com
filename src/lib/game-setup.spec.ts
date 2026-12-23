import { describe, expect, it } from 'vitest'
import {
	GAME_LIMITS,
	LARGEST_GROUP,
	PLANS,
	defaultSetupFor,
	isPlanId,
	limitsFor,
	maxQuestionsForRound,
	planLabel,
	userLimitsFor
} from './game-setup'

describe('group limits', () => {
	it('caps a free group at 3 rounds, 45 questions and 20 people', () => {
		expect(limitsFor({ plan: 'free' })).toEqual(GAME_LIMITS)
		expect(GAME_LIMITS.maxRounds).toBe(3)
		expect(GAME_LIMITS.maxTotalQuestions).toBe(45)
		expect(GAME_LIMITS.maxMembers).toBe(20)
	})

	it('gives a Pro group the larger caps', () => {
		expect(limitsFor({ plan: 'pro' })).toEqual(PLANS.pro.limits)
		expect(PLANS.pro.limits.maxRounds).toBe(10)
		expect(PLANS.pro.limits.maxTotalQuestions).toBe(100)
	})

	it('limits open games and admins per plan', () => {
		expect(GAME_LIMITS.maxActiveGames).toBe(3)
		expect(GAME_LIMITS.maxAdmins).toBe(2)
		expect(PLANS.pro.limits.maxActiveGames).toBeGreaterThan(GAME_LIMITS.maxActiveGames)
		expect(PLANS.pro.limits.maxAdmins).toBeGreaterThan(GAME_LIMITS.maxAdmins)
	})

	it('gives a free person 3 groups and 3 games a day', () => {
		expect(userLimitsFor('free')).toEqual({ maxGroups: 3, maxGamesPerDay: 3 })
		expect(userLimitsFor(undefined)).toEqual(userLimitsFor('free'))
		expect(userLimitsFor('pro').maxGroups).toBeGreaterThan(3)
		expect(planLabel('gold')).toBe('Free')
	})

	it('treats a missing or unknown plan as free', () => {
		expect(limitsFor({})).toEqual(GAME_LIMITS)
		expect(limitsFor({ plan: null })).toEqual(GAME_LIMITS)
		expect(limitsFor({ plan: 'gold' })).toEqual(GAME_LIMITS)
		expect(isPlanId('gold')).toBe(false)
		expect(isPlanId('pro')).toBe(true)
	})

	it('never lets a plan allow more members than the largest group', () => {
		for (const plan of Object.values(PLANS))
			expect(plan.limits.maxMembers).toBeLessThanOrEqual(LARGEST_GROUP)
	})

	it('lets a free game have 3 rounds of up to 15 questions', () => {
		expect(maxQuestionsForRound(GAME_LIMITS, 1)).toBe(15)
		expect(maxQuestionsForRound(GAME_LIMITS, 3)).toBe(15)
		expect(defaultSetupFor(GAME_LIMITS).questionsPerRound).toBe(15)
		expect(defaultSetupFor(PLANS.pro.limits).questionsPerRound).toBe(15)
	})
})
