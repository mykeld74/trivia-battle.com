import { describe, expect, it } from 'vitest'
import { artName, categoryArt } from './category-art'

const CATEGORIES = [
	'',
	"80s & '90s Nostalgia",
	'Animals',
	'Body Oddities',
	'Books & Art',
	'Christmas',
	'Christmas Movies',
	'Disney Animated Movies',
	'Entertainment',
	'Fake or Real?',
	'Famous Firsts',
	'Famous Last Words',
	'General Knowledge',
	'Geography',
	'History',
	'Inventions That Failed',
	'Mascots & Brand Logos',
	'Movie Quotes',
	'Movies & TV',
	'Music',
	'Mythology',
	'Science',
	'Sports',
	'Star Wars',
	'Strange-but-True History',
	'Sitcoms',
	'Video Games',
	'Weird Laws Around the World',
	'World Capitals & Flags'
]

describe('category art', () => {
	it('has its own picture for every category in the bank', () => {
		const pictures = CATEGORIES.map(categoryArt)
		expect(new Set(pictures).size).toBe(CATEGORIES.length)
		expect(pictures).not.toContain(categoryArt('Something new'))
	})

	it('names files from the category', () => {
		expect(artName("80s & '90s Nostalgia")).toBe('80s-90s-nostalgia')
		expect(artName('')).toBe('any-category')
	})
})
