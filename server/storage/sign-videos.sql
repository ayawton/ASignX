-- Provision the clearly named video bucket and policies after the image migration.
-- Forward-only bucket naming. Never rename Storage metadata or delete objects in SQL.
DO $$ BEGIN IF to_regclass('storage.objects') IS NOT NULL AND to_regclass('storage.buckets') IS NOT NULL THEN
 INSERT INTO storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
 VALUES('sign-videos','sign-videos',false,20971520,ARRAY['video/mp4'])
 ON CONFLICT(id) DO UPDATE SET public=false,file_size_limit=20971520,allowed_mime_types=ARRAY['video/mp4'];
 EXECUTE 'DROP POLICY IF EXISTS asignx_sign_video_read ON storage.objects';
 EXECUTE 'CREATE POLICY asignx_sign_video_read ON storage.objects FOR SELECT TO anon,authenticated USING(bucket_id=''sign-videos'' AND public.asignx_sign_media_readable(name,''learning-media''))';
 EXECUTE 'DROP POLICY IF EXISTS asignx_sign_video_upload ON storage.objects';
 EXECUTE 'CREATE POLICY asignx_sign_video_upload ON storage.objects FOR INSERT TO authenticated WITH CHECK(bucket_id=''sign-videos'' AND name ~ ''^signs/[0-9a-f-]{36}/[0-9a-f-]{36}[.]mp4$'' AND EXISTS(SELECT 1 FROM public.profiles WHERE id=auth.uid() AND role=''admin'') AND EXISTS(SELECT 1 FROM public.signs WHERE id::text=split_part(name,''/'',2)))';
 EXECUTE 'DROP POLICY IF EXISTS asignx_sign_video_cleanup ON storage.objects';
 EXECUTE 'CREATE POLICY asignx_sign_video_cleanup ON storage.objects FOR DELETE TO authenticated USING(bucket_id=''sign-videos'' AND EXISTS(SELECT 1 FROM public.profiles WHERE id=auth.uid() AND role=''admin'') AND NOT public.asignx_sign_media_referenced(name))';
 END IF; END $$;
