-- User-selected transition: archive existing learning content/history, start with
-- an empty active hierarchy. Preserve accounts, signs, enrollments, XP and badges.
CREATE SCHEMA learning_archive_20261202;
REVOKE ALL ON SCHEMA learning_archive_20261202 FROM PUBLIC,anon,authenticated;
CREATE TABLE learning_archive_20261202.courses AS TABLE public.courses;
CREATE TABLE learning_archive_20261202.enrollments AS TABLE public.enrollments;
CREATE TABLE learning_archive_20261202.xp_awards AS TABLE public.xp_awards;
--> statement-breakpoint
DO $$ DECLARE item text; BEGIN
 FOREACH item IN ARRAY ARRAY['lessons','lesson_signs','exercises','exercise_options',
 'exercise_attempts','lesson_progress','lesson_runs','lesson_run_questions','units',
 'curriculum_lessons','curriculum_sessions','curriculum_revisions','curriculum_runs',
 'curriculum_unlocks','curriculum_images','practice_rounds','practice_round_questions','practice_submissions'] LOOP
  EXECUTE format('ALTER TABLE public.%I SET SCHEMA learning_archive_20261202',item);
 END LOOP;
END $$;
--> statement-breakpoint
DO $$ DECLARE item record; BEGIN
 FOR item IN SELECT tgname FROM pg_trigger WHERE tgrelid='public.courses'::regclass AND NOT tgisinternal LOOP
  EXECUTE format('DROP TRIGGER %I ON public.courses',item.tgname);
 END LOOP;
 FOR item IN SELECT tgname FROM pg_trigger WHERE tgrelid='public.xp_awards'::regclass AND NOT tgisinternal LOOP
  EXECUTE format('DROP TRIGGER %I ON public.xp_awards',item.tgname);
 END LOOP;
 FOR item IN SELECT conname FROM pg_constraint WHERE conrelid='public.xp_awards'::regclass AND contype='f'
  AND confrelid<>'public.enrollments'::regclass LOOP
  EXECUTE format('ALTER TABLE public.xp_awards DROP CONSTRAINT %I',item.conname);
 END LOOP;
END $$;
ALTER TABLE public.xp_awards DROP CONSTRAINT xp_awards_source;
DROP INDEX public.xp_awards_first_claim;
ALTER TABLE public.xp_awards ALTER COLUMN lesson_id DROP NOT NULL;
UPDATE public.xp_awards SET lesson_id=NULL,exercise_id=NULL,source='historical';
ALTER TABLE public.xp_awards DROP COLUMN run_id,DROP COLUMN curriculum_run_id,DROP COLUMN question_identity;
ALTER TABLE public.xp_awards ADD COLUMN attempt_id uuid,ADD COLUMN question_id text;
UPDATE public.courses SET is_published=false;
--> statement-breakpoint

