/**
 * SvelteKit's Cloudflare adapter only answers web requests. After the build, this wraps its worker
 * so the schedule in wrangler.jsonc can run the weekly sign-up digest.
 */
import { appendFile, rename, writeFile } from 'node:fs/promises'

const dir = '.svelte-kit/cloudflare'

await rename(`${dir}/_worker.js`, `${dir}/_app.js`)
await writeFile(
	`${dir}/_worker.js`,
	`import app from './_app.js'

export default {
	...app,
	async scheduled(event, env, ctx) {
		const request = new Request(new URL('/api/cron/signup-digest', env.BETTER_AUTH_URL), {
			method: 'POST'
		})
		const response = await app.fetch(request, { ...env, CRON: true }, ctx)
		if (!response.ok) throw new Error('Sign-up digest failed: ' + response.status)
	}
}
`
)
// The assets folder is public; keep the renamed worker out of it.
await appendFile(`${dir}/.assetsignore`, '\n_app.js\n')
