# Project Progress

## P0 milestone — implementation complete; verification recorded

Implemented only the approved P0 messaging correctness and reliability fixes. No P1 work or optional bonus features were started.

### Changes

- `backend/app/services/message_service.py` — reject a sender's reused client message ID when it belongs to another conversation; same-conversation retries still return the persisted message.
- `backend/app/websocket/handler.py` — include the rejected send's client ID in its error event, avoid leaking raw exception text, validate read-batch conversation membership, and broadcast a receipt update for each message in the batch.
- `backend/tests/test_messaging.py` — add regressions for cross-conversation message isolation, per-message batch receipt propagation, and retry after reconnect using the same client message ID.
- `frontend/hooks/useChatSocket.ts` — stabilize the send callback, queue message sends while the socket is connecting/reconnecting, flush queued sends after reconnect, clear acknowledged or rejected sends, surface server rejection, stop retries on the backend's terminal `4401` authentication close and report queued-message failure, and narrow an existing nullable presence value for the production type check.
- `frontend/components/ChatApp.tsx` — avoid repeated history loading caused by an unstable socket callback; remove rejected optimistic messages and notify the user if a send cannot be queued.
- `frontend/store/useApp.ts` — add the minimal action to remove an optimistic message by client message ID.

### Verification

- Backend: `.venv\\Scripts\\python.exe -m pytest -q -p no:cacheprovider` — **9 passed**. Output included existing pytest-asyncio, Starlette, and python-jose deprecation warnings.
- Frontend: `npm.cmd run build` — **passed**. Next.js compiled, type-checked, generated static pages, and completed build tracing.
- No dependencies were installed. The build used the existing Next.js font configuration; an initial sandbox build attempt could not reach Google Fonts, then the authorized retry succeeded.
- The repository has no frontend unit or browser-test setup. The reconnect queue and optimistic-message rejection behavior compile successfully but were not exercised in a browser; end-to-end frontend behavior remains unverified.

### Remaining tasks

- P0 browser-level verification of queued sends, reconnect replay with the same client ID, server rejection cleanup, and expired-session cleanup (no existing browser test runner was found; no dependency was added).
- P1 stale typing indicator cleanup.
- P1 decide whether profile avatar needs an image selection path beyond the current color/initial avatar.
- P1 visual comparison against Signal Desktop and corrections only for demonstrated differences.
- P1 prepare GitHub and hosted deployment deliverables; request approval before publishing/deploying.

No optional bonus features have been implemented.

## Read-receipt follow-up — implemented and tested

- Root cause: the recipient-open flow did send `message.read`; the backend persisted and broadcast `read`, and the sender state accepts `receipt.updated`. The visible distinction was too subtle: both delivered and read rendered the same double-check icon, with delivered only at 80% opacity and read at full white.
- `frontend/components/ReceiptTicks.tsx` — delivered was initially lowered to 50% opacity, but browser feedback found that distinction inadequate. It is now 30% opacity while read remains full white. With the outgoing footer's 80% inherited white, this yields a substantially stronger rendered contrast without changing the icon, event, or status model.
- `backend/tests/test_messaging.py` — added a regression that sends a message, simulates the recipient loading conversation history and issuing the read event, then asserts the sender receives `receipt.updated` with status `read` and the sender's history reports `read`.
- Targeted regression: passed (1 passed).
- Full backend suite: `.venv\\Scripts\\python.exe -m pytest -q -p no:cacheprovider` — **10 passed**, with 32 existing deprecation warnings (pytest-asyncio, Starlette, and python-jose).
- Frontend production build: `npm.cmd run build` — **passed** (compile, TypeScript checks, static generation, and build tracing).
- Manual visual confirmation in Alice/Bob browser sessions remains pending.

### Visual follow-up

## Approved P0 + P1 implementation — Phase 0 baseline

- No project source files were changed during baseline verification.
- Backend suite ran from a temporary copy to avoid resetting `backend/data/test.db`: **10 passed**, 32 existing deprecation warnings.
- Frontend production build ran from a temporary copy reusing installed `node_modules`: **passed** after the approved network retry for the existing Google Fonts Inter fetch.
- No dependencies were installed. No project database, seed data, or source files were changed.
- Next: Phase 1 P0 authentication contract (username-or-phone registration/login) and its backend regression tests.

