// Superseded development schema, retained for historical tests. Not exported by
// the active schema entry point; see learning.ts for the final 22-table model.
import { sql } from 'drizzle-orm';
import { pgTable, uuid, text, integer, boolean, jsonb, timestamp, unique, uniqueIndex, check, primaryKey } from 'drizzle-orm/pg-core';
import { courses, lessons, enrollments,signs } from './app.js';

// Shadow curriculum: legacy exercises remain question identities until cutover.
export const curriculumUnits = pgTable('units', {
    id: uuid('id').defaultRandom().primaryKey(),
    courseId: uuid('course_id').notNull().references(() => courses.id, { onDelete: 'cascade' }),
    title: text('title').notNull(), position: integer('position').notNull(),
    published: boolean('published').notNull().default(false),
}, t => [unique('units_order').on(t.courseId, t.position),
    unique('units_course_identity').on(t.id, t.courseId),
    check('units_position', sql`${t.position} > 0`),
    check('units_title', sql`length(btrim(${t.title})) > 0`)]).enableRLS();

export const curriculumSessions = pgTable('curriculum_sessions', {
    id: uuid('id').defaultRandom().primaryKey(),
    lessonId: uuid('lesson_id').notNull().references(() => lessons.id, { onDelete: 'cascade' }),
    unitId: uuid('unit_id').notNull().references(() => curriculumUnits.id, { onDelete: 'cascade' }),
    title: text('title').notNull(), position: integer('position').notNull(),
    required: boolean('required').notNull().default(true),
    published: boolean('published').notNull().default(false),
}, t => [unique('curriculum_sessions_order').on(t.lessonId, t.position),
    check('curriculum_sessions_position', sql`${t.position} > 0`),
    check('curriculum_sessions_title', sql`length(btrim(${t.title})) > 0`)]).enableRLS();

// Server-only immutable snapshots contain private keys. No learner read policy.
export const curriculumRevisions = pgTable('curriculum_revisions', {
    id: uuid('id').defaultRandom().primaryKey(),
    sessionId: uuid('session_id').notNull().references(() => curriculumSessions.id, { onDelete: 'cascade' }),
    revision: integer('revision').notNull(), questions: jsonb('questions').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, t => [unique('curriculum_revision_number').on(t.sessionId, t.revision),
    unique('curriculum_revision_identity').on(t.id, t.sessionId),
    check('curriculum_revision_positive', sql`${t.revision} > 0`),
    check('curriculum_revision_questions', sql`jsonb_typeof(${t.questions}) = 'array' and jsonb_array_length(${t.questions}) between 1 and 200`)]).enableRLS();

export const curriculumRuns = pgTable('curriculum_runs', {
    id: uuid('id').defaultRandom().primaryKey(),
    enrollmentId: uuid('enrollment_id').notNull().references(() => enrollments.id, { onDelete: 'cascade' }),
    sessionId: uuid('session_id').notNull().references(() => curriculumSessions.id, { onDelete: 'cascade' }),
    revisionId: uuid('revision_id').notNull().references(() => curriculumRevisions.id, { onDelete: 'cascade' }),
    state: jsonb('state').notNull(),
    startedAt: timestamp('started_at', { withTimezone: true }).notNull().defaultNow(),
    completedAt: timestamp('completed_at', { withTimezone: true }),
}, t => [uniqueIndex('curriculum_one_active_run').on(t.enrollmentId, t.sessionId).where(sql`${t.completedAt} is null`),
    check('curriculum_run_state_object', sql`jsonb_typeof(${t.state}) = 'object'`)]).enableRLS();

export const curriculumUnlocks = pgTable('curriculum_unlocks', {
    enrollmentId:uuid('enrollment_id').notNull().references(()=>enrollments.id,{onDelete:'cascade'}),
    sessionId:uuid('session_id').notNull().references(()=>curriculumSessions.id,{onDelete:'cascade'}),
    unlockedAt:timestamp('unlocked_at',{withTimezone:true}).notNull().defaultNow(),
},t=>[primaryKey({columns:[t.enrollmentId,t.sessionId]})]).enableRLS();

export const curriculumLessons=pgTable('curriculum_lessons',{
 lessonId:uuid('lesson_id').primaryKey().references(()=>lessons.id,{onDelete:'cascade'}),
 unitId:uuid('unit_id').notNull().references(()=>curriculumUnits.id,{onDelete:'cascade'}),
 position:integer('position').notNull(),
},t=>[unique('curriculum_lesson_order').on(t.unitId,t.position),check('curriculum_lesson_position',sql`${t.position}>0`)]).enableRLS();

export const curriculumImages=pgTable('curriculum_images',{
 id:uuid('id').primaryKey(),signId:uuid('sign_id').notNull().references(()=>signs.id,{onDelete:'restrict'}),
 path:text('path').notNull().unique(),label:text('label').notNull(),published:boolean('published').notNull().default(false),
},t=>[check('curriculum_image_label',sql`length(btrim(${t.label})) between 1 and 150`),
 check('curriculum_image_path',sql`${t.path} ~ '^images/[0-9a-f-]{36}[.](png|jpg|webp)$'`)]).enableRLS();
