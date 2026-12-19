# RecruitIQ

## Where code belongs

| Path | Responsibility |
| --- | --- |
| `server.js` | Load local settings and start the HTTP server and scheduler |
| `frontend/` | React entry point, dashboard and components |
| `public/` | HTML and CSS. The build generates app.js here. |
| `backend/app.js` | Connect Express routes, storage and live updates |
| `backend/routes/` | Handle authentication, interview, AI and CallKaro requests |
| `backend/services/` | Prepare interviews, retrieve résumé passages and evaluate answers |
| `backend/providers/` | CallKaro dialing and transcript conversion |
| `backend/db/` | SQLite and PostgreSQL queries |
| `backend/workers/` | Scheduled processing and BullMQ |
| `shared/` | Browser-safe helpers shared with Node. Keep credentials out. |
| `tests/` | Automated tests run by npm test |
| `scripts/` | Manual checks for Docker, retrieval and Groq |

To follow a new interview, start in `frontend/components/Intake.jsx`, then follow the POST request to `backend/routes/interviews.js`. The route retrieves evidence through `backend/services/resume.js` and calls `backend/services/interviews.js` to assemble and save the interview through `backend/db/storage.js`.

Run commands from the project root. Use `npm run smoke` for the Docker simulation. On Windows, `npm run verify:rag` rebuilds and recreates the app container, tests the model cache and makes one Groq request with fictional data.

JavaScript recruitment workspace with React, Express, résumé retrieval and interview review. Local prototype. Use fictional data while testing.

## Run on Windows

Use Node 22.17+ on the Node 22 line. Run npm install on a fresh checkout. Existing local installations with the original dependencies can still use SQLite and TXT without downloading the extras.

    node server.js

Open http://127.0.0.1:4173. After restarting, sign in again. Existing accounts and interviews remain in hireflow.db. The demo is shared. Create a private workspace from the login page for résumé intake and transcript imports. Run node --test for the local suite.

## Interview walkthrough

1. Choose New interview. Paste a fictional résumé or load a TXT file. PDF and DOCX require pdf-parse and mammoth. Use trusted files under 2 MB. Scans require separate OCR.
2. Extract and correct the suggested name and skills. Enter a position and job requirements. The app considers the first 12,000 characters and retains up to three matching passages, not the original file. Check for personal details first.
3. Review the four editable questions. Local keyword matching creates an evidence-based first question when possible. The remaining default prompts are templates.
4. Schedule a simulation or run it immediately. Simulation answers and reviews are fixtures. Scheduling never initiates a telephone call.
5. For an existing call, instead use Import CallKaro result on a Ready interview. Copy its ID into this sample to try the format with fictional data.

    {"event":"call_ended","data":{"callSid":"example-1","call_metadata":{"interview_id":"REPLACE_ME"},"transcription":"I used a unique constraint to prevent duplicate bookings."}}

6. Review the transcript, save notes and print to PDF. Repeated delivery for the same call and interview is ignored.

## Optional services

Set environment variables before starting Node. Never commit secrets. The default local server uses SQLite, a database scheduler and no external inference.

- GROQ_API_KEY and GROQ_MODEL expose explicit actions to send role, skills and selected excerpts for question generation, or role and transcript for analysis. Quotes are matched against answer text. Review model output manually. Verify provider limits before enabling.
- DATABASE_URL selects PostgreSQL with the vector extension. This is a separate database. Existing SQLite data is not automatically copied.
- SEMANTIC_SEARCH=1 with PostgreSQL uses Transformers.js and pgvector to rank temporary passage embeddings. The first use downloads Xenova/all-MiniLM-L6-v2. No persistent vector index is created.
- REDIS_URL enables a BullMQ worker. The database stores schedules. Due jobs use a bounded retry policy and conditional state updates. The worker runs inside the server process.

## Docker

    docker compose up --build

Open http://127.0.0.1:4174 for the independent Docker workspace. This local configuration uses named volumes, local development credentials and no external provider secrets. Run node scripts/smoke.js to create a demo interview and verify scheduled completion. Stop with docker compose down. GitHub Actions runs the local suite and the container smoke check.

## CallKaro safety

Live API access on a Test Prepaid plan is unverified. Leave calling disabled unless the provider confirms eligible calls can only consume free credits. RecruitIQ cannot enforce the provider's billing policy. No automatic dialing, retries or purchases.

For an authorized single test, the server requires CALLKARO_ORG (private organization ID from the authenticated /api/data response), CALLKARO_TEST_NUMBER (one verified E.164 destination), CALLKARO_AGENT_ID, CALLKARO_API_KEY, CALLKARO_TEST_ENABLED=1 and CALLKARO_CREDIT_ONLY_CONFIRMED=1. The admin must confirm the destination in the UI. The agent must use metadata.name, metadata.role and metadata.question1 through metadata.question4. Submitted calls stay locked even on ambiguous provider errors. Reconcile with provider history before any further attempts.

Manual import requires no network access. POST /api/hooks/callkaro accepts call_ended JSON only when CALLKARO_ORG and CALLKARO_WEBHOOK_TOKEN (at least 32 characters) are set and the Authorization header contains Bearer followed by that token. Provider header compatibility is unverified. Keep this prototype private. Use an authenticated forwarding service if necessary. This build does not download recordings or handle transcript-free events.