## Approved P0 + P1 implementation — Phase 1 authentication

- `frontend/app/login/page.tsx` — login accepts a username or phone number while preserving the existing `/auth/login` request shape.
- `frontend/app/register/page.tsx` — username and phone are both optional inputs; at least one is sent, and OTP verification stores the username returned by the backend.
- `backend/app/schemas/auth.py` — registration accepts either identifier and rejects requests that provide neither.
- `backend/app/services/auth_service.py` — normalizes identifiers before duplicate checks, creates a stable internal username for phone-only accounts, and authenticates by username first then phone.
- `backend/tests/test_auth.py` — added phone-only registration/OTP/login, missing-identifier rejection, and phone-login regressions.
- No database schema/API route changes or dependencies. The existing required username column, JWT subject, and OTP verification flow remain in place.
- Backend suite in a temporary copy: **13 passed**, 33 existing deprecation warnings.
- Frontend production build in a temporary copy: **passed** (compile, TypeScript checks, static generation, and build tracing).
- Next: Phase 2 P0 unread-only conversation filtering combined with search.

## Approved P0 + P1 implementation — Phase 2 conversation filter

- `frontend/components/ConversationList.tsx` — added an accessible unread-only toggle, combined it with existing name/last-message search, and added an appropriate empty result message.
- No API/database changes or dependencies.
- Frontend production build in a temporary copy: **passed** (compile, TypeScript checks, static generation, and build tracing).
- Browser interaction check is reserved for the final 1600×900 pass because the project has no frontend test runner.
- Next: Phase 3 Signal shell and empty states.

## Approved P0 + P1 implementation — Phase 3 Signal shell and empty states

- `frontend/components/NavRail.tsx` and `frontend/app/globals.css` — added the collapsible navigation rail interaction, moved Settings to the bottom rail position, and retained the existing Chats/Calls/Stories navigation.
- `frontend/components/ConversationList.tsx` — added the referenced no-chat-list state and dismissible “New ways to connect” information card while preserving unread filtering and search.
- `frontend/components/ChatPane.tsx` and `frontend/components/SignalLogo.tsx` — added the Signal welcome empty pane with logo, update link, and nonprofit footer; replaced the generic person glyph with the Signal speech mark.
- No backend, API, database, dependency, or routing changes.
- Frontend production build in a temporary copy: **passed** (compile, type check, static generation, and build tracing). The first sandbox attempt could not fetch the existing Inter font; the approved retry succeeded. No generated project artifacts were written.
- Browser screenshot comparison is still pending for final verification; the supplied photos are not a calibrated pixel measurement source.
- Next: Phase 4 populated list, contact discovery, and Note to Self.

## Approved P0 + P1 implementation — Phase 4 list, discovery, and Note to Self

- `backend/app/services/contact_service.py` — contact discovery now searches verified users by username, display name, or phone number through the existing search endpoint.
- `backend/app/services/conversation_service.py` and `backend/app/services/serializers.py` — enabled a persistent self-only direct conversation without adding schema or API routes; self membership is inserted once and the current user's profile serializes as the conversation peer.
- `backend/tests/test_messaging.py` — added regression coverage for phone discovery, self conversation reuse, and self-message persistence.
- `frontend/components/ChatApp.tsx` — new-chat search now describes all supported lookup identifiers, shows Note to Self, and avoids incorrectly showing all contacts when a search has no matches.
- `frontend/components/ConversationList.tsx` and `frontend/components/ChatPane.tsx` — render self conversations as Note to Self.
- First backend run exposed the duplicate self-membership unique constraint; the service was corrected before completion. Full backend suite: **14 passed**, 38 existing warnings.
- Frontend production build in a temporary copy: **passed** (compile, type check, static generation, and build tracing).
- No dependencies, schema changes, API routes, or architecture changes. Browser visual/interaction verification remains scheduled for the final pass.
- Next: Phase 5 direct/group chat presentation, composer/header, overflow menu, and stale typing indicator fix.

