CREATE TABLE "curriculum_unlocks" (
	"enrollment_id" uuid,
	"session_id" uuid,
	"unlocked_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "curriculum_unlocks_pkey" PRIMARY KEY("enrollment_id","session_id")
);
--> statement-breakpoint
ALTER TABLE "curriculum_unlocks" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "curriculum_unlocks" ADD CONSTRAINT "curriculum_unlocks_enrollment_id_enrollments_id_fkey" FOREIGN KEY ("enrollment_id") REFERENCES "enrollments"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "curriculum_unlocks" ADD CONSTRAINT "curriculum_unlocks_session_id_curriculum_sessions_id_fkey" FOREIGN KEY ("session_id") REFERENCES "curriculum_sessions"("id") ON DELETE CASCADE;
--> statement-breakpoint
REVOKE ALL ON public.curriculum_unlocks FROM anon,authenticated;
--> statement-breakpoint
CREATE FUNCTION asignx_private.validate_curriculum_unlock() RETURNS trigger LANGUAGE plpgsql
SET search_path=pg_catalog,public AS $$
BEGIN
 IF NOT EXISTS(SELECT 1 FROM public.curriculum_sessions s JOIN public.lessons l ON l.id=s.lesson_id
    JOIN public.enrollments e ON e.course_id=l.course_id WHERE s.id=NEW.session_id AND e.id=NEW.enrollment_id) THEN
  RAISE EXCEPTION 'Curriculum unlock enrollment mismatch';
 END IF;
 RETURN NEW;
END $$;
--> statement-breakpoint
CREATE TRIGGER curriculum_unlock_ancestry BEFORE INSERT OR UPDATE ON public.curriculum_unlocks
FOR EACH ROW EXECUTE FUNCTION asignx_private.validate_curriculum_unlock();
