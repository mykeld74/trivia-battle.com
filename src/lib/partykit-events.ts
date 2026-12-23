/** Category and difficulties for one round. Null category or no difficulties means any. */
export type RoundSetting = {
	category: string | null
	difficulties: string[]
	/** Set when the host chose the counts; otherwise the standard mix applies. */
	mix?: { easy: number; medium: number; hard: number }
}

export type RoundInfo = {
	roundNumber: number
	totalRounds: number
	questionsPerRound: number
}

export type RoundStanding = {
	userId: string
	displayName: string
	score: number
	roundPoints: number
}

export type RoundBreak = RoundInfo & {
	standings: RoundStanding[]
	nextRound: RoundSetting & { roundNumber: number }
	/** Epoch ms when the next round starts on its own. */
	autoStartAt: number
}

export type QuestionPayload = {
	id: string
	text: string
	choices: string[]
	category?: string
	difficulty?: string
}

export type PlayerResult = {
	userId: string
	displayName: string
	answeredCorrectly: boolean
	pointsEarned: number
	score: number
}

export type LeaderResult = {
	userId: string
	displayName: string
	score: number
	correctAnswers: number
}

export type RoomPlayerSummary = {
	userId: string
	displayName: string
	connected: boolean
	score: number
}

export type GamePhase = 'lobby' | 'countdown' | 'question' | 'reveal' | 'break' | 'finished'

/** The question on screen right now, so a player who reconnects can pick up where they were. */
export type LiveQuestion = {
	question: QuestionPayload
	questionIndex: number
	roundNumber: number
	questionInRound: number
	/** Server clock (epoch ms) when answers close. */
	endsAt: number
	timerSeconds: number
	answeredCount: number
	totalPlayers: number
	/** This player's answer, if they already answered. */
	yourAnswer: string | null
}

export type RevealResult = { correctAnswer: string; playerResults: PlayerResult[] }

export type ServerEvent =
	| {
			type: 'game:state'
			phase: GamePhase
			/** The host has frozen the clock; end times are as of serverNow. */
			paused: boolean
			hostUserId: string
			currentQuestionIndex: number
			totalQuestions: number
			timerSeconds: number
			youAreHost: boolean
			/** Owners and admins of the group can take over hosting. */
			youCanHost: boolean
			players: RoomPlayerSummary[]
			rounds: RoundInfo
			roundBreak: RoundBreak | null
			/** Server clock (epoch ms) when the first question appears; set during the countdown. */
			countdownEndsAt: number | null
			/** Present during the question and reveal phases. */
			liveQuestion: LiveQuestion | null
			/** Present during the reveal phase. */
			reveal: RevealResult | null
			/** Present once the game is over. */
			leaderboard: LeaderResult[] | null
			/** Server clock when this was sent, so clients can line their countdowns up with it. */
			serverNow: number
	  }
	| { type: 'game:player-joined'; userId: string; displayName: string }
	| { type: 'game:player-left'; userId: string }
	| { type: 'game:player-reconnected'; userId: string }
	| { type: 'game:host-changed'; userId: string }
	/** The host started the game: the first question follows when the countdown ends. */
	| { type: 'game:countdown'; endsAt: number; serverNow: number }
	| {
			type: 'game:question-start'
			question: QuestionPayload
			questionIndex: number
			totalQuestions: number
			timerSeconds: number
			roundNumber: number
			/** 0-based position within the round */
			questionInRound: number
			/** Server clock (epoch ms) when answers close. */
			endsAt: number
			serverNow: number
	  }
	| ({ type: 'game:round-break'; serverNow: number } & RoundBreak)
	| {
			type: 'game:answer-received'
			userId: string
			answeredCount: number
			totalPlayers: number
	  }
	| ({ type: 'game:reveal' } & RevealResult)
	| { type: 'game:finished'; leaderboard: LeaderResult[] }
	| { type: 'game:player-kicked'; userId: string }
	| { type: 'game:error'; message: string }

export type ClientEvent =
	| { type: 'player:answer'; answer: string }
	| { type: 'host:start' }
	| { type: 'host:kick'; userId: string }
	| { type: 'host:claim' }
	| { type: 'host:next-round' }
	| { type: 'host:pause' }
	| { type: 'host:resume' }
	/** End the game now, keeping the scores so far. */
	| { type: 'host:stop' }
	/** Wipe this game's scores and go back to the lobby. */
	| { type: 'host:restart' }
