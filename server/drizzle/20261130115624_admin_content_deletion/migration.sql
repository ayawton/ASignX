ALTER TABLE "practice_round_questions" DROP CONSTRAINT "practice_round_questions_exercise_id_exercises_id_fkey";--> statement-breakpoint
ALTER TABLE "practice_rounds" ADD COLUMN "invalidated_at" timestamp with time zone;--> statement-breakpoint
DROP INDEX "practice_one_active";--> statement-breakpoint
CREATE UNIQUE INDEX "practice_one_active" ON "practice_rounds" ("user_id") WHERE "completed_at" is null and "invalidated_at" is null;--> statement-breakpoint
ALTER TABLE "practice_round_questions" ADD CONSTRAINT "practice_round_questions_exercise_id_exercises_id_fkey" FOREIGN KEY ("exercise_id") REFERENCES "exercises"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "enrollments" DROP CONSTRAINT "enrollments_course_id_courses_id_fkey", ADD CONSTRAINT "enrollments_course_id_courses_id_fkey" FOREIGN KEY ("course_id") REFERENCES "courses"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "exercise_attempts" DROP CONSTRAINT "exercise_attempts_exercise_id_exercises_id_fkey", ADD CONSTRAINT "exercise_attempts_exercise_id_exercises_id_fkey" FOREIGN KEY ("exercise_id") REFERENCES "exercises"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "exercise_attempts" DROP CONSTRAINT "exercise_attempts_selected_option_fk", ADD CONSTRAINT "exercise_attempts_selected_option_fk" FOREIGN KEY ("exercise_id","selected_option_id") REFERENCES "exercise_options"("exercise_id","id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "exercise_options" DROP CONSTRAINT "exercise_options_exercise_id_exercises_id_fkey", ADD CONSTRAINT "exercise_options_exercise_id_exercises_id_fkey" FOREIGN KEY ("exercise_id") REFERENCES "exercises"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "exercises" DROP CONSTRAINT "exercises_lesson_id_lessons_id_fkey", ADD CONSTRAINT "exercises_lesson_id_lessons_id_fkey" FOREIGN KEY ("lesson_id") REFERENCES "lessons"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "lesson_progress" DROP CONSTRAINT "lesson_progress_lesson_id_lessons_id_fkey", ADD CONSTRAINT "lesson_progress_lesson_id_lessons_id_fkey" FOREIGN KEY ("lesson_id") REFERENCES "lessons"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "lesson_run_questions" DROP CONSTRAINT "lesson_run_questions_exercise_id_exercises_id_fkey", ADD CONSTRAINT "lesson_run_questions_exercise_id_exercises_id_fkey" FOREIGN KEY ("exercise_id") REFERENCES "exercises"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "lesson_runs" DROP CONSTRAINT "lesson_runs_lesson_id_lessons_id_fkey", ADD CONSTRAINT "lesson_runs_lesson_id_lessons_id_fkey" FOREIGN KEY ("lesson_id") REFERENCES "lessons"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "lessons" DROP CONSTRAINT "lessons_course_id_courses_id_fkey", ADD CONSTRAINT "lessons_course_id_courses_id_fkey" FOREIGN KEY ("course_id") REFERENCES "courses"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "practice_submissions" DROP CONSTRAINT "practice_submissions_zVn33Ig5J4FH_fkey", ADD CONSTRAINT "practice_submissions_zVn33Ig5J4FH_fkey" FOREIGN KEY ("selected_option_id") REFERENCES "exercise_options"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "profile_achievements" DROP CONSTRAINT "profile_achievements_achievement_id_achievements_id_fkey", ADD CONSTRAINT "profile_achievements_achievement_id_achievements_id_fkey" FOREIGN KEY ("achievement_id") REFERENCES "achievements"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "xp_awards" DROP CONSTRAINT "xp_awards_lesson_id_lessons_id_fkey", ADD CONSTRAINT "xp_awards_lesson_id_lessons_id_fkey" FOREIGN KEY ("lesson_id") REFERENCES "lessons"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "xp_awards" DROP CONSTRAINT "xp_awards_exercise_id_exercises_id_fkey", ADD CONSTRAINT "xp_awards_exercise_id_exercises_id_fkey" FOREIGN KEY ("exercise_id") REFERENCES "exercises"("id") ON DELETE CASCADE;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION asignx_private.guard_quiz_definition() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE v_exercise_id uuid; v_lesson_id uuid; published boolean;
BEGIN
    IF TG_TABLE_NAME = 'exercises' THEN
        IF TG_OP <> 'INSERT' THEN v_exercise_id := OLD.id; v_lesson_id := OLD.lesson_id;
        ELSE v_exercise_id := NEW.id; v_lesson_id := NEW.lesson_id; END IF;
    ELSE
        IF TG_OP <> 'INSERT' THEN v_exercise_id := OLD.exercise_id; ELSE v_exercise_id := NEW.exercise_id; END IF;
        SELECT x.lesson_id INTO v_lesson_id FROM public.exercises x WHERE x.id = v_exercise_id;
    END IF;
    -- The owning course has already been deleted by FK cascading. Normal edits stay frozen.
    IF TG_OP = 'DELETE' AND NOT EXISTS (SELECT 1 FROM public.lessons l JOIN public.courses c ON c.id=l.course_id WHERE l.id=v_lesson_id) THEN RETURN OLD; END IF;
    SELECT l.is_published INTO published FROM public.lessons l WHERE l.id = v_lesson_id FOR UPDATE;
    IF published OR EXISTS (SELECT 1 FROM public.exercise_attempts a WHERE a.exercise_id = v_exercise_id)
        OR EXISTS (SELECT 1 FROM public.lesson_progress p WHERE p.lesson_id = v_lesson_id AND p.completed_at IS NOT NULL) THEN
        RAISE EXCEPTION 'Published or used quiz definitions are frozen; create a new lesson/exercise version' USING ERRCODE = '23514';
    END IF;
    IF TG_OP = 'UPDATE' THEN
        IF TG_TABLE_NAME = 'exercises' THEN
            IF NEW.lesson_id IS DISTINCT FROM OLD.lesson_id THEN
                RAISE EXCEPTION 'Exercise lesson is immutable' USING ERRCODE = '23514';
            END IF;
        ELSE
            IF NEW.exercise_id IS DISTINCT FROM OLD.exercise_id THEN
                RAISE EXCEPTION 'Option exercise is immutable' USING ERRCODE = '23514';
            END IF;
        END IF;
    END IF;
    IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
    RETURN NEW;
END $$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION asignx_private.validate_progress() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$ BEGIN
 IF TG_OP='DELETE' THEN
  IF NOT EXISTS(SELECT 1 FROM public.enrollments e JOIN public.courses c ON c.id=e.course_id WHERE e.id=OLD.enrollment_id) THEN RETURN OLD; END IF;
  IF OLD.completed_at IS NOT NULL AND EXISTS(SELECT 1 FROM public.enrollments WHERE id=OLD.enrollment_id) THEN RAISE EXCEPTION 'Completed progress cannot be deleted independently of its enrollment' USING ERRCODE='23514'; END IF; RETURN OLD;
 END IF;
 IF TG_OP='UPDATE' THEN
  IF NEW.enrollment_id IS DISTINCT FROM OLD.enrollment_id OR NEW.lesson_id IS DISTINCT FROM OLD.lesson_id OR NEW.started_at IS DISTINCT FROM OLD.started_at THEN RAISE EXCEPTION 'Progress identity and start time are immutable' USING ERRCODE='23514'; END IF;
  IF OLD.completed_at IS NOT NULL THEN IF NEW.completed_at IS DISTINCT FROM OLD.completed_at THEN RAISE EXCEPTION 'Completed time is immutable' USING ERRCODE='23514'; END IF; RETURN NEW; END IF;
 END IF;
 IF NOT EXISTS(SELECT 1 FROM public.lessons l JOIN public.enrollments e ON e.course_id=l.course_id WHERE l.id=NEW.lesson_id AND e.id=NEW.enrollment_id) THEN RAISE EXCEPTION 'Lesson does not belong to enrollment course' USING ERRCODE='23514'; END IF;
 IF NEW.completed_at IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.lesson_runs r WHERE r.enrollment_id=NEW.enrollment_id AND r.lesson_id=NEW.lesson_id AND r.completed_at IS NOT NULL) THEN RAISE EXCEPTION 'A finalized lesson run is required before completion' USING ERRCODE='23514'; END IF; RETURN NEW;
