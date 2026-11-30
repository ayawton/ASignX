/** Storage boundary: keep the existing editor/API field names during migration. */
export const coverDefaults = { text: '', font: 'outfit', weight: '600', size: 100, angle: -18, density: 5, style: 'plain', tone: 'sky' };
export function coverConfig(fields: Record<string, unknown>) {
 return Object.fromEntries(Object.keys(coverDefaults).map(key => [key, fields[`cover_${key}`] ?? coverDefaults[key as keyof typeof coverDefaults]]));
}

// CASE guards casts so malformed JSON fails a CHECK rather than bypassing it via NULL.
export const coverConfigCheck = `CASE WHEN jsonb_typeof(cover_config) = 'object' THEN coalesce(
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
 false) ELSE false END`;
