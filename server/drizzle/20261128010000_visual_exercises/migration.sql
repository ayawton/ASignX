ALTER TABLE "exercise_options" ADD COLUMN "sign_id" uuid;--> statement-breakpoint
ALTER TABLE "exercises" ADD COLUMN "target_word" varchar(20);--> statement-breakpoint
ALTER TABLE "exercise_options" ADD CONSTRAINT "exercise_options_sign_id_signs_id_fkey" FOREIGN KEY ("sign_id") REFERENCES "signs"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "exercises" ADD CONSTRAINT "exercises_target_word_valid" CHECK (("answer_type" = 'fingerspelling' and "target_word" is not null and "target_word" ~ '^[A-IK-Y]{1,20}$' and "sign_id" is null) or ("answer_type" <> 'fingerspelling' and "target_word" is null));--> statement-breakpoint
ALTER TABLE "exercises" DROP CONSTRAINT "exercises_answer_type_valid", ADD CONSTRAINT "exercises_answer_type_valid" CHECK ("answer_type" in ('choice','boolean','recognition','fingerspelling','watch_choice','video_choice'));
--> statement-breakpoint
CREATE OR REPLACE FUNCTION asignx_private.grade_exercise() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
DECLARE kind text; target text; BEGIN
 SELECT x.answer_type,CASE WHEN x.answer_type='fingerspelling' THEN x.target_word ELSE s.gloss END INTO kind,target
 FROM public.exercises x JOIN public.lessons l ON l.id=x.lesson_id JOIN public.enrollments e ON e.course_id=l.course_id LEFT JOIN public.signs s ON s.id=x.sign_id WHERE x.id=NEW.exercise_id AND e.id=NEW.enrollment_id;
 IF NOT FOUND THEN RAISE EXCEPTION 'Exercise does not belong to enrollment course' USING ERRCODE='23514'; END IF;
 IF kind IN ('recognition','fingerspelling') THEN
  IF NEW.selected_option_id IS NOT NULL OR NEW.response_text IS NULL OR NEW.recognition_confidence IS NULL OR NEW.recognition_confidence NOT BETWEEN 0 AND 1 THEN RAISE EXCEPTION 'Invalid recognition evidence' USING ERRCODE='23514'; END IF;
  NEW.is_correct:=coalesce(NEW.response_text=target AND NEW.recognition_confidence>=0.8,false);
 ELSE
  IF NEW.recognition_confidence IS NOT NULL THEN RAISE EXCEPTION 'Recognition evidence on choice question' USING ERRCODE='23514'; END IF;
  SELECT is_correct INTO NEW.is_correct FROM public.exercise_options WHERE id=NEW.selected_option_id AND exercise_id=NEW.exercise_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Option does not belong to exercise' USING ERRCODE='23503'; END IF;
 END IF; RETURN NEW;
END $$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION asignx_private.validate_publication() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$ BEGIN
 IF NOT NEW.is_published THEN RETURN NULL; END IF;
 IF EXISTS(SELECT 1 FROM public.exercises x WHERE x.lesson_id=NEW.id AND (
  (x.answer_type NOT IN ('recognition','fingerspelling') AND ((SELECT count(*) FROM public.exercise_options o WHERE o.exercise_id=x.id)<2 OR (SELECT count(*) FROM public.exercise_options o WHERE o.exercise_id=x.id AND o.is_correct)<>1)) OR
  (x.answer_type IN ('recognition','fingerspelling') AND EXISTS(SELECT 1 FROM public.exercise_options o WHERE o.exercise_id=x.id)) OR
  (x.answer_type IN ('recognition','watch_choice') AND NOT EXISTS(SELECT 1 FROM public.lesson_signs ls JOIN public.signs s ON s.id=ls.sign_id WHERE ls.lesson_id=NEW.id AND s.id=x.sign_id AND s.is_published AND (x.answer_type='recognition' OR nullif(s.demo_path,'') IS NOT NULL))) OR
  (x.answer_type='video_choice' AND (EXISTS(SELECT 1 FROM public.exercise_options o WHERE o.exercise_id=x.id AND NOT EXISTS(SELECT 1 FROM public.signs s JOIN public.lesson_signs ls ON ls.sign_id=s.id WHERE ls.lesson_id=NEW.id AND s.id=o.sign_id AND s.is_published AND nullif(s.demo_path,'') IS NOT NULL)) OR (SELECT count(*) FROM public.exercise_options o WHERE o.exercise_id=x.id)<>(SELECT count(DISTINCT sign_id) FROM public.exercise_options o WHERE o.exercise_id=x.id)))
 )) THEN RAISE EXCEPTION 'Published question configuration is invalid: check choices, linked videos and camera targets' USING ERRCODE='23514'; END IF;
 RETURN NULL;
END $$;
