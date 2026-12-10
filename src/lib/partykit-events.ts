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

export type GamePhase = 'lobby' | 'question' | 'reveal' | 'finished'

export type ServerEvent =
	| {
			type: 'game:state'
			phase: GamePhase
			hostUserId: string
			currentQuestionIndex: number
			totalQuestions: number
			timerSeconds: number
			youAreHost: boolean
			players: RoomPlayerSummary[]
	  }
	| { type: 'game:player-joined'; userId: string; displayName: string }
	| { type: 'game:player-left'; userId: string }
	| { type: 'game:player-reconnected'; userId: string }
	| { type: 'game:host-changed'; userId: string }
	| { type: 'game:started' }
	| {
			type: 'game:question-start'
			question: QuestionPayload
			questionIndex: number
			totalQuestions: number
			timerSeconds: number
	  }
	| {
			type: 'game:answer-received'
			userId: string
			answeredCount: number
			totalPlayers: number
	  }
	| { type: 'game:reveal'; correctAnswer: string; playerResults: PlayerResult[] }
	| { type: 'game:finished'; leaderboard: LeaderResult[] }
	| { type: 'game:player-kicked'; userId: string }
	| { type: 'game:error'; message: string }

export type ClientEvent =
	| { type: 'player:join'; userId: string; displayName: string; token: string }
	| { type: 'player:answer'; answer: string }
	| { type: 'host:start' }
	| { type: 'host:kick'; userId: string }