## Approved P0 + P1 implementation — Phase 5 chat presentation and typing expiry

- `frontend/hooks/useChatSocket.ts` — remote typing indicators now expire after five seconds, refresh their expiry on subsequent typing events, and clear on stop, socket disconnect, and hook cleanup.
- `frontend/components/ChatPane.tsx` — reordered the direct/group header actions to match Signal's video, voice, search, overflow layout; added a small conversation menu with Chat settings; consecutive same-sender messages are grouped; conversation changes close the menu.
- `frontend/components/MessageBubble.tsx` and `frontend/app/globals.css` — grouped messages use connected corner radii and tighter vertical spacing while preserving timestamps, status ticks, and group sender labels.
- `frontend/components/Composer.tsx` — aligned control order, rounded field, placeholder, and focus treatment with the supplied Signal chat references; current text-send and optional-control placeholder behavior is preserved.
- Frontend production build in a temporary copy: **passed** (compile, type check, static generation, and build tracing). No backend files changed in this phase.
- No frontend test runner exists, so typing expiry and visual grouping remain subject to the final two-session/manual browser pass.
- Next: Phase 6 group creation/details presentation and last-administrator protection.

## Approved P0 + P1 implementation — Phase 6 group flow and admin protection

- `frontend/components/ChatApp.tsx` — replaced the combined group modal with member selection followed by group naming, selected-member display, existing color-based avatar choice, input length enforcement, and create-error feedback.
- `frontend/components/ChatPane.tsx` — added the empty group introduction state with group avatar/name and member context.
- `backend/app/services/conversation_service.py` — prevents the final active group administrator from leaving or being removed.
- `backend/tests/test_messaging.py` — added regression coverage that a sole admin cannot leave and remains an active member.
- Backend suite in a temporary copy: **15 passed**, 41 existing warnings.
- Frontend production build in a temporary copy: **passed** (compile, type check, static generation, and build tracing).
- No schema, endpoint, dependency, or architecture changes. Image upload was not added; the existing avatar-color field is used.
- Next: Phase 7 profile, appearance, and settings/dialog presentation.

## Approved P0 + P1 implementation — Phase 7 profile and settings presentation

- `frontend/components/SettingsPanel.tsx` — aligned settings navigation, profile identity, centered profile editor, persisted avatar-color controls, dark/light appearance selector, and placeholder sections with the supplied Signal settings references while preserving profile save/sign-out behavior.
- `frontend/components/ChatApp.tsx` — aligned contact/group details panels with the existing admin controls and removed optional-feature copy from the direct contact view.
- `frontend/components/Modal.tsx` — added dialog role/label semantics and consistent rounded bordered surfaces without changing modal workflows.
- Frontend production build in a temporary copy: **passed** (compile, type check, static generation, and build tracing).
- No backend, API, database, dependency, or authentication-flow changes. Profile avatar remains the existing persisted color/initial avatar; no image-storage behavior was added.
- Next: Phase 8 complete backend/build verification, browser interaction checks, and 1600×900 screenshot comparison.

- Changed only the delivered opacity from 50% to 30% after browser feedback that the prior contrast was still too subtle; read remains solid white.
- Frontend test tooling is not present in the project (no Jest, Vitest, Testing Library, or Playwright package/script). No test dependency was added. The existing production build validates compilation and types, not rendered contrast.
- The reported red “1 error” indicator is not emitted by the application's `Toasts` component, whose cards use the modal surface styling. It is consistent with the Next.js development error indicator; its underlying error cannot be identified from source inspection alone.
- Backend suite after the 30% opacity adjustment: `.venv\\Scripts\\python.exe -m pytest -q -p no:cacheprovider` — **10 passed**, with 32 existing deprecation warnings.
- Frontend build after the 30% opacity adjustment: `npm.cmd run build` — **passed**.

## Approved P0 + P1 implementation — Phase 8 final verification

### Final implementation

