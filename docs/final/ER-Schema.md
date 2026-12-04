# ASignX Current ER Schema

The updated application schema has **19 tables, 105 fields and 31 foreign keys**. The diagram includes the external Supabase Auth identity separately. The course graphic uses the canonical JSONB cover recipe. The forward cleanup migration removes the eight compatibility columns; production application is pending.

[Mermaid source](ER-Schema.mmd) · [PlantUML source](Normalized-ERD.uml.txt) · [Data dictionary](Data-Dictionary.md)

## Changes for the manuscript

- ASignLearn Practice uses multiple-choice and true-or-false questions from completed, published lessons. It is available at any heart balance. Three correct answers complete the round. If the learner has fewer than three hearts, completion restores one heart. Wrong answers carry no heart penalty, and Practice awards no XP.
- Passive regeneration restores one heart per 30 minutes, up to three. Completed Practice rounds count toward the learning streak and the successful-practices achievement metric.
- The three former `heart_practice_*` tables are now `practice_rounds`, `practice_round_questions`, and `practice_submissions`. The migration preserves their rows. The new `heart_restored` field records whether the round granted a heart.
- The simplified schema removes `practice_attempts`, `recognition_sessions`, `recognition_results`, and `model_versions`. ASignLearn retains graded camera results in `exercise_attempts`, including the detected sign and confidence. ASignLive keeps its live text in browser memory.

Use the editable ERD below and the linked dictionary for this revision. The previously exported ERD images and Word/PDF dictionaries represent the earlier schema.

## Editable diagram

