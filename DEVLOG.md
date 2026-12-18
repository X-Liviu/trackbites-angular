# Development log

## 2026-11-17 · Proposal

- **Idea.** Rebuild my React calorie tracker (TrackBites) in Angular 22 instead of starting a new domain. The React app gives me a working reference, and the backend (not graded) already exists and has tests.
- **Main risk, identified before writing.** A port with the original code in front of you is easy to one-shot with AI. To address that, the proposal discloses the React version up front, and about half of the must-haves are new: macros, goals, charts, drag and drop, optimistic updates, deployment, accessibility. The hard part is new too: the React version always waited for the server.
- **AI.** Claude Code drafted the proposal from the guidelines and the React repository. The first draft was too long for a teacher reading about 40 proposals, so it was cut to one page. After the teacher said proposals would also be graded with AI, it was expanded again with numbered sections that match the guideline headings, plus a table mapping each required element to the plan.

## 2026-12-08 · Tooling, core and app shell

- **Built.** Strict TypeScript, an `/api` dev proxy, the JWT session store with its interceptor and API error parsing (tested), and an accessible shell: skip link, focus on `<main>` after navigation, toasts, loading/error/empty states, AA colour tokens with dark mode.
- **Decisions.**
  - Own signal stores, not NgRx SignalStore: a 4-level tree does not need the extra API.
  - Log out only on 401s about the token, because the backend also answers 401 for a wrong current password.
  - Session in `localStorage`, so a reload keeps it. XSS risk accepted (no `innerHTML`); an `httpOnly` cookie would need backend changes.
  - A new AA palette with dark mode instead of the React brown/pink one; the shell keeps the React structure.
- **AI mistakes.**
  - The agent put code from later features in the first commits (toast store, form errors, profile methods, links to unbuilt pages). Found by diffing each commit against a clean scaffold; each piece now lands with its first use.
  - `aria-atomic="true"` on the toast regions made screen readers repeat every visible toast. Removed.
- **Checks.** axe: 0 violations on home and 404 (light, dark, mobile). Keyboard path through the skip link verified.
- **Next.** Login and sign-up, domain helpers, catalog. Deploy before December 14.

## 2026-12-09 · Login, sign-up and domain helpers

- **Built.** Login and sign-up with Signal Forms, `guestGuard`, and tested nutrition and ISO week helpers.
- **Decisions.**
  - The submit button is never disabled: an invalid submit moves focus to the first invalid field. React disabled it without saying why.
  - The password checklist is built from the backend's pattern. The React one accepted "#", which the API then rejected.
  - Own ISO week maths in UTC instead of the `weeknumber` package, tested on 53-week years.
- **AI mistakes.** After an invalid submit, focus stayed on the button: the agent used the error's `formField`, which is optional. Found with a Playwright check; fixed with `fieldTree().focusBoundControl()`.
- **Stuck.** `mongodb-memory-server` could not start: Windows Smart App Control blocks its unsigned `mongod.exe`. The real API ran against MongoDB in Docker instead.
- **Checks.** Against the real API: wrong password, duplicate username, new account then login, logout, guard. axe: 0 violations on both forms.
- **Next.** Personal food catalog.

## 2026-12-10 · Auto-login and food catalog

- **Built.** Personal food catalog with search and a confirmed delete, `authGuard`, a CDK confirm dialog.
- **Flaw I found reviewing sign-up.** New users were sent to /login to type the credentials again. They are now logged in at once; if that login fails (rate limit), they land on /login with a notice, not a form error.
- **Decisions.**
  - The catalog is an `httpResource` keyed on the token: it reloads per user and empties on logout with no extra code.
  - Optimistic delete; on failure only that food is put back, not an old copy of the list.
  - The dialog warns that logged entries will count 0 kcal: the API does not cascade (checked on the real API).
- **AI mistakes.**
  - The search box's `aria-controls` pointed to a list that is not rendered when empty. Found with axe.
  - Food names were `h3` right under the `h1`. Found with axe on a filled catalog; now `h2`.
- **Checks.** Real API: guard redirect, search, Escape and confirm, forced 500 rollback, a second user sees no foods. axe: 0 violations (light, dark, mobile, open dialog). 21 unit tests.
- **Next.** Create and edit foods (moved from today), then the tracker state.

## 2026-12-11 · Editing foods, tracker core and a full review

- **Built.** Create and edit catalog foods. The core of the tracker, still without pages: state, totals and `TrackerStore`.
- **Full review.** Before the tracker pages, I had the agent review every commit so far. Found and fixed:
  - Login and sign-up could not be sent again after a server error.
  - Pressing Enter twice on Delete removed a food. The dialog now focuses Cancel.
  - Accessibility: keyboard focus lost in four places, input borders below 3:1 (axe does not check it), a spinner that blinked with reduced motion.
  - Weak tests: of 45 lines broken on purpose, the tests noticed 3. After adding 70 tests, they noticed all 33 of a second round.
- **Decisions.**
  - Screen = confirmed state + pending changes. If a request fails only its change goes away; restoring a copy would undo the others too.
  - Moving a food is create + delete, as the API has no move: if it fails halfway the food is duplicated, never lost.
- **AI mistakes.**
  - Editing a food lost the typed values halfway through a save: the API changes one nutrient per request, and each answer reset the form.
  - Requests waited in line per food, but each answer brings the whole week, so a late one could bring back a deleted food. Now they wait per week.
  - Changing the year during a request showed a week of the old year in the new one.
