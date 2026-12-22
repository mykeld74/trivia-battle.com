/** How many questions of each difficulty a round has. */
export type Mix = { easy: number; medium: number; hard: number }

export const mixTotal = (mix: Mix) => mix.easy + mix.medium + mix.hard

/** A chosen mix resized to another round length, keeping its proportions. */
export function scaleMix(mix: Mix, length: number): Mix {
	const total = mixTotal(mix)
	if (total === length) return mix
	if (total === 0) return mixFor(length)
	const share = (count: number) => Math.round((count * length) / total)
	if (mix.medium === 0) {
		const hard = mix.easy === 0 ? length : share(mix.hard)
		return { easy: length - hard, medium: 0, hard }
	}
	const hard = Math.min(share(mix.hard), length)
	const easy = Math.min(share(mix.easy), length - hard)
	return { easy, medium: length - easy - hard, hard }
}

/**
 * Sets one difficulty's count and moves the difference to or from the others, so the round keeps
 * its length. Medium absorbs changes to easy and hard first; easy absorbs changes to medium.
 */
export function setMix(mix: Mix, difficulty: keyof Mix, count: number): Mix {
	const next = { ...mix, [difficulty]: Math.max(0, Math.min(count, mixTotal(mix))) }
	const others: (keyof Mix)[] =
		difficulty === 'medium' ? ['easy', 'hard'] : ['medium', difficulty === 'easy' ? 'hard' : 'easy']
	let spare = mixTotal(mix) - mixTotal(next)
	for (const other of others) {
		const value = Math.max(0, next[other] + spare)
		spare -= value - next[other]
		next[other] = value
	}
	return next
}

/**
 * How a round with every difficulty on is made up: weighted to medium, with one hard question so
 * a three-round game has three. A 15-question round is 4 easy, 10 medium and 1 hard.
 */
export function mixFor(length: number): Mix {
	const hard = Math.min(1, length)
	const easy = Math.min(Math.round((length * 4) / 15), length - hard)
	return { easy, medium: length - easy - hard, hard }
}

type Pools<T> = { easy: T[]; medium: T[]; hard: T[] }

function shuffled<T>(items: T[]): T[] {
	const copy = [...items]
	for (let i = copy.length - 1; i > 0; i--) {
		const j = Math.floor(Math.random() * (i + 1))
		;[copy[i], copy[j]] = [copy[j], copy[i]]
	}
	return copy
}

/** Exactly the chosen counts; comes up short if a difficulty doesn't have enough. */
export function pickExact<T>(pools: Pools<T>, mix: Mix): T[] {
	return shuffled([
		...pools.easy.slice(0, mix.easy),
		...pools.medium.slice(0, mix.medium),
		...pools.hard.slice(0, mix.hard)
	])
}

/**
 * Takes a round's questions from each difficulty's unused pool. When one runs short, medium then
 * easy fill the gap; extra hard ones are used only when nothing else is left.
 */
export function pickMix<T>(pools: Pools<T>, length: number): T[] {
	const mix = mixFor(length)
	const picked = [
		...pools.hard.slice(0, mix.hard),
		...pools.easy.slice(0, mix.easy),
		...pools.medium.slice(0, mix.medium)
	]
	const spare = [
		...pools.medium.slice(mix.medium),
		...pools.easy.slice(mix.easy),
		...pools.hard.slice(mix.hard)
	]
	return shuffled([...picked, ...spare.slice(0, length - picked.length)])
}
