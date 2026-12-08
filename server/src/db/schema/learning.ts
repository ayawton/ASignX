import { coverDefaults, coverConfigCheck } from '../../courseCover.js';
import { sql } from 'drizzle-orm';
import {
    boolean, check, foreignKey, index, integer, jsonb, pgPolicy, pgTable,
    primaryKey, numeric, text, timestamp, unique, uniqueIndex, uuid, varchar,
} from 'drizzle-orm/pg-core';
import { anonRole, authenticatedRole, authUsers } from 'drizzle-orm/supabase';

// Source: docs/final/Data-Dictionary.md. Supabase owns auth.users.
const id = () => uuid('id').defaultRandom().primaryKey();
const instant = (name: string) => timestamp(name, { withTimezone: true }).notNull().defaultNow();
const owner = (column: unknown) => sql`${column} = (select auth.uid())`;
const ownEnrollment = (column: unknown) => sql`exists (select 1 from public.enrollments e where e.id = ${column} and e.user_id = (select auth.uid()))`;
const publishedLesson = (column: unknown) => sql`exists (select 1 from public.lessons l join public.units u on u.id=l.unit_id join public.courses c on c.id = u.course_id where l.id = ${column} and l.is_published and u.is_published and c.is_published)`;

export const profiles = pgTable('profiles', {
    id: uuid('id').primaryKey().references(() => authUsers.id, { onDelete: 'cascade' }),
    displayName: varchar('display_name', { length: 100 }).notNull(),
    role: varchar('role', { length: 10 }).notNull().default('learner'),
    timezone: varchar('timezone', { length: 64 }).notNull().default('UTC'),
    avatar: varchar('avatar', { length: 24 }).notNull().default('wave'),
    featuredAchievements: jsonb('featured_achievements').$type<string[]>().notNull().default([]),
    leaderboardVisible: boolean('leaderboard_visible').notNull().default(true),
    createdAt: instant('created_at'), updatedAt: instant('updated_at'),
}, t => [
    check('profiles_display_name_nonblank', sql`length(btrim(${t.displayName})) > 0`),
    check('profiles_role_valid', sql`${t.role} in ('learner', 'admin')`),
    check('profiles_avatar_valid', sql`${t.avatar} in ('wave','love','owl','fox','star','rocket','sprout','compass')`),
    check('profiles_featured_achievements_valid', sql`jsonb_typeof(${t.featuredAchievements}) = 'array' and jsonb_array_length(${t.featuredAchievements}) <= 3`),
    pgPolicy('profiles_read_own', { for: 'select', to: authenticatedRole, using: owner(t.id) }),
    pgPolicy('profiles_update_own', { for: 'update', to: authenticatedRole, using: owner(t.id), withCheck: owner(t.id) }),
]).enableRLS();

export const signs = pgTable('signs', {
    id: id(), gloss: varchar('gloss', { length: 100 }).notNull().unique(),
    meaning: text('meaning').notNull(), category: varchar('category', { length: 60 }),
    instructions: text('instructions'), demoPath: text('demo_path'),
    mediaPreviews: jsonb('media_previews').notNull().default({}),
    isPublished: boolean('is_published').notNull().default(false), createdAt: instant('created_at'),
}, t => [
    check('signs_gloss_nonblank', sql`length(btrim(${t.gloss})) > 0`),
    check('signs_meaning_nonblank', sql`length(btrim(${t.meaning})) > 0`),
    pgPolicy('signs_read_published', { for: 'select', to: [anonRole, authenticatedRole], using: sql`${t.isPublished}` }),
]).enableRLS();

export const signImages = pgTable('sign_images', {
    id: id(), signId: uuid('sign_id').notNull().references(() => signs.id, { onDelete: 'cascade' }),
    imagePath: text('image_path').notNull(), label: varchar('label', { length: 100 }),
    altText: varchar('alt_text', { length: 500 }).notNull(), sortOrder: integer('sort_order').notNull(),
    createdAt: instant('created_at'),
}, t => [
    unique('sign_images_path_unique').on(t.imagePath), unique('sign_images_order_unique').on(t.signId, t.sortOrder),
    check('sign_images_alt_nonblank', sql`length(btrim(${t.altText})) > 0`),
    check('sign_images_order_positive', sql`${t.sortOrder} > 0`),
    check('sign_images_owned_path', sql`${t.imagePath} ~ ('^signs/' || ${t.signId}::text || '/' || ${t.id}::text || '[.](png|jpg|webp)$')`),
    pgPolicy('sign_images_read_published', { for: 'select', to: [anonRole, authenticatedRole], using: sql`exists(select 1 from public.signs s where s.id=${t.signId} and s.is_published)` }),
]).enableRLS();

