-- Quiz guards moved to the private archive with their tables. They must never
-- query the new public.lessons structure while a course cascade removes them.
CREATE OR REPLACE FUNCTION asignx_private.guard_quiz_definition() RETURNS trigger
LANGUAGE plpgsql SET search_path='' AS $$
DECLARE lesson uuid; course uuid;
BEGIN
 IF TG_TABLE_SCHEMA<>'learning_archive_20261202' OR TG_OP<>'DELETE' OR pg_trigger_depth()<2 THEN
  RAISE EXCEPTION 'Archived quiz definitions are read-only';
 END IF;
 IF TG_TABLE_NAME='exercises' THEN lesson=OLD.lesson_id;
 ELSE SELECT lesson_id INTO lesson FROM learning_archive_20261202.exercises WHERE id=OLD.exercise_id; END IF;
 SELECT course_id INTO course FROM learning_archive_20261202.lessons WHERE id=lesson;
 IF EXISTS(SELECT 1 FROM public.courses WHERE id=course) THEN
  RAISE EXCEPTION 'Archived quiz definitions can only be removed with their course';
 END IF;
 RETURN OLD;
END $$;
--> statement-breakpoint
-- This trigger also moved into the archive; scope its cleanup to its own schema.
CREATE OR REPLACE FUNCTION asignx_private.cleanup_empty_course_practice() RETURNS trigger
LANGUAGE plpgsql SET search_path='' AS $$
BEGIN
 IF TG_TABLE_SCHEMA='learning_archive_20261202' THEN
  DELETE FROM learning_archive_20261202.practice_rounds r WHERE r.id=OLD.round_id
   AND r.invalidated_at IS NOT NULL AND NOT EXISTS(SELECT 1 FROM learning_archive_20261202.practice_round_questions q WHERE q.round_id=r.id);
 ELSE
  DELETE FROM public.practice_rounds r WHERE r.id=OLD.round_id
   AND r.invalidated_at IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.practice_round_questions q WHERE q.round_id=r.id);
 END IF;
 RETURN OLD;
END $$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION asignx_private.invalidate_course_practice() RETURNS trigger
LANGUAGE plpgsql SET search_path='' AS $$
BEGIN
 IF TG_OP='DELETE' THEN
  -- A round may mix courses. Remove the whole affected round, not just its
  -- questions, so no incomplete history or dangling active round survives.
  DELETE FROM public.practice_rounds r WHERE EXISTS(
   SELECT 1 FROM public.practice_round_questions p JOIN public.exercise_questions q ON q.id=p.question_id
   JOIN public.exercises x ON x.id=q.exercise_id JOIN public.lessons l ON l.id=x.lesson_id
   JOIN public.units u ON u.id=l.unit_id WHERE p.round_id=r.id AND u.course_id=OLD.id);
  DELETE FROM learning_archive_20261202.practice_rounds r WHERE EXISTS(
   SELECT 1 FROM learning_archive_20261202.practice_round_questions q
   JOIN learning_archive_20261202.exercises x ON x.id=q.exercise_id
   JOIN learning_archive_20261202.lessons l ON l.id=x.lesson_id WHERE q.round_id=r.id AND l.course_id=OLD.id);
  DELETE FROM learning_archive_20261202.courses WHERE id=OLD.id;
  RETURN OLD;
 END IF;
 -- Archiving keeps its existing behavior: retain history and invalidate only
 -- ongoing affected rounds. Actual child-row deletion remains FK-driven.
 UPDATE public.practice_rounds r SET invalidated_at=now() WHERE r.completed_at IS NULL AND EXISTS(
  SELECT 1 FROM public.practice_round_questions p JOIN public.exercise_questions q ON q.id=p.question_id
  JOIN public.exercises x ON x.id=q.exercise_id JOIN public.lessons l ON l.id=x.lesson_id
  JOIN public.units u ON u.id=l.unit_id WHERE p.round_id=r.id AND u.course_id=OLD.id);
 RETURN NEW;
END $$;
