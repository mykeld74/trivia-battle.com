import { signInMethods } from '$lib/server/sign-in-methods'
import { getBankStats } from '$lib/trivia'
import type { LayoutServerLoad } from './$types'

export const load: LayoutServerLoad = async () => ({
	signInMethods: signInMethods(),
	bankStats: await getBankStats()
})
