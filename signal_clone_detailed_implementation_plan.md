# Signal Clone --- Detailed Hiring Assignment Implementation Plan

**Target:** Scaler AI Labs --- SDE Fullstack Take-Home Assignment\
**Project:** Secure Messaging Platform (Signal Clone)\
**Purpose:** Build a functional, polished, Signal-inspired messaging
application while meeting the assignment's stated stack, core features,
architecture, and deliverables.

> This plan is based on the assignment brief supplied by the user. The
> brief explicitly permits mocked phone verification and simulated
> encryption. Do not represent the project as implementing Signal's real
> end-to-end cryptography.

------------------------------------------------------------------------

## 1. Assignment Requirements --- Source of Truth

The assignment asks for a functional clone of the Signal messaging
experience, emphasizing core workflows and visual similarity rather than
real cryptographic protocols.

### Required stack

-   **Frontend:** Next.js with TypeScript
-   **Backend:** Python using FastAPI or Django
-   **Database:** SQLite
-   **Realtime:** WebSockets or another realtime mechanism; this plan
    uses WebSockets

### Must-have features

1.  **Authentication and onboarding**
    -   Register with phone number or username.
    -   Verification may be mocked with fixed OTP.
    -   Set display name and profile avatar.
    -   Login/logout and session persistence.
2.  **Contacts and conversation list**
    -   Main Signal-like left-hand conversation/chat list.
    -   Conversations sorted by most recent activity.
    -   Search conversations and contacts.
    -   Add a contact.
    -   Unread indicators and last-message preview.
    -   Online/last-seen indicators may be mocked.
3.  **One-to-one messaging**
    -   Send and receive text messages in real time.
    -   Message timestamps.
    -   Delivery/read receipts (single/double-check experience).
    -   Typing indicators.
    -   Sending/sent/delivered/read states.
    -   Persist all messages in the database.
4.  **Group messaging**
    -   Create group with name and members.
    -   Send/receive group messages.
    -   View group members.
    -   Add/remove members with admin controls.
    -   Persist group data and messages.
5.  **Signal experience**
    -   Navigation and layout: conversation list + chat pane.
    -   Message bubbles and threading.
    -   Forms, modals, search, filters.
    -   Notifications/toasts.
    -   Settings placeholders for privacy, notifications, appearance.

### Allowed placeholders / mocked behavior

-   Voice/video calls: simple "Coming Soon" placeholder.
-   Stories: placeholder.
-   Linked devices: placeholder.
-   Actual end-to-end encryption: simulated or mocked.
-   Phone verification: mocked.

### Bonus features (only after all core requirements are complete)

-   Image/file attachments.
-   Emoji reactions.
-   Reply/quoted messages.
-   Disappearing messages.
-   Dark mode.
-   Responsive design.
-   Keyboard shortcuts.

### Required deliverables

-   Public GitHub repository with `frontend/` and `backend/`.
-   README containing setup instructions, stack, architecture, database
    schema, and assumptions.
-   Hosted working application link.
-   Submit GitHub repository URL and deployed application URL.

### Evaluation criteria

-   Functionality.
-   UI/UX similarity to Signal.
-   Database design.
-   Backend/API design.
-   Code quality.
-   Modularity.
-   Ability to explain submitted code and decisions.

------------------------------------------------------------------------

## 2. Non-Negotiable Architecture

Keep the required technologies. Do not swap in Firebase, Supabase,
MongoDB, PostgreSQL, polling, or a third-party messaging service as a
replacement for the requested implementation.

  Layer               Choice
  ------------------- -----------------------------------------------
  Frontend            Next.js App Router
  Frontend language   TypeScript
  Styling             Tailwind CSS
  UI primitives       shadcn/ui where useful
  Icons               Lucide
  Client state        React Context or Zustand, chosen consistently
  HTTP                Fetch or Axios
  Backend             FastAPI
  ORM                 SQLAlchemy
  Validation          Pydantic
  Database            SQLite
  Realtime            FastAPI WebSockets
  Authentication      JWT
  Password storage    bcrypt-compatible password hashing
  Frontend hosting    Vercel
  Backend hosting     Render
  Repository          GitHub public

**Deployment caveat:** SQLite is required by this plan. On Render,
configure a persistent disk and place the SQLite database on it. An
ephemeral filesystem can lose the database after restart/redeploy. Run
one backend instance for the initial MVP because an in-memory WebSocket
connection manager is not shared across multiple instances.