- `frontend/components/ChatApp.tsx` — completed the Signal-style New Chat/contact discovery and two-step group flow, and displayed contact/group details in the conversation pane while retaining existing membership/admin actions.
- `frontend/app/globals.css` — adjusted the app surface palette to match the supplied charcoal Signal Desktop references.
- `frontend/components/ConversationList.tsx` — added the conversation overflow control and Signal-like unread/search interaction while preserving unread-only plus search behavior.
- `frontend/components/Avatar.tsx` — added distinct group and Note to Self icons and pastel initials/avatar surfaces.
- `frontend/components/ChatPane.tsx` and `frontend/lib/format.ts` — completed Note to Self and group introduction states, date grouping, and conversation identity presentation.
- `frontend/components/SettingsPanel.tsx` — completed the profile/appearance presentation and chat-color row while keeping profile updates, avatar color persistence, theme, and sign-out behavior.
- No database schema, API route, dependency, framework, authentication, or WebSocket architecture changes were added in Phase 8. No optional attachment/reaction/disappearing-message behavior was implemented.

### Verification results

- Backend: complete suite on an isolated temporary backend copy — **15 passed, 41 warnings**. Warnings are existing pytest-asyncio, Starlette, and python-jose deprecations.
- Frontend: complete production build from a temporary copy of the complete latest frontend — **passed**, including Next.js compilation, TypeScript validation, static generation, and build tracing. The sandbox initially blocked the existing Inter Google Fonts fetch; the approved retry succeeded. Temporary build configuration used the isolated test backend and did not modify project configuration.
- Browser checks at 1600×900 on the final production build:
  - Username login succeeded; reload retained the session; sign-out cleared the token and returned to login.
  - Phone-only registration proceeded through fixed OTP `123456`; the new account reached the empty chat state. Phone-number login also succeeded.
  - Unread-only filtering and a simultaneous search narrowed the conversation list as intended.
  - Alice and Bob exchanged direct messages across two isolated browser sessions without refresh. Opening the recipient conversation updated the sender's outgoing message to the read double-check.
  - Alice's typing indicator appeared in Bob's open direct conversation and cleared after the five-second expiry window.
  - On the final production build, Alice created `Final Production Group` with Bob and it appeared in the conversation list with both members. A subsequent Alice group message appeared in Bob's already-open group without refresh. In the isolated browser database, an admin added Carol and then removed her successfully; the group returned to its original two members. Group details displayed member roles and existing add/remove controls. The backend suite covers the sole-admin protection regression.
  - Note to Self, empty welcome pane, new-chat/contact discovery, group details, profile settings, and appearance settings were rendered and captured.
- No project test runner exists for frontend unit/component tests; no dependency was added. Browser interactions used the already-installed isolated Chrome/CDP setup. No Git repository was initialized, and nothing was published or deployed.
- The frontend reconnect queue and terminal server-rejection cleanup were not forced through a browser disconnect/rejection scenario in this final pass; their existing regression coverage remains compile/build plus backend idempotency/rejection tests, not an end-to-end browser proof.

### Screenshot artifacts and visual limitations

- Final screenshots were kept outside the project in `%TEMP%\signal-clone-final-browser2-20261213180331885` (including `release-empty-1600x900.png`, `release-direct-chat-1600x900.png`, `release-new-chat-final-1600x900.png`, `release-note-to-self-final-1600x900.png`, `release-group-details-final-1600x900.png`, `release-settings-final-1600x900.png`, and `release-appearance-final-1600x900.png`). Additional registration, login, receipt, typing, filter, and group-message captures are in the same directory.
- The supplied Signal Desktop references are photographs that include Windows chrome/taskbar and perspective; the clone captures are browser viewports. The web implementation reproduces the app surfaces and interactions, but native Electron/window chrome and exact pixel equivalence cannot be verified from these unlike captures. No pixel-perfect claim is made.
- Mandatory assignment features and the approved P0/P1 scope are implemented and verified to the extent recorded above. Public repository and hosted-demo delivery remain unperformed because separate publishing/deployment approval is required.

## Calls and Stories screen follow-up

