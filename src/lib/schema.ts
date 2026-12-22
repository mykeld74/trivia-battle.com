import {
	boolean,
	index,
	integer,
	jsonb,
	pgTable,
	primaryKey,
	uniqueIndex,
	text,
	timestamp,
	unique,
	uuid
} from 'drizzle-orm/pg-core'
import type { RoundSetting } from './partykit-events'

export const questionsCache = pgTable('questions_cache', {
	id: uuid('id').defaultRandom().primaryKey(),
	externalId: text('external_id').notNull().unique(),
	questionText: text('question_text').notNull(),
	correctAnswer: text('correct_answer').notNull(),
	incorrectAnswers: jsonb('incorrect_answers').$type<string[]>().notNull(),
	category: text('category').notNull(),
	difficulty: text('difficulty').notNull(),
	cachedAt: timestamp('cached_at', { withTimezone: false }).defaultNow()
})

/** A fixed, saved set of 15 questions in one category that hosts can drop into a game. */
export const prebuiltRounds = pgTable(
	'prebuilt_rounds',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		category: text('category').notNull(),
		number: integer('number').notNull(),
		questionIds: jsonb('question_ids').$type<string[]>().notNull(),
		createdAt: timestamp('created_at', { withTimezone: false }).defaultNow()
	},
	(table) => [unique().on(table.category, table.number)]
)

export const questionUsage = pgTable('question_usage', {
	id: uuid('id').defaultRandom().primaryKey(),
	gameId: uuid('game_id').notNull(),
	questionId: uuid('question_id')
		.notNull()
		.references(() => questionsCache.id),
	orgId: text('org_id').notNull(),
	questionOrder: integer('question_order').notNull(),
	askedAt: timestamp('asked_at', { withTimezone: false }).defaultNow()
})

export const games = pgTable('games', {
	id: uuid('id').defaultRandom().primaryKey(),
	orgId: text('org_id').notNull(),
	hostUserId: text('host_user_id').notNull(),
	status: text('status').notNull().default('lobby'),
	timerSeconds: integer('timer_seconds').notNull().default(10),
	totalQuestions: integer('total_questions').notNull().default(10),
	rounds: integer('rounds').notNull().default(1),
	questionsPerRound: integer('questions_per_round').notNull().default(10),
	/** One entry per round: { category, difficulty }; null means any. */
	roundSettings: jsonb('round_settings').$type<RoundSetting[]>(),
	category: text('category'),
	difficulty: text('difficulty'),
	partykitRoomId: text('partykit_room_id'),
	startedAt: timestamp('started_at', { withTimezone: false }),
	endedAt: timestamp('ended_at', { withTimezone: false }),
	createdAt: timestamp('created_at', { withTimezone: false }).defaultNow()
})

export const gamePlayers = pgTable(
	'game_players',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		gameId: uuid('game_id')
			.notNull()
			.references(() => games.id),
		userId: text('user_id').notNull(),
		score: integer('score').notNull().default(0),
		correctAnswers: integer('correct_answers'),
		connectionStatus: text('connection_status').default('invited'),
		joinedAt: timestamp('joined_at', { withTimezone: false }).defaultNow()
	},
	(table) => [uniqueIndex('game_players_game_user_uidx').on(table.gameId, table.userId)]
)

export const answers = pgTable('answers', {
	id: uuid('id').defaultRandom().primaryKey(),
	gameId: uuid('game_id')
		.notNull()
		.references(() => games.id),
	questionId: uuid('question_id')
		.notNull()
		.references(() => questionsCache.id),
	userId: text('user_id').notNull(),
	answerGiven: text('answer_given').notNull(),
	isCorrect: boolean('is_correct').notNull(),
	timeTakenMs: integer('time_taken_ms'),
	submittedAt: timestamp('submitted_at', { withTimezone: false }).defaultNow()
})

export const leaderboardSnapshots = pgTable(
	'leaderboard_snapshots',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		orgId: text('org_id').notNull(),
		userId: text('user_id').notNull(),
		displayName: text('display_name').notNull(),
		gamesPlayed: integer('games_played').notNull().default(0),
		totalScore: integer('total_score').notNull().default(0),
		questionsCorrect: integer('questions_correct').notNull().default(0),
		updatedAt: timestamp('updated_at', { withTimezone: false }).defaultNow()
	},
	(table) => [unique().on(table.orgId, table.userId)]
)

export const seasons = pgTable(
	'seasons',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		orgId: text('org_id').notNull(),
		name: text('name').notNull(),
		startsAt: timestamp('starts_at', { withTimezone: false }).notNull(),
		endsAt: timestamp('ends_at', { withTimezone: false }),
		isPublic: boolean('is_public').notNull().default(true),
		createdBy: text('created_by'),
		createdAt: timestamp('created_at', { withTimezone: false }).defaultNow()
	},
	(table) => [index('seasons_org_id_idx').on(table.orgId)]
)

export * from './auth-schema'

/** People an admin removed from a group, so domain auto-join doesn't quietly add them back. */
export const groupExclusion = pgTable(
	'group_exclusion',
	{
		organizationId: text('organization_id').notNull(),
		userId: text('user_id').notNull(),
		createdAt: timestamp('created_at').defaultNow().notNull()
	},
	(table) => [primaryKey({ columns: [table.organizationId, table.userId] })]
)

/** When each signed-in person last had the app open, so admins can see who can be invited now. */
export const userPresence = pgTable('user_presence', {
	userId: text('user_id').primaryKey(),
	seenAt: timestamp('seen_at').defaultNow().notNull()
})

/** A host's invitation to join a game: pending until the person accepts or declines. */
export const gameInvites = pgTable(
	'game_invites',
	{
		gameId: uuid('game_id').notNull(),
		userId: text('user_id').notNull(),
		invitedBy: text('invited_by').notNull(),
		status: text('status').notNull().default('pending'),
		createdAt: timestamp('created_at').defaultNow().notNull()
	},
	(table) => [primaryKey({ columns: [table.gameId, table.userId] })]
)