------------------------------------------------------------------------

## 3. Architecture and Message Flow

``` text
Browser
  ├── Next.js UI
  │     ├── REST calls ────────────────┐
  │     └── WebSocket connection ──┐   │
  │                                │   │
  └────────────────────────────────┼───┼─────
                                 ▼   ▼
                            FastAPI Backend
                             ├── Auth service
                             ├── Contact service
                             ├── Conversation service
                             ├── Message service
                             ├── Group service
                             └── WebSocket manager
                                      │
                                      ▼
                                  SQLite DB
```

### Message sending sequence

1.  Client authenticates and establishes a WebSocket connection.
2.  Client sends a `message.send` event containing conversation ID,
    content, and client-generated ID.
3.  Server authenticates the socket and verifies the sender is a
    conversation member.
4.  Server validates content and persists the message.
5.  Server creates relevant receipt records.
6.  Server acknowledges the sender and broadcasts the persisted message
    to connected eligible members.
7.  Recipient acknowledges delivery when the client receives/processes
    the event.
8.  Read receipt is sent when the recipient opens/views the conversation
    according to the implementation's documented semantics.
9.  Receipt updates are persisted and sent to the sender.
10. Reconnecting clients fetch authoritative history/status through
    REST.

**Invariant:** Persist before broadcast. Never broadcast a message that
has not successfully been committed.

------------------------------------------------------------------------

## 4. Repository Layout

``` text
signal-clone/
├── frontend/
│   ├── app/
│   │   ├── (auth)/
│   │   │   ├── login/
│   │   │   ├── register/
│   │   │   └── verify/
│   │   ├── chat/
│   │   ├── settings/
│   │   ├── layout.tsx
│   │   ├── page.tsx
│   │   └── globals.css
│   ├── components/
│   │   ├── sidebar/
│   │   ├── chat/
│   │   ├── messages/
│   │   ├── contacts/
│   │   ├── groups/
│   │   ├── modals/
│   │   ├── settings/
│   │   ├── notifications/
│   │   └── ui/
│   ├── hooks/
│   │   ├── useWebSocket.ts
│   │   ├── useMessages.ts
│   │   └── useConversations.ts
│   ├── lib/
│   │   ├── api.ts
│   │   ├── socket.ts
│   │   └── auth.ts
│   ├── store/
│   ├── types/
│   └── package.json
├── backend/
│   ├── app/
│   │   ├── main.py
│   │   ├── database.py
│   │   ├── core/
│   │   ├── models/
│   │   ├── schemas/
│   │   ├── routers/
│   │   ├── services/
│   │   ├── websocket/
│   │   └── utils/
│   ├── tests/
│   ├── seed.py
│   ├── requirements.txt
│   └── Dockerfile
├── README.md
├── .gitignore
└── .env.example
```

Keep router handlers thin. Put business rules in services, database
definitions in models, request/response validation in schemas, and
WebSocket connection/event handling in the websocket package.

------------------------------------------------------------------------

## 5. Database Design

Use relational tables with explicit relationships and constraints.

### 5.1 `users`

  Column          Type / intent
  --------------- ----------------------------------
  id              Integer primary key
  username        Unique, required
  phone           Nullable, unique if provided
  password_hash   Required; never plaintext
  display_name    Required
  avatar_url      Nullable
  is_online       Presence value; may be transient
  last_seen_at    Nullable UTC timestamp
  created_at      UTC timestamp

### 5.2 `contacts`

  Column            Type / intent
  ----------------- ---------------
  id                Primary key
  owner_id          FK users
  contact_user_id   FK users
  created_at        UTC timestamp

Constraint: unique `(owner_id, contact_user_id)`. Prevent self-contact
and duplicate contact rows.

### 5.3 `conversations`

  Column       Type / intent
  ------------ ------------------------------------------------------------
  id           Primary key
  type         `direct` or `group`
  name         Nullable for direct chats; required/appropriate for groups
  avatar_url   Optional group avatar
  created_by   FK users
  created_at   UTC timestamp
  updated_at   UTC timestamp

Direct conversations must be reused rather than duplicated. Enforce this
in service logic and, where practical, with a normalized
participant-pair uniqueness strategy.

