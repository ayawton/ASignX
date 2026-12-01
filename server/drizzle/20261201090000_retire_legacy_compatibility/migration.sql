-- Deploy the JSONB-aware guest snapshot reader before applying to production.
-- Retain historical migrations. Do not roll back to legacy application writers.
LOCK TABLE public.courses IN ACCESS EXCLUSIVE MODE;
--> statement-breakpoint
DO $$ BEGIN
 IF to_regclass('public.user_achievements') IS NOT NULL
    AND (SELECT relkind FROM pg_class WHERE oid=to_regclass('public.user_achievements')) <> 'v' THEN
  RAISE EXCEPTION 'user_achievements is not a view; review before cleanup';
 END IF;
 IF EXISTS (SELECT 1 FROM public.courses WHERE cover_config IS DISTINCT FROM
    jsonb_build_object('text',cover_text,'font',cover_font,'weight',cover_weight,
      'size',cover_size,'angle',cover_angle,'density',cover_density,'style',cover_style,'tone',cover_tone)) THEN
  RAISE EXCEPTION 'Cover mirrors differ from JSONB; reconcile before cleanup';
 END IF;
END $$;
--> statement-breakpoint
DROP VIEW IF EXISTS public.user_achievements;
--> statement-breakpoint
DROP TRIGGER courses_sync_cover_config ON public.courses;
--> statement-breakpoint
DROP FUNCTION public.sync_course_cover_config();
--> statement-breakpoint
ALTER TABLE public.courses
 DROP COLUMN cover_size, DROP COLUMN cover_angle, DROP COLUMN cover_density,
 DROP COLUMN cover_weight, DROP COLUMN cover_font, DROP COLUMN cover_text,
 DROP COLUMN cover_style, DROP COLUMN cover_tone;
