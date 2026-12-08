// Kept independent of the connection so readiness checks and tooling share one list.
export const legacyApplicationTables = [
    'profiles', 'signs', 'courses', 'lessons', 'lesson_signs', 'exercises',
    'exercise_options', 'enrollments', 'lesson_progress', 'exercise_attempts',
    'learner_hearts', 'lesson_runs', 'lesson_run_questions', 'xp_awards', 'practice_rounds', 'practice_round_questions', 'practice_submissions',
    'achievements', 'profile_achievements',
] as const;

// Added to readiness at API cutover; dormant shadow tables must not make the
// currently deployed learner routes unavailable before their migration is applied.
export const curriculumTables = [
    'curriculum_images',
    'curriculum_lessons',
    'curriculum_unlocks',
    'units', 'curriculum_sessions', 'curriculum_revisions', 'curriculum_runs',
] as const;

export const achievementColumns = ['is_secret', 'hint', 'tier', 'milestone_group', 'badge_design'] as const;

// Active relational learning schema; managed Auth/Storage and the private archive are separate.
export const applicationTables = [
  "profiles",
  "signs",
  "sign_images",
  "courses",
  "units",
  "lessons",
  "lesson_signs",
  "exercises",
  "exercise_questions",
  "question_options",
  "exercise_revisions",
  "exercise_unlocks",
  "enrollments",
  "lesson_progress",
  "exercise_attempts",
  "question_responses",
  "achievements",
  "profile_achievements",
  "learner_hearts",
  "learner_streak_activity",
  "xp_awards",
  "practice_rounds",
  "practice_round_questions",
  "practice_submissions"
] as const;
