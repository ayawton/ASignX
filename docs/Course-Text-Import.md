# Course text import

Text imports create **draft** content in the current structure:
course → units → lessons → exercises → questions → options (where needed).
Preview validates the full file without saving records. Save creates all rows and immutable exercise revisions in one transaction. Existing course imports append units; they never overwrite current lessons, attempts or unlocks.

## Start with a sample

- `docs/samples/ASignLearn-Guest-Trial.txt`: two units, four lessons, five exercises, ten questions, 30 XP budget. No camera, sign-library or video dependency. This is a comprehension/navigation trial, not a complete ASL course.
- `docs/samples/ASignLearn-Video-Trial.txt`: watch, video choice, matching and video sequencing. Requires published A and B sign entries with working demonstration videos.

Import as an administrator, review the preview, then create the draft. In Manage content publish the course, each unit and lesson, then each exercise after review. Reading-only lessons have no exercise to publish. Start a fresh guest session **after publication**; an already-open guest session keeps its existing snapshot. Guest progress remains isolated and temporary. Nothing is published or added automatically. No database migration is needed for this importer update.

Camera questions can be previewed and saved in a draft even if recognition is offline or its current model does not support the target. The publication review checks the running recognition model and blocks bulk publication until every camera target is supported. Publishing individual exercise revisions and starting camera exercises also verify the target. A `Line N: unsupported_revision` error at the first `Unit:` line previously came from the import-time capability check, not course text syntax.

## Structure

```text
Course: Course title
Description: |
  Course description, with optional Markdown.
Unit: Unit title
Lesson: Lesson title
XP: 10
Signs: A, B
Content: |
  ## Lesson material
  Indent every line of this block with two spaces.
Exercise: First exercise
Required: true
Question: multiple_choice | Choose the correct answer.
* text: Correct answer
- text: Another answer
Question: true_false | A statement about the material.
Answer: true
Exercise: Optional review
Required: false
Question: multiple_choice | A review question.
* Correct
- Other
```

Repeat Unit, Lesson, Exercise and Question headers to define siblings. Each unit needs a lesson. Each lesson needs Content. Each exercise needs at least one question. Omit Exercise for a reading-only lesson. For an existing draft course, start with Unit and omit Course and Description.

XP is the lesson budget (default 10). The importer distributes that budget across all questions in all exercise sessions, including optional ones. Add `Question XP: 2` under an individual question to reserve an explicit amount; the remaining budget is divided among questions without an explicit amount. Explicit amounts cannot exceed the lesson budget. If every question has an explicit amount, unused budget remains unallocated. First completion, replay and practice follow the existing XP rules.

Required defaults to true and belongs before an exercise's questions. False makes an exercise optional for progression. Signs links existing published sign-library labels; it does not upload media. Camera targets are linked automatically. Video references must resolve to published signs with demonstration videos. Labels are matched exactly first, then case-insensitively when unambiguous. Duplicate or missing labels report a source line.

## Answer types

### Multiple choice and true / false

Use `Question: multiple_choice | prompt`, with 2–20 choices. Exactly one starts with `*`; other choices start with `-`. Bare choices are text. Prefix a choice with `video:` to use a published sign video. Add `Video: A` for a question demonstration. Video choices receive neutral labels so their answer is not revealed.

Use `Question: true_false | statement` followed by `Answer: true` or `Answer: false`. These become two multiple-choice options in the database.

### Matching with sign videos

```text
Question: matching | Match the demonstrations to letters.
Pair: video: A | text: A
Pair: video: B | text: B
```

Use 2–20 pairs. The left side must be a sign video; the right side may be text or another sign video. Each pair creates separate stable item IDs even when content repeats. Matching is not a text-only vocabulary exercise.

### Sequencing

```text
Question: sequencing | Arrange the videos to fingerspell AB.
Item: video: B
Item: video: A
Order: 2, 1
```

Use 2–20 items. Order lists each item number exactly once in the correct sequence. Items may instead be `text: A` and `text: B` when a `Video:` demonstration is supplied for the question. Without a question video, every item must be a video.

### Aligned sequencing (signs and letters)

`sequencing` also supports `Mode: signs_to_letters` and `Mode: letters_to_signs`.
Repeated `Reference:` lines define the fixed positions from left to right. `Item:`
lines define the answer bank. `Order:` lists the item number for each position.
Use 2–20 positions, exactly one reference per item, and use every item once.

```text
Question: sequencing | Place a letter below each sign.
Mode: signs_to_letters
Reference: video: B
Reference: image: A #1
Item: text: A
Item: text: B
Order: 2, 1

Question: sequencing | Place a sign below each letter.
Mode: letters_to_signs
Reference: text: A
Reference: text: B
Item: video: B
Item: image: A #1
Order: 2, 1
```

Media resolves from existing published alphabet signs, never arbitrary URLs. Images
use `image: SIGN #N`, where N is the 1-based image order in the sign library. The
index can be omitted only when that sign has exactly one image. Videos and images
can be mixed in the same question. Letter entries must be a single A–Z letter;
the answer must match the associated sign's letter at every position.

Repeated letters use separate items, for example BOOK has four references and
four items, including two `text: O` entries. Either O tile can fill either O
position. The bank is shuffled for learners; no answer is prefilled. J and Z
should use videos when motion needs to be assessed.

Omit Mode (or use `free_order`) to retain the original free-order sequencing.
Apply the latest database migration before publishing aligned questions: it
protects media in fixed references and pinned exercise revisions. No new table
or column is added. See `docs/samples/ASignLearn-Aligned-Sequencing-Trial.txt` for
a small draft course requiring published A and B videos. Import, preview, save
the draft, and publish it before trying it as a guest.

### Camera and fingerspelling

```text
Question: camera | Perform the sign A.
Target: A
Question: fingerspelling | Fingerspell AB.
Target: AB
```

The running recognition service must support all targets. Camera targets must also match published sign entries. Fingerspelling accepts 1–20 letters, excluding J and Z until the motion model supports them. These questions use trusted camera evidence, not typed answers.

## Compatibility and limits

Older lesson-only files still work: one draft unit named Imported lessons is created, with one exercise session per lesson that contains questions. Existing aliases choice, boolean, recognition, watch_choice and video_choice remain supported. Older files retain their original 25-lesson / 10-question limits. New files use explicit Unit and Exercise headers; do not mix old implicit sessions with new nested sessions.

New files allow up to 100 KB, 25 units, 100 lessons, 300 exercises and 1,000 questions total; at most 200 questions per exercise. Titles have at most 150 characters, prompts 6,000, descriptions 5,000. Only Content and Description support indented multiline blocks. Lines beginning with # outside those blocks are comments. Markdown headings inside material must be indented. Arbitrary image URLs, new signs and media uploads are not supported by text import.

Preview is required in the interface before saving. Editing the source invalidates its preview. A save uses one request ID; retrying the same successful import returns a conflict rather than duplicating it. Content remains draft until explicitly published, and publication checks media, parents and XP budgets again.
