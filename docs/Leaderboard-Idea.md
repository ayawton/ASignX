# ASignX Leaderboard System — Concept & Design Proposal

## Overview

This document outlines a leaderboard system tailored to ASignX’s existing architecture: its XP award ledger (`xp_awards`), streak and achievement metrics (`asignx_private.achievement_metrics`), preset avatars, featured SVG badges, blue-and-white design system, and isolated guest sessions.

The goal is to add motivating, fair social progression without undermining learning focus, breaking guest isolation, or over-engineering before learner volume requires multi-tier leagues.

---

## 1. Core Model: Weekly Sprint + Secondary Tabs

Start with a **Weekly XP Leaderboard** as the default view, paired with two secondary tabs that reward consistency and long-term mastery.

| Tab | Metric | Existing Data Source | Purpose |
| :--- | :--- | :--- | :--- |
| **This Week** *(default)* | XP earned since Monday 00:00 UTC | `xp_awards` (`awarded_at`, `amount`) | Resets every week so new learners can compete immediately rather than chasing unreachable veterans. |
| **Streaks** | Active daily streak | `asignx_private.achievement_metrics` (`streak_days`) | Rewards daily habit even for learners completing short sessions. |
| **All-Time** | Total XP (tie-breaker: perfected lessons) | `xp_awards` + `lesson_progress.perfected_at` | Gives long-term learners a permanent hall of fame. |

### Future Expansion Paths
- **Tiered Leagues:** Once weekly active learners grow (e.g., 30+ active per week), layer promotion/demotion tiers (e.g., *Bronze → Silver → Gold → Luminary*) on top of the same weekly XP rollup.
- **Course & Arcade Boards:** Add optional per-course completion/perfection rankings, or a separate **Sign Strike** high-score board once Sign Strike connects to live recognition (kept separate from lesson XP, consistent with `docs/Sign-Strike-UI.md`).

---

## 2. Fairness, Privacy & Anti-Grind Rules

- **Natural Replay Dampening:** ASignX already awards full XP on first-time question claims (`first_question`) and 25% XP on `replay` runs (`server/src/gamification.ts`). Optionally cap weekly `replay` XP counted toward the leaderboard so learners are encouraged to progress through courses rather than farming early lessons.
- **Tie-Breakers:** Break ties by earliest timestamp to reach the score (or highest number of perfected lessons during the period).
- **Exclude Admin Accounts:** Filter out `profiles.role = 'admin'` by default so authoring and test accounts do not occupy learner rankings.
- **Guest Session Isolation:** Guest sessions run in an isolated guest database (`guestConnection`) and must never appear on or write to the live learner leaderboard. In guest mode, display a clean preview/empty state explaining that signing in unlocks live rankings.
- **Opt-Out Privacy Control:** Add a **"Show me on leaderboards"** toggle in `/profile` backed by an additive `leaderboard_visible` boolean on `profiles`. Opted-out learners remain hidden from public rankings while keeping all personal XP, streaks, and achievements intact.

---

## 3. UI & Social Integration (ASignX Design System)

All leaderboard surfaces should reuse ASignX’s established blue-and-white card geometry, typography (`Outfit` display + `DM Sans` interface), color tokens (`#2962F5` cobalt, `#18294C` ink, `#EDF3FF` pale sky, `#FFE66D` highlight), and shared components:

- **Top-3 Podium Header:** Feature ranks #1–#3 at the top of the board with cobalt/pale-sky cards and a `#FFE66D` accent for #1.
- **Featured Badges Showcase:** Display each learner’s `avatar`, `display_name`, and pinned `featured_achievements` (up to 3 badges rendered with the shared SVG badge renderer), giving earned badges real social visibility.
- **Sticky "Your Standing" Bar:** When the signed-in learner is outside the visible Top 20, pin their current row with a motivating delta (e.g., *"Rank #14 · 15 XP behind #13"*).
- **Dashboard Rail Widget:** Add a compact **"Weekly standing"** card in the right sidebar of `client/src/pages/Dashboard.jsx` showing current rank and a link to `/leaderboard`.
- **Skeleton Loading:** Mirror the podium and ranked list layout using the shared `Skeleton` primitives in `client/src/components/Skeleton.jsx` instead of plain loading text.

---

## 4. Technical Footprint (Additive Architecture)

### Database Changes
1. **Additive column on `profiles`** (`server/src/db/schema/app.ts` + migration + `docs/final/Data-Dictionary.md`):
   - `leaderboard_visible boolean not null default true`
2. **Performance index on `xp_awards`:**
   - Index on `(awarded_at, enrollment_id)` for fast weekly aggregation.
3. **RLS Preservation:**
   - Keep `profiles_read_own` unchanged. Serve leaderboard queries through the Express API using the shared `postgres.js` tagged-SQL client, projecting only safe public fields (`display_name`, `avatar`, `featured_achievements`, rank, score).
4. **Optional Snapshot Table (Phase 2):**
   - Add `leaderboard_snapshots` to archive weekly finishes and unlock achievements such as *"Top 3 Weekly Finish"*.

### API Endpoint
- `GET /me/leaderboard?period=week|all_time&tab=xp|streak`
- Returns:
  ```json
  {
    "period": "week",
    "tab": "xp",
    "resets_at": "2026-12-07T00:00:00.000Z",
    "entries": [
      {
        "rank": 1,
        "display_name": "Alex",
        "avatar": "owl",
        "featured_achievements": ["..."],
        "score": 240,
        "is_current_user": false
      }
    ],
    "current_user": {
      "rank": 14,
      "score": 85,
      "xp_to_next_rank": 15,
      "leaderboard_visible": true
    }
  }
  ```

---

## 5. Open Decisions Before Implementation

1. **Scope for v1:** Ship with Weekly XP + Streaks + All-Time tabs, or start with Weekly XP only?
2. **Replay XP rule:** Count all `replay` XP at its existing 25% rate, or cap weekly replay XP on the leaderboard?
3. **Opt-out behavior:** When a learner turns off `leaderboard_visible`, can they still view the leaderboard (read-only), or is it hidden for them as well?
4. **Weekly reset window:** Standard Monday 00:00 UTC for everyone so all learners share one reset countdown?
