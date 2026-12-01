-- Rankings now use the original XP ledger, including its content-delete cascades.
DROP TRIGGER IF EXISTS xp_awards_leaderboard ON public.xp_awards;
--> statement-breakpoint
DROP FUNCTION IF EXISTS asignx_private.record_leaderboard_xp();
--> statement-breakpoint
DROP POLICY "leaderboard_xp_read_own" ON "leaderboard_xp_awards";--> statement-breakpoint
DROP TABLE "leaderboard_xp_awards";--> statement-breakpoint
ALTER TABLE "profiles" ALTER COLUMN "leaderboard_visible" SET DEFAULT true;--> statement-breakpoint
CREATE INDEX "xp_awards_period_idx" ON "xp_awards" ("awarded_at","enrollment_id");
--> statement-breakpoint
-- Apply the new beta default to existing registered learners once.
UPDATE public.profiles p SET leaderboard_visible=true
FROM auth.users u WHERE u.id=p.id AND NOT u.is_anonymous AND p.role='learner';
