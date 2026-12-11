import { signInMethods } from '$lib/server/sign-in-methods'
import type { LayoutServerLoad } from './$types'

export const load: LayoutServerLoad = () => ({ signInMethods: signInMethods() })
