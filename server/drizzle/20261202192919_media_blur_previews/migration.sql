ALTER TABLE "signs" ADD COLUMN "media_previews" jsonb DEFAULT '{}' NOT NULL;
--> statement-breakpoint
CREATE FUNCTION public.asignx_set_media_preview(sign_id uuid, object_path text, preview jsonb) RETURNS void
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$ BEGIN
 IF preview IS NULL OR jsonb_typeof(preview)<>'object' OR preview->>'data' IS NULL
 OR preview->>'width' IS NULL OR preview->>'height' IS NULL
 OR object_path NOT LIKE 'signs/' || sign_id::text || '/%' OR length(preview->>'data')>4096
 OR (preview->>'data') !~ '^data:image/jpeg;base64,[A-Za-z0-9+/]+={0,2}$'
 OR (preview->>'width')::int NOT BETWEEN 1 AND 10000 OR (preview->>'height')::int NOT BETWEEN 1 AND 10000 THEN
 RAISE EXCEPTION 'invalid media preview'; END IF;
 UPDATE public.signs SET media_previews=jsonb_set(media_previews,ARRAY[object_path],preview,true) WHERE id=sign_id;
END $$;
REVOKE ALL ON FUNCTION public.asignx_set_media_preview(uuid,text,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.asignx_set_media_preview(uuid,text,jsonb) TO service_role;
NOTIFY pgrst,'reload schema';
