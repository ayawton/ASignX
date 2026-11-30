-- Run in the intended Supabase project's SQL editor before applying migrations.
-- Metadata only. No migrations, data changes, or learner identifiers.
BEGIN TRANSACTION READ ONLY;

SELECT name, to_regclass('public.' || name) IS NOT NULL AS present
FROM (VALUES ('achievements'), ('user_achievements'), ('profile_achievements'),
    ('practice_attempts'), ('recognition_sessions'), ('recognition_results'),
    ('model_versions'), ('practice_rounds'), ('lesson_runs'), ('lesson_progress')) AS t(name);

-- Supabase lists views alongside tables. Distinguish compatibility views from
-- actual duplicated storage before planning any removal.
SELECT n.nspname AS schema_name, c.relname AS relation_name, c.relkind AS relation_kind,
       CASE WHEN c.relkind = 'v' THEN pg_get_viewdef(c.oid, true) END AS view_definition
FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE c.relname IN ('user_achievements', 'profile_achievements');

SELECT table_name, column_name, data_type
FROM information_schema.columns
WHERE table_schema = 'public' AND (
    (table_name = 'courses' AND column_name LIKE 'cover_%') OR
    (table_name IN ('user_achievements', 'profile_achievements')) OR
    (table_name = 'achievements' AND column_name IN
        ('status', 'icon', 'is_secret', 'hint', 'tier', 'milestone_group', 'badge_design'))
) ORDER BY table_name, ordinal_position;

SELECT c.conrelid::regclass::text AS referencing_table, c.conname,
       c.confrelid::regclass::text AS referenced_table, pg_get_constraintdef(c.oid) AS definition
FROM pg_constraint c
WHERE c.contype = 'f' AND c.confrelid IN
    (to_regclass('public.user_achievements'), to_regclass('public.profile_achievements'),
     to_regclass('public.achievements'));

SELECT event_object_table, trigger_name, action_statement
FROM information_schema.triggers
WHERE event_object_schema = 'public'
AND event_object_table IN ('courses', 'user_achievements', 'profile_achievements');

SELECT table_schema, table_name, column_name, data_type
FROM information_schema.columns
WHERE table_name = '__drizzle_migrations'
ORDER BY table_schema, ordinal_position;

COMMIT;
