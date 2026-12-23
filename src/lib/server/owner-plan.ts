import { sql } from 'drizzle-orm'

/** For queries over `organization o`: the plan of the group's owner, which sets its limits. */
export const ownerPlan = sql`(
	SELECT ou.plan FROM member om INNER JOIN "user" ou ON ou.id = om.user_id
	WHERE om.organization_id = o.id AND om.role = 'owner'
	ORDER BY om.created_at LIMIT 1
)`