### 5.4 `conversation_members`

  Column            Type / intent
  ----------------- ----------------------------
  id                Primary key
  conversation_id   FK conversations
  user_id           FK users
  role              `member` or `admin`
  joined_at         UTC timestamp
  last_read_at      UTC timestamp, nullable
  is_active         Membership state if needed

Constraint: unique `(conversation_id, user_id)`. Membership is the
authorization source for reading/sending messages.

### 5.5 `messages`

  Column              Type / intent
  ------------------- ------------------------
  id                  Primary key
  client_message_id   Client idempotency key
  conversation_id     FK conversations
  sender_id           FK users
  content             Text body
  created_at          UTC timestamp
  edited_at           Nullable
  deleted             Boolean, default false

Index `(conversation_id, created_at)`. Add unique
`(sender_id, client_message_id)` for duplicate-send protection if the
client ID is required.

### 5.6 `message_receipts`

  Column       Type / intent
  ------------ -----------------------
  id           Primary key
  message_id   FK messages
  user_id      FK recipient
  status       `delivered` or `read`
  updated_at   UTC timestamp

Constraint: unique `(message_id, user_id)`. For group messages, track
each recipient separately; a single global read status is not
sufficient.

### 5.7 Optional table: `group_invitations`

Only add if the chosen invitation flow needs it. The assignment does not
explicitly require invitations; adding a table should be justified by
actual functionality, not complexity for its own sake.

### Database correctness checklist

-   Enable SQLite foreign-key enforcement.
-   Use UTC timestamps consistently.
-   Add indexes for common list/history queries.
-   Validate all FK relationships.
-   Do not store passwords or OTP secrets in plaintext beyond the
    intentionally fixed development OTP mechanism.
-   Document schema and assumptions in README.
-   Ensure seed script is idempotent.

------------------------------------------------------------------------

## 6. REST API Contract

Use a consistent response/error pattern and authenticated dependencies.

### Authentication

  Method   Endpoint             Purpose
  -------- -------------------- -----------------------------------------
  POST     `/auth/register`     Create account
  POST     `/auth/verify-otp`   Mock verification
  POST     `/auth/login`        Authenticate
  POST     `/auth/logout`       Logout/session invalidation as designed
  GET      `/auth/me`           Current authenticated user

### Users and contacts

  Method   Endpoint                   Purpose
  -------- -------------------------- -------------------------
  GET      `/users/search?q=`         Search registered users
  GET      `/contacts`                Current user's contacts
  POST     `/contacts`                Add contact
  DELETE   `/contacts/{contact_id}`   Remove contact

### Conversations

  --------------------------------------------------------------------------------
  Method                  Endpoint                         Purpose
  ----------------------- -------------------------------- -----------------------
  GET                     `/conversations`                 Current user's
                                                           conversation list

  POST                    `/conversations/direct`          Create/reuse direct
                                                           chat

  GET                     `/conversations/{id}`            Conversation details

  GET                     `/conversations/{id}/messages`   Paginated history

  POST                    `/conversations/{id}/read`       Mark conversation
                                                           read/update read cursor
  --------------------------------------------------------------------------------

Conversation list response should include last activity, latest message
preview, other participant/group metadata, unread count, and
conversation type.

### Groups

  ----------------------------------------------------------------------------------
  Method                  Endpoint                           Purpose
  ----------------------- ---------------------------------- -----------------------
  POST                    `/groups`                          Create group

  GET                     `/groups/{id}`                     Group information and
                                                             members

  POST                    `/groups/{id}/members`             Add member (authorized
                                                             admin)

  DELETE                  `/groups/{id}/members/{user_id}`   Remove member under
                                                             defined admin rules

  PATCH                   `/groups/{id}`                     Update name/avatar if
                                                             supported
  ----------------------------------------------------------------------------------

### Messages

  --------------------------------------------------------------------------
  Method                  Endpoint                   Purpose
  ----------------------- -------------------------- -----------------------
  POST                    `/messages`                REST fallback/message
                                                     creation if included in
                                                     design

  PATCH                   `/messages/{id}`           Optional
                                                     edit-own-message

  DELETE                  `/messages/{id}`           Optional
                                                     delete-own-message

  POST                    `/messages/{id}/receipt`   Update receipt where
                                                     appropriate
  --------------------------------------------------------------------------

Avoid duplicating message-send semantics inconsistently between REST and
WebSocket. If WebSocket is the primary send path, document it and use
REST for history and receipts/read cursor operations where appropriate.

------------------------------------------------------------------------

