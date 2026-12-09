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
