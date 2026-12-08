CREATE TABLE "learner_streak_activity" (
	"user_id" uuid,
	"activity_at" timestamp with time zone DEFAULT now(),
	CONSTRAINT "learner_streak_activity_pkey" PRIMARY KEY("user_id","activity_at")
);
--> statement-breakpoint
ALTER TABLE "learner_streak_activity" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "learner_streak_activity" ADD CONSTRAINT "learner_streak_activity_user_id_profiles_id_fkey" FOREIGN KEY ("user_id") REFERENCES "profiles"("id") ON DELETE CASCADE;--> statement-breakpoint
CREATE POLICY "learner_streak_activity_read_own" ON "learner_streak_activity" AS PERMISSIVE FOR SELECT TO "authenticated" USING ("learner_streak_activity"."user_id" = (select auth.uid()));
--> statement-breakpoint
-- Preserve dates that counted before this change. Future completions do not
-- write to this ledger. Keep timestamps so profile timezone behavior is unchanged.
INSERT INTO public.learner_streak_activity(user_id,activity_at)
 SELECT e.user_id,p.completed_at FROM public.lesson_progress p JOIN public.enrollments e ON e.id=p.enrollment_id WHERE p.completed_at IS NOT NULL
 UNION SELECT e.user_id,p.completed_at FROM learning_archive_20261202.lesson_progress p JOIN public.enrollments e ON e.id=p.enrollment_id WHERE p.completed_at IS NOT NULL
 UNION SELECT r.user_id,r.completed_at FROM public.practice_rounds r WHERE r.completed_at IS NOT NULL AND asignx_private.practice_round_succeeded(r.id)
 UNION SELECT r.user_id,r.completed_at FROM learning_archive_20261202.practice_rounds r WHERE r.completed_at IS NOT NULL AND asignx_private.archived_practice_succeeded(r.id)
 ON CONFLICT DO NOTHING;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION asignx_private.current_streak(learner uuid) RETURNS integer
 LANGUAGE sql STABLE SET search_path='' AS $$
 WITH days AS (
  SELECT DISTINCT (a.activity_at AT TIME ZONE u.timezone)::date AS day
  FROM public.learner_streak_activity a JOIN public.profiles u ON u.id=a.user_id WHERE a.user_id=learner
 ), numbered AS (
  SELECT day,row_number() OVER(ORDER BY day DESC)::int AS n,max(day) OVER() AS last_day FROM days
 )
 SELECT count(*)::int FROM numbered WHERE day=last_day-(n-1)
 AND last_day BETWEEN (SELECT (now() AT TIME ZONE timezone)::date-1 FROM public.profiles WHERE id=learner)
 AND (SELECT (now() AT TIME ZONE timezone)::date FROM public.profiles WHERE id=learner)
$$;
--> statement-breakpoint
CREATE FUNCTION asignx_private.record_exercise_streak() RETURNS trigger
 LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE learner uuid;
BEGIN
 SELECT user_id INTO learner FROM public.enrollments WHERE id=NEW.enrollment_id;
 INSERT INTO public.learner_streak_activity(user_id,activity_at) VALUES(learner,NEW.started_at) ON CONFLICT DO NOTHING;
 PERFORM asignx_private.award_achievements(learner);
 RETURN NEW;
END $$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION asignx_private.record_exercise_streak() FROM PUBLIC,anon,authenticated;
REVOKE ALL ON TABLE public.learner_streak_activity FROM anon,authenticated;
GRANT SELECT ON TABLE public.learner_streak_activity TO authenticated;
GRANT ALL ON TABLE public.learner_streak_activity TO service_role;
--> statement-breakpoint
CREATE TRIGGER streak_on_exercise_start AFTER INSERT ON public.exercise_attempts
 FOR EACH ROW EXECUTE FUNCTION asignx_private.record_exercise_streak();
