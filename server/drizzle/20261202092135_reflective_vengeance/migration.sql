CREATE TABLE "curriculum_images" (
	"id" uuid PRIMARY KEY,
	"sign_id" uuid NOT NULL,
	"path" text NOT NULL UNIQUE,
	"label" text NOT NULL,
	"published" boolean DEFAULT false NOT NULL,
	CONSTRAINT "curriculum_image_label" CHECK (length(btrim("label")) between 1 and 150),
	CONSTRAINT "curriculum_image_path" CHECK ("path" ~ '^images/[0-9a-f-]{36}[.](png|jpg|webp)$')
);
--> statement-breakpoint
ALTER TABLE "curriculum_images" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "curriculum_images" ADD CONSTRAINT "curriculum_images_sign_id_signs_id_fkey" FOREIGN KEY ("sign_id") REFERENCES "signs"("id") ON DELETE RESTRICT;--> statement-breakpoint
REVOKE ALL ON public.curriculum_images FROM anon,authenticated;
--> statement-breakpoint
CREATE FUNCTION public.asignx_readable_curriculum_image(object_path text) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT EXISTS(SELECT 1 FROM public.curriculum_images i JOIN public.signs s ON s.id=i.sign_id
 WHERE i.path=object_path AND i.published AND s.is_published)
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION public.asignx_readable_curriculum_image(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.asignx_readable_curriculum_image(text) TO anon,authenticated;
--> statement-breakpoint
DO $$ BEGIN
 IF to_regclass('storage.buckets') IS NOT NULL AND to_regclass('storage.objects') IS NOT NULL THEN
  INSERT INTO storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
   VALUES('learning-images','learning-images',false,5242880,ARRAY['image/png','image/jpeg','image/webp']) ON CONFLICT(id) DO NOTHING;
  EXECUTE 'CREATE POLICY curriculum_image_read ON storage.objects FOR SELECT TO anon,authenticated USING(bucket_id=''learning-images'' AND public.asignx_readable_curriculum_image(name))';
  EXECUTE 'CREATE POLICY curriculum_image_upload ON storage.objects FOR INSERT TO authenticated WITH CHECK(bucket_id=''learning-images'' AND name ~ ''^images/[0-9a-f-]{36}[.](png|jpg|webp)$'' AND EXISTS(SELECT 1 FROM public.profiles p WHERE p.id=auth.uid() AND p.role=''admin''))';
 END IF;
END $$;