## 7. WebSocket Contract

### Connection

Suggested path: `/ws?token=<JWT>` or an authenticated WebSocket
handshake strategy supported by the frontend/backend. Avoid putting
long-lived credentials in URLs where practical; document the chosen
approach and validate the token before accepting the socket.

### Events

  -----------------------------------------------------------------------
  Event                   Direction               Meaning
  ----------------------- ----------------------- -----------------------
  `message.send`          Client → Server         Request to send

  `message.new`           Server → Client         Persisted incoming
                                                  message

  `message.ack`           Server → Sender         Message persisted and
                                                  accepted

  `message.delivered`     Client → Server /       Recipient delivery
                          Server → Client         acknowledgement

  `message.read`          Client → Server         Read acknowledgement

  `receipt.updated`       Server → Client         Receipt state changed

  `typing.start`          Client → Server /       Typing began
                          Server → Client         

  `typing.stop`           Client → Server /       Typing ended
                          Server → Client         

  `presence.update`       Server → Client         Online/last-seen state

  `group.updated`         Server → Client         Group
                                                  metadata/membership
                                                  changed

  `error`                 Server → Client         Structured event error
  -----------------------------------------------------------------------

### Example send event

``` json
{
  "event": "message.send",
  "conversation_id": 12,
  "client_message_id": "uuid",
  "content": "Hey, are you free?"
}
```

### Example persisted message event

``` json
{
  "event": "message.new",
  "message": {
    "id": 105,
    "conversation_id": 12,
    "sender_id": 3,
    "content": "Hey, are you free?",
    "created_at": "2026-12-13T00:00:00Z"
  }
}
```

### WebSocket rules

-   Authenticate connections.
-   Authorize every conversation event.
-   Maintain user-to-active-connection mapping.
-   Handle multiple tabs/connections per user.
-   Remove disconnected sockets safely.
-   Validate payloads and event names.
-   Persist before broadcasting.
-   Handle reconnect and fetch missed history via REST.
-   Prevent duplicate sends with idempotency key.
-   Never broadcast group messages to nonmembers.
-   Avoid trusting client-provided sender IDs; derive sender from
    authenticated identity.

------------------------------------------------------------------------

## 8. Frontend Screen Plan

### 8.1 Authentication/onboarding

-   Welcome screen.
-   Registration with username or phone.
-   Fixed development OTP screen.
-   Profile name/avatar setup.
-   Login and logout.
-   Persist authenticated session across refresh.
-   Protected chat/settings routes.

### 8.2 Main Signal-style application

**Desktop structure:** left navigation/conversation list and right
conversation pane.

Sidebar: - Profile/avatar. - Search. - New message/contact action. -
Recent conversations sorted by latest activity. -
Avatar/name/last-message preview. - Timestamp. - Unread badge. - Active
selection. - Online/last-seen where available.

Chat pane: - Header with participant/group details. - Message history. -
Incoming/outgoing bubbles. - Timestamps. - Sent/delivered/read
indicator. - Typing indicator. - Message composer. - Send button. -
Optional emoji/attachment controls only when functional or clearly
placeholder.

### 8.3 New conversation/contact

-   Search registered users.
-   Add contact.
-   Start direct conversation.
-   Reuse existing direct chat.
-   Empty/loading/error states.

### 8.4 Group creation and details

-   Group name.
-   Member selector.
-   Create group.
-   Group info modal.
-   Member list.
-   Add/remove member controls.
-   Admin-only actions.
-   Group messages in the same chat UI.

### 8.5 Settings

-   Profile.
-   Privacy placeholder.
-   Notifications.
-   Appearance.
-   Linked devices placeholder.
-   About.
-   Logout.

### UI design guardrails

-   Match Signal's visual hierarchy and familiar workflow.
-   Use restrained surfaces, spacing, typography, and accent color.
-   Avoid generic admin dashboard patterns/cards.
-   Keep message composer anchored at bottom.
-   Include loading, empty, error, hover, and disabled states.
-   Ensure responsive desktop/tablet/mobile layout.
-   Use original implementation; do not copy a clone repository.
-   Do not label mock encryption as real end-to-end encryption.

------------------------------------------------------------------------

## 9. Feature Prioritization

### P0 --- Required and must be functional

