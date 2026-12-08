-- Structural documentation only. NOT a migration or a complete secured deployment.
-- Requires managed auth.users(id uuid). Original migrations own triggers, functions, policies and Storage.

CREATE TABLE public."achievements" (
  "id" uuid NOT NULL DEFAULT gen_random_uuid(),
  "code" varchar(50) NOT NULL UNIQUE,
  "name" varchar(100) NOT NULL,
  "description" text NOT NULL,
  "metric" varchar(25) NOT NULL,
  "threshold" integer NOT NULL,
  "status" varchar(10) NOT NULL DEFAULT 'published',
  "icon" varchar(10) NOT NULL DEFAULT 'trophy',
  "is_secret" boolean NOT NULL DEFAULT false,
  "hint" varchar(250) NOT NULL DEFAULT '',
  "tier" varchar(20) NOT NULL DEFAULT 'starter',
  "milestone_group" varchar(80),
  "badge_design" jsonb,
  PRIMARY KEY ("id"),
  CONSTRAINT "achievements_tier_valid" CHECK ("achievements"."tier" in ('starter','growing','steady','advanced','expert','veteran','elite','mastery','legend','grandmaster')),
  CONSTRAINT "achievements_milestone_group_nonblank" CHECK ("achievements"."milestone_group" is null or length(btrim("achievements"."milestone_group")) > 0),
  CONSTRAINT "achievements_badge_design_valid" CHECK ("achievements"."badge_design" is null or (
        jsonb_typeof("achievements"."badge_design") = 'object' and "achievements"."badge_design"->'version' = '1'::jsonb
        and "achievements"."badge_design" ?& array['version','border','pattern','decoration','finish']
        and ("achievements"."badge_design" - array['version','border','pattern','decoration','finish']) = '{}'::jsonb
        and "achievements"."badge_design"->>'border' in ('single','double','dotted','laurel')
        and "achievements"."badge_design"->>'pattern' in ('solid','rays','stars','diamonds')
        and "achievements"."badge_design"->>'decoration' in ('none','ribbon','wings','stars')
        and "achievements"."badge_design"->>'finish' in ('classic','soft','deep')) is true),
  CONSTRAINT "achievements_status_valid" CHECK ("achievements"."status" in ('draft', 'published', 'retired')),
  CONSTRAINT "achievements_icon_valid" CHECK ("achievements"."icon" in ('lesson', 'practice', 'xp', 'streak', 'trophy')),
  CONSTRAINT "achievements_code_nonblank" CHECK (length(btrim("achievements"."code")) > 0),
  CONSTRAINT "achievements_name_nonblank" CHECK (length(btrim("achievements"."name")) > 0),
  CONSTRAINT "achievements_description_nonblank" CHECK (length(btrim("achievements"."description")) > 0),
  CONSTRAINT "achievements_metric_valid" CHECK ("achievements"."metric" in ('completed_lessons', 'successful_practices', 'total_xp', 'streak_days', 'perfect_lessons', 'completed_courses')),
  CONSTRAINT "achievements_threshold_positive" CHECK ("achievements"."threshold" > 0)
);

CREATE TABLE public."courses" (
  "id" uuid NOT NULL DEFAULT gen_random_uuid(),
  "title" varchar(150) NOT NULL,
  "description" text,
  "cover_config" jsonb NOT NULL DEFAULT '{"text":"","font":"outfit","weight":"600","size":100,"angle":-18,"density":5,"style":"plain","tone":"sky"}',
  "is_published" boolean NOT NULL DEFAULT false,
  "created_at" timestamp with time zone NOT NULL DEFAULT now(),
  PRIMARY KEY ("id"),
  CONSTRAINT "courses_cover_config_valid" CHECK (CASE WHEN jsonb_typeof(cover_config) = 'object' THEN coalesce(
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
 false) ELSE false END),
  CONSTRAINT "courses_title_nonblank" CHECK (length(btrim("courses"."title")) > 0)
);

