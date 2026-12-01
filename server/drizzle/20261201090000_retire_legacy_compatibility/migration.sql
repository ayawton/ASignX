-- Deploy the JSONB-aware guest snapshot reader before applying to production.
-- Retain historical migrations. Do not roll back to legacy application writers.
LOCK TABLE public.courses IN ACCESS EXCLUSIVE MODE;
--> statement-breakpoint
-- Both branches prepared retirement. Accept a fully retired schema from the
-- earlier migration, but refuse a partially retired schema rather than lose data.
DO $$ DECLARE mirror_count integer; BEGIN
 IF to_regclass('public.user_achievements') IS NOT NULL
    AND (SELECT relkind FROM pg_class WHERE oid=to_regclass('public.user_achievements')) <> 'v' THEN
  RAISE EXCEPTION 'user_achievements is not a view; review before cleanup';
 END IF;
 SELECT count(*) INTO mirror_count FROM information_schema.columns
 WHERE table_schema='public' AND table_name='courses' AND column_name IN
 ('cover_text','cover_font','cover_weight','cover_size','cover_angle','cover_density','cover_style','cover_tone');
 IF mirror_count NOT IN (0,8) THEN
  RAISE EXCEPTION 'Partial cover retirement; review before cleanup';
 END IF;
 IF mirror_count = 8 THEN
 IF EXISTS (SELECT 1 FROM public.courses WHERE cover_config IS DISTINCT FROM
    jsonb_build_object('text',cover_text,'font',cover_font,'weight',cover_weight,
      'size',cover_size,'angle',cover_angle,'density',cover_density,'style',cover_style,'tone',cover_tone)) THEN
  RAISE EXCEPTION 'Cover mirrors differ from JSONB; reconcile before cleanup';
 END IF;
 END IF;
END $$;
--> statement-breakpoint
DROP VIEW IF EXISTS public.user_achievements;
--> statement-breakpoint
DROP TRIGGER IF EXISTS courses_sync_cover_config ON public.courses;
--> statement-breakpoint
DROP FUNCTION IF EXISTS public.sync_course_cover_config();
--> statement-breakpoint
ALTER TABLE public.courses
 DROP COLUMN IF EXISTS cover_size, DROP COLUMN IF EXISTS cover_angle, DROP COLUMN IF EXISTS cover_density,
 DROP COLUMN IF EXISTS cover_weight, DROP COLUMN IF EXISTS cover_font, DROP COLUMN IF EXISTS cover_text,
 DROP COLUMN IF EXISTS cover_style, DROP COLUMN IF EXISTS cover_tone;