-   Registration/login/logout/session.
-   Profile name/avatar.
-   Contacts and user search.
-   Conversation list and sorting.
-   Unread indicators and last-message preview.
-   Direct messaging and persistent history.
-   WebSocket realtime delivery.
-   Message timestamps.
-   Sending/sent/delivered/read states.
-   Typing indicators.
-   Group creation and membership.
-   Group messaging and persistence.
-   Group member/admin controls.
-   Signal-inspired layout.
-   Search/forms/modals/toasts/settings placeholders.
-   Seed data.
-   README.
-   Public repository.
-   Hosted working application.

### P1 --- High-value quality improvements

-   Robust reconnect behavior.
-   Multiple browser tabs/connections.
-   Better unread cursor semantics.
-   Presence/last-seen.
-   Responsive layout.
-   Accessibility and keyboard navigation.
-   Error/retry feedback.
-   Backend authorization tests.
-   Deployment health checks.

### P2 --- Bonus only after P0 is complete

-   Attachments.
-   Reactions.
-   Replies/quoted messages.
-   Disappearing messages.
-   Dark mode.
-   Keyboard shortcuts.
-   Voice/video call placeholders.
-   Stories placeholder.
-   Linked-device placeholder.

Do not begin bonus work while a required feature is incomplete.

------------------------------------------------------------------------

## 10. Implementation Phases and Acceptance Gates

### Phase 1 --- Scaffold and configuration

Create frontend/backend, environment files, SQLite setup, CORS, health
endpoint, README skeleton.

**Gate:** both applications start independently; backend health endpoint
works; SQLite connection verified.

### Phase 2 --- Models and authentication

Create models, validation schemas, password hashing, JWT flow, mocked
OTP, profile setup, protected endpoints.

**Gate:** two distinct accounts can register/login; duplicate username
is rejected; refresh retains session; passwords are hashed.

### Phase 3 --- Contacts and conversations

Implement contacts, user search, direct conversation creation/reuse,
conversation list sorting, preview/unread response fields.

**Gate:** contact and conversation records persist and appear after
refresh; no duplicate direct chats.

### Phase 4 --- Direct messaging

Implement WebSocket manager, message send, persistence, history
pagination, delivery/read receipts, typing and presence.

**Gate:** two independent sessions exchange messages instantly;
persisted history survives refresh; receipts update; unauthorized users
cannot access conversation.

### Phase 5 --- Groups

Implement group creation, member/admin permissions, add/remove, group
history and realtime broadcast.

**Gate:** three users can participate; removed user loses access; group
messages persist and reach current members.

### Phase 6 --- Signal UI integration/polish

Complete sidebar, chat pane, modals, profile, settings, search, toasts,
responsive states.

**Gate:** no required UI action is inert or fake; all required
interactions connect to backend.

### Phase 7 --- Seed data and automated tests

Add repeatable seed script and backend tests.

**Gate:** fresh database can be seeded; tests cover auth, contacts,
direct chat, persistence, WebSocket, receipts, groups, authorization.

### Phase 8 --- Deployment and submission

Deploy frontend/backend, configure persistent SQLite disk, CORS,
environment variables, WebSocket URL, public repository and README.

**Gate:** hosted links work from a clean browser; two demo accounts can
message; database persists across backend restart/redeploy as
configured.

------------------------------------------------------------------------

## 11. Suggested 24-Hour Time Budget

The assignment estimates approximately 24 hours. This is a
prioritization schedule, not a guarantee that every task will fit.

  Time       Work
  ---------- ---------------------------------------------------------
  0--2 h     Scaffold, architecture, database connection
  2--5 h     Models, authentication, seed basics
  5--9 h     Contacts, conversations, direct chat
  9--12 h    WebSockets, persistence, receipts, typing
  12--15 h   Groups, members, admin permissions
  15--19 h   Signal UI polish, search, settings, responsive behavior
  19--22 h   Tests, deployment, persistence configuration
  22--24 h   README, seed verification, final QA, demo

**Time control:** If behind schedule, cut optional bonus features and
visual flourishes---not authentication, persistence, groups, WebSockets,
or required deliverables.

------------------------------------------------------------------------

## 12. AI Coding Workflow

Use an AI coding agent for one bounded milestone at a time. Do not ask
it to generate the entire repo in one prompt.

For every prompt: 1. Ask it to inspect the existing project before
editing. 2. State the required stack and constraints. 3. Define
files/features in scope. 4. Explicitly prohibit architectural
substitutions. 5. Require tests or manual acceptance checks. 6. Ask for
a concise explanation of changed files. 7. Run the project and inspect
the diff. 8. Commit only after the milestone passes.

