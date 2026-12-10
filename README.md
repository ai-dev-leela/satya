# The Lost & Found Detective

AI-powered campus Lost & Found platform that matches lost and found reports using perceptual image hashing, fuzzy text similarity, category, campus location, and time proximity—followed by a 3-question ownership verification challenge, dual-party in-app notifications, and an interactive **AI Detective Timeline**.

---

## Architecture Overview

```text
+-------------------------------------------------------------------------+
|                        React + Vite + Tailwind UI                       |
|  Landing | Report | Browse | Item Detail | Matches | Verify | Dashboard |
+------------------------------------+------------------------------------+
                                     | REST JSON + Multipart Uploads (/api/*)
                                     v
+-------------------------------------------------------------------------+
|                    DetectiveOrchestrator (Multi-Agent)                  |
|                                                                         |
|  1. IntakeAgent       --> Normalize fields, validate, compute 64-bit    |
|                           perceptual image hash (pHash)                 |
|  2. MatchingAgent     --> Score open opposite-type pairs:               |
|                           35% Image + 30% Text + 15% Category +         |
|                           10% Location + 10% Time (auto-redistributed   |
|                           if an image is absent)                        |
|  3. VerificationAgent --> Generate 3 private clue questions from found  |
|                           item & score owner answers (2/3 passes)       |
|  4. NotificationAgent --> Create in-app alerts for owner & finder       |
|  5. ResolutionAgent   --> Confirm match, mark both items resolved, or   |
|                           reject with 1 retry allowed                   |
+------------------------------------+------------------------------------+
                                     |
                                     v
+-------------------------------------------------------------------------+
|               SQLite Database + Local Uploads Storage                   |
|  Tables: users, items, matches, verification_questions,                 |
|          notifications, agent_logs                                      |
+-------------------------------------------------------------------------+
```

---

## Quick Start (Unified Runtime — Port 3000)

This repository runs both the Express/SQLite API + Multi-Agent engine and the React frontend together in a single command (active in AI Studio preview):

```bash
npm install
npm run dev
```

Open `http://localhost:3000`. On first boot, demo campus data is seeded automatically if the database is empty.

---

## Optional Python FastAPI Backend (`lost-and-found/backend`)

A matching Python 3.11+ FastAPI + SQLAlchemy + Pillow/imagehash + rapidfuzz backend is also included in `lost-and-found/backend/`.

### Backend Setup (Terminal 1)
```bash
cd lost-and-found/backend
python -m venv .venv
source .venv/bin/activate   # Windows: .venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

### Frontend Setup Against FastAPI (Terminal 2)
```bash
npm install
# Configure Vite proxy or VITE_API_URL to http://localhost:8000 if running FastAPI separately
npm run dev
```

---

## Environment Variables

See `.env.example` (no paid API keys required):
- `PORT`: Server port (default `3000`)
- `GEMINI_API_KEY` / `APP_URL`: Optional runtime environment variables

---

## API Summary

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/api/health` | Health & SQLite status check |
| `POST` | `/api/seed` | Reset and load demo campus dataset |
| `POST` | `/api/users` | Create or look up user by email |
| `GET` | `/api/users/:id` | Get user profile |
| `POST` | `/api/items` | Submit lost/found report (multipart image + fields) |
| `GET` | `/api/items` | Browse/filter items (`type`, `status`, `category`, `q`) |
| `GET` | `/api/items/:id` | Item details, related matches, and logs |
| `DELETE` | `/api/items/:id` | Delete an item report |
| `POST` | `/api/matches/run/:item_id` | Trigger `MatchingAgent` for one item |
| `GET` | `/api/matches` | List matches (`?status=`) |
| `GET` | `/api/matches/:id` | Match detail + score breakdown + logs |
| `POST` | `/api/matches/:id/confirm` | Promote suggested match to verification |
| `POST` | `/api/matches/:id/reject` | Dismiss suggested match |
| `GET` | `/api/verification/:match_id/questions` | Fetch 3 verification questions |
| `POST` | `/api/verification/:match_id/answer` | Submit & score 3 ownership answers |
| `POST` | `/api/verification/:match_id/retry` | Retry once after failed verification |
| `GET` | `/api/verification/:match_id/result` | Verification score and pass/fail state |
| `GET` | `/api/notifications/:user_id` | Fetch user notifications |
| `POST` | `/api/notifications/:id/read` | Mark notification read |
| `GET` | `/api/dashboard/stats` | Campus KPIs, recent activity, AI Detective Timeline |

---

## End-to-End Demo Walkthrough

1. **Load Demo Data**: Open **Dashboard** (`/dashboard`) and click **Load Demo Data** (or start with the pre-seeded campus records).
2. **Report a Lost Phone**: Go to **Report Item** (`/report`), choose **I Lost Something**, upload a phone photo, enter `"Midnight Blue Smartphone"`, category `Phone`, location `CSE Block`, and submit.
3. **Report a Found Phone**: Submit a matching **I Found Something** report with a similar photo and description.
4. **Inspect Confidence Score**: The `MatchingAgent` automatically scores visual pHash distance, text similarity, category, location, and time proximity. High-confidence matches (`>= 75%`) enter **Verification** automatically.
5. **Answer Ownership Verification**: Open `/verify/:matchId` (or click **Answer Verification Questions** on **Matches**), answer at least 2 of 3 clues accurately, and submit.
6. **See Resolution**: `ResolutionAgent` confirms ownership, marks both items **Resolved**, notifies both parties in-app, reveals pickup contact info, and records the full reasoning chain in the **AI Detective Timeline**.

---

## Known Limitations & Next Steps

- Verification questions are heuristically extracted from the found item's description and metadata; adding optional local VLM captioning would enrich visual-only clue questions.
- Authentication is lightweight email-based lookup for frictionless campus demoing; production deployment should add SSO / campus OAuth.
- Local SQLite and filesystem uploads work cleanly on single-node deployments; multi-region hosting would swap in object storage and PostgreSQL.
