# RecruitIQ
Local JavaScript prototype. Use Node 22.17 or newer. On this machine run start.cmd, then open http://127.0.0.1:4173 and choose Explore demo workspace. For a fresh install run npm install first. Run node --test for checks.

Create an interview, review the four questions, then run a simulation. Scheduled simulations resume on startup. The app uses React, Express, SQLite (hireflow.db) and server-sent events. Sign in again after restarting. The demo workspace is shared. Use fictional data only. Register a separate workspace to add a reviewer. Print completed reports with the browser PDF destination.

Simulation responses and reports are fixtures. No actual call, microphone, audio recording or payment is involved. The CallKaro preview shows the proposed body with placeholders. The offline parser is for fixture testing only. Live use needs verified eligibility, an authorized test number, agent prompt mapping, webhook authentication and deduplication, and credit checks.

Optional Groq question generation appears for registered admins when GROQ_API_KEY and GROQ_MODEL are both provided in the server environment. The button sends the role and skills to Groq and replaces saved questions. Leave both unset for offline operation.

No public deployment. Production work includes session hardening, rate limits, PostgreSQL, durable workers, resume retrieval and real provider testing.
