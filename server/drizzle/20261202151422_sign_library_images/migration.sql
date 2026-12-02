CREATE TABLE "sign_images" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"sign_id" uuid NOT NULL,
	"image_path" text NOT NULL CONSTRAINT "sign_images_path_unique" UNIQUE,
	"label" varchar(100),
	"alt_text" varchar(500) NOT NULL,
	"sort_order" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "sign_images_order_unique" UNIQUE("sign_id","sort_order"),
	CONSTRAINT "sign_images_alt_nonblank" CHECK (length(btrim("alt_text")) > 0),
	CONSTRAINT "sign_images_order_positive" CHECK ("sort_order" > 0),
	CONSTRAINT "sign_images_owned_path" CHECK ("image_path" ~ ('^signs/' || "sign_id"::text || '/' || "id"::text || '[.](png|jpg|webp)$'))
);
--> statement-breakpoint
ALTER TABLE "sign_images" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "sign_images" ADD CONSTRAINT "sign_images_sign_id_signs_id_fkey" FOREIGN KEY ("sign_id") REFERENCES "signs"("id") ON DELETE CASCADE;--> statement-breakpoint
CREATE POLICY "sign_images_read_published" ON "sign_images" AS PERMISSIVE FOR SELECT TO "anon", "authenticated" USING (exists(select 1 from public.signs s where s.id="sign_images"."sign_id" and s.is_published));
--> statement-breakpoint
GRANT SELECT ON public.sign_images TO anon,authenticated;
-- Backend writes pass the existing current-profile administrator guard. Browsers
-- can read published rows but cannot mutate image manifests directly.
REVOKE INSERT,UPDATE,DELETE ON public.sign_images FROM anon,authenticated;
CREATE FUNCTION public.asignx_sign_media_referenced(object_path text) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT EXISTS(SELECT 1 FROM public.signs WHERE demo_path=object_path)
 OR EXISTS(SELECT 1 FROM public.sign_images WHERE image_path=object_path)
 OR EXISTS(SELECT 1 FROM public.exercise_revisions v, LATERAL jsonb_array_elements(v.questions) q
 WHERE q->>'promptVideoPath'=object_path
 OR EXISTS(SELECT 1 FROM jsonb_array_elements(coalesce(q->'items','[]'::jsonb)) i WHERE i->>'videoPath'=object_path OR i->>'imagePath'=object_path)
 OR EXISTS(SELECT 1 FROM jsonb_array_elements(coalesce(q->'options','[]'::jsonb)) o WHERE o->>'videoPath'=object_path OR o->>'imagePath'=object_path));
$$;
CREATE FUNCTION public.asignx_sign_media_readable(object_path text, bucket text) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT EXISTS(SELECT 1 FROM public.profiles WHERE id=auth.uid() AND role='admin')
 OR (bucket='sign-images' AND EXISTS(SELECT 1 FROM public.sign_images i JOIN public.signs s ON s.id=i.sign_id WHERE i.image_path=object_path AND s.is_published))
 OR (bucket='learning-media' AND (EXISTS(SELECT 1 FROM public.signs WHERE demo_path=object_path AND is_published)
 OR EXISTS(SELECT 1 FROM public.exercise_revisions v JOIN public.exercises x ON x.id=v.exercise_id JOIN public.lessons l ON l.id=x.lesson_id JOIN public.units u ON u.id=l.unit_id JOIN public.courses c ON c.id=u.course_id,
 LATERAL jsonb_array_elements(v.questions) q
 WHERE x.is_published AND l.is_published AND u.is_published AND c.is_published AND
 (q->>'promptVideoPath'=object_path OR EXISTS(SELECT 1 FROM jsonb_array_elements(coalesce(q->'items','[]'::jsonb)) i WHERE i->>'videoPath'=object_path)
 OR EXISTS(SELECT 1 FROM jsonb_array_elements(coalesce(q->'options','[]'::jsonb)) o WHERE o->>'videoPath'=object_path)))));
$$;
REVOKE ALL ON FUNCTION public.asignx_sign_media_referenced(text),public.asignx_sign_media_readable(text,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.asignx_sign_media_readable(text,text) TO anon,authenticated;
GRANT EXECUTE ON FUNCTION public.asignx_sign_media_referenced(text) TO authenticated;
--> statement-breakpoint
DO $$ BEGIN IF to_regclass('storage.objects') IS NOT NULL AND to_regclass('storage.buckets') IS NOT NULL THEN
 INSERT INTO storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
 VALUES('sign-images','sign-images',false,5242880,ARRAY['image/png','image/jpeg','image/webp'])
 ON CONFLICT(id) DO UPDATE SET public=false,file_size_limit=5242880,allowed_mime_types=ARRAY['image/png','image/jpeg','image/webp'];
 EXECUTE 'CREATE POLICY asignx_sign_image_read ON storage.objects FOR SELECT TO anon,authenticated USING(bucket_id=''sign-images'' AND public.asignx_sign_media_readable(name,bucket_id))';
 EXECUTE 'CREATE POLICY asignx_sign_image_upload ON storage.objects FOR INSERT TO authenticated WITH CHECK(bucket_id=''sign-images'' AND name ~ ''^signs/[0-9a-f-]{36}/[0-9a-f-]{36}[.](png|jpg|webp)$'' AND EXISTS(SELECT 1 FROM public.profiles WHERE id=auth.uid() AND role=''admin'') AND EXISTS(SELECT 1 FROM public.signs WHERE id::text=split_part(name,''/'',2)))';
 EXECUTE 'CREATE POLICY asignx_sign_image_cleanup ON storage.objects FOR DELETE TO authenticated USING(bucket_id=''sign-images'' AND EXISTS(SELECT 1 FROM public.profiles WHERE id=auth.uid() AND role=''admin'') AND NOT public.asignx_sign_media_referenced(name))';
 EXECUTE 'DROP POLICY IF EXISTS asignx_media_read ON storage.objects';
 EXECUTE 'CREATE POLICY asignx_media_read ON storage.objects FOR SELECT TO anon,authenticated USING(bucket_id=''learning-media'' AND public.asignx_sign_media_readable(name,bucket_id))';
 EXECUTE 'DROP POLICY IF EXISTS asignx_media_cleanup ON storage.objects';
 EXECUTE 'CREATE POLICY asignx_media_cleanup ON storage.objects FOR DELETE TO authenticated USING(bucket_id=''learning-media'' AND EXISTS(SELECT 1 FROM public.profiles WHERE id=auth.uid() AND role=''admin'') AND NOT public.asignx_sign_media_referenced(name))';
 END IF; END $$;
