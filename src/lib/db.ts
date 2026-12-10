/**
 * Database access for the website.
 *
 * On Cloudflare Workers a connection opened while handling one request can't be reused by another,
 * so each request gets its own small pool (Neon's serverless driver, over WebSockets), which is
 * closed when the request is done. `withRequestDb` in hooks.server.ts sets that up; everything
 * else keeps importing `db` as before and automatically gets the current request's connection.
 */
import { AsyncLocalStorage } from 'node:async_hooks'
import { Pool } from '@neondatabase/serverless'
import { drizzle } from 'drizzle-orm/neon-serverless'
import { env } from '$env/dynamic/private'
import * as schema from './schema'

function createDb() {
	if (!env.DATABASE_URL) {
		throw new Error('DATABASE_URL is not set')
	}
	const pool = new Pool({ connectionString: env.DATABASE_URL, max: 5 })
	return drizzle({ client: pool, schema })
}

type Database = ReturnType<typeof createDb>

const requestDb = new AsyncLocalStorage<Database>()

/** Used only outside a request (e.g. while the app starts up); never for handling requests. */
let fallbackDb: Database | undefined

/**
 * Runs `handler` with its own database connection and closes it afterwards.
 * Pass the platform's `waitUntil` so closing doesn't hold up the response.
 */
export async function withRequestDb<T>(
	handler: () => Promise<T>,
	waitUntil?: (promise: Promise<unknown>) => void
): Promise<T> {
	const instance = createDb()
	try {
		return await requestDb.run(instance, handler)
	} finally {
		const closing = instance.$client.end().catch(() => undefined)
		if (waitUntil) waitUntil(closing)
		else await closing
	}
}

function currentDb(): Database {
	return requestDb.getStore() ?? (fallbackDb ??= createDb())
}

/** The current request's database. Same API as a regular Drizzle instance. */
export const db = new Proxy({} as Database, {
	get(_target, property) {
		const target = currentDb()
		const value = Reflect.get(target, property, target)
		return typeof value === 'function' ? value.bind(target) : value
	},
	has(_target, property) {
		return Reflect.has(currentDb(), property)
	}
})