export const courses = pgTable('courses', {
    id: id(), title: varchar('title', { length: 150 }).notNull(), description: text('description'),
    coverConfig: jsonb('cover_config').notNull().default(coverDefaults),
    isPublished: boolean('is_published').notNull().default(false), createdAt: instant('created_at'),
}, t => [
    check('courses_cover_config_valid', sql.raw(coverConfigCheck)),
    check('courses_title_nonblank', sql`length(btrim(${t.title})) > 0`),
    pgPolicy('courses_read_published', { for: 'select', to: [anonRole, authenticatedRole], using: sql`${t.isPublished}` }),
]).enableRLS();

export const units=pgTable('units',{
 id:id(),courseId:uuid('course_id').notNull().references(()=>courses.id,{onDelete:'cascade'}),title:text('title').notNull(),
 sortOrder:integer('sort_order').notNull(),isPublished:boolean('is_published').notNull().default(false),
},t=>[unique('units_order').on(t.courseId,t.sortOrder),check('units_positive_order',sql`${t.sortOrder}>0`),check('units_nonblank_title',sql`length(btrim(${t.title}))>0`)]).enableRLS();

export const lessons = pgTable('lessons', {
    id: id(), unitId: uuid('unit_id').notNull().references(() => units.id, { onDelete: 'cascade' }),
    title: varchar('title', { length: 150 }).notNull(), content: text('content'),
    sortOrder: integer('sort_order').notNull(), xpReward: integer('xp_reward').notNull().default(10),
    isPublished: boolean('is_published').notNull().default(false),
}, t => [
    unique('lessons_course_order_unique').on(t.unitId, t.sortOrder),
    check('lessons_title_nonblank', sql`length(btrim(${t.title})) > 0`),
    check('lessons_sort_order_positive', sql`${t.sortOrder} > 0`),
    check('lessons_xp_nonnegative', sql`${t.xpReward} >= 0`),
    pgPolicy('lessons_read_published', { for: 'select', to: [anonRole, authenticatedRole], using: sql`${t.isPublished} and exists (select 1 from public.courses c join public.units u on u.course_id=c.id where u.id = ${t.unitId} and u.is_published and c.is_published)` }),
]).enableRLS();

export const lessonSigns = pgTable('lesson_signs', {
    lessonId: uuid('lesson_id').notNull().references(() => lessons.id, { onDelete: 'cascade' }),
    signId: uuid('sign_id').notNull().references(() => signs.id, { onDelete: 'restrict' }),
    sortOrder: integer('sort_order').notNull(),
}, t => [
    primaryKey({ columns: [t.lessonId, t.signId] }), unique('lesson_signs_order_unique').on(t.lessonId, t.sortOrder),
    index('lesson_signs_sign_idx').on(t.signId), check('lesson_signs_sort_order_positive', sql`${t.sortOrder} > 0`),
    pgPolicy('lesson_signs_read_published', { for: 'select', to: [anonRole, authenticatedRole], using: sql`${publishedLesson(t.lessonId)} and exists (select 1 from public.signs s where s.id = ${t.signId} and s.is_published)` }),
]).enableRLS();