- `frontend/components/ChatApp.tsx` — replaced the generic Calls/Stories placeholder pages with the requested Signal-style split panes: calls search/filter and call-link controls, call empty states, Stories search/add controls, My Story avatar row, and story empty states. Call-link and story-publishing actions reuse the existing Coming Soon modal; no calling or publishing infrastructure was added.
- `frontend/components/NavRail.tsx` — changed the Stories rail glyph to the existing Lucide vertical-gallery icon to better match the supplied Signal screenshot. Calls/Stories navigation state and all other navigation behavior remain unchanged.
- Frontend production build on a temporary project copy — **passed** (Next.js compilation, TypeScript validation, static generation, and build tracing). No dependencies were installed.
- Browser inspection at 1600×900 confirmed both screens, selected navigation states, content labels, empty states, and placeholder action dialogs. Captures: `%TEMP%\signal-clone-final-browser2-20261213180331885\calls-final-1600x900.png` and `stories-final-1600x900.png`.
- Remaining visual limitation: the references are photographs of a native desktop window, while these are browser viewport captures; native title/menu/taskbar chrome is not part of the web app. Screen content and proportions are close, but exact pixel equality cannot be established from these captures.

## Scaler compliance correction and final audit — 2026-12-13

### Phase 1 — README

- `README.md` — corrected registration wording to username or phone; documented the actual backend `.env` location, optional frontend `.env.local` and API defaults; added Zustand; aligned architecture, schema, route/event overview, test instructions, assumptions, JWT/logout limitations, and single-instance SQLite/WebSocket deployment constraints. GitHub and hosted-demo links are explicitly marked unpublished; no URLs were invented.
- Documentation checked against `frontend/package.json`, `frontend/lib/api.ts`, `backend/.env.example`, `backend/app/core/config.py`, backend routers/models/services, `backend/seed.py`, and the checked-in lockfile.

### Phase 2 — whitespace-only names

- `backend/app/schemas/auth.py` — trims registration and profile display names before Pydantic length validation.
- `backend/app/schemas/conversation.py` — trims group create/update names before length validation.
- `backend/tests/test_auth.py` — covers whitespace-only registration/profile rejection and confirms valid surrounding whitespace is trimmed.
- `backend/tests/test_messaging.py` — covers whitespace-only group creation/update rejection, confirms a rejected rename leaves the persisted name unchanged, and confirms valid padded names are trimmed.
- No database, API shape, dependency, or architecture changes.
- First isolated test attempt found a missing import in the newly added test; fixed it before the passing run.
- Full backend suite in a temporary copy, with test DB isolated from project data: **19 passed, 48 warnings**. Warnings are existing pytest-asyncio, Starlette/anyio, and python-jose deprecations.
- Frontend production build in a temporary copy: **passed** (compile, lint/type validation, static generation, build tracing). Initial sandbox build could not fetch the existing Google-hosted Inter font; the same build was retried with network approval and passed. No project `.next` output was used for this check.

### Phase 3 — avatar requirement conclusion

- Existing profile supports a persisted avatar presentation through initials plus selectable preset avatar color (`frontend/components/SettingsPanel.tsx`, `frontend/components/Avatar.tsx`, `backend/app/models/user.py`). This satisfies the assignment wording “profile avatar” without requiring image upload; image upload is optional-scope expansion and was not added. The profile UI does not currently set `avatar_url`.

### Phase 4 — visual audit only

- Reviewed supplied Signal Desktop screenshots against the existing empty/populated chat, direct chat, New Chat, settings, appearance, Calls, and Stories captures at 1600×900. No visual source files were changed.
- Confirmed differences: the web app has no native Electron/window chrome; icon/font assets and details remain approximations; settings navigation/content and profile avatar editor differ; composer emoji/attachment/voice controls do not implement their respective actions. Available photographed references do not support a pixel-perfect claim. No UI correction was made because this phase authorized audit and identification of mismatches, not an arbitrary redesign.

### Phase 5 — mandatory workflow verification evidence