END $$;
--> statement-breakpoint
CREATE FUNCTION asignx_private.invalidate_course_practice() RETURNS trigger
LANGUAGE plpgsql SET search_path='' AS $$ BEGIN
 UPDATE public.practice_rounds r SET invalidated_at=now()
 WHERE EXISTS(SELECT 1 FROM public.practice_round_questions q JOIN public.exercises x ON x.id=q.exercise_id JOIN public.lessons l ON l.id=x.lesson_id WHERE q.round_id=r.id AND l.course_id=OLD.id);
 RETURN OLD;
END $$;
--> statement-breakpoint
CREATE TRIGGER courses_invalidate_practice BEFORE DELETE ON public.courses FOR EACH ROW EXECUTE FUNCTION asignx_private.invalidate_course_practice();
--> statement-breakpoint
CREATE FUNCTION asignx_private.cleanup_empty_course_practice() RETURNS trigger
LANGUAGE plpgsql SET search_path='' AS $$ BEGIN
 DELETE FROM public.practice_rounds r WHERE r.id=OLD.round_id AND r.invalidated_at IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.practice_round_questions q WHERE q.round_id=r.id);
 RETURN OLD;
END $$;
--> statement-breakpoint
CREATE TRIGGER practice_questions_remove_empty_round AFTER DELETE ON public.practice_round_questions FOR EACH ROW EXECUTE FUNCTION asignx_private.cleanup_empty_course_practice();
--> statement-breakpoint
CREATE FUNCTION asignx_private.remove_featured_achievement() RETURNS trigger
LANGUAGE plpgsql SET search_path='' AS $$ BEGIN
 UPDATE public.profiles SET featured_achievements=featured_achievements - OLD.id::text,updated_at=now() WHERE featured_achievements ? OLD.id::text;
 RETURN OLD;
END $$;
--> statement-breakpoint
CREATE TRIGGER achievements_remove_featured AFTER DELETE ON public.achievements FOR EACH ROW EXECUTE FUNCTION asignx_private.remove_featured_achievement();
--> statement-breakpoint
DROP TRIGGER achievements_catalog_lock ON public.achievements;
CREATE TRIGGER achievements_catalog_lock BEFORE INSERT OR UPDATE OR DELETE ON public.achievements FOR EACH STATEMENT EXECUTE FUNCTION asignx_private.lock_achievement_catalog();
--> statement-breakpoint
REVOKE ALL ON FUNCTION asignx_private.invalidate_course_practice(),asignx_private.cleanup_empty_course_practice(),asignx_private.remove_featured_achievement() FROM PUBLIC,anon,authenticated;