export const exercises=pgTable('exercises',{
 id:id(),lessonId:uuid('lesson_id').notNull().references(()=>lessons.id,{onDelete:'cascade'}),title:text('title').notNull(),
 sortOrder:integer('sort_order').notNull(),isRequired:boolean('is_required').notNull().default(true),isPublished:boolean('is_published').notNull().default(false),
},t=>[unique('exercises_lesson_order_unique').on(t.lessonId,t.sortOrder),check('exercises_positive_order',sql`${t.sortOrder}>0`),check('exercises_nonblank_title',sql`length(btrim(${t.title}))>0`)]).enableRLS();
export const exerciseQuestions=pgTable('exercise_questions',{
 id:text('id').primaryKey(),exerciseId:uuid('exercise_id').notNull().references(()=>exercises.id,{onDelete:'cascade'}),
 answerType:text('answer_type').notNull(),prompt:text('prompt').notNull(),signId:uuid('sign_id').references(()=>signs.id,{onDelete:'restrict'}),targetWord:text('target_word'),
 answerConfig:jsonb('answer_config').notNull().default({}),xpValue:integer('xp_value').notNull().default(0),sortOrder:integer('sort_order').notNull(),active:boolean('active').notNull().default(true),
},t=>[uniqueIndex('question_active_order').on(t.exerciseId,t.sortOrder).where(sql`${t.active}`),check('question_type_valid',sql`${t.answerType} in ('multiple_choice','matching','sequencing','camera','fingerspelling')`),check('question_positive_order',sql`${t.sortOrder}>0`),check('question_nonnegative_xp',sql`${t.xpValue}>=0`)]).enableRLS();
export const questionOptions=pgTable('question_options',{
 id:text('id').primaryKey(),questionId:text('question_id').notNull().references(()=>exerciseQuestions.id,{onDelete:'cascade'}),optionText:text('option_text').notNull(),
 signId:uuid('sign_id').references(()=>signs.id,{onDelete:'restrict'}),isCorrect:boolean('is_correct').notNull().default(false),sortOrder:integer('sort_order').notNull(),active:boolean('active').notNull().default(true),
},t=>[uniqueIndex('option_active_order').on(t.questionId,t.sortOrder).where(sql`${t.active}`),check('option_positive_order',sql`${t.sortOrder}>0`)]).enableRLS();
export const exerciseRevisions=pgTable('exercise_revisions',{
 id:id(),exerciseId:uuid('exercise_id').notNull().references(()=>exercises.id,{onDelete:'cascade'}),revision:integer('revision').notNull(),questions:jsonb('questions').notNull(),createdAt:instant('created_at'),
},t=>[unique('exercise_revision_number').on(t.exerciseId,t.revision),check('revision_questions_valid',sql`jsonb_typeof(${t.questions})='array' and jsonb_array_length(${t.questions}) between 1 and 200`)]).enableRLS();
export const exerciseUnlocks=pgTable('exercise_unlocks',{
 enrollmentId:uuid('enrollment_id').notNull().references(()=>enrollments.id,{onDelete:'cascade'}),exerciseId:uuid('exercise_id').notNull().references(()=>exercises.id,{onDelete:'cascade'}),unlockedAt:instant('unlocked_at'),
},t=>[primaryKey({columns:[t.enrollmentId,t.exerciseId]})]).enableRLS();

export const enrollments = pgTable('enrollments', {
    id: id(), userId: uuid('user_id').notNull().references(() => profiles.id, { onDelete: 'cascade' }),
    courseId: uuid('course_id').notNull().references(() => courses.id, { onDelete: 'cascade' }),
    enrolledAt: instant('enrolled_at'),
}, t => [
    unique('enrollments_user_course_unique').on(t.userId, t.courseId), index('enrollments_course_idx').on(t.courseId),
    pgPolicy('enrollments_read_own', { for: 'select', to: authenticatedRole, using: owner(t.userId) }),
]).enableRLS();

export const lessonProgress = pgTable('lesson_progress', {
    enrollmentId: uuid('enrollment_id').notNull().references(() => enrollments.id, { onDelete: 'cascade' }),
    lessonId: uuid('lesson_id').notNull().references(() => lessons.id, { onDelete: 'cascade' }),
    perfectedAt: timestamp('perfected_at', { withTimezone: true }),
    startedAt: instant('started_at'), completedAt: timestamp('completed_at', { withTimezone: true }),
}, t => [
    primaryKey({ columns: [t.enrollmentId, t.lessonId] }), index('lesson_progress_lesson_idx').on(t.lessonId),
    check('lesson_progress_completion_valid', sql`${t.completedAt} is null or ${t.completedAt} >= ${t.startedAt}`),
    pgPolicy('lesson_progress_read_own', { for: 'select', to: authenticatedRole, using: ownEnrollment(t.enrollmentId) }),
]).enableRLS();