### Prompt 1 --- Scaffold

> We are building a hiring-assignment Signal clone. Strict stack:
> Next.js App Router + TypeScript frontend, FastAPI backend, SQLAlchemy,
> SQLite, WebSockets. Create only the initial frontend/ and backend/
> scaffold, configuration, SQLite connection, CORS, health endpoint,
> .gitignore, .env.example and README skeleton. Do not implement the
> full app yet. Do not substitute Firebase, Supabase, MongoDB,
> PostgreSQL, polling or third-party realtime. Inspect existing files
> before editing. Explain every created file and give exact run
> commands.

### Prompt 2 --- Auth and models

> Implement SQLAlchemy models User, Contact, Conversation,
> ConversationMember, Message, MessageReceipt with proper relationships,
> FK constraints, unique constraints and indexes in SQLite. Implement
> registration, fixed development OTP, profile setup, login/logout, JWT,
> password hashing and GET /auth/me. Never store plaintext passwords.
> Include tests for duplicate usernames, invalid credentials and
> authorization. Keep models, schemas, routers and services separated.
> Explain decisions.

### Prompt 3 --- Contacts/conversations

> Implement user search, add/remove contacts, create/reuse direct
> conversations, and list conversations sorted by latest activity.
> Include last-message preview, unread count and participant/group
> metadata. Frontend should use actual API data. Prevent duplicate
> direct conversations. Add tests. Do not hardcode conversation data.

### Prompt 4 --- WebSocket messaging

> Implement authenticated FastAPI WebSockets, connection manager, event
> contract, membership authorization, persisted-before-broadcast message
> send, history pagination, idempotency, sent/delivered/read receipts,
> typing indicators, presence, disconnect cleanup and reconnect
> behavior. WebSockets must be actual realtime; do not use polling. Add
> tests and document event payloads.

### Prompt 5 --- Groups

> Implement group creation, membership, admin controls, add/remove
> members, persisted group messages, group realtime broadcast and
> authorization. Reuse Conversation, ConversationMember and Message
> models. Removed users must lose access. Add tests for group creation,
> member permissions and messaging.

### Prompt 6 --- UI

> Refine the frontend to closely resemble Signal Desktop: left
> conversation sidebar, search, recent chats, unread badges, active chat
> pane, message bubbles, timestamps, receipt icons, typing indicator,
> composer, contacts, group modals, profile and settings placeholders,
> notifications and responsive layout. Use reusable
> Next.js/TypeScript/Tailwind components. Connect every required action
> to backend APIs/WebSockets. No generic dashboard and no fake
> conversations.

### Prompt 7 --- Seed/tests

> Add repeatable seed data with multiple users, direct chats, groups,
> memberships, messages and receipts. Write tests for authentication,
> contacts, direct chat, persistence, WebSocket delivery, receipts,
> typing, group permissions and removed-member access. Use an isolated
> test database. Avoid duplicate seed rows.

### Prompt 8 --- Deploy/docs

> Prepare the Next.js/FastAPI/SQLite/WebSocket application for
> deployment. Configure environment variables, CORS, persistent SQLite
> storage, health endpoint, frontend/backend deployment, README, demo
> accounts, schema, API and event documentation. Do not claim real
> Signal E2E encryption. Verify hosted application and persistence.

------------------------------------------------------------------------

## 13. Git Branching and Safety

Suggested branches:

-   `main` --- stable submission branch.
-   `feature/auth`
-   `feature/contacts-conversations`
-   `feature/messaging`
-   `feature/groups`
-   `feature/ui`
-   `feature/deployment`

Rules: - Commit working milestones. - Merge only after local
verification. - Never commit `.env`, JWT secrets, database files
containing private data, or credentials. - Keep `.env.example` with
placeholders. - Do not push unfinished work directly to `main`.

------------------------------------------------------------------------

## 14. Security and Engineering Review

Even though this is a mocked assignment, enforce reasonable application
security.

-   Hash passwords.
-   Validate JWT and expiry.
-   Authenticate WebSocket connections.
-   Derive sender identity from token, not client payload.
-   Check membership on message history and send operations.
-   Check admin permissions for group modifications.
-   Validate and limit message length.
-   Rate-limit authentication/message actions if feasible.
-   Configure CORS to the deployed frontend origin.
-   Validate WebSocket origins.
-   Avoid exposing private phone numbers in public user search.
-   Use safe rendering for message content.
-   Document that transport security and actual Signal E2E encryption
    are not implemented by the mock.