CREATE TABLE public."enrollments" (
  "id" uuid NOT NULL DEFAULT gen_random_uuid(),
  "user_id" uuid NOT NULL,
  "course_id" uuid NOT NULL,
  "enrolled_at" timestamp with time zone NOT NULL DEFAULT now(),
  PRIMARY KEY ("id"),
  CONSTRAINT "enrollments_user_course_unique" UNIQUE ("user_id", "course_id")
);

CREATE TABLE public."exercise_attempts" (
  "id" uuid NOT NULL DEFAULT gen_random_uuid(),
  "enrollment_id" uuid NOT NULL,
  "exercise_id" uuid NOT NULL,
  "revision_id" uuid NOT NULL,
  "state" jsonb NOT NULL,
  "replay" boolean NOT NULL DEFAULT false,
  "perfect" boolean NOT NULL DEFAULT false,
  "started_at" timestamp with time zone NOT NULL DEFAULT now(),
  "completed_at" timestamp with time zone,
  PRIMARY KEY ("id"),
  CONSTRAINT "attempt_state_object" CHECK (jsonb_typeof("exercise_attempts"."state")='object')
);

CREATE TABLE public."exercise_questions" (
  "id" text NOT NULL,
  "exercise_id" uuid NOT NULL,
  "answer_type" text NOT NULL,
  "prompt" text NOT NULL,
  "sign_id" uuid,
  "target_word" text,
  "answer_config" jsonb NOT NULL DEFAULT '{}',
  "xp_value" integer NOT NULL DEFAULT 0,
  "sort_order" integer NOT NULL,
  "active" boolean NOT NULL DEFAULT true,
  PRIMARY KEY ("id"),
  CONSTRAINT "question_type_valid" CHECK ("exercise_questions"."answer_type" in ('multiple_choice','matching','sequencing','camera','fingerspelling')),
  CONSTRAINT "question_positive_order" CHECK ("exercise_questions"."sort_order">0),
  CONSTRAINT "question_nonnegative_xp" CHECK ("exercise_questions"."xp_value">=0)
);

CREATE TABLE public."exercise_revisions" (
  "id" uuid NOT NULL DEFAULT gen_random_uuid(),
  "exercise_id" uuid NOT NULL,
  "revision" integer NOT NULL,
  "questions" jsonb NOT NULL,
  "created_at" timestamp with time zone NOT NULL DEFAULT now(),
  PRIMARY KEY ("id"),
  CONSTRAINT "exercise_revision_number" UNIQUE ("exercise_id", "revision"),
  CONSTRAINT "revision_questions_valid" CHECK (jsonb_typeof("exercise_revisions"."questions")='array' and jsonb_array_length("exercise_revisions"."questions") between 1 and 200)
);

CREATE TABLE public."exercise_unlocks" (
  "enrollment_id" uuid NOT NULL,
  "exercise_id" uuid NOT NULL,
  "unlocked_at" timestamp with time zone NOT NULL DEFAULT now(),
  PRIMARY KEY ("enrollment_id", "exercise_id")
);

CREATE TABLE public."exercises" (
  "id" uuid NOT NULL DEFAULT gen_random_uuid(),
  "lesson_id" uuid NOT NULL,
  "title" text NOT NULL,
  "sort_order" integer NOT NULL,
  "is_required" boolean NOT NULL DEFAULT true,
  "is_published" boolean NOT NULL DEFAULT false,
  PRIMARY KEY ("id"),
  CONSTRAINT "exercises_lesson_order_unique" UNIQUE ("lesson_id", "sort_order"),
  CONSTRAINT "exercises_positive_order" CHECK ("exercises"."sort_order">0),
  CONSTRAINT "exercises_nonblank_title" CHECK (length(btrim("exercises"."title"))>0)
);

CREATE TABLE public."learner_hearts" (
  "user_id" uuid NOT NULL,
  "hearts" integer NOT NULL DEFAULT 3,
  "regenerated_at" timestamp with time zone NOT NULL DEFAULT now(),
  PRIMARY KEY ("user_id"),
  CONSTRAINT "learner_hearts_range" CHECK ("learner_hearts"."hearts" between 0 and 3)
);

