CREATE TABLE "leaderboard_xp_awards" (
	"award_id" uuid PRIMARY KEY,
	"user_id" uuid NOT NULL,
	"amount" integer NOT NULL,
	"awarded_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "leaderboard_xp_nonnegative" CHECK ("amount" >= 0)
);
--> statement-breakpoint
ALTER TABLE "leaderboard_xp_awards" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "profiles" ADD COLUMN "leaderboard_visible" boolean DEFAULT false NOT NULL;--> statement-breakpoint
CREATE INDEX "leaderboard_xp_period_idx" ON "leaderboard_xp_awards" ("awarded_at","user_id");--> statement-breakpoint
ALTER TABLE "leaderboard_xp_awards" ADD CONSTRAINT "leaderboard_xp_awards_user_id_profiles_id_fkey" FOREIGN KEY ("user_id") REFERENCES "profiles"("id") ON DELETE CASCADE;--> statement-breakpoint
CREATE POLICY "leaderboard_xp_read_own" ON "leaderboard_xp_awards" AS PERMISSIVE FOR SELECT TO "authenticated" USING ("leaderboard_xp_awards"."user_id" = (select auth.uid()));
--> statement-breakpoint
-- Block concurrent award writes while capturing the initial ledger snapshot.
LOCK TABLE public.xp_awards IN SHARE ROW EXCLUSIVE MODE;
--> statement-breakpoint
INSERT INTO public.leaderboard_xp_awards(award_id,user_id,amount,awarded_at)
SELECT a.id,e.user_id,a.amount,a.awarded_at FROM public.xp_awards a
JOIN public.enrollments e ON e.id=a.enrollment_id
JOIN auth.users u ON u.id=e.user_id WHERE NOT u.is_anonymous
ON CONFLICT (award_id) DO NOTHING;
--> statement-breakpoint
CREATE FUNCTION asignx_private.record_leaderboard_xp() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$ BEGIN
 INSERT INTO public.leaderboard_xp_awards(award_id,user_id,amount,awarded_at)
 SELECT NEW.id,e.user_id,NEW.amount,NEW.awarded_at FROM public.enrollments e
 JOIN auth.users u ON u.id=e.user_id WHERE e.id=NEW.enrollment_id AND NOT u.is_anonymous
 ON CONFLICT (award_id) DO NOTHING;
 RETURN NEW;
END $$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION asignx_private.record_leaderboard_xp() FROM PUBLIC, anon, authenticated;
--> statement-breakpoint
CREATE TRIGGER xp_awards_leaderboard AFTER INSERT ON public.xp_awards
FOR EACH ROW EXECUTE FUNCTION asignx_private.record_leaderboard_xp();
--> statement-breakpoint
CREATE TRIGGER leaderboard_xp_immutable BEFORE UPDATE ON public.leaderboard_xp_awards
FOR EACH ROW EXECUTE FUNCTION asignx_private.reject_update();

--> statement-breakpoint
GRANT SELECT ON public.leaderboard_xp_awards TO authenticated;
GRANT ALL ON public.leaderboard_xp_awards TO service_role;
