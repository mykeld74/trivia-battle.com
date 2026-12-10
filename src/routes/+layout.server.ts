import type { LayoutServerLoad } from './$types'

export const load: LayoutServerLoad = ({ cookies }) => {
	const cookieTheme = cookies.get('theme')
	const theme: 'light' | 'dark' = cookieTheme === 'light' ? 'light' : 'dark'
	return { theme }
}