CREATE TABLE "exercise_attempts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"enrollment_id" uuid NOT NULL,
	"exercise_id" uuid NOT NULL,
	"revision_id" uuid NOT NULL,
	"state" jsonb NOT NULL,
	"replay" boolean DEFAULT false NOT NULL,
	"perfect" boolean DEFAULT false NOT NULL,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"completed_at" timestamp with time zone,
	CONSTRAINT "attempt_state_object" CHECK (jsonb_typeof("state")='object')
);
--> statement-breakpoint
ALTER TABLE "exercise_attempts" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "exercise_questions" (
	"id" text PRIMARY KEY,
	"exercise_id" uuid NOT NULL,
	"answer_type" text NOT NULL,
	"prompt" text NOT NULL,
	"sign_id" uuid,
	"target_word" text,
	"answer_config" jsonb DEFAULT '{}' NOT NULL,
	"xp_value" integer DEFAULT 0 NOT NULL,
	"sort_order" integer NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	CONSTRAINT "question_type_valid" CHECK ("answer_type" in ('multiple_choice','matching','sequencing','camera','fingerspelling')),
	CONSTRAINT "question_positive_order" CHECK ("sort_order">0),
	CONSTRAINT "question_nonnegative_xp" CHECK ("xp_value">=0)
);
--> statement-breakpoint
ALTER TABLE "exercise_questions" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "exercise_revisions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"exercise_id" uuid NOT NULL,
	"revision" integer NOT NULL,
	"questions" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "exercise_revision_number" UNIQUE("exercise_id","revision"),
	CONSTRAINT "revision_questions_valid" CHECK (jsonb_typeof("questions")='array' and jsonb_array_length("questions") between 1 and 200)
);
--> statement-breakpoint
ALTER TABLE "exercise_revisions" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "exercise_unlocks" (
	"enrollment_id" uuid,
	"exercise_id" uuid,
	"unlocked_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "exercise_unlocks_pkey" PRIMARY KEY("enrollment_id","exercise_id")
);
--> statement-breakpoint
ALTER TABLE "exercise_unlocks" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "exercises" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"lesson_id" uuid NOT NULL,
	"title" text NOT NULL,
	"sort_order" integer NOT NULL,
	"is_required" boolean DEFAULT true NOT NULL,
	"is_published" boolean DEFAULT false NOT NULL,
	CONSTRAINT "exercises_lesson_order_unique" UNIQUE("lesson_id","sort_order"),
	CONSTRAINT "exercises_positive_order" CHECK ("sort_order">0),
	CONSTRAINT "exercises_nonblank_title" CHECK (length(btrim("title"))>0)
);
--> statement-breakpoint
ALTER TABLE "exercises" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "lesson_progress" (
	"enrollment_id" uuid,
	"lesson_id" uuid,
	"perfected_at" timestamp with time zone,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"completed_at" timestamp with time zone,
	CONSTRAINT "lesson_progress_pkey" PRIMARY KEY("enrollment_id","lesson_id"),
	CONSTRAINT "lesson_progress_completion_valid" CHECK ("completed_at" is null or "completed_at" >= "started_at")
);
--> statement-breakpoint
ALTER TABLE "lesson_progress" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "lesson_signs" (
	"lesson_id" uuid,
	"sign_id" uuid,
	"sort_order" integer NOT NULL,
	CONSTRAINT "lesson_signs_pkey" PRIMARY KEY("lesson_id","sign_id"),
	CONSTRAINT "lesson_signs_order_unique" UNIQUE("lesson_id","sort_order"),
	CONSTRAINT "lesson_signs_sort_order_positive" CHECK ("sort_order" > 0)
);
--> statement-breakpoint
ALTER TABLE "lesson_signs" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "lessons" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"unit_id" uuid NOT NULL,
	"title" varchar(150) NOT NULL,
	"content" text,
	"sort_order" integer NOT NULL,
	"xp_reward" integer DEFAULT 10 NOT NULL,
	"is_published" boolean DEFAULT false NOT NULL,
	CONSTRAINT "lessons_course_order_unique" UNIQUE("unit_id","sort_order"),
	CONSTRAINT "lessons_title_nonblank" CHECK (length(btrim("title")) > 0),
	CONSTRAINT "lessons_sort_order_positive" CHECK ("sort_order" > 0),
	CONSTRAINT "lessons_xp_nonnegative" CHECK ("xp_reward" >= 0)
);
--> statement-breakpoint
ALTER TABLE "lessons" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "practice_round_questions" (
	"round_id" uuid,
	"question_index" integer,
	"question_id" text NOT NULL,
	CONSTRAINT "practice_round_questions_pkey" PRIMARY KEY("round_id","question_index"),
	CONSTRAINT "practice_question_index" CHECK ("question_index" between 0 and 2)
);
--> statement-breakpoint
ALTER TABLE "practice_round_questions" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "practice_rounds" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"user_id" uuid NOT NULL,
	"completed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"invalidated_at" timestamp with time zone,
	"heart_restored" boolean DEFAULT false NOT NULL
);
--> statement-breakpoint
ALTER TABLE "practice_rounds" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "practice_submissions" (
	"id" uuid PRIMARY KEY,
	"round_id" uuid NOT NULL,
	"question_index" integer NOT NULL,
	"selected_option_id" text NOT NULL,
	"is_correct" boolean NOT NULL,
	"submitted_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "practice_submissions" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "question_options" (
	"id" text PRIMARY KEY,
	"question_id" text NOT NULL,
	"option_text" text NOT NULL,
	"sign_id" uuid,
	"is_correct" boolean DEFAULT false NOT NULL,
	"sort_order" integer NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	CONSTRAINT "option_positive_order" CHECK ("sort_order">0)
);
--> statement-breakpoint
ALTER TABLE "question_options" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "question_responses" (
	"id" uuid PRIMARY KEY,
	"attempt_id" uuid NOT NULL,
	"question_id" text NOT NULL,
	"selected_option_id" text,
	"answer_payload" jsonb NOT NULL,
	"is_correct" boolean NOT NULL,
	"model_version" varchar(50),
	"recognition_confidence" numeric(6,5),
	"submitted_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "question_responses" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "units" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"course_id" uuid NOT NULL,
	"title" text NOT NULL,
	"sort_order" integer NOT NULL,
	"is_published" boolean DEFAULT false NOT NULL,
	CONSTRAINT "units_order" UNIQUE("course_id","sort_order"),
	CONSTRAINT "units_positive_order" CHECK ("sort_order">0),
	CONSTRAINT "units_nonblank_title" CHECK (length(btrim("title"))>0)
);
--> statement-breakpoint
ALTER TABLE "units" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE UNIQUE INDEX "one_active_exercise_attempt" ON "exercise_attempts" ("enrollment_id","exercise_id") WHERE "completed_at" is null;--> statement-breakpoint
CREATE UNIQUE INDEX "question_active_order" ON "exercise_questions" ("exercise_id","sort_order") WHERE "active";--> statement-breakpoint
CREATE INDEX "lesson_progress_lesson_idx" ON "lesson_progress" ("lesson_id");--> statement-breakpoint
CREATE INDEX "lesson_signs_sign_idx" ON "lesson_signs" ("sign_id");--> statement-breakpoint
CREATE UNIQUE INDEX "practice_one_active" ON "practice_rounds" ("user_id") WHERE "completed_at" is null and "invalidated_at" is null;--> statement-breakpoint
CREATE UNIQUE INDEX "practice_one_correct" ON "practice_submissions" ("round_id","question_index") WHERE "is_correct";--> statement-breakpoint
CREATE UNIQUE INDEX "option_active_order" ON "question_options" ("question_id","sort_order") WHERE "active";--> statement-breakpoint
ALTER TABLE "exercise_attempts" ADD CONSTRAINT "exercise_attempts_enrollment_id_enrollments_id_fkey" FOREIGN KEY ("enrollment_id") REFERENCES "enrollments"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "exercise_attempts" ADD CONSTRAINT "exercise_attempts_exercise_id_exercises_id_fkey" FOREIGN KEY ("exercise_id") REFERENCES "exercises"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "exercise_attempts" ADD CONSTRAINT "exercise_attempts_revision_id_exercise_revisions_id_fkey" FOREIGN KEY ("revision_id") REFERENCES "exercise_revisions"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "exercise_questions" ADD CONSTRAINT "exercise_questions_exercise_id_exercises_id_fkey" FOREIGN KEY ("exercise_id") REFERENCES "exercises"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "exercise_questions" ADD CONSTRAINT "exercise_questions_sign_id_signs_id_fkey" FOREIGN KEY ("sign_id") REFERENCES "signs"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "exercise_revisions" ADD CONSTRAINT "exercise_revisions_exercise_id_exercises_id_fkey" FOREIGN KEY ("exercise_id") REFERENCES "exercises"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "exercise_unlocks" ADD CONSTRAINT "exercise_unlocks_enrollment_id_enrollments_id_fkey" FOREIGN KEY ("enrollment_id") REFERENCES "enrollments"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "exercise_unlocks" ADD CONSTRAINT "exercise_unlocks_exercise_id_exercises_id_fkey" FOREIGN KEY ("exercise_id") REFERENCES "exercises"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "exercises" ADD CONSTRAINT "exercises_lesson_id_lessons_id_fkey" FOREIGN KEY ("lesson_id") REFERENCES "lessons"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "lesson_progress" ADD CONSTRAINT "lesson_progress_enrollment_id_enrollments_id_fkey" FOREIGN KEY ("enrollment_id") REFERENCES "enrollments"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "lesson_progress" ADD CONSTRAINT "lesson_progress_lesson_id_lessons_id_fkey" FOREIGN KEY ("lesson_id") REFERENCES "lessons"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "lesson_signs" ADD CONSTRAINT "lesson_signs_lesson_id_lessons_id_fkey" FOREIGN KEY ("lesson_id") REFERENCES "lessons"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "lesson_signs" ADD CONSTRAINT "lesson_signs_sign_id_signs_id_fkey" FOREIGN KEY ("sign_id") REFERENCES "signs"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "lessons" ADD CONSTRAINT "lessons_unit_id_units_id_fkey" FOREIGN KEY ("unit_id") REFERENCES "units"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "practice_round_questions" ADD CONSTRAINT "practice_round_questions_round_id_practice_rounds_id_fkey" FOREIGN KEY ("round_id") REFERENCES "practice_rounds"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "practice_round_questions" ADD CONSTRAINT "practice_round_questions_question_id_exercise_questions_id_fkey" FOREIGN KEY ("question_id") REFERENCES "exercise_questions"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "practice_rounds" ADD CONSTRAINT "practice_rounds_user_id_profiles_id_fkey" FOREIGN KEY ("user_id") REFERENCES "profiles"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "practice_submissions" ADD CONSTRAINT "practice_submissions_ZwnlBRI0c1vD_fkey" FOREIGN KEY ("selected_option_id") REFERENCES "question_options"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "practice_submissions" ADD CONSTRAINT "practice_submissions_uOoQpnAkNLSY_fkey" FOREIGN KEY ("round_id","question_index") REFERENCES "practice_round_questions"("round_id","question_index") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "question_options" ADD CONSTRAINT "question_options_question_id_exercise_questions_id_fkey" FOREIGN KEY ("question_id") REFERENCES "exercise_questions"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "question_options" ADD CONSTRAINT "question_options_sign_id_signs_id_fkey" FOREIGN KEY ("sign_id") REFERENCES "signs"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "question_responses" ADD CONSTRAINT "question_responses_attempt_id_exercise_attempts_id_fkey" FOREIGN KEY ("attempt_id") REFERENCES "exercise_attempts"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "question_responses" ADD CONSTRAINT "question_responses_question_id_exercise_questions_id_fkey" FOREIGN KEY ("question_id") REFERENCES "exercise_questions"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "units" ADD CONSTRAINT "units_course_id_courses_id_fkey" FOREIGN KEY ("course_id") REFERENCES "courses"("id") ON DELETE CASCADE;--> statement-breakpoint
CREATE POLICY "lesson_progress_read_own" ON "lesson_progress" AS PERMISSIVE FOR SELECT TO "authenticated" USING (exists (select 1 from public.enrollments e where e.id = "lesson_progress"."enrollment_id" and e.user_id = (select auth.uid())));--> statement-breakpoint
CREATE POLICY "lesson_signs_read_published" ON "lesson_signs" AS PERMISSIVE FOR SELECT TO "anon", "authenticated" USING (exists (select 1 from public.lessons l join public.units u on u.id=l.unit_id join public.courses c on c.id = u.course_id where l.id = "lesson_signs"."lesson_id" and l.is_published and u.is_published and c.is_published) and exists (select 1 from public.signs s where s.id = "lesson_signs"."sign_id" and s.is_published));--> statement-breakpoint
CREATE POLICY "lessons_read_published" ON "lessons" AS PERMISSIVE FOR SELECT TO "anon", "authenticated" USING ("lessons"."is_published" and exists (select 1 from public.courses c join public.units u on u.course_id=c.id where u.id = "lessons"."unit_id" and u.is_published and c.is_published));
--> statement-breakpoint
ALTER TABLE public.xp_awards ADD FOREIGN KEY(lesson_id) REFERENCES public.lessons(id) ON DELETE CASCADE;
ALTER TABLE public.xp_awards ADD FOREIGN KEY(exercise_id) REFERENCES public.exercises(id) ON DELETE CASCADE;
ALTER TABLE public.xp_awards ADD FOREIGN KEY(attempt_id) REFERENCES public.exercise_attempts(id) ON DELETE CASCADE;
ALTER TABLE public.xp_awards ADD FOREIGN KEY(question_id) REFERENCES public.exercise_questions(id) ON DELETE CASCADE;
CREATE UNIQUE INDEX xp_first_question ON public.xp_awards(enrollment_id,question_id) WHERE source='first_question';
CREATE UNIQUE INDEX xp_replay_attempt ON public.xp_awards(attempt_id) WHERE source='replay';
CREATE UNIQUE INDEX xp_material_lesson ON public.xp_awards(enrollment_id,lesson_id) WHERE source='material';
REVOKE ALL ON public.units,public.lessons,public.lesson_signs,public.exercises,public.exercise_questions,
 public.question_options,public.exercise_revisions,public.exercise_attempts,public.question_responses,
 public.exercise_unlocks,public.lesson_progress,public.practice_rounds,public.practice_round_questions,
 public.practice_submissions FROM anon,authenticated;