```mermaid
erDiagram
    auth_users {
        uuid id PK "required"
    }
    profiles {
        uuid id PK,FK "required"
        varchar(100) display_name "required"
        varchar(10) role "required"
        varchar(64) timezone "required"
        timestamptz created_at "required"
        timestamptz updated_at "required"
    }
    signs {
        uuid id PK "required"
        varchar(100) gloss UK "required"
        text meaning "required"
        varchar(60) category "optional"
        text instructions "optional"
        text demo_path "optional"
        boolean is_published "required"
        timestamptz created_at "required"
    }
    courses {
        uuid id PK "required"
        varchar(150) title "required"
        text description "optional"
        jsonb cover_config "required; canonical graphic"
        boolean is_published "required"
        timestamptz created_at "required"
    }
    lessons {
        uuid id PK "required"
        uuid course_id FK "required"
        varchar(150) title "required"
        text content "optional"
        integer sort_order "required"
        integer xp_reward "required"
        boolean is_published "required"
    }
    lesson_signs {
        uuid lesson_id PK,FK "required"
        uuid sign_id PK,FK "required"
        integer sort_order "required"
    }
    exercises {
        uuid id PK "required"
        uuid lesson_id FK "required"
        varchar(16) answer_type "required"
        text prompt "required"
        uuid sign_id FK "optional"
        integer sort_order "required"
    }
    exercise_options {
        uuid id PK "required"
        uuid exercise_id FK "required"
        text option_text "required"
        boolean is_correct "required"
        integer sort_order "required"
    }
    enrollments {
        uuid id PK "required"
        uuid user_id FK "required"
        uuid course_id FK "required"
        timestamptz enrolled_at "required"
    }
    lesson_progress {
        uuid enrollment_id PK,FK "required"
        uuid lesson_id PK,FK "required"
        timestamptz perfected_at "optional"
        timestamptz started_at "required"
        timestamptz completed_at "optional"
    }
    exercise_attempts {
        uuid id PK "required"
        uuid enrollment_id FK "required"
        uuid exercise_id FK "required"
        text response_text "optional"
        varchar(50) model_version "optional legacy metadata"
        numeric(6__5) recognition_confidence "optional"
        uuid selected_option_id FK "optional"
        boolean is_correct "required"
        timestamptz attempted_at "required"
    }
    learner_hearts {
        uuid user_id PK,FK "required"
        integer hearts "required"
        timestamptz regenerated_at "required"
    }
    lesson_runs {
        uuid id PK "required"
        uuid enrollment_id FK "required"
        uuid lesson_id FK "required"
        boolean replay "required"
        timestamptz started_at "required"
        timestamptz completed_at "optional"
        boolean perfect "required"
    }
    lesson_run_questions {
        uuid run_id PK,FK "required"
        uuid exercise_id PK,FK "required"
        integer xp_value "required"
        integer sort_order "required"
        uuid attempt_id FK "optional"
    }
    xp_awards {
        uuid id PK "required"
        uuid enrollment_id FK "required"
        uuid lesson_id FK "required"
        uuid run_id FK "optional"
        uuid exercise_id FK "optional"
        varchar(20) source "required"
        integer amount "required"
        timestamptz awarded_at "required"
    }
    practice_rounds {
        timestamptz invalidated_at "optional; deleted source content"
        uuid id PK "required"
        uuid user_id FK "required"
        timestamptz completed_at "optional"
        timestamptz created_at "required"
        boolean heart_restored "required"
    }
    practice_round_questions {
        uuid round_id PK,FK "required"
        integer question_index PK "required"
        uuid exercise_id FK "required"
    }
    practice_submissions {
        uuid id PK "required"
        uuid round_id FK "required"
        integer question_index FK "required"
        uuid selected_option_id FK "required"
        boolean is_correct "required"
        timestamptz submitted_at "required"
    }
    achievements {
        uuid id PK "required"
        varchar(50) code UK "required"
        varchar(100) name "required"
        text description "required"
        varchar(25) metric "required"
        integer threshold "required"
        varchar(10) status
        varchar(10) icon
        boolean is_secret
        varchar(250) hint
        varchar(10) tier
        varchar(80) milestone_group
        jsonb badge_design
    }
    profile_achievements {
        uuid user_id PK,FK "required"
        uuid achievement_id PK,FK "required"
        timestamptz unlocked_at "required"
    }
    auth_users ||--o| profiles : "id"
    courses ||--o{ lessons : "course_id"
    lessons ||--o{ lesson_signs : "lesson_id"
    signs ||--o{ lesson_signs : "sign_id"
    lessons ||--o{ exercises : "lesson_id"
    signs |o--o{ exercises : "sign_id"
    exercises ||--o{ exercise_options : "exercise_id"
    profiles ||--o{ enrollments : "user_id"
    courses ||--o{ enrollments : "course_id"
    enrollments ||--o{ lesson_progress : "enrollment_id"
    lessons ||--o{ lesson_progress : "lesson_id"
    enrollments ||--o{ exercise_attempts : "enrollment_id"
    exercises ||--o{ exercise_attempts : "exercise_id"
    exercise_options |o--o{ exercise_attempts : "exercise_id_selected_option_id"
    profiles ||--o| learner_hearts : "user_id"
    enrollments ||--o{ lesson_runs : "enrollment_id"
    lessons ||--o{ lesson_runs : "lesson_id"
    lesson_runs ||--o{ lesson_run_questions : "run_id"
    exercises ||--o{ lesson_run_questions : "exercise_id"
    exercise_attempts |o--o{ lesson_run_questions : "attempt_id"
    enrollments ||--o{ xp_awards : "enrollment_id"
    lessons ||--o{ xp_awards : "lesson_id"
    lesson_runs |o--o{ xp_awards : "run_id"
    exercises |o--o{ xp_awards : "exercise_id"
    profiles ||--o{ practice_rounds : "user_id"
    practice_rounds ||--o{ practice_round_questions : "round_id"
    exercises ||--o{ practice_round_questions : "exercise_id"
    exercise_options ||--o{ practice_submissions : "selected_option_id"
    practice_round_questions ||--o{ practice_submissions : "round_id_question_index"
    profiles ||--o{ profile_achievements : "user_id"
    achievements ||--o{ profile_achievements : "achievement_id"
```


## Weekly leaderboard integration — 1 December 2026

Profiles adds leaderboard_visible boolean NOT NULL DEFAULT true. Rankings use the
existing xp_awards-to-enrollments relationship and awarded_at weekly boundaries.
The redundant leaderboard_xp_awards table is removed by the forward single-ledger
migration. Archiving preserves XP; deleting test content removes its XP through
existing cascades. ER-Schema.mmd reflects the source; older rendered images remain
historical pending regeneration.
