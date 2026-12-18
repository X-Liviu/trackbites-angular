# TrackBites (Angular)

[![CI](https://github.com/X-Liviu/trackbites-angular/actions/workflows/ci.yml/badge.svg)](https://github.com/X-Liviu/trackbites-angular/actions/workflows/ci.yml)

TrackBites is a calorie and macro tracker. You log what you eat as **week → day → meal → food**, using your own food catalog (nutrition facts per 100 g) or one-off foods (just kcal). Every meal, day and week shows its totals, compared with your daily goals and drawn as charts.

The app is for me: I track my own intake with it. It rebuilds the frontend of my earlier React version ([X-Liviu/calories-app](https://github.com/X-Liviu/calories-app)) in Angular 22 + TypeScript. No React code was carried over. The Express + MongoDB backend from that repository is reused and is not part of this repository; two bugs found during the port were fixed there (see [DEVLOG.md](DEVLOG.md)).

- **Live app:** https://trackbites.onrender.com (free tier: after 15 idle minutes the API sleeps, and the first request takes about a minute)
- **Proposal:** [PROPOSAL-Liviu_Deleanu.md](PROPOSAL-Liviu_Deleanu.md)
- **Development log:** [DEVLOG.md](DEVLOG.md)

## Features

| Area      | What it does                                                                                                                                      |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| Account   | Sign-up, login (JWT), protected routes that return you to the page you asked for, profile and password change, account deletion                   |
| My foods  | Catalog with search, create, edit and delete; validation follows the backend rules, plus sugars ≤ carbs and saturated fat ≤ fat                   |
| Weeks     | Year selector, week-number search, create a week (suggests the current ISO week, rejects duplicates and week 53 in 52-week years)                 |
| Week view | Days with totals, the week against the daily goals × logged days, a kcal-per-day bar chart with the goal line and a macro energy split doughnut   |
| Day view  | Meals as drop lists: drag a food to another meal, or use its "Move to" select (keyboard alternative); copy a meal to another day; cheat-meal mark |
| Meal view | Add a food from the catalog (grams, with a kcal and macro preview) or a one-off food (kcal); edit the grams in place                              |
| Goals     | Daily kcal, protein, carbs and fat; shows how many kcal the macros add up to                                                                      |

Every request has a loading state, an empty state and an error state with "Try again". Changes to foods and meals are **optimistic**: totals change at once and go back, with a message, if the server refuses. Each chart has a text summary and a table with the same data.

## The hard part: optimistic updates on a nested tree

Moving a food from one meal to another changes two meal totals, one or two day totals, the week total, the goal bars and the charts at once. The screen changes before the API answers, and a failed request must undo exactly its own change. The code lives in [`features/tracker/data`](src/app/features/tracker/data).

1. **Flat state** ([tracker.models.ts](src/app/features/tracker/data/tracker.models.ts)). The nested week tree from the API is stored as one map per level, keyed by id, with parent ids. A logged food is a typed union (`catalog` by grams | `custom` by kcal), so "both fields set" cannot happen.
2. **Derived totals** ([tracker-totals.ts](src/app/features/tracker/data/tracker-totals.ts)). One pass computes every food, meal, day and week total inside a `computed()`. Nothing is stored twice. Catalog edits reach past logs because totals read the live catalog.
3. **Confirmed state + pending patches** ([tracker.store.ts](src/app/features/tracker/data/tracker.store.ts)). The screen shows `confirmed` (the last server state, held by an `httpResource`) with the pending patches applied on top. A failed request only drops its own patch, so it cannot undo another change that succeeded meanwhile (restoring a saved copy would).
4. **One queue per week** ([keyed-queue.ts](src/app/features/tracker/data/keyed-queue.ts)). The API answers most changes with the whole week, so the requests of one week go one at a time, in order. Otherwise a late answer could bring back a food that was just deleted.
5. **Move = create + delete.** The API has no move endpoint, so a moved food gets a new id. A map from old to new ids lets requests queued with the old id reach it. A failed move reloads the year, because the server may be half-changed.

[tracker.store.spec.ts](src/app/features/tracker/data/tracker.store.spec.ts) tests each of these guarantees against `HttpTestingController`.

## Tech stack and why

| Choice                                                                        | Why                                                                                       |
| ----------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| Angular 22, standalone components, signals, zoneless, `OnPush` by default     | Recommended in class; learning Angular properly is the goal                               |
| TypeScript strict + `strictTemplates`                                         | Required; the typed union removes a real bug risk from the React version                  |
| Own signal stores (`@Service`, `signal`, `computed`, `linkedSignal`), no NgRx | One 4-level tree does not need NgRx's boilerplate, and every line can be explained        |
| Signal Forms (`@angular/forms/signals`)                                       | Schema validation, typed fields, server errors shown under the form until the next edit   |
| `httpResource`                                                                | Loading, error and value states for every GET; loads again when the session changes       |
| Angular CDK (DragDrop, Dialog)                                                | Drag and drop, and accessible dialogs (focus trap, Escape, focus return)                  |
| Chart.js behind one wrapper component                                         | Only the parts used are bundled, and only with the week page; colours from the CSS tokens |
| Vitest, ESLint (angular-eslint), Prettier                                     | Angular CLI's default test runner; lint includes the template accessibility rules         |

## Project structure

```
src/app
├─ core/          session, auth interceptor and guards, API errors, notifications
├─ domain/        pure helpers: nutrition maths, ISO-8601 weeks
├─ features/
│  ├─ auth/       login, sign-up, shared account rules
│  ├─ catalog/    data/ (store, models) + ui/ (food form, item) + page
│  ├─ tracker/    data/ (state, totals, queue, store) + ui/ + weeks/week/day/meal pages
│  ├─ goals/      goals store and page
│  └─ profile/, home/, not-found/
├─ layout/        header, toasts
└─ shared/        reusable UI (async states, chart, dialog, breadcrumbs, goal bars) and form helpers
```

## Running locally

1. Start the backend from [X-Liviu/calories-app](https://github.com/X-Liviu/calories-app/tree/main/backend) with `MONGODB_URI`, `SECRET` and `PORT=3001` in its `.env`. Its default port is 7001, and this app's dev proxy expects 3001.
2. In this repository:

```bash
npm install
npm start          # http://localhost:4200, /api is sent to http://localhost:3001
```

| Command                | What it does                                              |
| ---------------------- | --------------------------------------------------------- |
| `npm run test:ci`      | Runs the 306 unit and component tests once                |
| `npm test`             | Runs the same tests in watch mode                         |
| `npm run lint`         | ESLint on the TypeScript and the templates                |
| `npm run format:check` | Prettier check                                            |
| `npm run build`        | Production build into `dist/calories-app-angular/browser` |

The component tests find fields and buttons by their visible names, as a user would, and run axe-core on every page and dialog. jsdom does not paint the page, so colour contrast is checked in a real browser instead.

[CI](.github/workflows/ci.yml) runs the format check, lint, tests and build on every push to `main` and on every pull request.

## Deployment

Both parts run on Render's free tier, and the data is in MongoDB Atlas.

- **Frontend:** a static site described in [render.yaml](render.yaml) (a Render Blueprint). It builds with `npm run build` and serves `dist/calories-app-angular/browser`.
- **API:** a Render web service that runs the backend repository, at https://trackbites-api.onrender.com. Its `MONGODB_URI` and `SECRET` are set in Render's dashboard, never in a repository.
- **One origin:** the static site sends `/api/*` on to the API and every other path to `index.html`. The app only calls the relative path `/api`, so there is no CORS setup and no API URL in the bundle, and deep links survive a refresh.
- **Cold starts:** while the API wakes up, the pages show their loading state; if the request fails, the error says the server may be waking up.

## AI usage

| Tool                                                                                               | Used for                                                                                                                                                                 |
| -------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Claude Code (Claude Opus 5.5) in VS Code, with the project instruction file [CLAUDE.md](CLAUDE.md) | Drafting and shortening the proposal; writing code, tests, styles, CI and these docs at my request; browser checks with Playwright and axe-core against the real backend |
| Angular CLI MCP server ([.mcp.json](.mcp.json))                                                    | Version-specific Angular 22 best practices for the agent                                                                                                                 |

Where the AI got things wrong, how it was noticed and how it was fixed is in [DEVLOG.md](DEVLOG.md).