--> statement-breakpoint
CREATE FUNCTION asignx_private.learning_guard() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
DECLARE parent_exercise uuid; owner_enrollment uuid; pinned jsonb;
BEGIN
 IF TG_TABLE_NAME='exercise_revisions' THEN
  IF TG_OP='UPDATE' THEN RAISE EXCEPTION 'Exercise revisions are immutable'; END IF;
  IF NEW.revision<1 OR jsonb_typeof(NEW.questions)<>'array' OR jsonb_array_length(NEW.questions) NOT BETWEEN 1 AND 200 THEN RAISE EXCEPTION 'Invalid exercise revision'; END IF;
 ELSIF TG_TABLE_NAME='exercise_attempts' THEN
  IF TG_OP='UPDATE' AND (NEW.enrollment_id<>OLD.enrollment_id OR NEW.exercise_id<>OLD.exercise_id OR NEW.revision_id<>OLD.revision_id) THEN RAISE EXCEPTION 'Attempt identity is immutable'; END IF;
  IF NOT EXISTS(SELECT 1 FROM public.exercise_revisions v JOIN public.exercises x ON x.id=v.exercise_id JOIN public.lessons l ON l.id=x.lesson_id
   JOIN public.units u ON u.id=l.unit_id JOIN public.enrollments e ON e.course_id=u.course_id
   WHERE v.id=NEW.revision_id AND x.id=NEW.exercise_id AND e.id=NEW.enrollment_id) THEN RAISE EXCEPTION 'Attempt ancestry mismatch'; END IF;
 ELSIF TG_TABLE_NAME='question_responses' THEN
  IF TG_OP='UPDATE' THEN RAISE EXCEPTION 'Question responses are immutable'; END IF;
  SELECT v.questions INTO pinned FROM public.exercise_attempts a JOIN public.exercise_revisions v ON v.id=a.revision_id WHERE a.id=NEW.attempt_id;
  IF NOT EXISTS(SELECT 1 FROM jsonb_array_elements(pinned) q WHERE q->>'id'=NEW.question_id
   AND (NEW.selected_option_id IS NULL OR EXISTS(SELECT 1 FROM jsonb_array_elements(q->'options') o WHERE o->>'id'=NEW.selected_option_id))) THEN RAISE EXCEPTION 'Response does not belong to pinned revision'; END IF;
 ELSIF TG_TABLE_NAME='exercise_unlocks' THEN
  IF NOT EXISTS(SELECT 1 FROM public.exercises x JOIN public.lessons l ON l.id=x.lesson_id JOIN public.units u ON u.id=l.unit_id
   JOIN public.enrollments e ON e.course_id=u.course_id WHERE e.id=NEW.enrollment_id AND x.id=NEW.exercise_id) THEN RAISE EXCEPTION 'Unlock ancestry mismatch'; END IF;
 ELSIF TG_TABLE_NAME='lesson_progress' THEN
  IF NOT EXISTS(SELECT 1 FROM public.lessons l JOIN public.units u ON u.id=l.unit_id JOIN public.enrollments e ON e.course_id=u.course_id
   WHERE e.id=NEW.enrollment_id AND l.id=NEW.lesson_id) THEN RAISE EXCEPTION 'Progress ancestry mismatch'; END IF;
 ELSIF TG_TABLE_NAME='xp_awards' THEN
  IF NEW.source='historical' THEN RAISE EXCEPTION 'Historical awards are migration-only'; END IF;
  IF NOT EXISTS(SELECT 1 FROM public.lessons l JOIN public.units u ON u.id=l.unit_id JOIN public.enrollments e ON e.course_id=u.course_id WHERE e.id=NEW.enrollment_id AND l.id=NEW.lesson_id)
   OR (NEW.attempt_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.exercise_attempts a JOIN public.exercises x ON x.id=a.exercise_id
    WHERE a.id=NEW.attempt_id AND a.enrollment_id=NEW.enrollment_id AND a.exercise_id=NEW.exercise_id AND x.lesson_id=NEW.lesson_id AND a.completed_at IS NOT NULL))
   OR (NEW.question_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.exercise_attempts a JOIN public.exercise_revisions v ON v.id=a.revision_id,
    LATERAL jsonb_array_elements(v.questions) q WHERE a.id=NEW.attempt_id AND q->>'id'=NEW.question_id))
   OR NEW.source NOT IN('first_question','replay','material') OR (NEW.source<>'material' AND NEW.attempt_id IS NULL)
   OR (NEW.source='first_question' AND NEW.question_id IS NULL) THEN RAISE EXCEPTION 'XP relationship mismatch'; END IF;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER revision_guard BEFORE INSERT OR UPDATE ON public.exercise_revisions FOR EACH ROW EXECUTE FUNCTION asignx_private.learning_guard();