export const exerciseAttempts=pgTable('exercise_attempts',{
 id:id(),enrollmentId:uuid('enrollment_id').notNull().references(()=>enrollments.id,{onDelete:'cascade'}),exerciseId:uuid('exercise_id').notNull().references(()=>exercises.id,{onDelete:'cascade'}),
 revisionId:uuid('revision_id').notNull().references(()=>exerciseRevisions.id,{onDelete:'cascade'}),state:jsonb('state').notNull(),replay:boolean('replay').notNull().default(false),perfect:boolean('perfect').notNull().default(false),startedAt:instant('started_at'),completedAt:timestamp('completed_at',{withTimezone:true}),
},t=>[uniqueIndex('one_active_exercise_attempt').on(t.enrollmentId,t.exerciseId).where(sql`${t.completedAt} is null`),check('attempt_state_object',sql`jsonb_typeof(${t.state})='object'`)]).enableRLS();
export const questionResponses=pgTable('question_responses',{
 id:uuid('id').primaryKey(),attemptId:uuid('attempt_id').notNull().references(()=>exerciseAttempts.id,{onDelete:'cascade'}),questionId:text('question_id').notNull().references(()=>exerciseQuestions.id,{onDelete:'cascade'}),
 selectedOptionId:text('selected_option_id'),answerPayload:jsonb('answer_payload').notNull(),isCorrect:boolean('is_correct').notNull(),modelVersion:varchar('model_version',{length:50}),recognitionConfidence:numeric('recognition_confidence',{precision:6,scale:5}),submittedAt:instant('submitted_at'),
}).enableRLS();

export const achievements = pgTable('achievements', {
    id: id(), code: varchar('code', { length: 50 }).notNull().unique(), name: varchar('name', { length: 100 }).notNull(),
    description: text('description').notNull(), metric: varchar('metric', { length: 25 }).notNull(), threshold: integer('threshold').notNull(),
    status: varchar('status', { length: 10 }).notNull().default('published'),
    icon: varchar('icon', { length: 10 }).notNull().default('trophy'),
    isSecret: boolean('is_secret').notNull().default(false),
    hint: varchar('hint', { length: 250 }).notNull().default(''),
    tier: varchar('tier', { length: 20 }).notNull().default('starter'),
    milestoneGroup: varchar('milestone_group', { length: 80 }),
    badgeDesign: jsonb('badge_design'),
}, t => [
    check('achievements_tier_valid', sql`${t.tier} in ('starter','growing','steady','advanced','expert','veteran','elite','mastery','legend','grandmaster')`),
    check('achievements_milestone_group_nonblank', sql`${t.milestoneGroup} is null or length(btrim(${t.milestoneGroup})) > 0`),
    check('achievements_badge_design_valid', sql`${t.badgeDesign} is null or (
        jsonb_typeof(${t.badgeDesign}) = 'object' and ${t.badgeDesign}->'version' = '1'::jsonb
        and ${t.badgeDesign} ?& array['version','border','pattern','decoration','finish']
        and (${t.badgeDesign} - array['version','border','pattern','decoration','finish']) = '{}'::jsonb
        and ${t.badgeDesign}->>'border' in ('single','double','dotted','laurel')
        and ${t.badgeDesign}->>'pattern' in ('solid','rays','stars','diamonds')
        and ${t.badgeDesign}->>'decoration' in ('none','ribbon','wings','stars')
        and ${t.badgeDesign}->>'finish' in ('classic','soft','deep')) is true`),
    check('achievements_status_valid', sql`${t.status} in ('draft', 'published', 'retired')`),
    check('achievements_icon_valid', sql`${t.icon} in ('lesson', 'practice', 'xp', 'streak', 'trophy')`),
    check('achievements_code_nonblank', sql`length(btrim(${t.code})) > 0`),
    check('achievements_name_nonblank', sql`length(btrim(${t.name})) > 0`),
    check('achievements_description_nonblank', sql`length(btrim(${t.description})) > 0`),
    check('achievements_metric_valid', sql`${t.metric} in ('completed_lessons', 'successful_practices', 'total_xp', 'streak_days', 'perfect_lessons', 'completed_courses')`),
    check('achievements_threshold_positive', sql`${t.threshold} > 0`),
    pgPolicy('achievements_read', { for: 'select', to: [anonRole, authenticatedRole], using: sql`${t.status} = 'published' and not ${t.isSecret}` }),
]).enableRLS();

export const profileAchievements = pgTable('profile_achievements', {
    userId: uuid('user_id').notNull().references(() => profiles.id, { onDelete: 'cascade' }),
    achievementId: uuid('achievement_id').notNull().references(() => achievements.id, { onDelete: 'cascade' }), unlockedAt: instant('unlocked_at'),
}, t => [
    primaryKey({ columns: [t.userId, t.achievementId] }), index('profile_achievements_achievement_idx').on(t.achievementId),
    pgPolicy('profile_achievements_read_own', { for: 'select', to: authenticatedRole, using: owner(t.userId) }),
]).enableRLS();

