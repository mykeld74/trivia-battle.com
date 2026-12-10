import { terms } from '$lib/legal/terms'
import type { PageLoad } from './$types'

export const load: PageLoad = () => ({ doc: terms })