- Backend source/test coverage and prior recorded browser checks cover username/phone registration and login, fixed OTP, profile name/color avatar, local JWT persistence/sign-out, contact search/add, unread/search filters, real-time direct/group messaging, persistence/history, timestamps/receipts, typing expiry, group creation/member controls/admin checks, Note to Self, settings, and seed data.
- During this audit, live smoke checks returned frontend `/login` **HTTP 200**, backend `/health` **HTTP 200**, and seeded Alice login **HTTP 200**.
- Screenshots remain outside the project in `%TEMP%\signal-clone-final-browser2-20261213180331885` and `%TEMP%\signal-clone-blank-page-diagnosis`. No browser state was used to mutate the project database during this correction.
- There is no configured frontend unit/component test runner. Manual browser evidence is recorded in the Phase 8 section above; no new full browser walkthrough was performed during this correction.

### Phase 6 — production readiness review

- No production config/deployment changes were made. Production must set a non-default `SECRET_KEY`, backend `CORS_ORIGINS`, `DATABASE_URL`, and the frontend API/WebSocket origins. Keep SQLite on persistent storage and run one backend instance because the current connection manager is in-memory.
- UTF-8 source inspection confirmed the README diagram glyphs and the `ChatPane.tsx` typing ellipsis are correctly encoded. Mojibake seen in PowerShell output was a terminal display-decoding issue; no source encoding defect was found. The typing label itself was not freshly exercised in the browser during this correction.
- **Remaining mandatory deliverables:** public repository and hosted working demo are not published/deployed. README setup instructions have been corrected, but publishing/deployment is still separate work and is not claimed complete.
- No optional feature was added. No Git repository was initialized, no project database was changed by tests, and nothing was published or deployed.

## Group creation invariant and receipt icon verification — 2026-12-13

### Group creation API validation

- `backend/app/schemas/conversation.py` — `GroupCreate.member_ids` now requires at least one submitted member.
- `backend/app/services/conversation_service.py` — group creation rejects a blank normalized name and rejects requests that contain no member other than the creator. This covers direct service callers and creator-only member lists that pass the request schema.
- `backend/tests/test_messaging.py` — tests empty-list and creator-only rejection, verifies both leave the group row count unchanged, and verifies valid creation persists the group and both creator/member rows.
- Full backend suite in a temporary project copy: **21 passed, 51 warnings**. Existing pytest-asyncio, Starlette/anyio, and python-jose deprecation warnings remain. Project database was not used.

### Receipt indicator visual correction

- Reference close-ups show checkmarks enclosed by circular indicators. The old `frontend/components/ReceiptTicks.tsx` rendered a bare clock/check/double-check. `frontend/components/MessageBubble.tsx` already places the receipt component beside the outgoing timestamp and required no change.
- `frontend/components/ReceiptTicks.tsx` — sending now shows a clock inside an outlined circle; sent shows one check inside an outlined circle; delivered shows two checks inside a subdued outlined circle; read shows two checks inside a filled white circle with blue checks. Receipt values, status transitions, and WebSocket behavior were not changed.
- Captured the actual `MessageBubble` component for all four statuses at 1600×900 in an isolated temporary preview route. Before: `%TEMP%\signal-clone-final-browser2-20261213180331885\receipt-states-before-1600x900.png`. After: `%TEMP%\signal-clone-final-browser2-20261213180331885\receipt-states-after-1600x900.png`. The temporary preview route is outside the project.
- Frontend production build in a temporary copy after the component change: **passed**, including compilation, type validation, static generation, and build tracing.

### Remaining status

- Group creation now enforces the required name/member invariant at both request and service levels.
- Receipt rendering matches the supplied circular-check reference more closely; exact pixel matching remains limited by photographed references versus browser captures.
- Remaining assignment deliverables are still the public GitHub repository and hosted demo. They remain unpublished/unhosted; no Git init, publish, or deployment was performed.
- Project is ready for final regression testing, but not yet complete for assignment submission until the separate repository/demo deliverables and remaining visual review are handled.

## Local login fetch failure — 2026-12-13

