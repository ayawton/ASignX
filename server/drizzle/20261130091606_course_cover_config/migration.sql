ALTER TABLE "courses" ADD COLUMN "cover_config" jsonb DEFAULT '{"text":"","font":"outfit","weight":"600","size":100,"angle":-18,"density":5,"style":"plain","tone":"sky"}' NOT NULL;--> statement-breakpoint
UPDATE public.courses SET cover_config = jsonb_build_object('text',cover_text,'font',cover_font,'weight',cover_weight,'size',cover_size,'angle',cover_angle,'density',cover_density,'style',cover_style,'tone',cover_tone);
--> statement-breakpoint
ALTER TABLE "courses" ADD CONSTRAINT "courses_cover_config_valid" CHECK (CASE WHEN jsonb_typeof(cover_config) = 'object' THEN coalesce(
 cover_config ?& ARRAY['text','font','weight','size','angle','density','style','tone']
 AND cover_config - ARRAY['text','font','weight','size','angle','density','style','tone'] = '{}'::jsonb
 AND jsonb_typeof(cover_config->'text') = 'string' AND length(cover_config->>'text') <= 32
 AND cover_config->>'font' IN ('outfit','sans','serif','mono','chalk')
 AND cover_config->>'weight' IN ('400','600','700') AND jsonb_typeof(cover_config->'weight') = 'string'
 AND cover_config->>'style' IN ('plain','pattern','corner','frame','split')
 AND cover_config->>'tone' IN ('sky','yellow','pink','ink','mint','lavender','peach','aqua','sand')
 AND CASE WHEN jsonb_typeof(cover_config->'size') = 'number' THEN (cover_config->>'size')::numeric BETWEEN 60 AND 180 AND mod((cover_config->>'size')::numeric,1)=0 ELSE false END
 AND CASE WHEN jsonb_typeof(cover_config->'angle') = 'number' THEN (cover_config->>'angle')::numeric BETWEEN -45 AND 45 AND mod((cover_config->>'angle')::numeric,1)=0 ELSE false END
 AND CASE WHEN jsonb_typeof(cover_config->'density') = 'number' THEN (cover_config->>'density')::numeric BETWEEN 1 AND 5 AND mod((cover_config->>'density')::numeric,1)=0 ELSE false END,
 false) ELSE false END);
--> statement-breakpoint
-- Temporary bridge for rolling deployments and the deprecated columns.
-- JSONB wins if both representations are changed in one statement.
CREATE FUNCTION public.sync_course_cover_config() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, public AS $$
BEGIN
 IF TG_OP = 'INSERT' THEN
  IF NEW.cover_config = '{"text":"","font":"outfit","weight":"600","size":100,"angle":-18,"density":5,"style":"plain","tone":"sky"}'::jsonb
     AND jsonb_build_object('text',NEW.cover_text,'font',NEW.cover_font,'weight',NEW.cover_weight,'size',NEW.cover_size,'angle',NEW.cover_angle,'density',NEW.cover_density,'style',NEW.cover_style,'tone',NEW.cover_tone) IS DISTINCT FROM NEW.cover_config THEN
   NEW.cover_config := jsonb_build_object('text',NEW.cover_text,'font',NEW.cover_font,'weight',NEW.cover_weight,'size',NEW.cover_size,'angle',NEW.cover_angle,'density',NEW.cover_density,'style',NEW.cover_style,'tone',NEW.cover_tone);
  END IF;
 ELSIF NEW.cover_config IS NOT DISTINCT FROM OLD.cover_config
   AND jsonb_build_object('text',NEW.cover_text,'font',NEW.cover_font,'weight',NEW.cover_weight,'size',NEW.cover_size,'angle',NEW.cover_angle,'density',NEW.cover_density,'style',NEW.cover_style,'tone',NEW.cover_tone) IS DISTINCT FROM jsonb_build_object('text',OLD.cover_text,'font',OLD.cover_font,'weight',OLD.cover_weight,'size',OLD.cover_size,'angle',OLD.cover_angle,'density',OLD.cover_density,'style',OLD.cover_style,'tone',OLD.cover_tone) THEN
  NEW.cover_config := jsonb_build_object('text',NEW.cover_text,'font',NEW.cover_font,'weight',NEW.cover_weight,'size',NEW.cover_size,'angle',NEW.cover_angle,'density',NEW.cover_density,'style',NEW.cover_style,'tone',NEW.cover_tone);
 END IF;
 -- Only project valid structures: CHECK/NOT NULL rejects malformed JSON afterward.
 IF jsonb_typeof(NEW.cover_config) = 'object'
    AND jsonb_typeof(NEW.cover_config->'size') = 'number'
    AND jsonb_typeof(NEW.cover_config->'angle') = 'number'
    AND jsonb_typeof(NEW.cover_config->'density') = 'number' THEN
  NEW.cover_text := NEW.cover_config->>'text';
  NEW.cover_font := NEW.cover_config->>'font';
  NEW.cover_weight := NEW.cover_config->>'weight';
  NEW.cover_style := NEW.cover_config->>'style';
  NEW.cover_tone := NEW.cover_config->>'tone';
  -- Cast only integers within the legacy type range; CHECK rejects all other values.
  IF (NEW.cover_config->>'size')::numeric BETWEEN 60 AND 180 AND mod((NEW.cover_config->>'size')::numeric,1)=0
     AND (NEW.cover_config->>'angle')::numeric BETWEEN -45 AND 45 AND mod((NEW.cover_config->>'angle')::numeric,1)=0
     AND (NEW.cover_config->>'density')::numeric BETWEEN 1 AND 5 AND mod((NEW.cover_config->>'density')::numeric,1)=0 THEN
   NEW.cover_size := (NEW.cover_config->>'size')::int;
   NEW.cover_angle := (NEW.cover_config->>'angle')::int;
   NEW.cover_density := (NEW.cover_config->>'density')::int;
  END IF;
 END IF;
 RETURN NEW;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER courses_sync_cover_config BEFORE INSERT OR UPDATE OF cover_config,cover_text,cover_font,cover_weight,cover_style,cover_tone,cover_size,cover_angle,cover_density
ON public.courses FOR EACH ROW EXECUTE FUNCTION public.sync_course_cover_config();