CREATE TABLE public."lesson_progress" (
  "enrollment_id" uuid NOT NULL,
  "lesson_id" uuid NOT NULL,
  "perfected_at" timestamp with time zone,
  "started_at" timestamp with time zone NOT NULL DEFAULT now(),
  "completed_at" timestamp with time zone,
  PRIMARY KEY ("enrollment_id", "lesson_id"),
  CONSTRAINT "lesson_progress_completion_valid" CHECK ("lesson_progress"."completed_at" is null or "lesson_progress"."completed_at" >= "lesson_progress"."started_at")
);

CREATE TABLE public."lesson_signs" (
  "lesson_id" uuid NOT NULL,
  "sign_id" uuid NOT NULL,
  "sort_order" integer NOT NULL,
  PRIMARY KEY ("lesson_id", "sign_id"),
  CONSTRAINT "lesson_signs_order_unique" UNIQUE ("lesson_id", "sort_order"),
  CONSTRAINT "lesson_signs_sort_order_positive" CHECK ("lesson_signs"."sort_order" > 0)
);

CREATE TABLE public."lessons" (
  "id" uuid NOT NULL DEFAULT gen_random_uuid(),
  "unit_id" uuid NOT NULL,
  "title" varchar(150) NOT NULL,
  "content" text,
  "sort_order" integer NOT NULL,
  "xp_reward" integer NOT NULL DEFAULT 10,
  "is_published" boolean NOT NULL DEFAULT false,
  PRIMARY KEY ("id"),
  CONSTRAINT "lessons_course_order_unique" UNIQUE ("unit_id", "sort_order"),
  CONSTRAINT "lessons_title_nonblank" CHECK (length(btrim("lessons"."title")) > 0),
  CONSTRAINT "lessons_sort_order_positive" CHECK ("lessons"."sort_order" > 0),
  CONSTRAINT "lessons_xp_nonnegative" CHECK ("lessons"."xp_reward" >= 0)
);

CREATE TABLE public."practice_round_questions" (
  "revision_id" uuid NOT NULL,
  "round_id" uuid NOT NULL,
  "question_index" integer NOT NULL,
  "question_id" text NOT NULL,
  PRIMARY KEY ("round_id", "question_index"),
  CONSTRAINT "practice_question_index" CHECK ("practice_round_questions"."question_index" between 0 and 2)
);

CREATE TABLE public."practice_rounds" (
  "id" uuid NOT NULL DEFAULT gen_random_uuid(),
  "user_id" uuid NOT NULL,
  "completed_at" timestamp with time zone,
  "created_at" timestamp with time zone NOT NULL DEFAULT now(),
  "invalidated_at" timestamp with time zone,
  "heart_restored" boolean NOT NULL DEFAULT false,
  PRIMARY KEY ("id")
);

CREATE TABLE public."practice_submissions" (
  "id" uuid NOT NULL,
  "round_id" uuid NOT NULL,
  "question_index" integer NOT NULL,
  "selected_option_id" text NOT NULL,
  "is_correct" boolean NOT NULL,
  "submitted_at" timestamp with time zone NOT NULL DEFAULT now(),
  PRIMARY KEY ("id")
);

CREATE TABLE public."profile_achievements" (
  "user_id" uuid NOT NULL,
  "achievement_id" uuid NOT NULL,
  "unlocked_at" timestamp with time zone NOT NULL DEFAULT now(),
  PRIMARY KEY ("user_id", "achievement_id")
);

