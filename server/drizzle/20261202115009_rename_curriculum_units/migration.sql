ALTER TABLE "curriculum_units" RENAME TO "units";
--> statement-breakpoint
ALTER TABLE "units" RENAME CONSTRAINT "curriculum_units_order" TO "units_order";
--> statement-breakpoint
ALTER TABLE "units" RENAME CONSTRAINT "curriculum_units_course_identity" TO "units_course_identity";
--> statement-breakpoint
ALTER TABLE "units" RENAME CONSTRAINT "curriculum_units_position" TO "units_position";
--> statement-breakpoint
ALTER TABLE "units" RENAME CONSTRAINT "curriculum_units_title" TO "units_title";
--> statement-breakpoint
-- PL/pgSQL function bodies retain textual relation names across table renames.
CREATE OR REPLACE FUNCTION asignx_private.guard_curriculum_ancestry() RETURNS trigger
LANGUAGE plpgsql SET search_path=pg_catalog,public AS $$
BEGIN
 IF TG_TABLE_NAME='curriculum_sessions' THEN
  IF NOT EXISTS (SELECT 1 FROM public.lessons l JOIN public.units u ON u.course_id=l.course_id
                 WHERE l.id=NEW.lesson_id AND u.id=NEW.unit_id) THEN
   RAISE EXCEPTION 'Session lesson and unit must belong to the same course';
  END IF;
 ELSE
  IF NOT EXISTS (SELECT 1 FROM public.curriculum_revisions v
    JOIN public.curriculum_sessions s ON s.id=v.session_id
    JOIN public.lessons l ON l.id=s.lesson_id
    JOIN public.enrollments e ON e.course_id=l.course_id
    WHERE v.id=NEW.revision_id AND s.id=NEW.session_id AND e.id=NEW.enrollment_id) THEN
   RAISE EXCEPTION 'Attempt enrollment, session and revision must share ancestry';
  END IF;
 END IF;
 RETURN NEW;
END $$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION asignx_private.validate_curriculum_lesson() RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog,public AS $$
BEGIN
 IF NOT EXISTS(SELECT 1 FROM public.lessons l JOIN public.units u ON u.course_id=l.course_id WHERE l.id=NEW.lesson_id AND u.id=NEW.unit_id)
 OR EXISTS(SELECT 1 FROM public.curriculum_sessions s WHERE s.lesson_id=NEW.lesson_id AND s.unit_id<>NEW.unit_id) THEN
  RAISE EXCEPTION 'Curriculum lesson mapping mismatch';
 END IF;
 IF TG_OP='UPDATE' AND (NEW.lesson_id<>OLD.lesson_id OR NEW.unit_id<>OLD.unit_id) AND
    EXISTS(SELECT 1 FROM public.lesson_progress p WHERE p.lesson_id=OLD.lesson_id) THEN
  RAISE EXCEPTION 'Used lesson parent mapping is immutable';
 END IF;
 RETURN NEW;
END $$;
