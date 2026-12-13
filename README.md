# Secure Messaging Platform (Signal Clone)

A full-stack messaging application for the Scaler AI Labs SDE Fullstack assignment. It supports registration and login by username or phone number, contacts, direct and group conversations, persisted messages, and real-time messaging over WebSockets. Phone verification uses a fixed development OTP. This project does not implement the Signal Protocol or real end-to-end encryption.

## Features

- Register with a username or phone number, set a display name and preset-color avatar, then verify with the mocked OTP.
- Log in by username or phone number; the browser persists the JWT session until sign-out or token expiry.
- View conversations by recent activity, search conversations, filter unread conversations, and see previews and unread counts.
- Discover users by display name, username, or phone number; add a contact when starting a direct conversation.
- Send persisted direct and group text messages in real time, with timestamps, sending/sent/delivered/read states, and typing indicators.
- Create groups, view members, and let group admins add or remove members. The last active administrator cannot leave or be removed.
- Use the Signal-style desktop layout, profile and appearance settings, in-app toasts, and Calls/Stories/linked-device placeholders.
- Appearance settings support System, Light, and Dark themes and retain the selected preference across reloads; the app also retains the Ctrl/Cmd+N new-chat and Escape shortcuts.

## Technology stack

| Layer | Technology |
| --- | --- |
| Frontend | Next.js 14, React, TypeScript, Tailwind CSS, Zustand |
| Backend | Python, FastAPI, Pydantic, SQLAlchemy |
| Database | SQLite |
| Real time | Native WebSockets served by FastAPI |
| Authentication | JWT bearer tokens and bcrypt password hashing |

## Architecture

The Next.js App Router pages provide login, registration, OTP verification, and the chat application. React components render the navigation, conversation list, chat pane, settings, dialogs, and toasts. Zustand stores the current user, conversations, contacts, messages, typing state, and connection state. `frontend/lib/api.ts` calls the REST API; `frontend/hooks/useChatSocket.ts` manages the authenticated WebSocket, message queue, reconnects, and real-time events.

FastAPI routers expose authentication, user discovery, contacts, conversations, groups, and receipt endpoints. Service modules hold database and authorization rules. SQLAlchemy uses SQLite. A message is committed before the WebSocket server acknowledges it and broadcasts it to active conversation members. On reconnect the frontend reloads conversation/message data through REST; the WebSocket connection manager is in-process.

```text
Next.js / React / Zustand
  ├── REST requests ──> FastAPI routers ──> services ──> SQLAlchemy ──> SQLite
  └── WebSocket /ws ─> FastAPI connection manager ────────┘
```

## Database schema

- `users`: unique username, optional unique phone, password hash, display name, avatar URL/color, verification and presence fields.
- `contacts`: owner and contact user foreign keys, unique per owner/contact pair.
- `conversations`: direct/group type, optional name/avatar, creator, unique direct-conversation key, creation and activity times.
- `conversation_members`: conversation/user foreign keys, unique membership, member/admin role, active flag and read cursor.
- `messages`: conversation and sender foreign keys, text, timestamps, deleted flag, and sender-scoped client message ID for idempotent retry.
- `message_receipts`: message/user foreign keys, unique per message/user, with delivered/read status and update time.

SQLite foreign-key enforcement is enabled. Tables are initialized with SQLAlchemy `create_all`; the project does not include a migration system.

## API overview

Authenticated REST routes use `Authorization: Bearer <JWT>` except registration, OTP verification, login, and health check.

| Method | Path | Purpose |
| --- | --- | --- |
| POST | `/auth/register` | Register by username, phone, or both |
| POST | `/auth/verify-otp` | Verify the fixed development OTP and issue a JWT |
| POST | `/auth/login` | Authenticate by username or phone and password |
| POST | `/auth/logout` | Acknowledge client sign-out; the client removes its JWT |
| GET, PATCH | `/auth/me` | Read or update the current profile |
| GET | `/users/search?q=...` | Search verified users by name, username, or phone |
| GET, POST, DELETE | `/contacts`, `/contacts/{contact_id}` | List, add, or remove the current user's contacts |
| GET | `/conversations` | List current user's conversations |
| POST | `/conversations/direct` | Create or reuse a direct conversation |
| GET | `/conversations/{id}` | Read conversation details (members only) |
| GET | `/conversations/{id}/messages` | Load persisted message history (members only) |
| POST | `/conversations/{id}/read` | Update the current member's read cursor |
| POST | `/groups` | Create a group |
| GET, PATCH | `/groups/{id}` | Read or update group details (member/admin as applicable) |
| POST, DELETE | `/groups/{id}/members`, `/groups/{id}/members/{user_id}` | Add or remove group members with admin checks |
| POST | `/messages/{message_id}/receipt` | Update a delivered/read receipt |
| GET | `/health` | Health check |

