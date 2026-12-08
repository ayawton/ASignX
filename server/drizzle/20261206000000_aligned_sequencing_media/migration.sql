-- Preserve all historical media references, including fixed sequencing references.
CREATE OR REPLACE FUNCTION public.asignx_sign_media_referenced(object_path text) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT EXISTS(SELECT 1 FROM public.signs WHERE demo_path=object_path)
 OR EXISTS(SELECT 1 FROM public.sign_images WHERE image_path=object_path)
 OR EXISTS(SELECT 1 FROM public.exercise_revisions v
  WHERE jsonb_path_exists(v.questions,'$[*].** ? (@.promptVideoPath == $path || @.videoPath == $path || @.imagePath == $path)',jsonb_build_object('path',object_path),true));
$$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.asignx_sign_media_readable(object_path text, bucket text) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT EXISTS(SELECT 1 FROM public.profiles WHERE id=auth.uid() AND role='admin')
 OR (bucket='sign-images' AND EXISTS(SELECT 1 FROM public.sign_images i JOIN public.signs s ON s.id=i.sign_id WHERE i.image_path=object_path AND s.is_published))
 OR (bucket IN ('learning-media','sign-videos') AND EXISTS(SELECT 1 FROM public.signs WHERE demo_path=object_path AND is_published))
 OR (bucket IN ('learning-media','sign-videos','sign-images') AND EXISTS(
  SELECT 1 FROM public.exercise_revisions v JOIN public.exercises x ON x.id=v.exercise_id
  JOIN public.lessons l ON l.id=x.lesson_id JOIN public.units u ON u.id=l.unit_id JOIN public.courses c ON c.id=u.course_id
  WHERE x.is_published AND l.is_published AND u.is_published AND c.is_published AND
   CASE WHEN bucket='sign-images' THEN
    jsonb_path_exists(v.questions,'$[*].** ? (@.imagePath == $path)',jsonb_build_object('path',object_path),true)
   ELSE jsonb_path_exists(v.questions,'$[*].** ? (@.promptVideoPath == $path || @.videoPath == $path)',jsonb_build_object('path',object_path),true) END));
$$;
--> statement-breakpoint
CREATE FUNCTION public.asignx_sequence_media_version() RETURNS integer
LANGUAGE sql IMMUTABLE SET search_path='' AS $$ SELECT 1 $$;
REVOKE ALL ON FUNCTION public.asignx_sequence_media_version() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.asignx_sequence_media_version() TO authenticated,service_role;