- `backend/app/core/config.py` and `backend/.env.example` — allow local frontend origins on ports 3000 and 3001 for both `localhost` and `127.0.0.1`.
- Diagnosis: the screenshot shows the frontend at `http://localhost:3001/login`, but the backend CORS policy allowed only port 3000. A request from port 3001 was therefore blocked by the browser and shown as “Failed to fetch”.
- After the updated config loaded, port 3001 preflight and Alice login both returned HTTP 200 with the matching CORS allow-origin. No frontend auth or API behavior was changed.

## Theme persistence and receipt visibility — 2026-12-13

- `frontend/components/ChatApp.tsx` — wait for the saved theme preference to load before persisting theme state, preventing the initial Dark store default from overwriting a saved choice. System selection applies the current OS color scheme and responds to OS theme changes.
- `frontend/store/useApp.ts` — include `system` in the theme preference type.
- `frontend/components/SettingsPanel.tsx` — expose System, Light, and Dark choices.
- `frontend/components/ReceiptTicks.tsx` — increase the circular indicators to 18px and strengthen the outlined Delivered double-check versus filled white/blue Read double-check treatment. Sending and Sent retain circular clock/check indicators. `MessageBubble.tsx` and receipt event logic were unchanged.
- `README.md` — document System/Light/Dark preference support.
- Isolated browser regression: Light persisted as Light after reload; Dark persisted as Dark after reload; System persisted as `system` and resolved to Light and Dark across reloads while the OS color scheme was emulated. Direct messaging, read-receipt event propagation, Note to Self persistence, group creation/messaging/member add/remove, username and phone login, session reload, logout, and placeholder screens passed in separate temporary browser contexts. Sending was visible while queued offline; `message.ack` reported Sent, and the UI/backend progressed through Delivered to Read. Delivered is shown as a larger white outlined/tinted circular double check; Read as a filled white circle with blue checks. Captures are in `%TEMP%\signal-clone-final-fixes-5455ab875a1b4b25a1cac57cb941ce1c\captures`.
- Backend suite in isolated project copy: **21 passed, 51 existing warnings**. Frontend production build in isolated copy: **passed** after allowing the existing Next.js Inter font fetch; no dependencies were installed. Browser console errors: none. The non-admin group API rejection returned the expected HTTP 403. Backend logs showed WebSocket `RuntimeError` exceptions when an initial test script aborted and forcibly closed browser contexts; successful workflows were logged without HTTP 5xx responses. These teardown exceptions were not fixed in this theme/receipt scope.
- The real project database and seeded data were not used by tests. No optional features or unrelated refactoring were added.

## Composer emoji picker — 2026-12-13

- `frontend/components/Composer.tsx` adds a compact Unicode emoji picker to the existing composer button. It provides seven requested categories, keyword search, cursor-position insertion, multiple emoji support, outside-click and Escape closing, and responsive width/height limits. Picker surfaces use the existing theme variables; no dependency or backend/API change was made.
- The existing emoji button now saves the textarea selection on mouse-down before preventing focus loss, so choosing an emoji preserves the insertion point.
- Browser evidence in the isolated temporary app: the picker opened in the existing direct chat; the People category was selectable; searching `laugh` found the tears-of-joy emoji; inserting it at offset 5 produced `hello😂world`. A 1600×900 dark-theme screenshot is at `%TEMP%\signal-clone-final-fixes-5455ab875a1b4b25a1cac57cb941ce1c\captures\emoji-picker-dark-1600x900.png`.
- Frontend production build in the temporary project copy after the change: **passed** (Next.js compilation, TypeScript validation, static generation and build tracing).
- The isolated browser test harness did not complete the remaining multi-emoji, closing, theme-variant and cross-session delivery assertions, so these remain **unverified in this pass**. The project database was not used. The temporary frontend dev server briefly returned errors after the production build replaced its `.next` output; it was restarted from the isolated copy. Its log notes a denied Google Fonts fetch and fallback font, not an application error.
- Responsive review found the composer starts beside the persistent 68px navigation rail on narrow screens. The picker now switches to a fixed 12px left inset below the `md` breakpoint, avoiding overflow; production build was rerun in the isolated copy after this CSS adjustment and passed.