CREATE TRIGGER attempt_guard BEFORE INSERT OR UPDATE ON public.exercise_attempts FOR EACH ROW EXECUTE FUNCTION asignx_private.learning_guard();
CREATE TRIGGER response_guard BEFORE INSERT OR UPDATE ON public.question_responses FOR EACH ROW EXECUTE FUNCTION asignx_private.learning_guard();
CREATE TRIGGER unlock_guard BEFORE INSERT OR UPDATE ON public.exercise_unlocks FOR EACH ROW EXECUTE FUNCTION asignx_private.learning_guard();
CREATE TRIGGER progress_guard BEFORE INSERT OR UPDATE ON public.lesson_progress FOR EACH ROW EXECUTE FUNCTION asignx_private.learning_guard();
CREATE TRIGGER xp_guard BEFORE INSERT ON public.xp_awards FOR EACH ROW EXECUTE FUNCTION asignx_private.learning_guard();
--> statement-breakpoint
CREATE OR REPLACE FUNCTION asignx_private.practice_round_succeeded(round_id uuid) RETURNS boolean LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT count(*)=3 AND bool_and(EXISTS(SELECT 1 FROM public.practice_submissions s WHERE s.round_id=q.round_id AND s.question_index=q.question_index AND s.is_correct))
 FROM public.practice_round_questions q WHERE q.round_id=practice_round_succeeded.round_id