export type Profile = typeof profiles.$inferSelect;
export type Sign = typeof signs.$inferSelect;
export type Course = typeof courses.$inferSelect;
export type Lesson = typeof lessons.$inferSelect;
export type Exercise = typeof exercises.$inferSelect;
export type Enrollment = typeof enrollments.$inferSelect;
export type LessonProgress = typeof lessonProgress.$inferSelect;
export type ExerciseAttempt = typeof exerciseAttempts.$inferSelect;
export type Achievement = typeof achievements.$inferSelect;

export const learnerHearts = pgTable('learner_hearts', {
 userId: uuid('user_id').primaryKey().references(()=>profiles.id,{onDelete:'cascade'}),
 hearts: integer('hearts').notNull().default(3), regeneratedAt: instant('regenerated_at'),
},t=>[check('learner_hearts_range',sql`${t.hearts} between 0 and 3`),pgPolicy('learner_hearts_read_own',{for:'select',to:authenticatedRole,using:owner(t.userId)})]).enableRLS();
export const learnerStreakActivity = pgTable('learner_streak_activity', {
 userId: uuid('user_id').notNull().references(()=>profiles.id,{onDelete:'cascade'}),
 activityAt: instant('activity_at'),
},t=>[primaryKey({columns:[t.userId,t.activityAt]}),pgPolicy('learner_streak_activity_read_own',{for:'select',to:authenticatedRole,using:owner(t.userId)})]).enableRLS();
export const xpAwards=pgTable('xp_awards',{
 id:id(),enrollmentId:uuid('enrollment_id').notNull().references(()=>enrollments.id,{onDelete:'cascade'}),lessonId:uuid('lesson_id').references(()=>lessons.id,{onDelete:'cascade'}),
 exerciseId:uuid('exercise_id').references(()=>exercises.id,{onDelete:'cascade'}),attemptId:uuid('attempt_id').references(()=>exerciseAttempts.id,{onDelete:'cascade'}),questionId:text('question_id').references(()=>exerciseQuestions.id,{onDelete:'cascade'}),
 source:text('source').notNull(),amount:integer('amount').notNull(),awardedAt:instant('awarded_at'),
},t=>[check('xp_awards_nonnegative',sql`${t.amount}>=0`),uniqueIndex('xp_first_question').on(t.enrollmentId,t.questionId).where(sql`${t.source}='first_question'`),uniqueIndex('xp_replay_attempt').on(t.attemptId).where(sql`${t.source}='replay'`),uniqueIndex('xp_material_lesson').on(t.enrollmentId,t.lessonId).where(sql`${t.source}='material'`)]).enableRLS();

export const practiceRounds=pgTable('practice_rounds',{
 id:id(),userId:uuid('user_id').notNull().references(()=>profiles.id,{onDelete:'cascade'}),completedAt:timestamp('completed_at',{withTimezone:true}),createdAt:instant('created_at'),invalidatedAt:timestamp('invalidated_at',{withTimezone:true}),heartRestored:boolean('heart_restored').notNull().default(false),
},t=>[uniqueIndex('practice_one_active').on(t.userId).where(sql`${t.completedAt} is null and ${t.invalidatedAt} is null`)]).enableRLS();
export const practiceRoundQuestions=pgTable('practice_round_questions',{
 revisionId:uuid('revision_id').notNull().references(()=>exerciseRevisions.id,{onDelete:'cascade'}),roundId:uuid('round_id').notNull().references(()=>practiceRounds.id,{onDelete:'cascade'}),questionIndex:integer('question_index').notNull(),questionId:text('question_id').notNull().references(()=>exerciseQuestions.id,{onDelete:'cascade'}),
},t=>[primaryKey({columns:[t.roundId,t.questionIndex]}),check('practice_question_index',sql`${t.questionIndex} between 0 and 2`)]).enableRLS();
export const practiceSubmissions=pgTable('practice_submissions',{
 id:uuid('id').primaryKey(),roundId:uuid('round_id').notNull(),questionIndex:integer('question_index').notNull(),selectedOptionId:text('selected_option_id').notNull().references(()=>questionOptions.id,{onDelete:'cascade'}),isCorrect:boolean('is_correct').notNull(),submittedAt:instant('submitted_at'),
},t=>[foreignKey({columns:[t.roundId,t.questionIndex],foreignColumns:[practiceRoundQuestions.roundId,practiceRoundQuestions.questionIndex]}).onDelete('cascade'),uniqueIndex('practice_one_correct').on(t.roundId,t.questionIndex).where(sql`${t.isCorrect}`)]).enableRLS();