CREATE TABLE public."profiles" (
  "id" uuid NOT NULL,
  "display_name" varchar(100) NOT NULL,
  "role" varchar(10) NOT NULL DEFAULT 'learner',
  "timezone" varchar(64) NOT NULL DEFAULT 'UTC',
  "avatar" varchar(24) NOT NULL DEFAULT 'wave',
  "featured_achievements" jsonb NOT NULL DEFAULT '[]',
  "leaderboard_visible" boolean NOT NULL DEFAULT true,
  "created_at" timestamp with time zone NOT NULL DEFAULT now(),
  "updated_at" timestamp with time zone NOT NULL DEFAULT now(),
  PRIMARY KEY ("id"),
  CONSTRAINT "profiles_display_name_nonblank" CHECK (length(btrim("profiles"."display_name")) > 0),
  CONSTRAINT "profiles_role_valid" CHECK ("profiles"."role" in ('learner', 'admin')),
  CONSTRAINT "profiles_avatar_valid" CHECK ("profiles"."avatar" in ('wave','love','owl','fox','star','rocket','sprout','compass')),
  CONSTRAINT "profiles_featured_achievements_valid" CHECK (jsonb_typeof("profiles"."featured_achievements") = 'array' and jsonb_array_length("profiles"."featured_achievements") <= 3)
);

CREATE TABLE public."question_options" (
  "id" text NOT NULL,
  "question_id" text NOT NULL,
  "option_text" text NOT NULL,
  "sign_id" uuid,
  "is_correct" boolean NOT NULL DEFAULT false,
  "sort_order" integer NOT NULL,
  "active" boolean NOT NULL DEFAULT true,
  PRIMARY KEY ("id"),
  CONSTRAINT "option_positive_order" CHECK ("question_options"."sort_order">0)
);

CREATE TABLE public."question_responses" (
  "id" uuid NOT NULL,
  "attempt_id" uuid NOT NULL,
  "question_id" text NOT NULL,
  "selected_option_id" text,
  "answer_payload" jsonb NOT NULL,
  "is_correct" boolean NOT NULL,
  "model_version" varchar(50),
  "recognition_confidence" numeric(6, 5),
  "submitted_at" timestamp with time zone NOT NULL DEFAULT now(),
  PRIMARY KEY ("id")
);

CREATE TABLE public."sign_images" (
  "id" uuid NOT NULL DEFAULT gen_random_uuid(),
  "sign_id" uuid NOT NULL,
  "image_path" text NOT NULL,
  "label" varchar(100),
  "alt_text" varchar(500) NOT NULL,
  "sort_order" integer NOT NULL,
  "created_at" timestamp with time zone NOT NULL DEFAULT now(),
  PRIMARY KEY ("id"),
  CONSTRAINT "sign_images_path_unique" UNIQUE ("image_path"),
  CONSTRAINT "sign_images_order_unique" UNIQUE ("sign_id", "sort_order"),
  CONSTRAINT "sign_images_alt_nonblank" CHECK (length(btrim("sign_images"."alt_text")) > 0),
  CONSTRAINT "sign_images_order_positive" CHECK ("sign_images"."sort_order" > 0),
  CONSTRAINT "sign_images_owned_path" CHECK ("sign_images"."image_path" ~ ('^signs/' || "sign_images"."sign_id"::text || '/' || "sign_images"."id"::text || '[.](png|jpg|webp)$'))
);

CREATE TABLE public."signs" (
  "id" uuid NOT NULL DEFAULT gen_random_uuid(),
  "gloss" varchar(100) NOT NULL UNIQUE,
  "meaning" text NOT NULL,
  "category" varchar(60),
  "instructions" text,
  "demo_path" text,
  "media_previews" jsonb NOT NULL DEFAULT '{}',
  "is_published" boolean NOT NULL DEFAULT false,
  "created_at" timestamp with time zone NOT NULL DEFAULT now(),
  PRIMARY KEY ("id"),
  CONSTRAINT "signs_gloss_nonblank" CHECK (length(btrim("signs"."gloss")) > 0),
  CONSTRAINT "signs_meaning_nonblank" CHECK (length(btrim("signs"."meaning")) > 0)
);

CREATE TABLE public."units" (
  "id" uuid NOT NULL DEFAULT gen_random_uuid(),
  "course_id" uuid NOT NULL,
  "title" text NOT NULL,
  "sort_order" integer NOT NULL,
  "is_published" boolean NOT NULL DEFAULT false,
  PRIMARY KEY ("id"),
  CONSTRAINT "units_order" UNIQUE ("course_id", "sort_order"),
  CONSTRAINT "units_positive_order" CHECK ("units"."sort_order">0),
  CONSTRAINT "units_nonblank_title" CHECK (length(btrim("units"."title"))>0)
);

