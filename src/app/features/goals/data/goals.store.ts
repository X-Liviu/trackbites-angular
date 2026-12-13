import { computed, inject, linkedSignal, Service } from '@angular/core';
import { AuthStore } from '../../../core/auth/auth.store';
import { tokenUserId } from '../../../core/auth/token-user-id';
import { Totals } from '../../../domain/nutrition';

/** Targets for one day, with the same fields as Totals so they can be compared. */
export type Goals = Totals;

export const DEFAULT_GOALS: Goals = { kcal: 2000, protein: 120, carbs: 230, fat: 70 };

// By user id and not by username: the username can be changed in the profile.
const keyFor = (userId: string) => `trackbites.goals.${userId}`;

function isGoals(value: unknown): value is Goals {
  if (typeof value !== 'object' || value === null) return false;
  const record = value as Record<string, unknown>;
  return (['kcal', 'protein', 'carbs', 'fat'] as const).every(
    (key) => typeof record[key] === 'number' && record[key] >= 0,
  );
}

function readGoals(userId: string | null): Goals | null {
  if (!userId) return null;
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(keyFor(userId)) ?? 'null');
    return isGoals(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

/**
 * Daily goals, saved per user in this browser. The API has no field for them, and changing the
 * API was out of scope: moving them there later would only change this store.
 */
@Service()
export class GoalsStore {
  private readonly auth = inject(AuthStore);

  private readonly userId = computed(() => tokenUserId(this.auth.token()));
  /** Read again when another user logs in. */
  private readonly saved = linkedSignal(() => readGoals(this.userId()));

  readonly goals = computed(() => this.saved() ?? DEFAULT_GOALS);

  save(goals: Goals): void {
    const userId = this.userId();
    if (!userId) return;
    this.saved.set(goals);
    try {
      localStorage.setItem(keyFor(userId), JSON.stringify(goals));
    } catch {
      // The browser blocks the storage: the goals last until the page is reloaded.
    }
  }

  /** Removes the user's goals from this browser, when the account is deleted. */
  forget(): void {
    const userId = this.userId();
    if (!userId) return;
    this.saved.set(null);
    try {
      localStorage.removeItem(keyFor(userId));
    } catch {
      // The browser blocks the storage: nothing was saved there.
    }
  }
}
