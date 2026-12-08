# Development log

## 2026-11-17 · Proposal

- **Idea.** Rebuild my React calorie tracker (TrackBites) in Angular 22 instead of starting a new domain. The React app gives me a working reference, and the backend (not graded) already exists and has tests.
- **Main risk, identified before writing.** A port with the original code in front of you is easy to one-shot with AI. To address that, the proposal discloses the React version up front, and about half of the must-haves are new: macros, goals, charts, drag and drop, optimistic updates, deployment, accessibility. The hard part is new too: the React version always waited for the server.
- **AI.** Claude Code drafted the proposal from the guidelines and the React repository. The first draft was too long for a teacher reading about 40 proposals, so it was cut to one page. After the teacher said proposals would also be graded with AI, it was expanded again with numbered sections that match the guideline headings, plus a table mapping each required element to the plan.

## 2026-12-08 · Tooling, core and app shell

The proposal was approved, so the port started. Claude Code wrote the code; I reviewed each piece before committing it, one commit per piece with its reasoning.

**What was built**

- Tooling: explicit strict TypeScript, a dev proxy from `/api` to the Express API on port 3001, and the two libraries chosen in the proposal (Angular CDK, Chart.js).
- Core: the JWT session in a signal store persisted to `localStorage`, an interceptor that attaches the token, and parsing of the backend's `{ error: string[] }` bodies, with tests.
- App shell: skip link, focus moved to `<main>` after each navigation, toasts, loading/error/empty state components, colour tokens with a dark scheme, and the home and 404 pages.

**Decisions and rejected alternatives**

- **Own signal stores instead of NgRx SignalStore.** The domain is one tree of 4 levels and does not justify the extra API. `AuthStore` and `NotificationStore` are the first two: a private writable signal, a read-only view and methods.
- **Log out only on token 401s (chosen) vs. on every 401 (rejected).** The backend also answers 401 when the current password is wrong in the profile form, and logging out there would throw the form away. The interceptor checks that the message is about the token. The cost is that it depends on the wording of the backend messages.
- **Session in `localStorage` (chosen) vs. memory only (rejected).** Memory only would log the user out on every reload. The risk is that any XSS could read the token. Angular escapes template bindings and the app uses no `innerHTML`, so I accept it for now. An `httpOnly` cookie would be safer but needs backend changes.
- **Two live regions for toasts (chosen) vs. one `aria-live` region (rejected).** Errors go to `role="alert"` and interrupt the screen reader. Success and info messages go to `role="status"` and wait their turn.
- **New visual identity (chosen) vs. the React one (rejected).** The React version used a brown and pink palette with the Outfit font from Google Fonts, and had no dark mode. The new palette is designed in light and dark pairs, all measured at WCAG AA (4.5:1 for text, 3:1 for the focus ring). System fonts avoid a request to a third party on every visit. The structure of the shell is the same as in React: header with brand and links, landing hero with three feature cards, footer, global toasts.
- **`strict: true` written out explicitly.** A clean `ng new` no longer writes it, because TypeScript 6 already enables it by default. Writing it makes the intent visible in the repository instead of relying on a compiler default.

**Where the AI got things wrong, and how it was noticed**

- **Code from later features in the first commits.** The agent's first split put the toast store in the core commit, although only the shell uses it. It also put the form-error component in the layout commit, sign-up and profile methods (`signup`, `updateProfile`, `deleteAccount`) in `AuthStore`, and dialog and macro styles in `styles.css`. The header, the home page, the auth guards and the logout redirect all pointed to pages that did not exist yet, and a route file listing them would have broken the build. The guards wait for the login page, and until then logging out returns to the home page. A `.stack` utility class was not used anywhere, so it was dropped.
  - Noticed by diffing each commit against a clean `ng new` scaffold and listing what every file imports.
  - Each piece was moved to the commit that first uses it, and every commit was checked to build and pass its tests on its own.
- **Toasts read twice.** Both toast regions had `aria-atomic="true"`, which makes a screen reader read the whole region again on every change, so each visible toast was repeated when a new one arrived. Found by reading the template line by line during review; the attribute was removed, because every toast is an independent message.

**Checks**

- axe-core in headless Chrome: 0 violations on the home and 404 pages, in light, dark and mobile views.
- Keyboard: the first Tab reaches the skip link, Enter moves focus to `<main>` without leaving the page, and focus also lands on `<main>` after a client-side navigation.

**Next**

- Login and sign-up pages with Signal Forms.
- Nutrition and ISO week helpers, with tests.
- Personal food catalog.
- Deploy the API (Render) and the frontend (Netlify) before the checkpoint on December 14.
