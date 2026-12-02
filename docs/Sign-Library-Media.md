# Sign library media

Implemented target: 3 December 2026. The approved sign-library editor keeps the existing list, search, Markdown fields and video upload, and adds an ordered image collection. No recordings or signs are seeded.

## Database and migration

New migration: `20261202151422_sign_library_images`. It adds one table, `sign_images`, bringing the active application count to 23. Each row has id, sign_id, image_path, optional label, required alt_text, sort_order and created_at. IDs and storage paths belong to one sign; ordering is unique within that sign. Deleting a sign cascades its image rows. Existing signs, videos, lessons, XP and attempts are unchanged.

From `server`, after development checks pass:

```powershell
npm run db:migrate
npm run db:check
npm run db:learning:check
```

The migration creates/configures the private `sign-images` bucket and its Storage policies when Supabase Storage is present. It does not delete any Storage buckets or objects. All file removals go through the Storage API. Existing `sign-videos` video bucket setup stays in place; its checked-in provisioning script now preserves revision references too. Local isolated PostgreSQL engines without Storage skip bucket provisioning.

## Uploading recordings

1. Create and save a sign draft. A sign can represent a letter, word, gesture or preparatory hand position.
2. Attach an MP4 video (up to 20 MB), images, or both.
3. Images accept PNG, JPEG and WebP, up to 5 MB each, 20 per sign. Browser decoding rejects invalid raster files, dimensions above 10,000 per side and images above 40 megapixels. The backend independently validates ownership, extension, MIME metadata and byte size from Storage before attaching a file.
4. Add an optional label, such as Starting position or Palm orientation. Add a required description of what the image shows. Labels have 100 characters and descriptions 500; neither is a fixed stage field.
5. Use Move up/down to choose order. Replacement uploads use a new ID/path. Removal and reordering remain local until Save images. Discard restores the last saved collection. Unsaved image edits block navigation and switching signs. Save all image changes before saving/publishing sign text.
6. Publish reviewed sign text to make the sign and its saved media available in lesson sign pickers. Published text stays read-only as before; media can be maintained and updates linked material immediately.

Manifest saves lock the sign and compare the expected ordered collection to detect concurrent editors. The entire collection commits atomically. Stale editors must reload. If a response is interrupted, reload the sign to reconcile before retrying. Failed-upload cleanup is subject to the same reference protections as normal removal, so a lost response cannot delete a file already attached successfully.

## Viewing and access

The shared SignMedia viewer displays the existing video, then ordered image thumbnails, the selected full-frame image and its caption/description. Images use contain sizing, never crop the hand. Enlarge opens the existing workspace dialog with previous/next controls and keyboard navigation. Broken/expired media offers Retry. Image-only and single-image signs work without a video or extra stage fields.

Administrator sign previews and published lesson materials reuse the viewer. Only administrators may upload and update collections through the authenticated backend. Published image rows and files are readable by learners and guests; draft media is restricted. Guest snapshots copy only images of published signs, with no registered progress. Start a fresh guest session after publishing new content. Signed URLs are short-lived and loaded on demand.

Video replacement keeps old files readable and prevents cleanup while any saved exercise revision references them. Unused files may be removed through Storage after successful replacement/removal. Cleanup failures leave a clear retained-file notice and do not undo a successful save. Image-based exercise answers are a later update; this release covers reusable demonstrations and lesson material.

## Verification

Tests cover image manifests, source ownership, storage metadata, reorder/delete, stale writes, published/draft RLS, guest isolation and saved revision media. Browser checks use isolated test-only raster uploads and the actual React editor/viewer; those fixtures are not course content or ASL instruction.

Validation completed: 94 server tests passed and the full client suite and production
build passed. Headless Edge exercised the actual editor and shared viewer at
1440/768/390px: two raster uploads, labels, reorder, save, unsaved-switch guard,
local removal/discard, invalid-file rejection, gallery selection and enlargement.
There were no horizontal overflows or JavaScript exceptions. Source UI checks
reported no banned patterns. Test images are isolated upload fixtures, not ASL
learning material. The hosted database migration has not been applied by this work.

## Clearly named buckets — 3 December 2026

Active names are `sign-videos` (MP4) and `sign-images` (raster images).
The forward-only `20261202172921_sign_video_bucket` migration provisions the new
private video bucket and administrator upload/read/cleanup policies. Paths stored
in signs and exercise revisions do not change. New uploads attach only from
sign-videos; playback falls back to the old learning-media bucket during transfer.
Previously applied migrations are unchanged.