$$;
CREATE FUNCTION asignx_private.archived_practice_succeeded(round_id uuid) RETURNS boolean LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT count(*)=3 AND bool_and(EXISTS(SELECT 1 FROM learning_archive_20261202.practice_submissions s WHERE s.round_id=q.round_id AND s.question_index=q.question_index AND s.is_correct))
 FROM learning_archive_20261202.practice_round_questions q WHERE q.round_id=archived_practice_succeeded.round_id
$$;
CREATE OR REPLACE FUNCTION asignx_private.current_streak(learner uuid) RETURNS integer LANGUAGE sql STABLE SET search_path='' AS $$
 WITH days AS(
  SELECT (p.completed_at AT TIME ZONE u.timezone)::date AS day FROM public.lesson_progress p JOIN public.enrollments e ON e.id=p.enrollment_id JOIN public.profiles u ON u.id=e.user_id WHERE e.user_id=learner AND p.completed_at IS NOT NULL
  UNION SELECT (p.completed_at AT TIME ZONE u.timezone)::date FROM learning_archive_20261202.lesson_progress p JOIN public.enrollments e ON e.id=p.enrollment_id JOIN public.profiles u ON u.id=e.user_id WHERE e.user_id=learner AND p.completed_at IS NOT NULL
  UNION SELECT (r.completed_at AT TIME ZONE u.timezone)::date FROM public.practice_rounds r JOIN public.profiles u ON u.id=r.user_id WHERE r.user_id=learner AND r.completed_at IS NOT NULL AND asignx_private.practice_round_succeeded(r.id)
  UNION SELECT (r.completed_at AT TIME ZONE u.timezone)::date FROM learning_archive_20261202.practice_rounds r JOIN public.profiles u ON u.id=r.user_id WHERE r.user_id=learner AND r.completed_at IS NOT NULL AND asignx_private.archived_practice_succeeded(r.id)
 ), numbered AS(SELECT day,row_number() OVER(ORDER BY day DESC)::int AS n,max(day) OVER() AS last_day FROM days)
 SELECT count(*)::int FROM numbered WHERE day=last_day-(n-1)
 AND last_day BETWEEN (SELECT (now() AT TIME ZONE timezone)::date-1 FROM public.profiles WHERE id=learner) AND (SELECT (now() AT TIME ZONE timezone)::date FROM public.profiles WHERE id=learner)
