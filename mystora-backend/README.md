# Mystora Dare Verification Backend

This is a separate Node.js service for the existing Dare Roulette flow. It
verifies Firebase ID tokens, accepts short-lived photo/video uploads, and stores
only verification metadata in the signed-in user's Firestore subcollections.
Evidence is never saved to Firebase Storage and uploaded temporary files are
deleted after each verification request.

## Local setup

1. Use Node.js 22.11 or newer.
2. Copy `.env.example` to `.env`.
3. Configure Google Application Default Credentials for the Firebase project
   using a service identity outside the source tree. Do not put credentials in
   the mobile app or commit them.
4. Install dependencies with `npm install`.
5. Run `npm run build`, `npm test`, and then `npm run dev`.

The server listens on port 4000 by default. AI verification stays unavailable
unless `AI_ENABLED=true` and an HTTPS OpenAI-compatible vision endpoint, model,
and API key are configured in the backend environment. No provider is enabled
by default. Use a provider/model that officially supports image inputs and
structured responses; verify its retention and privacy terms before deployment.

Video verification additionally requires `ffmpeg` and `ffprobe` on the backend
host. The service validates video length and samples at most three still frames.
The model is told it has not reviewed the whole video or its audio.

## Endpoints

- `GET /health` reports whether a provider is configured; it does not expose
  credentials.
- `POST /api/dare/verify` requires a Firebase ID token and multipart fields
  `dareId`, `description`, `submissionType`, `claimedCompletion`, `responseText`,
  `submissionId`, and one `evidence` file.
- `POST /api/dare/review` requires a Firebase ID token and JSON `{ "dareId" }`.
  It records a pending request only after the configured retry limit. No
  administrator review interface exists, so pending requests do not approve a
  dare or award XP.

IDs and descriptions are allowlisted in `src/dareCatalog.ts`. The backend
derives the UID exclusively from the verified token. Verification attempts and
manual-review metadata are stored under `users/{uid}/dareVerifications` and
`users/{uid}/dareReviews`; no endpoint exposes another user's data.
