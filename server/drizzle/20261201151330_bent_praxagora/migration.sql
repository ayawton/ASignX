CREATE TABLE "curriculum_revisions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"session_id" uuid NOT NULL,
	"revision" integer NOT NULL,
	"questions" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "curriculum_revision_number" UNIQUE("session_id","revision"),
	CONSTRAINT "curriculum_revision_identity" UNIQUE("id","session_id"),
	CONSTRAINT "curriculum_revision_positive" CHECK ("revision" > 0),
	CONSTRAINT "curriculum_revision_questions" CHECK (jsonb_typeof("questions") = 'array' and jsonb_array_length("questions") between 1 and 200)
);
--> statement-breakpoint
ALTER TABLE "curriculum_revisions" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "curriculum_runs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"enrollment_id" uuid NOT NULL,
	"session_id" uuid NOT NULL,
	"revision_id" uuid NOT NULL,
	"state" jsonb NOT NULL,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"completed_at" timestamp with time zone,
	CONSTRAINT "curriculum_run_state_object" CHECK (jsonb_typeof("state") = 'object')
);
--> statement-breakpoint
ALTER TABLE "curriculum_runs" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "curriculum_sessions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"lesson_id" uuid NOT NULL,
	"unit_id" uuid NOT NULL,
	"title" text NOT NULL,
	"position" integer NOT NULL,
	"required" boolean DEFAULT true NOT NULL,
	"published" boolean DEFAULT false NOT NULL,
	CONSTRAINT "curriculum_sessions_order" UNIQUE("lesson_id","position"),
	CONSTRAINT "curriculum_sessions_position" CHECK ("position" > 0),
	CONSTRAINT "curriculum_sessions_title" CHECK (length(btrim("title")) > 0)
);
--> statement-breakpoint
ALTER TABLE "curriculum_sessions" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "curriculum_units" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"course_id" uuid NOT NULL,
	"title" text NOT NULL,
	"position" integer NOT NULL,
	"published" boolean DEFAULT false NOT NULL,
	CONSTRAINT "curriculum_units_order" UNIQUE("course_id","position"),
	CONSTRAINT "curriculum_units_course_identity" UNIQUE("id","course_id"),
	CONSTRAINT "curriculum_units_position" CHECK ("position" > 0),
	CONSTRAINT "curriculum_units_title" CHECK (length(btrim("title")) > 0)
);
--> statement-breakpoint
ALTER TABLE "curriculum_units" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE UNIQUE INDEX "curriculum_one_active_run" ON "curriculum_runs" ("enrollment_id","session_id") WHERE "completed_at" is null;--> statement-breakpoint
ALTER TABLE "curriculum_revisions" ADD CONSTRAINT "curriculum_revisions_session_id_curriculum_sessions_id_fkey" FOREIGN KEY ("session_id") REFERENCES "curriculum_sessions"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "curriculum_runs" ADD CONSTRAINT "curriculum_runs_enrollment_id_enrollments_id_fkey" FOREIGN KEY ("enrollment_id") REFERENCES "enrollments"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "curriculum_runs" ADD CONSTRAINT "curriculum_runs_session_id_curriculum_sessions_id_fkey" FOREIGN KEY ("session_id") REFERENCES "curriculum_sessions"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "curriculum_runs" ADD CONSTRAINT "curriculum_runs_revision_id_curriculum_revisions_id_fkey" FOREIGN KEY ("revision_id") REFERENCES "curriculum_revisions"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "curriculum_sessions" ADD CONSTRAINT "curriculum_sessions_lesson_id_lessons_id_fkey" FOREIGN KEY ("lesson_id") REFERENCES "lessons"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "curriculum_sessions" ADD CONSTRAINT "curriculum_sessions_unit_id_curriculum_units_id_fkey" FOREIGN KEY ("unit_id") REFERENCES "curriculum_units"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "curriculum_units" ADD CONSTRAINT "curriculum_units_course_id_courses_id_fkey" FOREIGN KEY ("course_id") REFERENCES "courses"("id") ON DELETE CASCADE;
--> statement-breakpoint
-- Private shadow structures have no direct browser grants or read policies.
REVOKE ALL ON public.curriculum_units, public.curriculum_sessions,
 public.curriculum_revisions, public.curriculum_runs FROM anon, authenticated;
--> statement-breakpoint
CREATE FUNCTION asignx_private.guard_curriculum_revision() RETURNS trigger
LANGUAGE plpgsql SET search_path=pg_catalog,public AS $$
BEGIN
 RAISE EXCEPTION 'Curriculum revisions are immutable; insert a new revision';
END $$;
--> statement-breakpoint
CREATE TRIGGER curriculum_revision_immutable BEFORE UPDATE ON public.curriculum_revisions
FOR EACH ROW EXECUTE FUNCTION asignx_private.guard_curriculum_revision();
--> statement-breakpoint
CREATE FUNCTION asignx_private.guard_curriculum_ancestry() RETURNS trigger
LANGUAGE plpgsql SET search_path=pg_catalog,public AS $$
BEGIN
 IF TG_TABLE_NAME='curriculum_sessions' THEN
  IF NOT EXISTS (SELECT 1 FROM public.lessons l JOIN public.curriculum_units u ON u.course_id=l.course_id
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
CREATE TRIGGER curriculum_session_ancestry BEFORE INSERT OR UPDATE ON public.curriculum_sessions
FOR EACH ROW EXECUTE FUNCTION asignx_private.guard_curriculum_ancestry();
--> statement-breakpoint
CREATE TRIGGER curriculum_run_ancestry BEFORE INSERT OR UPDATE ON public.curriculum_runs
FOR EACH ROW EXECUTE FUNCTION asignx_private.guard_curriculum_ancestry();