$$;
CREATE OR REPLACE FUNCTION asignx_private.achievement_metrics(learner uuid) RETURNS jsonb LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT jsonb_build_object(
 'completed_lessons',(SELECT count(*) FROM public.lesson_progress p JOIN public.enrollments e ON e.id=p.enrollment_id WHERE e.user_id=learner AND p.completed_at IS NOT NULL)
  +(SELECT count(*) FROM learning_archive_20261202.lesson_progress p JOIN public.enrollments e ON e.id=p.enrollment_id WHERE e.user_id=learner AND p.completed_at IS NOT NULL),
 'perfect_lessons',(SELECT count(*) FROM public.lesson_progress p JOIN public.enrollments e ON e.id=p.enrollment_id WHERE e.user_id=learner AND p.perfected_at IS NOT NULL)
  +(SELECT count(DISTINCT r.lesson_id) FROM learning_archive_20261202.lesson_runs r JOIN public.enrollments e ON e.id=r.enrollment_id WHERE e.user_id=learner AND r.completed_at IS NOT NULL AND r.perfect),
 'successful_practices',(SELECT count(*) FROM public.practice_rounds r WHERE r.user_id=learner AND r.completed_at IS NOT NULL AND asignx_private.practice_round_succeeded(r.id))+(SELECT count(*) FROM learning_archive_20261202.practice_rounds r WHERE r.user_id=learner AND r.completed_at IS NOT NULL AND asignx_private.archived_practice_succeeded(r.id)),
 'total_xp',(SELECT coalesce(sum(a.amount),0) FROM public.xp_awards a JOIN public.enrollments e ON e.id=a.enrollment_id WHERE e.user_id=learner),
 'streak_days',asignx_private.current_streak(learner),
 'completed_courses',(SELECT count(*) FROM public.enrollments e JOIN public.courses c ON c.id=e.course_id WHERE e.user_id=learner AND c.is_published
  AND EXISTS(SELECT 1 FROM public.units u JOIN public.lessons l ON l.unit_id=u.id WHERE u.course_id=c.id AND u.is_published AND l.is_published)
  AND NOT EXISTS(SELECT 1 FROM public.units u JOIN public.lessons l ON l.unit_id=u.id WHERE u.course_id=c.id AND u.is_published AND l.is_published
   AND NOT EXISTS(SELECT 1 FROM public.lesson_progress p WHERE p.enrollment_id=e.id AND p.lesson_id=l.id AND p.completed_at IS NOT NULL))))