From server:

```powershell
npm run db:migrate
npm run db:check
npm run storage:update
npm run storage:update -- --apply --cleanup
```

The Storage command needs SUPABASE_SERVICE_ROLE_KEY (or SUPABASE_SECRET_KEY) in
server/.env locally. Never put this privileged key in client variables or chat.
The default command audits without writing. --apply copies all existing videos
at identical paths and compares SHA-256 hashes of downloaded source/destination
bytes; it never overwrites a differing destination. --cleanup removes old video
objects and the empty learning-media/learning-images buckets only after successful
verification. Nonempty learning-images causes cleanup to stop. Files and buckets
are removed exclusively through the Storage API, never SQL metadata changes.
Stop old app versions/uploads and refresh current clients before cleanup. If a
request fails, originals or verified destination copies remain; rerun the command.
The script supports pagination and nested paths and can be rerun after completion.
No sample recordings are inserted. The old storage/learning-media.sql file is a
historical provisioning option; current provisioning is storage/sign-videos.sql
or the new migration. Do not reprovision the retired bucket after cleanup.

Bucket-name validation: 96 server tests passed, including copy/hash verification,
conflict preservation, empty-bucket-only cleanup and reruns. Client checks cover
sign-videos preference and legacy playback fallback. The live Storage update was
not executed: the local server environment has no privileged Storage key. Apply
the new migration and run the documented Storage command locally to finish cutover.

## Blur-up previews — server generation

Updated 3 December 2026. FFmpeg extracts a representative video frame; Sharp
creates a tiny JPEG for that frame or directly from a sign image. Browser Canvas
and headless-browser generation have been removed. The loading UI, saved preview
format, immutable paths and existing previews stay compatible. Originals are
read-only and are not recompressed or replaced.

The existing media_blur_previews migration is still required once. There is no
additional migration for this generator replacement. It adds signs.media_previews,
keyed by object path, and the protected backfill function. The active table count
stays 23. Guest snapshots include saved previews.

Successful uploads enqueue generation after their media attachment commits. A
process-local queue runs at most two jobs, deduplicates paths, limits pending jobs
to 200 and retries temporary failures twice. Existing previews are skipped. Failed
jobs never undo uploads: the shared skeleton fallback remains usable. Generate
missing preview(s) in the administrator editor retries saved media. Refresh shortly
after generation to see the result. Queue state is not durable across API restarts;
the missing-preview backfill recovers jobs interrupted by a restart or queue limit.

From server:

```powershell
npm run db:migrate
npm run storage:previews
npm run storage:previews -- --apply
```

The first command is only needed if the earlier preview migration is pending.
The preview command audits by default. --apply downloads existing media, uses the
same FFmpeg/Sharp generator (two jobs at a time), and writes only preview metadata.
It skips saved previews and reports failed paths. No Chrome/Edge or CHROME_PATH is
needed. Set the existing server-only privileged Storage key for downloads and
backfill; never expose it in client variables. FFMPEG_PATH optionally overrides the
bundled ffmpeg-static executable. Sharp and ffmpeg-static are locked production
dependencies, installed by npm ci, including in the Docker runtime image.

Generation accepts the existing upload size limits, restricts raster decoding to
40 megapixels and 10,000px per side, and uses a 20-second FFmpeg timeout with capped
output and restricted input protocols. Video files are processed in isolated
system temporary folders, removed after processing. JPEG previews retain the
existing 4 KB maximum and original dimensions/orientation. Preview reads retain
published-media permissions. Client-supplied preview bytes are no longer accepted.

Validation includes real Sharp image/orientation processing, a real generated MP4
through FFmpeg, invalid inputs, unchanged original bytes and queue concurrency,
deduplication/retry behavior. The source media is never deleted by this command.

FFmpeg/Sharp verification (3 December 2026): 100 server tests and the full client
suite passed; the client production build passed. Tests decode real image and MP4
fixtures, verify preview dimensions/size and unchanged sources, and exercise queue
limits, deduplication, retries and server-only preview requests. Docker configuration
was updated but a container image was not built here. A browser regression rerun
timed out before interaction; no browser-pass claim is made for that rerun. The
live backfill audit confirmed the earlier media_previews column is still absent,
so backfill is blocked until that already-prepared migration is applied locally.
No new migration was added for the generator replacement.
