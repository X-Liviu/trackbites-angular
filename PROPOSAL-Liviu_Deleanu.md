# TrackBites (Angular) — Project Proposal

**Author:** Liviu Deleanu · **Date:** November 17, 2026

**Summary:** TrackBites is a calorie and macro tracker that I use for my own nutrition. I will rebuild its frontend from scratch in Angular 22 + TypeScript. I will also extend it with goals, charts, drag-and-drop logging and optimistic updates. The hard part is keeping a 4-level data tree and all its derived totals correct while updating the UI before the server answers.

## 1. What I'm building and who it's for

TrackBites lets a user log what they eat in a fixed hierarchy: **week → day → meal → food**. Foods come from a personal catalog (with nutrition facts per 100 g) or are entered once for a single meal.

**Who it's for: me.** I track my own calorie intake, and the app will run on my real food catalog and meal logs. Because the app is built around my own data and habits, every feature has to answer a real need of mine.

**Prior work, disclosed up front:** I built a first version of TrackBites in React between August 2025 and May 2026. It is plain JavaScript with Redux + Thunk, and it was never deployed. It has about 50 commits and 43 dev-journal entries, and I will link its repository in the README. This project is not a translation of that code:

- React hooks, reducers and JSX don't carry over to Angular. Every screen is redesigned with standalone components, signals, Signal Forms, functional guards and interceptors.
- The state layer is designed from zero (see *The hard part*). It also fixes problems I logged in the React version but never solved.
- About half of the must-have features below don't exist in the React version.
- Only the backend is reused, and the backend is not graded.

## 2. Key features

### Must have

**Rebuilt and improved from the React version**

- Sign-up, JWT login, protected routes, profile editing and account deletion.
- Personal food catalog: create, edit, delete and search foods with 8 nutrition facts per 100 g.
- Logging hierarchy with parameterised, lazy-loaded routes: `/weeks`, `/weeks/:weekId`, `/weeks/:weekId/:dayId`, `/weeks/:weekId/:dayId/:mealId`.
- Adding a food either from the catalog (by grams) or as a one-off custom entry (by kcal).
- Year filter and live week search.

**New in this version**

- Protein, carb and fat totals at meal, day and week level. The React version only computes kcal.
- Daily calorie and macro goals, with progress bars per day.
- Dashboard with charts: kcal per day across a week, macro split, and goal vs. actual. Each chart also has a table alternative for screen readers.
- Drag and drop of foods between meals, plus "copy meal to another day". Both have a keyboard alternative through a menu.
- Optimistic updates with rollback and a clear error message when a request fails.
- Loading, empty and error states for every asynchronous view.
- Mobile-first responsive layout, keyboard navigation and labelled forms, checked with AXE.
- Deployed frontend and API.

### Nice to have

- Food search and barcode scanning with the phone camera, through the public Open Food Facts API, to import nutrition facts instead of typing them.
- Meal templates, for example "my usual breakfast" added in one step.
- CSV export of a week.
- Dark mode.

## 3. Technologies and why

| Area | Choice | Why (and what I rejected) |
| --- | --- | --- |
| Framework | Angular 22 (standalone, zoneless) | Recommended in class, and learning it in depth is my main goal. |
| Language | TypeScript, strict mode | Required. A typed union also fixes a real bug risk from React: a logged food could have both a catalog reference and custom kcal. |
| State | My own store services built on `signal`, `computed` and `linkedSignal` | The domain is one tree of 4 levels. NgRx SignalStore would add boilerplate I don't need, and with my own store I can explain every line. |
| Forms | Signal Forms (`@angular/forms/signals`) | Signal-based, type-safe and schema-validated, matching the rest of the app. I rejected template-driven forms because they are harder to test. |
| HTTP | `HttpClient`, `httpResource`, functional interceptors | `httpResource` gives loading, error and value states without hand-written flags. An interceptor attaches the JWT and handles 401 errors in one place. |
| UI behaviour | Angular CDK (DragDrop, Dialog, A11y) | Maintained by the Angular team, with focus management and keyboard support built in. |
| Charts | Chart.js, wrapped in one chart component | Small and well documented. The wrapper keeps the library out of feature components, so it can be swapped later. |
| Tests | Vitest + Angular testing utilities | Default test runner in the Angular CLI. Used for unit tests on the store and calculations, and component tests on key forms. |
| Hosting and CI | Netlify (frontend, SPA fallback), Render (API), MongoDB Atlas, GitHub Actions | Free tiers, automatic deploys from `main`, and deep links still work after a refresh. CI runs lint, tests and build on every push. |

## 4. The hard part

**Optimistic updates on a nested data tree with derived totals.**

