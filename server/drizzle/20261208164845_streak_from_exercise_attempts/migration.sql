DROP POLICY "learner_streak_activity_read_own" ON "learner_streak_activity";--> statement-breakpoint
-- Course deletion intentionally removes its attempts and their streak days.
-- No independent activity history or completion-date fallback is retained.
CREATE OR REPLACE FUNCTION asignx_private.current_streak(learner uuid) RETURNS integer
 LANGUAGE sql STABLE SET search_path='' AS $$
 WITH days AS (
  SELECT DISTINCT (a.started_at AT TIME ZONE p.timezone)::date AS day
  FROM public.exercise_attempts a JOIN public.enrollments e ON e.id=a.enrollment_id
  JOIN public.profiles p ON p.id=e.user_id WHERE e.user_id=learner
 ), numbered AS (
  SELECT day,row_number() OVER(ORDER BY day DESC)::int AS n,max(day) OVER() AS last_day FROM days
 )
 SELECT count(*)::int FROM numbered WHERE day=last_day-(n-1)
 AND last_day BETWEEN (SELECT (now() AT TIME ZONE timezone)::date-1 FROM public.profiles WHERE id=learner)
 AND (SELECT (now() AT TIME ZONE timezone)::date FROM public.profiles WHERE id=learner)
$$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION asignx_private.record_exercise_streak() RETURNS trigger
 LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE learner uuid;
BEGIN
 SELECT user_id INTO learner FROM public.enrollments WHERE id=NEW.enrollment_id;
 PERFORM asignx_private.award_achievements(learner);
 RETURN NEW;
END $$;
--> statement-breakpoint
DROP TABLE "learner_streak_activity";
