-- Library video media may be outside Lesson signs; camera targets remain linked.
CREATE OR REPLACE FUNCTION asignx_private.validate_publication() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$ BEGIN
 IF NOT NEW.is_published THEN RETURN NULL; END IF;
 IF EXISTS(SELECT 1 FROM public.exercises x WHERE x.lesson_id=NEW.id AND (
  (x.answer_type NOT IN ('recognition','fingerspelling') AND ((SELECT count(*) FROM public.exercise_options o WHERE o.exercise_id=x.id)<2 OR (SELECT count(*) FROM public.exercise_options o WHERE o.exercise_id=x.id AND o.is_correct)<>1)) OR
  (x.answer_type IN ('recognition','fingerspelling') AND EXISTS(SELECT 1 FROM public.exercise_options o WHERE o.exercise_id=x.id)) OR
  (x.answer_type='recognition' AND NOT EXISTS(SELECT 1 FROM public.lesson_signs ls JOIN public.signs s ON s.id=ls.sign_id WHERE ls.lesson_id=NEW.id AND s.id=x.sign_id AND s.is_published)) OR
  (x.answer_type='watch_choice' AND x.sign_id IS NULL) OR
  (x.answer_type NOT IN ('recognition','fingerspelling') AND x.sign_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.signs s WHERE s.id=x.sign_id AND s.is_published)) OR
  EXISTS(SELECT 1 FROM public.exercise_options o WHERE o.exercise_id=x.id AND o.sign_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.signs s WHERE s.id=o.sign_id AND s.is_published)) OR
  ((SELECT count(o.sign_id) FROM public.exercise_options o WHERE o.exercise_id=x.id)<>(SELECT count(DISTINCT o.sign_id) FROM public.exercise_options o WHERE o.exercise_id=x.id)) OR
  (x.answer_type='video_choice' AND EXISTS(SELECT 1 FROM public.exercise_options o WHERE o.exercise_id=x.id AND o.sign_id IS NULL))
 )) THEN RAISE EXCEPTION 'Published question configuration is invalid: check choices, published library videos and linked camera targets' USING ERRCODE='23514'; END IF;
 RETURN NULL;
END $$;