- **Checks.** Real API; axe: 0 violations on every page (light and dark); 127 unit tests.
- **Next.** Week, day and meal pages, then the deploy.

## 2026-12-12 · Week, day and meal pages

- **Built.** Shared form pieces (a field with its label and errors, a send button). Then the pages: weeks list and week, day with drag and drop between meals, and meal with an add-food form and a grams editor. After logging in, you go back to the page you asked for.
- **Decisions.**
  - The send button is never disabled while sending, only marked with `aria-disabled`: a disabled button loses the keyboard focus.
  - Drag and drop has no keyboard support, so each food also has a Move select and button. The selects never act alone: on Windows, the arrow keys already change a closed select.
- **Found and fixed.**
  - The API accepts week 2.5, and week 53 in years with 52. The form now checks both.
  - Meal and food names with only spaces got past `required`. Names are now tidied before they are checked.
  - "Not found" pages without an `<h1>` (axe).
- **AI mistakes.**
  - The "Move to" and "Copy to" selects acted on change, so one arrow key could copy a meal on the server.
  - Focus fell to `<body>` after deleting from a card, adding the 7th day or moving a food to another day. The last one was found by breaking the code on purpose.
  - The "moved" message for screen readers was read even when the move was refused.
- **Checks.** Real API in the browser, with real mouse dragging; axe: 0 violations, light and dark; 320 px wide; 193 unit tests, which noticed 57 of 58 lines broken on purpose.
- **Next.** Goals, charts and profile, then the deploy.

## 2026-12-13 · Goals, charts and profile

- **Built.** Daily goals with progress bars in the week and day views. Week charts (calories per day against the goal, energy split), each with a text summary and a data table. A profile page to edit name, username and password, or delete the account.
- **Decisions.**
  - Goals are saved in this browser, by the user id inside the token: the API has no field for them, and the username can change.
  - Only one wrapper imports Chart.js, so it ships with the week page alone. Its colours come from the CSS tokens and follow the system theme.
- **Found and fixed.**
  - The server logs showed the passwords sent from the profile, and the login limit also counted correct logins (the 6th login in an hour got a 429). Fixed in the backend, with tests.
  - Deleting the account left its goals in the browser.
- **AI mistakes.**
  - With one logged day the goal line disappeared. The first fix put the bars on the wrong axis, at half width; seen in the screenshots.
  - The profile form repeated two bugs already fixed in the other forms: a disabled send button and a server error that blocked sending again.
- **Checks.** Real API in the browser (goals, charts, profile, deleting the account); axe: 0 violations, light and dark; 320 px; 236 unit tests. Of 63 lines broken on purpose, 7 went unnoticed at first; tests were added until all 63 were caught.
- **Next.** Deploy (Render + Atlas), CI and README.

## 2026-12-14 · Deploy, CI and README

- **Built.** The app is live on Render (free tier): a static site and the API, with the data in MongoDB Atlas. The API runs with yesterday's two backend fixes. CI on GitHub Actions (format check, lint, tests, build), a README and an own favicon.
- **Decisions.**
  - One origin: the static site sends `/api/*` on to the API, so there is no CORS setup and no API URL in the bundle. It is written in `render.yaml`, so it can be rebuilt.
  - ESLint with the angular-eslint template accessibility rules, so CI also catches some accessibility mistakes.
- **Found.**
  - The login limit counts by IP, and on Render the API sees the proxy's IP: every user shares the same 20 attempts per 15 minutes. Enough for now; raising it is a one-line change in the backend.
  - The React repository's CI fails because its test database is a paused Atlas cluster. Not caused by this project.
- **AI mistakes.**
  - The first README draft still said requests wait per food and that server errors come back from the submit action. Both had changed.
  - The first browser script against the live site used the wrong labels and dialog role: the failures were in the script, not in the app.
- **Checks.** Live site in headless Chrome: sign-up, every page, creating, editing and deleting through `/api`, deleting the account; security headers present; deep links work after a refresh; axe: 0 violations. Lint, format check, 236 unit tests and the build, also from a clean `npm ci`.
- **Next.** Watch the first CI run on GitHub, and raise the login limit if more people use the app.

## 2026-12-18 · Better tests

- **Built.** The tests now find fields and buttons by their visible names, as a user would, and run axe-core on every page, dialog and message list. New tests for the form rules and their limits, "Try again" after a failed load, adding and editing in the catalog, logging out and closing messages. 306 tests (236 before).
- **Decisions.**
  - Measured the tests by breaking the code on purpose: 1046 small changes, one at a time. The old tests noticed 73%. Of the 279 they missed, 97 were things a user would see; only those got tests. The rest are texts, chart styles, or guards that cannot fail.
  - jsdom does not paint the page, so axe runs there without the colour contrast rule. Contrast stays in the real-browser checks.
- **Found and fixed.** Weak checks (`toBeDefined`, `toBeTruthy`), test data that one test could change for the next, and expected values worked out the same way the code works them out.
- **AI mistakes.**
  - The first run of broken-code checks covered the whole project and took 54 minutes. Now only the changed files are checked, in about 5 minutes.
  - A goals test read the goals only after saving them, so it passed even when saving did not update the screen.
  - A dialog focus test failed in jsdom, which does not focus the way a browser does. Checked in real Chrome (focus starts on "Cancel"); the test now checks the button order.
- **Checks.** Lint, format check, 306 unit tests and the build. The 97 missed changes run again: 96 are now noticed (the one left is a colour class), and a sample of 20 that the old tests noticed still is.
- **Next.** Keep each new test small, with the expected value written by hand.
