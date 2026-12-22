/** The picture for each category, matched by file name in assets/categories. */
const files = import.meta.glob<string>('./assets/categories/*.svg', {
	eager: true,
	query: '?url',
	import: 'default'
})

/** "80s & '90s Nostalgia" becomes "80s-90s-nostalgia". */
export function artName(category: string): string {
	return (category || 'Any category')
		.toLowerCase()
		.replace(/'/g, '')
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-|-$/g, '')
}

/** A category added later shows a question mark until it has its own file. */
export function categoryArt(category: string): string {
	return (
		files[`./assets/categories/${artName(category)}.svg`] ??
		files['./assets/categories/fallback.svg']
	)
}
