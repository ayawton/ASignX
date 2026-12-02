CREATE TABLE "curriculum_lessons" (
	"lesson_id" uuid PRIMARY KEY,
	"unit_id" uuid NOT NULL,
	"position" integer NOT NULL,
	CONSTRAINT "curriculum_lesson_order" UNIQUE("unit_id","position"),
	CONSTRAINT "curriculum_lesson_position" CHECK ("position">0)
);
--> statement-breakpoint
ALTER TABLE "curriculum_lessons" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "curriculum_lessons" ADD CONSTRAINT "curriculum_lessons_lesson_id_lessons_id_fkey" FOREIGN KEY ("lesson_id") REFERENCES "lessons"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "curriculum_lessons" ADD CONSTRAINT "curriculum_lessons_unit_id_curriculum_units_id_fkey" FOREIGN KEY ("unit_id") REFERENCES "curriculum_units"("id") ON DELETE CASCADE;--> statement-breakpoint
REVOKE ALL ON public.curriculum_lessons FROM anon,authenticated;
--> statement-breakpoint
DO $$ BEGIN
 IF EXISTS(SELECT lesson_id FROM public.curriculum_sessions GROUP BY lesson_id HAVING count(DISTINCT unit_id)>1) THEN
  RAISE EXCEPTION 'Reconcile lessons assigned to multiple curriculum units';
 END IF;
END $$;
--> statement-breakpoint
INSERT INTO public.curriculum_lessons(lesson_id,unit_id,position)
 SELECT DISTINCT s.lesson_id,s.unit_id,l.sort_order FROM public.curriculum_sessions s JOIN public.lessons l ON l.id=s.lesson_id;
--> statement-breakpoint
CREATE FUNCTION asignx_private.validate_curriculum_lesson() RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog,public AS $$
BEGIN
 IF NOT EXISTS(SELECT 1 FROM public.lessons l JOIN public.curriculum_units u ON u.course_id=l.course_id WHERE l.id=NEW.lesson_id AND u.id=NEW.unit_id)
 OR EXISTS(SELECT 1 FROM public.curriculum_sessions s WHERE s.lesson_id=NEW.lesson_id AND s.unit_id<>NEW.unit_id) THEN
  RAISE EXCEPTION 'Curriculum lesson mapping mismatch';
 END IF;
 IF TG_OP='UPDATE' AND (NEW.lesson_id<>OLD.lesson_id OR NEW.unit_id<>OLD.unit_id) AND
    EXISTS(SELECT 1 FROM public.lesson_progress p WHERE p.lesson_id=OLD.lesson_id) THEN
  RAISE EXCEPTION 'Used lesson parent mapping is immutable';
 END IF;
 RETURN NEW;
END $$;
--> statement-breakpoint
CREATE TRIGGER curriculum_lesson_validate BEFORE INSERT OR UPDATE ON public.curriculum_lessons
 FOR EACH ROW EXECUTE FUNCTION asignx_private.validate_curriculum_lesson();
--> statement-breakpoint
CREATE FUNCTION asignx_private.map_curriculum_session_lesson() RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog,public AS $$
BEGIN
 IF EXISTS(SELECT 1 FROM public.curriculum_lessons WHERE lesson_id=NEW.lesson_id) THEN
  IF NOT EXISTS(SELECT 1 FROM public.curriculum_lessons WHERE lesson_id=NEW.lesson_id AND unit_id=NEW.unit_id) THEN
   RAISE EXCEPTION 'Session conflicts with lesson unit mapping';
  END IF;
  RETURN NEW;
 END IF;
 INSERT INTO public.curriculum_lessons(lesson_id,unit_id,position)
 SELECT NEW.lesson_id,NEW.unit_id,l.sort_order FROM public.lessons l WHERE l.id=NEW.lesson_id
 ON CONFLICT(lesson_id) DO NOTHING;
 IF NOT EXISTS(SELECT 1 FROM public.curriculum_lessons m WHERE m.lesson_id=NEW.lesson_id AND m.unit_id=NEW.unit_id) THEN
  RAISE EXCEPTION 'Session conflicts with lesson unit mapping';
 END IF;
 RETURN NEW;
END $$;
--> statement-breakpoint
CREATE TRIGGER curriculum_session_map_lesson BEFORE INSERT OR UPDATE OF lesson_id,unit_id ON public.curriculum_sessions
 FOR EACH ROW EXECUTE FUNCTION asignx_private.map_curriculum_session_lesson();
