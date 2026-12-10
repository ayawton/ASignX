# ASignLive browser recognition

## Private curriculum recognition alignment — 9 December 2026

The private Python service loads `sequence_body_v3` alongside the static and
legacy sequence models. Body/face preprocessing uses the browser's 180-value
feature contract, visibility and resampling rules, with motion evidence, NO
articulation and J-stroke checks. Loaded model labels are normalized to uppercase
and single spaces and supply the private capabilities response.

The private manifest includes the body model and pose/face detector assets. Local
startup provisions exact matching copies from existing browser assets if needed.
Docker includes and verifies the private assets, which remain excluded from Git.
Restart an already running recognition service after upgrading, then recheck
course publication. Existing processes keep their previous models in memory.
No curriculum edits or publication bypass is required. Automated tests compare
browser/Python features, execute the actual ONNX model and verify word labels;
live signing quality still requires webcam validation.

## Recognition recovery — 9 December 2026

The browser stream tolerates up to three consecutive bad inference/video frames,
preserves the hold/release latch and retries with a short backoff. A successful
frame clears the failure budget. Persistent failure still stops and offers manual
retry. Automatic recovery is shown as status, not a terminal unavailable alert.

ASignLearn's server-verified camera/fingerspelling stream retries timeouts,
network errors, HTTP 408/429 and 5xx responses up to three times while retaining
only the latest waiting frame. Stop cancels capture and reconnect timers; aborted
or stale responses cannot update the next question. A local 404/410 camera-session
expiry creates a new authenticated session for the current exercise and clears
the old candidate display. Authentication/validation failures remain terminal.

If the private upstream recognizer expires, the API restores that upstream session
without discarding the verified spelling already observed in the API session.
The last held letter cannot be appended twice after recovery. Capture evidence,
confidence requirements and server-authoritative grading are unchanged. No
database migration is needed for this recovery update.

Both ASignLive routes load the existing static and J/Z ONNX models and the
MediaPipe hand detector when the camera starts. Camera frames stay in the
browser. The browser downloads the model assets from the frontend and the
versioned inference runtimes from jsDelivr on first use. The frontend build
publishes the model weights, so users can download a copy. When updating an
ONNX model, update its matching graph and inference metadata in
`client/public/recognition`.

The backend still handles word and sentence suggestions. ASignLearn uses the
server recognition service to verify and record graded camera answers. The
server setup and transport notes below apply to that path.
## Local startup

Run these in separate terminals:

```powershell
cd server
npm run recognition
```

```powershell
cd server
npm run dev
```

```powershell
cd client
npm run dev
```

The Python service binds only to `127.0.0.1:8001`. Express exposes the bounded
recognition gateway under `/api/recognition`. The Vite development proxy forwards
`/api` requests to Express. Production should serve only `client/dist` and proxy
`/api` to Express; do not publish the server directory.

Both backend processes read `server/.env`. Configure:

- `RECOGNITION_URL`: internal Python service address.
- `RECOGNITION_INTERNAL_TOKEN`: one long random shared secret, never a VITE variable.
- `RECOGNITION_PYTHON`: optional path to the installed Python interpreter.
- `RECOGNITION_ALLOWED_ORIGINS`: optional comma-separated exact frontend origins
  when a proxy changes Host. No wildcard origins are accepted.

A local shared token and interpreter path were configured without printing or
committing credentials. Python dependencies are isolated in
`server/.recognition-deps`, ignored by Git. For another machine, install the
packages in `server/recognition/requirements.txt` using a Python environment, or
install into that target directory. Python 3.14 is used locally.

## Private assets

The trained graphs and metadata live in `server/private/models/asignx` and the
hand detector in `server/private/models/mediapipe/hand_landmarker.task`. These are the backend copies.
The export script now writes directly into that private directory. The original
ML repository and trained PyTorch checkpoints are unchanged.

Vite denies access to private backend directories. The frontend publishes the explicit browser copies described above.

## Transport and session behavior

- At most one JPEG frame is in flight. Frames have a maximum side of 640 pixels,
  JPEG quality 0.7, and a target maximum of 15 FPS. A slow connection/server reduces
  the frame rate rather than building a queue.
- Frames go to the application backend only after Start camera. The page explains
  this before starting. Frames are processed in memory, not written to disk,
  logged, sent to an external prediction service, or stored in the database.