------------------------------------------------------------------------

## 15. Testing Matrix

  Scenario                       Expected
  ------------------------------ -----------------------------------------
  Register user                  Persists in SQLite
  Duplicate username             Rejected
  Login with wrong password      Rejected
  Refresh authenticated app      Session remains valid
  Add contact                    Appears after refresh
  Start direct chat twice        Same conversation reused
  Send message                   Recipient receives realtime event
  Refresh chat                   Message remains
  Offline recipient reconnects   History retrieved
  Delivered receipt              Persists and updates sender
  Read receipt                   Persists and updates sender
  Typing                         Other participant sees indicator
  Create group                   Group and memberships persist
  Add member                     Authorized member can access
  Remove member                  Access revoked
  Nonmember reads history        Forbidden
  Nonadmin changes group         Forbidden
  Search                         Relevant results returned
  Mobile viewport                Core messaging remains usable
  Backend restart                SQLite data retained on persistent disk

------------------------------------------------------------------------

## 16. README Required Sections

1.  Project overview.
2.  Features.
3.  Stack.
4.  Architecture diagram.
5.  Folder structure.
6.  Database schema and relationships.
7.  REST API overview.
8.  WebSocket event contract.
9.  Local setup instructions.
10. Environment variables.
11. Seed instructions.
12. Demo credentials.
13. Testing instructions.
14. Deployment instructions.
15. Assumptions and limitations.
16. Mock OTP/encryption explanation.
17. Hosted demo and GitHub links.

------------------------------------------------------------------------

## 17. Final Submission Checklist

-   [ ] Public GitHub repository.
-   [ ] Repository contains `frontend/` and `backend/`.
-   [ ] Registration/login/logout.
-   [ ] Profile name/avatar.
-   [ ] Contact add/search.
-   [ ] Recent conversations sorted by activity.
-   [ ] Last message preview and unread indicators.
-   [ ] Direct messages realtime.
-   [ ] Messages persist in SQLite.
-   [ ] Timestamps and sending/sent/delivered/read states.
-   [ ] Typing indicators.
-   [ ] Group creation and messages.
-   [ ] Group member listing and admin add/remove.
-   [ ] Signal-inspired layout and interactions.
-   [ ] Search, forms, modals and notifications.
-   [ ] Settings placeholders.
-   [ ] Seeded users, conversations and messages.
-   [ ] README complete.
-   [ ] Frontend hosted and working.
-   [ ] Backend hosted and working.
-   [ ] SQLite persistence configured.
-   [ ] WebSocket tested on deployed origin.
-   [ ] Demo walkthrough prepared.
-   [ ] Code understood well enough to explain.

------------------------------------------------------------------------

## 18. Interview Readiness

Be ready to explain:

-   Why `ConversationMember` is a join table.
-   How direct conversation uniqueness is enforced.
-   Why message persistence occurs before broadcast.
-   How WebSocket authentication works.
-   How reconnects recover missed messages.
-   How delivered differs from read.
-   Why group receipts need per-user records.
-   How nonmembers are prevented from reading messages.
-   How SQLite persists in deployment.
-   What is mocked and what is genuinely implemented.

Do not claim that this is Signal's secure protocol or true end-to-end
encrypted implementation.

------------------------------------------------------------------------

## 19. Recommended Execution Rule

**Build, run, test, inspect, commit, then move on.**

Do not allow an AI coding agent to make large uncontrolled edits across
frontend, backend and database at the same time. Each milestone should
have: - A defined scope. - Files changed. - Tests or acceptance
checks. - A working local state. - A commit.

This reduces regressions and makes the final codebase easier to defend
during the hiring interview.

------------------------------------------------------------------------

## 20. Final Strategic Recommendation

The strongest submission is not the one with the most bonus features. It
is the one where:

-   Every mandatory feature demonstrably works.
-   The UI feels like Signal rather than a generic chat dashboard.
-   Database relationships and authorization are sound.
-   WebSockets are genuinely realtime.
-   Deployment and README are complete.
-   You can confidently explain every major implementation decision.

Use this document as the project execution checklist and keep the
original assignment brief as the final authority for acceptance.