$$;
CREATE FUNCTION asignx_private.learning_awards() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
DECLARE learner uuid; BEGIN
 IF TG_TABLE_NAME='practice_rounds' THEN learner=NEW.user_id; ELSE SELECT user_id INTO learner FROM public.enrollments WHERE id=NEW.enrollment_id; END IF;
 PERFORM asignx_private.award_achievements(learner);RETURN NEW;
END $$;
CREATE TRIGGER achievements_on_lesson AFTER INSERT OR UPDATE ON public.lesson_progress FOR EACH ROW WHEN(NEW.completed_at IS NOT NULL) EXECUTE FUNCTION asignx_private.learning_awards();
CREATE TRIGGER achievements_on_xp AFTER INSERT ON public.xp_awards FOR EACH ROW WHEN(NEW.amount>0) EXECUTE FUNCTION asignx_private.learning_awards();
CREATE TRIGGER achievements_on_practice AFTER UPDATE ON public.practice_rounds FOR EACH ROW WHEN(NEW.completed_at IS NOT NULL) EXECUTE FUNCTION asignx_private.learning_awards();

--> statement-breakpoint
DO $$ BEGIN IF to_regclass('storage.objects') IS NOT NULL THEN
 EXECUTE 'DROP POLICY IF EXISTS curriculum_image_read ON storage.objects';
 EXECUTE 'DROP POLICY IF EXISTS curriculum_image_upload ON storage.objects';
 -- Managed Storage buckets and objects are retained. Supabase forbids direct
 -- SQL deletion; optional bucket cleanup belongs to the Storage API, not DDL.
 END IF; END $$;