- The private Python API requires the backend-only shared token. Browser sessions
  use separate random 256-bit capability IDs, retained in memory only.
- Each session has its own MediaPipe tracker, hand histories, dynamic sequence
  window and stabilizers. ONNX model sessions are shared for inference only.
- Idle sessions expire after 60 seconds and are reaped every 15 seconds. There
  are at most 16 sessions per Python process and two simultaneous frame jobs.
  The gateway limits session creation to six starts per minute per IP.
- Frames are limited to 256 KiB, image/jpeg, increasing timestamps, and dimensions
  of at most 1280 pixels per side. JPEG dimensions are validated before decoding.
- Clear resets the server session before the next frame and ignores stale results.
  Stop aborts the upload, deletes the recognition session, and releases the camera.
  Failure to deliver a stop request is handled by idle expiration.
- Backend errors are sanitized by the gateway. Busy responses retry briefly;
  disconnected or expired sessions offer Retry recognition. No recognition history
  is persisted; the browser keeps only 200 recent letters.

## Model behavior and limits

The static model supports A-I and K-Y; the sequence model supports J/Z. Static
inputs use wrist/max-radius normalization and handedness canonicalization.
Sequences use stable Left/Right slots, 15-FPS sampling, a 30-step window,
short-gap interpolation and sequence_anchor_trajectory_v2 normalization. Both
models use an 80% confidence threshold. Static labels stabilize over five updates;
J/Z over three sampled predictions. Hand release permits repeated letters.

These are alphabet models, not sentence translation. The two-class moving-sign
model can confuse unfamiliar movements with J/Z. A reliable network and enough
backend CPU/GPU capacity are required; weaker user devices avoid model inference
but still capture/compress video. Existing recognition accuracy has not been
established by these transport checks.

## Verification

- `client/npm test`: existing auth/routes plus frame resizing, cleanup/reset,
  backpressure, stale-result suppression, busy/error handling, and public-asset
  privacy checks.
- `server/npm test`: existing application/database/auth checks.
- `server/npm run test:recognition`: real ONNX output equivalence with Python
  fixtures, sequence preprocessing, repeat handling, isolated sessions,
  authorization, input limits, expiry, and actual MediaPipe blank-frame detection.
- A browser-generated blank video passed through client JPEG capture, Vite,
  Express, and Python. Two frames processed with no false hand/letter emission;
  session reset and deletion succeeded. This used synthetic video, not the user's
  physical camera. Real signing and network/device load tests remain unverified.

## Static hold and whole sign arbitration

Updated 8 December 2026. The browser's streaming whole-sign inference now requires
the same accepted-motion evidence as completed-take inference. Opening the
low-threshold tracking window alone is insufficient: small static-hold jitter
must not invoke the whole-sign classifier or display a confident NO prediction.
Legacy moving-letter inference and the model's confidence thresholds are unchanged.
The regression fixture reproduces a false NO before the fix and verifies its
rejection plus static-letter recovery afterward. Existing whole-sign, moving
window, completed-take and post-sign cooldown tests also pass. This validates
arbitration with controlled predictions; actual webcam signing remains a separate
real-device check, and it does not establish that all model false positives are gone.

## J and I movement distinction

Updated 8 December 2026. A J prediction from the extended whole-sign model or
the fallback J/Z model now requires a curved little-finger trajectory, with
accepted motion, rather than movement alone. The trajectory check uses continuous
tracking segments and a three-sample median to reduce jitter. Straight movement
into a held I is rejected as J, including the completed-take path. The fallback
also uses accepted-motion evidence before inference. Static classification and
model files are unchanged. Synthetic regressions cover both model paths, I
recovery after a straight entry and acceptance of a deliberate down-and-hook J.
Real-camera J speed, size, handedness and viewing-angle checks remain necessary;
this geometric guard is not a replacement for classifier evaluation.

## N entry versus NO articulation

Updated 8 December 2026. NO predictions now require a sustained decrease in both thumb-to-index and thumb-to-middle fingertip distances, normalized by palm width within a continuous tracking segment. Rigid hand entry alone cannot satisfy this check. The guard applies before display and emission in streaming and completed-take inference. Controlled regressions cover translated N, static recovery, and articulated NO on either hand. Real-camera thresholds, viewing angles, and actual model accuracy remain unverified. Z versus P still needs a real-camera reproduction; static-model P must not be relabeled to Z without gesture evidence.