When I move a food from Tuesday's lunch to Wednesday's dinner, the following all change at once: two meal totals, two day totals, the week total, the goal bars and the charts. The UI should update immediately, not after the API answers. If the request fails, every value must return exactly to its previous state, and the user must see why. In the React version I avoided this problem: every change waited for the server. In my dev journal I logged redundant API calls and fragile calorie calculations (`if` checks deciding between catalog and custom foods) as open problems.

**Why it is hard:** the state is nested 4 levels deep, and many values are derived from it. Requests can fail or overlap. A rollback must not undo a later change that did succeed.

**How I plan to approach it:**

1. **Normalise the tree.** Weeks, days, meals and foods live in flat maps keyed by id, with parent ids. Moving a food changes one field, not a deep copy.
2. **Derive, don't store.** Every total (kcal and macros per meal, day and week), every goal progress bar and all chart data come from `computed()` signals. Nothing is stored twice, so nothing can drift out of sync.
3. **One mutation helper.** It takes a snapshot of the affected entities, applies the change, calls the API, and then either confirms with the server's response or restores the snapshot and shows an error. Every feature uses this helper instead of its own logic.
4. **Overlapping requests.** Mutations on the same item are queued, so two quick moves can't leave a stale state.
5. **Verification.** Unit tests cover the total calculations (catalog vs. custom foods, grams), the rollback after a failed request, and the overlapping-moves case. These tests are the "meaningful tests" of the project.

**What I don't know yet:** whether moving a food needs a new backend endpoint or can be a delete + create, and how CDK drag and drop behaves across meals shown on the same screen. I will prototype both before the checkpoint.

## 5. Where the data comes from

- **API:** my own REST API from the React version (Node.js, Express, MongoDB Atlas, JWT auth), already covered by Jest + Supertest tests. It will be hosted on Render, so the deployed frontend never calls `localhost`.
- **Data model:** User; catalog food (name + 8 nutrition facts per 100 g); Week (number, year); Day; Meal (name, cheat flag); logged food (name snapshot, grams, and either a catalog reference or custom kcal).
- **Real data:** my own food catalog and my own logged weeks. There are no AI-generated placeholder records.
- **Expected backend changes** (not graded, but needed): a field for daily goals, possibly a "move food" endpoint, and CORS limited to the deployed frontend.
- **Known limitation:** the Render free tier sleeps after inactivity, so the first request can take 30–50 s. The app will show a clear loading state for it.

## 6. How the project covers the required elements

| Requirement | How TrackBites meets it |
| --- | --- |
| 5–7+ reusable components | Week list, day card, meal card, food row, food form, catalog table, goal progress bar, chart wrapper, confirm dialog, notification toast, breadcrumb |
| Routing with parameters | `/weeks/:weekId/:dayId/:mealId`, lazy-loaded feature routes, auth guards |
| State management, justified | Own signal-based store (see sections 3 and 4) |
| Responsive design | Mobile-first layout; a different layout for the week view on phones |
| Loading, empty and error states | `httpResource` states in every async view, and rollback messages for failed mutations |
| Accessibility | Semantic HTML, keyboard alternative to drag and drop, labelled forms, AXE checks |
| Automated tests | Store, totals, rollback and key form validation (more than the generated `should create` tests) |
| Interaction beyond forms | Drag and drop, live filtering, charts |
| Real data | My own API with my own logs |
| Hosting | Netlify + Render, SPA fallback configured |

## 7. Plan and process

| Milestone | Date | Goal |
| --- | --- | --- |
| Set-up | Nov 18–27 | Angular project, CI pipeline, backend deployed on Render, routing skeleton |
| **Checkpoint** | **Dec 14** | Auth, weeks/days/meals screens with real data, frontend deployed; first prototype of the store and one drag-and-drop list |
| Final | Dec 27 | Catalog, full store with optimistic updates, goals, charts, change request, tests, accessibility pass, README and DEVLOG |

**Process:**

- **Git:** small commits per feature from day one. Each message says what changed and why. AI-generated code is committed in reviewable pieces, never as one dump.
- **DEVLOG.md:** an entry every 2–3 days, with decisions, rejected alternatives, AI mistakes and dead ends. I already kept a 43-entry dev journal for the React version, so this continues an existing habit.
- **AI usage:** I use Claude Code with a project instruction file (`CLAUDE.md`), which is committed. The README will list every AI tool and what I used it for. I review every change and must be able to explain it.
- **Change request:** feature folders and a single store layer are meant to absorb a new requirement without touching every component. I will document the approach in the DEVLOG.

**Main risks:**

- The timeline is short.
  - **Mitigation:** the nice-to-haves stay optional, and the hard part is prototyped before the checkpoint.
- Signal Forms and `httpResource` are new to me.
  - **Mitigation:** I will build them first on the simplest screen (the catalog).