DROP FUNCTION IF EXISTS public.asignx_readable_curriculum_image(text);

--> statement-breakpoint
ALTER TABLE public.practice_round_questions ADD COLUMN revision_id uuid NOT NULL REFERENCES public.exercise_revisions(id) ON DELETE CASCADE;
ALTER TABLE public.xp_awards ALTER COLUMN source TYPE text;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION asignx_private.validate_achievement() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
DECLARE definition record; BEGIN
 SELECT * INTO definition FROM public.achievements WHERE id=NEW.achievement_id;
 IF NOT FOUND OR (asignx_private.achievement_metrics(NEW.user_id)->>definition.metric)::bigint<definition.threshold THEN
  RAISE EXCEPTION 'Achievement requirement not met';
 END IF;RETURN NEW;
END $$;
CREATE OR REPLACE FUNCTION asignx_private.invalidate_course_practice() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
BEGIN
 UPDATE public.practice_rounds r SET invalidated_at=now() WHERE r.completed_at IS NULL AND EXISTS(
  SELECT 1 FROM public.practice_round_questions p JOIN public.exercise_questions q ON q.id=p.question_id JOIN public.exercises x ON x.id=q.exercise_id
  JOIN public.lessons l ON l.id=x.lesson_id JOIN public.units u ON u.id=l.unit_id WHERE p.round_id=r.id AND u.course_id=OLD.id);
 IF TG_OP='DELETE' THEN DELETE FROM learning_archive_20261202.courses WHERE id=OLD.id;RETURN OLD; END IF;RETURN NEW;
END $$;
CREATE TRIGGER invalidate_learning_practice BEFORE DELETE OR UPDATE OF is_published ON public.courses FOR EACH ROW EXECUTE FUNCTION asignx_private.invalidate_course_practice();
CREATE FUNCTION asignx_private.cleanup_learning_archive_enrollment() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 DELETE FROM learning_archive_20261202.xp_awards WHERE enrollment_id=OLD.id;
 DELETE FROM learning_archive_20261202.enrollments WHERE id=OLD.id;
 RETURN OLD;
END $$;
REVOKE ALL ON FUNCTION asignx_private.cleanup_learning_archive_enrollment() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER cleanup_learning_archive_enrollment BEFORE DELETE ON public.enrollments FOR EACH ROW EXECUTE FUNCTION asignx_private.cleanup_learning_archive_enrollment();
