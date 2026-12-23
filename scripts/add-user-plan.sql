-- Plans moved from groups to people. Run once, before deploying the code that reads user.plan.
ALTER TABLE "user" ADD COLUMN IF NOT EXISTS plan text NOT NULL DEFAULT 'free';

-- Anyone who owns a Pro group keeps Pro.
UPDATE "user" SET plan = 'pro' WHERE id IN (
	SELECT m.user_id FROM member m
	INNER JOIN organization o ON o.id = m.organization_id
	WHERE m.role = 'owner' AND o.plan = 'pro'
);
