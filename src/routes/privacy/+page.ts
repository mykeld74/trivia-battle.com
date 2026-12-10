import { privacy } from '$lib/legal/privacy'
import type { PageLoad } from './$types'

export const load: PageLoad = () => ({ doc: privacy })
