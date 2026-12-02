ALTER TABLE "xp_awards" ADD COLUMN "curriculum_run_id" uuid;--> statement-breakpoint
ALTER TABLE "xp_awards" ADD COLUMN "question_identity" text;--> statement-breakpoint
CREATE UNIQUE INDEX "xp_awards_curriculum_first" ON "xp_awards" ("enrollment_id","question_identity") WHERE "source" = 'curriculum_first';--> statement-breakpoint
CREATE UNIQUE INDEX "xp_awards_curriculum_replay" ON "xp_awards" ("curriculum_run_id") WHERE "source" = 'curriculum_replay';--> statement-breakpoint
ALTER TABLE "xp_awards" ADD CONSTRAINT "xp_awards_curriculum_run_id_curriculum_runs_id_fkey" FOREIGN KEY ("curriculum_run_id") REFERENCES "curriculum_runs"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "xp_awards" DROP CONSTRAINT "xp_awards_source", ADD CONSTRAINT "xp_awards_source" CHECK ("source" in ('legacy','claim','run_import','first_question','replay','material','curriculum_first','curriculum_replay'));
--> statement-breakpoint
CREATE FUNCTION asignx_private.validate_curriculum_xp() RETURNS trigger LANGUAGE plpgsql
SET search_path=pg_catalog,public AS $$
BEGIN
 IF NEW.source IN ('curriculum_first','curriculum_replay') THEN
  IF NEW.curriculum_run_id IS NULL OR NEW.run_id IS NOT NULL OR NEW.exercise_id IS NOT NULL
     OR (NEW.source='curriculum_first' AND NEW.question_identity IS NULL)
     OR (NEW.source='curriculum_replay' AND NEW.question_identity IS NOT NULL)
     OR NOT EXISTS (SELECT 1 FROM public.curriculum_runs r
       JOIN public.curriculum_sessions s ON s.id=r.session_id
       JOIN public.curriculum_revisions v ON v.id=r.revision_id
       WHERE r.id=NEW.curriculum_run_id AND r.enrollment_id=NEW.enrollment_id
       AND s.lesson_id=NEW.lesson_id AND r.completed_at IS NOT NULL
       AND (NEW.source='curriculum_replay' OR EXISTS (
          SELECT 1 FROM jsonb_array_elements(v.questions) q WHERE q->>'id'=NEW.question_identity))) THEN
   RAISE EXCEPTION 'Curriculum XP relationship mismatch';
  END IF;
 ELSIF NEW.curriculum_run_id IS NOT NULL OR NEW.question_identity IS NOT NULL THEN
  RAISE EXCEPTION 'Legacy XP cannot contain curriculum references';
 END IF;
 RETURN NEW;
END $$;
--> statement-breakpoint
CREATE TRIGGER xp_awards_curriculum_validate BEFORE INSERT ON public.xp_awards
FOR EACH ROW EXECUTE FUNCTION asignx_private.validate_curriculum_xp();