WebSocket connects at `/ws?token=<JWT>`. Client events include `message.send`, `message.delivered`, `message.read`, `typing.start`, `typing.stop`, and `conversation.read`. Server events include `message.new`, `message.ack`, `receipt.updated`, `presence.update`, `group.updated`, and `error`.

## Local setup

Requirements: Python 3.11 or newer and Node.js/npm compatible with the checked-in `frontend/package-lock.json`.

### Backend (PowerShell)

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
Copy-Item .env.example .env
python seed.py
uvicorn app.main:app --reload --port 8000
```

The backend reads `backend/.env` when launched from the `backend` directory. Set a unique `SECRET_KEY` before exposing the service beyond local development. The default database URL stores SQLite data at `backend/data/signal.db` relative to the backend working directory.

### Frontend (PowerShell, in a second terminal)

```powershell
cd frontend
npm ci
npm run dev
```

Open `http://localhost:3000`. `frontend/lib/api.ts` defaults to `http://localhost:8000` and `ws://localhost:8000/ws`, so a local `.env.local` file is not required. To override them, create `frontend/.env.local` with:

```dotenv
NEXT_PUBLIC_API_URL=http://localhost:8000
NEXT_PUBLIC_WS_URL=ws://localhost:8000/ws
```

The repository-root `.env.example` shows both backend and frontend variables together; the backend-specific copy is `backend/.env.example`.

### Seeded demo accounts

The seed creates Alice, Bob, Carol, Dave, and Eve with password `password123` and pre-verified accounts. Use two separate browser sessions (for example Alice and Bob) to exercise real-time delivery and receipts.

### Tests and production build

```powershell
cd backend
python -m pytest -q
```

```powershell
cd frontend
npm run build
```

The backend test fixture drops and recreates `backend/data/test.db`; do not point that test database URL at user data.

## Deployment

The application is deployed as two Render Free web services from the root `render.yaml` Blueprint:

- Frontend: https://signal-messaging-platform-amanarora1506.onrender.com
- FastAPI backend: https://signal-messaging-platform-api.onrender.com
- Backend health check: https://signal-messaging-platform-api.onrender.com/health

The Blueprint builds the Next.js frontend with `NEXT_PUBLIC_API_URL` and `NEXT_PUBLIC_WS_URL` pointing to the backend, and configures backend CORS for the frontend origin. Render generates `SECRET_KEY`; `FIXED_OTP` is `123456`. The backend Docker image runs `seed.py` on startup, creating the demo accounts and sample conversations when the database is empty. Demo login: `alice` / `password123` (the other seeded accounts use the same password).

Both services use Render's Free plan. Free services can spin down after 15 minutes without inbound traffic and may take about a minute to wake on the next request. The backend uses SQLite on Render's ephemeral filesystem; user-created database changes can be lost when the service restarts, spins down, or redeploys. Seeded demo data is recreated at startup. This deployment is suitable for demonstration, but it does not provide durable message storage. The WebSocket connection manager is in memory, so the backend must run as one instance.

## Assumptions and limitations

- OTP is fixed to `123456` by default for mocked verification; it is not sent by SMS.
- Encryption is not implemented. Messages are not end-to-end encrypted and this application is not the Signal Protocol.
- JWTs are stored in browser `localStorage`. Sign-out removes the local token; the stateless backend logout endpoint does not revoke a copied token before its expiry.
- Direct conversations are unique per user pair. Group sender status is considered delivered/read only when all other active members have that status.
- Calls, Stories publishing, and linked devices are placeholders; no calling or story infrastructure is included.
- Attachments, reactions, disappearing messages, and reply/quoted messages are not implemented.
- A profile avatar is currently represented by initials and a selectable preset color; the profile UI does not provide image upload.
- Frontend behavior is verified manually; no frontend unit/component test runner is configured.

## Submission links

- Public GitHub repository: https://github.com/amanarora1506/signal-messaging-platform
- Hosted demo: https://signal-messaging-platform-amanarora1506.onrender.com