CREATE TABLE public."xp_awards" (
  "id" uuid NOT NULL DEFAULT gen_random_uuid(),
  "enrollment_id" uuid NOT NULL,
  "lesson_id" uuid,
  "exercise_id" uuid,
  "attempt_id" uuid,
  "question_id" text,
  "source" text NOT NULL,
  "amount" integer NOT NULL,
  "awarded_at" timestamp with time zone NOT NULL DEFAULT now(),
  PRIMARY KEY ("id"),
  CONSTRAINT "xp_awards_nonnegative" CHECK ("xp_awards"."amount">=0)
);

ALTER TABLE public."achievements" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."courses" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."enrollments" ADD CONSTRAINT "enrollments_user_id_profiles_id_fk" FOREIGN KEY ("user_id") REFERENCES public."profiles" ("id") ON DELETE CASCADE;
ALTER TABLE public."enrollments" ADD CONSTRAINT "enrollments_course_id_courses_id_fk" FOREIGN KEY ("course_id") REFERENCES public."courses" ("id") ON DELETE CASCADE;
CREATE INDEX "enrollments_course_idx" ON public."enrollments" ("course_id");
ALTER TABLE public."enrollments" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."exercise_attempts" ADD CONSTRAINT "exercise_attempts_enrollment_id_enrollments_id_fk" FOREIGN KEY ("enrollment_id") REFERENCES public."enrollments" ("id") ON DELETE CASCADE;
ALTER TABLE public."exercise_attempts" ADD CONSTRAINT "exercise_attempts_exercise_id_exercises_id_fk" FOREIGN KEY ("exercise_id") REFERENCES public."exercises" ("id") ON DELETE CASCADE;
ALTER TABLE public."exercise_attempts" ADD CONSTRAINT "exercise_attempts_revision_id_exercise_revisions_id_fk" FOREIGN KEY ("revision_id") REFERENCES public."exercise_revisions" ("id") ON DELETE CASCADE;
CREATE UNIQUE INDEX "one_active_exercise_attempt" ON public."exercise_attempts" ("enrollment_id", "exercise_id") WHERE "exercise_attempts"."completed_at" is null;
ALTER TABLE public."exercise_attempts" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."exercise_questions" ADD CONSTRAINT "exercise_questions_exercise_id_exercises_id_fk" FOREIGN KEY ("exercise_id") REFERENCES public."exercises" ("id") ON DELETE CASCADE;
ALTER TABLE public."exercise_questions" ADD CONSTRAINT "exercise_questions_sign_id_signs_id_fk" FOREIGN KEY ("sign_id") REFERENCES public."signs" ("id") ON DELETE RESTRICT;
CREATE UNIQUE INDEX "question_active_order" ON public."exercise_questions" ("exercise_id", "sort_order") WHERE "exercise_questions"."active";
ALTER TABLE public."exercise_questions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."exercise_revisions" ADD CONSTRAINT "exercise_revisions_exercise_id_exercises_id_fk" FOREIGN KEY ("exercise_id") REFERENCES public."exercises" ("id") ON DELETE CASCADE;
ALTER TABLE public."exercise_revisions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."exercise_unlocks" ADD CONSTRAINT "exercise_unlocks_enrollment_id_enrollments_id_fk" FOREIGN KEY ("enrollment_id") REFERENCES public."enrollments" ("id") ON DELETE CASCADE;
ALTER TABLE public."exercise_unlocks" ADD CONSTRAINT "exercise_unlocks_exercise_id_exercises_id_fk" FOREIGN KEY ("exercise_id") REFERENCES public."exercises" ("id") ON DELETE CASCADE;
ALTER TABLE public."exercise_unlocks" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."exercises" ADD CONSTRAINT "exercises_lesson_id_lessons_id_fk" FOREIGN KEY ("lesson_id") REFERENCES public."lessons" ("id") ON DELETE CASCADE;
ALTER TABLE public."exercises" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."learner_hearts" ADD CONSTRAINT "learner_hearts_user_id_profiles_id_fk" FOREIGN KEY ("user_id") REFERENCES public."profiles" ("id") ON DELETE CASCADE;
ALTER TABLE public."learner_hearts" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."lesson_progress" ADD CONSTRAINT "lesson_progress_enrollment_id_enrollments_id_fk" FOREIGN KEY ("enrollment_id") REFERENCES public."enrollments" ("id") ON DELETE CASCADE;
ALTER TABLE public."lesson_progress" ADD CONSTRAINT "lesson_progress_lesson_id_lessons_id_fk" FOREIGN KEY ("lesson_id") REFERENCES public."lessons" ("id") ON DELETE CASCADE;
CREATE INDEX "lesson_progress_lesson_idx" ON public."lesson_progress" ("lesson_id");
ALTER TABLE public."lesson_progress" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."lesson_signs" ADD CONSTRAINT "lesson_signs_lesson_id_lessons_id_fk" FOREIGN KEY ("lesson_id") REFERENCES public."lessons" ("id") ON DELETE CASCADE;
ALTER TABLE public."lesson_signs" ADD CONSTRAINT "lesson_signs_sign_id_signs_id_fk" FOREIGN KEY ("sign_id") REFERENCES public."signs" ("id") ON DELETE RESTRICT;
CREATE INDEX "lesson_signs_sign_idx" ON public."lesson_signs" ("sign_id");
ALTER TABLE public."lesson_signs" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."lessons" ADD CONSTRAINT "lessons_unit_id_units_id_fk" FOREIGN KEY ("unit_id") REFERENCES public."units" ("id") ON DELETE CASCADE;
ALTER TABLE public."lessons" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."practice_round_questions" ADD CONSTRAINT "practice_round_questions_revision_id_exercise_revisions_id_fk" FOREIGN KEY ("revision_id") REFERENCES public."exercise_revisions" ("id") ON DELETE CASCADE;
ALTER TABLE public."practice_round_questions" ADD CONSTRAINT "practice_round_questions_round_id_practice_rounds_id_fk" FOREIGN KEY ("round_id") REFERENCES public."practice_rounds" ("id") ON DELETE CASCADE;
ALTER TABLE public."practice_round_questions" ADD CONSTRAINT "practice_round_questions_question_id_exercise_questions_id_fk" FOREIGN KEY ("question_id") REFERENCES public."exercise_questions" ("id") ON DELETE CASCADE;
ALTER TABLE public."practice_round_questions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."practice_rounds" ADD CONSTRAINT "practice_rounds_user_id_profiles_id_fk" FOREIGN KEY ("user_id") REFERENCES public."profiles" ("id") ON DELETE CASCADE;
CREATE UNIQUE INDEX "practice_one_active" ON public."practice_rounds" ("user_id") WHERE "practice_rounds"."completed_at" is null and "practice_rounds"."invalidated_at" is null;
ALTER TABLE public."practice_rounds" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."practice_submissions" ADD CONSTRAINT "practice_submissions_selected_option_id_question_options_id_fk" FOREIGN KEY ("selected_option_id") REFERENCES public."question_options" ("id") ON DELETE CASCADE;
ALTER TABLE public."practice_submissions" ADD CONSTRAINT "practice_submissions_round_id_question_index_practice_round_questions_round_id_question_index_fk" FOREIGN KEY ("round_id", "question_index") REFERENCES public."practice_round_questions" ("round_id", "question_index") ON DELETE CASCADE;
CREATE UNIQUE INDEX "practice_one_correct" ON public."practice_submissions" ("round_id", "question_index") WHERE "practice_submissions"."is_correct";
ALTER TABLE public."practice_submissions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."profile_achievements" ADD CONSTRAINT "profile_achievements_user_id_profiles_id_fk" FOREIGN KEY ("user_id") REFERENCES public."profiles" ("id") ON DELETE CASCADE;
ALTER TABLE public."profile_achievements" ADD CONSTRAINT "profile_achievements_achievement_id_achievements_id_fk" FOREIGN KEY ("achievement_id") REFERENCES public."achievements" ("id") ON DELETE CASCADE;
CREATE INDEX "profile_achievements_achievement_idx" ON public."profile_achievements" ("achievement_id");
ALTER TABLE public."profile_achievements" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."profiles" ADD CONSTRAINT "profiles_id_users_id_fk" FOREIGN KEY ("id") REFERENCES auth."users" ("id") ON DELETE CASCADE;
ALTER TABLE public."profiles" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."question_options" ADD CONSTRAINT "question_options_question_id_exercise_questions_id_fk" FOREIGN KEY ("question_id") REFERENCES public."exercise_questions" ("id") ON DELETE CASCADE;
ALTER TABLE public."question_options" ADD CONSTRAINT "question_options_sign_id_signs_id_fk" FOREIGN KEY ("sign_id") REFERENCES public."signs" ("id") ON DELETE RESTRICT;
CREATE UNIQUE INDEX "option_active_order" ON public."question_options" ("question_id", "sort_order") WHERE "question_options"."active";
ALTER TABLE public."question_options" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."question_responses" ADD CONSTRAINT "question_responses_attempt_id_exercise_attempts_id_fk" FOREIGN KEY ("attempt_id") REFERENCES public."exercise_attempts" ("id") ON DELETE CASCADE;
ALTER TABLE public."question_responses" ADD CONSTRAINT "question_responses_question_id_exercise_questions_id_fk" FOREIGN KEY ("question_id") REFERENCES public."exercise_questions" ("id") ON DELETE CASCADE;
ALTER TABLE public."question_responses" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."sign_images" ADD CONSTRAINT "sign_images_sign_id_signs_id_fk" FOREIGN KEY ("sign_id") REFERENCES public."signs" ("id") ON DELETE CASCADE;
ALTER TABLE public."sign_images" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."signs" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."units" ADD CONSTRAINT "units_course_id_courses_id_fk" FOREIGN KEY ("course_id") REFERENCES public."courses" ("id") ON DELETE CASCADE;
ALTER TABLE public."units" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."xp_awards" ADD CONSTRAINT "xp_awards_enrollment_id_enrollments_id_fk" FOREIGN KEY ("enrollment_id") REFERENCES public."enrollments" ("id") ON DELETE CASCADE;
ALTER TABLE public."xp_awards" ADD CONSTRAINT "xp_awards_lesson_id_lessons_id_fk" FOREIGN KEY ("lesson_id") REFERENCES public."lessons" ("id") ON DELETE CASCADE;
ALTER TABLE public."xp_awards" ADD CONSTRAINT "xp_awards_exercise_id_exercises_id_fk" FOREIGN KEY ("exercise_id") REFERENCES public."exercises" ("id") ON DELETE CASCADE;
ALTER TABLE public."xp_awards" ADD CONSTRAINT "xp_awards_attempt_id_exercise_attempts_id_fk" FOREIGN KEY ("attempt_id") REFERENCES public."exercise_attempts" ("id") ON DELETE CASCADE;
ALTER TABLE public."xp_awards" ADD CONSTRAINT "xp_awards_question_id_exercise_questions_id_fk" FOREIGN KEY ("question_id") REFERENCES public."exercise_questions" ("id") ON DELETE CASCADE;
CREATE UNIQUE INDEX "xp_first_question" ON public."xp_awards" ("enrollment_id", "question_id") WHERE "xp_awards"."source"='first_question';
CREATE UNIQUE INDEX "xp_replay_attempt" ON public."xp_awards" ("attempt_id") WHERE "xp_awards"."source"='replay';
CREATE UNIQUE INDEX "xp_material_lesson" ON public."xp_awards" ("enrollment_id", "lesson_id") WHERE "xp_awards"."source"='material';
ALTER TABLE public."xp_awards" ENABLE ROW LEVEL SECURITY;
