import { HttpClient, httpResource } from '@angular/common/http';
import { computed, inject, linkedSignal, Service, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { apiErrorMessage } from '../../../core/api/api-errors';
import { API_URL } from '../../../core/api/api-url';
import { AuthStore } from '../../../core/auth/auth.store';
import { NotificationStore } from '../../../core/notifications/notification.store';
import { isoWeekOf } from '../../../domain/iso-week';
import { CatalogStore } from '../../catalog/data/catalog.store';
import { KeyedQueue } from './keyed-queue';
// Imported as a group: several functions have the same name as a method of the store.
import * as trackerState from './tracker-state';
import { compareDays, computeTotals } from './tracker-totals';
import { asNewFood, newFoodBody, normalizeWeeks, WeekDto } from './tracker.dto';
import { Day, EMPTY_STATE, LoggedFood, Meal, NewFood, TrackerState } from './tracker.models';

const URL = `${API_URL}/weeks`;
const YEAR_KEY = 'trackbites.year';

/** The year the user chose last time, or the current one. */
function readStoredYear(): number {
  try {
    const stored = Number(localStorage.getItem(YEAR_KEY));
    if (Number.isInteger(stored) && stored >= 2000 && stored <= 2100) return stored;
  } catch {
    // The browser blocks the storage: use the current year.
  }
  return isoWeekOf(new Date()).year;
}

/** A change already visible on screen that the server has not confirmed yet. */
interface Patch {
  id: number;
  apply: (state: TrackerState) => TrackerState;
}

/** Everything `mutate` needs to make one change. */
interface Mutation<T> {
  /** Id of the item that changes. */
  itemId: string;
  /** If given, the change is shown at once, without waiting for the server. */
  optimistic?: (state: TrackerState) => TrackerState;
  request: () => Promise<T>;
  /** Saves the server's answer in the state. */
  onSuccess: (result: T) => void;
  errorMessage: string;
  /** Load the year again on error, for changes with several requests: some may have worked. */
  resyncOnError?: boolean;
}

/** One option of the "Move to" menu. */
export interface MealOption {
  mealId: string;
  label: string;
}

/**
 * The weeks, days, meals and foods of one year.
 *
 * Some changes are optimistic: the user sees them at once, before the server confirms them.
 * To do that there are two layers:
 *   - `confirmed`: what the server has.
 *   - `patches`: the changes still waiting for an answer.
 * The screen shows `state`, which is `confirmed` with the patches applied on top. If a request
 * fails, only its own patch is removed, so the other changes stay.
 */
@Service()
export class TrackerStore {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthStore);
  private readonly catalog = inject(CatalogStore);
  private readonly notifications = inject(NotificationStore);

  private readonly queue = new KeyedQueue();
  /** Moving a food gives it a new id. This maps the old id to the new one. */
  private readonly movedIds = new Map<string, string>();
  private nextPatchId = 1;

  private readonly _year = signal(readStoredYear());
  readonly year = this._year.asReadonly();

  /** What to load. It is a new object each time the year or the user changes. */
  private readonly request = computed(() =>
    this.auth.token() ? { url: URL, params: { year: this._year() } } : undefined,
  );
  /** Loads the year from the API, and again when `request` changes. */
  private readonly resource = httpResource<TrackerState>(this.request, {
    parse: normalizeWeeks,
    defaultValue: EMPTY_STATE,
  });

  // Both start from zero when the user logs in or out.
  private readonly patches = linkedSignal<string | null, readonly Patch[]>({
    source: this.auth.token,
    computation: () => [],
  });
  /** How many requests each item is waiting for. */
  private readonly pendingCounts = linkedSignal<string | null, ReadonlyMap<string, number>>({
    source: this.auth.token,
    computation: () => new Map(),
  });

  private readonly confirmed = computed(() =>
    this.resource.hasValue() ? this.resource.value() : EMPTY_STATE,
  );

  readonly state = computed(() =>
    this.patches().reduce((state, patch) => patch.apply(state), this.confirmed()),
  );
  readonly totals = computed(() => {
    // Until the catalog has loaded, use the nutrition facts that came with the weeks.
    const catalogLoaded = !this.catalog.isLoading() && !this.catalog.errorMessage();
    return computeTotals(this.state(), catalogLoaded ? this.catalog.byId() : null);
  });
  /** Newest week first. */
  readonly weeks = computed(() =>
    Object.values(this.state().weeks).sort((a, b) => b.numberWeek - a.numberWeek),
  );
  readonly isLoading = this.resource.isLoading;
  readonly errorMessage = computed(() =>
    this.resource.error()
      ? apiErrorMessage(this.resource.error(), 'Could not load your weeks.')
      : null,
  );

  setYear(year: number): void {
    this._year.set(year);
    try {
      localStorage.setItem(YEAR_KEY, String(year));
    } catch {
      // The browser blocks the storage: the year will not be remembered.
    }
  }

  reload(): void {
    this.resource.reload();
  }

  /** True while the item has a change waiting for the server. */
  isPending(id: string): boolean {
    return this.pendingCounts().has(id);
  }

  // ---- Reading the state -------------------------------------------------
  // The `filter` calls tell TypeScript that no item is undefined.

  daysOf(weekId: string): Day[] {
    const state = this.state();
    return (state.weeks[weekId]?.dayIds ?? [])
      .map((id) => state.days[id])
      .filter((day): day is Day => !!day)
      .sort(compareDays);
  }

  mealsOf(dayId: string): Meal[] {
    const state = this.state();
    return (state.days[dayId]?.mealIds ?? [])
      .map((id) => state.meals[id])
      .filter((meal): meal is Meal => !!meal);
  }

  foodsOf(mealId: string, state = this.state()): LoggedFood[] {
    return (state.meals[mealId]?.foodIds ?? [])
      .map((id) => state.foods[id])
      .filter((food): food is LoggedFood => !!food);
  }

  /** Every meal of a week, as "Tuesday · Dinner". */
  mealOptionsIn(weekId: string): MealOption[] {
    return this.daysOf(weekId).flatMap((day) =>
      this.mealsOf(day.id).map((meal) => ({
        mealId: meal.id,
        label: `${day.name} · ${meal.name}`,
      })),
    );
  }

  // ---- Weeks and days ----------------------------------------------------
  // Creating something is never optimistic: its id comes from the server.

  /** Returns the id of the new week, or null if it could not be created. */
  async createWeek(numberWeek: number): Promise<string | null> {
    const year = this._year();
    const week = await this.mutate({
      itemId: `year-${year}`,
      request: () => this.post(URL, { numberWeek, year }),
      onSuccess: (created) => this.saveWeek(created),
      errorMessage: `Could not create week ${numberWeek}.`,
    });
    return week?.id ?? null;
  }

  /** Like the other delete methods, returns whether it worked. */
  async deleteWeek(weekId: string): Promise<boolean> {
    const result = await this.mutate({
      itemId: weekId,
      optimistic: (state) => trackerState.removeWeek(state, weekId),
      request: () => firstValueFrom(this.http.delete(`${URL}/${weekId}`)),
      onSuccess: () => this.commit((state) => trackerState.removeWeek(state, weekId)),
      errorMessage: 'Could not delete the week.',
    });
    // A delete that works answers null. Only an error gives undefined.
    return result !== undefined;
  }

  /** Returns the id of the new day, or null if it could not be created. */
  async createDay(weekId: string, name: string): Promise<string | null> {
    const week = await this.mutate({
      itemId: weekId,
      request: () => this.post(`${URL}/${weekId}`, { name }),
      onSuccess: (updated) => this.saveWeek(updated),
      errorMessage: `Could not add ${name}.`,
    });
    // The API may change upper and lower case ("monday" → "Monday").
    return week?.days.find((day) => day.name.toLowerCase() === name.toLowerCase())?.id ?? null;
  }

  async deleteDay(dayId: string): Promise<boolean> {
    const result = await this.mutate({
      itemId: dayId,
      optimistic: (state) => trackerState.removeDay(state, dayId),
      request: () => firstValueFrom(this.http.delete(this.dayUrl(dayId))),
      onSuccess: () => this.commit((state) => trackerState.removeDay(state, dayId)),
      errorMessage: 'Could not delete the day.',
    });
    return result !== undefined;
  }

  // ---- Meals -------------------------------------------------------------

  /** Returns the id of the new meal, or null if it could not be created. */
  async createMeal(dayId: string, name: string): Promise<string | null> {
    if (this.hasMealNamed(dayId, name)) {
      this.notifications.error(`This day already has a meal called ${name}.`);
      return null;
    }
    const week = await this.mutate({
      itemId: dayId,
      request: () => this.post(this.dayUrl(dayId), { name }),
      onSuccess: (updated) => this.saveWeek(updated),
      errorMessage: `Could not add ${name}.`,
    });
    return week ? this.findMealId(week, dayId, name) : null;
  }

  async deleteMeal(mealId: string): Promise<boolean> {
    const result = await this.mutate({
      itemId: mealId,
      optimistic: (state) => trackerState.removeMeal(state, mealId),
      request: () => firstValueFrom(this.http.delete(this.mealUrl(mealId))),
      onSuccess: () => this.commit((state) => trackerState.removeMeal(state, mealId)),
      errorMessage: 'Could not delete the meal.',
    });
    return result !== undefined;
  }

  async setCheat(mealId: string, cheat: boolean): Promise<void> {
    await this.mutate({
      itemId: mealId,
      optimistic: (state) => trackerState.setCheat(state, mealId, cheat),
      request: () => firstValueFrom(this.http.put<WeekDto>(this.mealUrl(mealId), { cheat })),
      onSuccess: (updated) => this.saveWeek(updated),
      errorMessage: 'Could not update the meal.',
    });
  }

  /** Copies a meal to another day. The API cannot copy, so it is done step by step. */
  async copyMeal(mealId: string, targetDayId: string): Promise<boolean> {
    const meal = this.state().meals[mealId];
    if (!meal) return false;
    if (this.hasMealNamed(targetDayId, meal.name)) {
      this.notifications.error(`That day already has a meal called ${meal.name}.`);
      return false;
    }
    const result = await this.mutate({
      itemId: targetDayId,
      request: async () => {
        const foods = this.foodsOf(mealId, this.confirmed());
        const cheat = this.confirmed().meals[mealId]?.cheat;
        const dayUrl = this.dayUrl(targetDayId);
        let week = await this.post(dayUrl, { name: meal.name });
        const newMealId = this.findMealId(week, targetDayId, meal.name);
        if (!newMealId) throw new Error('The copied meal was not found');
        const newMealUrl = `${dayUrl}/${newMealId}`;
        for (const food of foods) {
          week = await this.post(newMealUrl, newFoodBody(asNewFood(food)));
        }
        // A new meal is never a cheat meal: the API only lets us mark it afterwards.
        if (cheat) week = await firstValueFrom(this.http.put<WeekDto>(newMealUrl, { cheat }));
        return week; // The last answer already has the whole meal.
      },
      onSuccess: (updated) => this.saveWeek(updated),
      errorMessage: `Could not copy ${meal.name}.`,
      resyncOnError: true,
    });
    return result !== undefined;
  }

  // ---- Foods -------------------------------------------------------------
  // `currentId` gives the id to use now, in case the food was moved while the request waited.

  async addFood(mealId: string, food: NewFood): Promise<boolean> {
    if (this.hasFoodNamed(mealId, food.name)) {
      this.notifications.error(`This meal already has ${food.name}.`);
      return false;
    }
    const result = await this.mutate({
      itemId: mealId,
      request: () => this.post(this.mealUrl(mealId), newFoodBody(food)),
      onSuccess: (updated) => this.saveWeek(updated),
      errorMessage: `Could not add ${food.name}.`,
    });
    return result !== undefined;
  }

  async setGrams(foodId: string, grams: number): Promise<void> {
    await this.mutate({
      itemId: foodId,
      optimistic: (state) => trackerState.setGrams(state, this.currentId(foodId), grams),
      request: () =>
        firstValueFrom(this.http.put<WeekDto>(this.foodUrl(this.currentId(foodId)), { grams })),
      onSuccess: (updated) => this.saveWeek(updated),
      errorMessage: 'Could not change the grams.',
    });
  }

  async deleteFood(foodId: string): Promise<void> {
    await this.mutate({
      itemId: foodId,
      optimistic: (state) => trackerState.removeFood(state, this.currentId(foodId)),
      request: () => firstValueFrom(this.http.delete(this.foodUrl(this.currentId(foodId)))),
      onSuccess: () =>
        this.commit((state) => trackerState.removeFood(state, this.currentId(foodId))),
      errorMessage: 'Could not delete the food.',
    });
  }

  /**
   * Moves a food to another meal. The API cannot move, so it creates the food in the new meal
   * and then deletes the old one. In that order, if one fails, the food is never lost.
   */
  async moveFood(foodId: string, targetMealId: string): Promise<void> {
    const food = this.state().foods[this.currentId(foodId)];
    if (!food || food.mealId === targetMealId) return;
    if (this.hasFoodNamed(targetMealId, food.name)) {
      this.notifications.error(`The target meal already has ${food.name}.`);
      return;
    }
    await this.mutate({
      itemId: foodId,
      optimistic: (state) => trackerState.moveFood(state, this.currentId(foodId), targetMealId),
      request: async () => {
        const oldId = this.currentId(foodId);
        // Read it now and not before: an earlier request may have changed its grams.
        const current = this.confirmed().foods[oldId];
        if (!current) throw new Error('Food not found');
        const oldUrl = this.foodUrl(oldId);
        const week = await this.post(this.mealUrl(targetMealId), newFoodBody(asNewFood(current)));
        await firstValueFrom(this.http.delete(oldUrl));
        return { week, oldId };
      },
      onSuccess: ({ week, oldId }) =>
        this.commit((state) => {
          const next = trackerState.removeFood(trackerState.mergeWeek(state, week), oldId);
          const newId = trackerState.findFoodByName(next, targetMealId, food.name);
          if (newId) this.movedIds.set(oldId, newId);
          return next;
        }),
      errorMessage: `Could not move ${food.name}.`,
      resyncOnError: true,
    });
  }

  // ---- Internals ---------------------------------------------------------

  /**
   * Makes one change: shows it, sends the request, and then saves the answer or, if it failed,
   * takes the change back and tells the user. Returns undefined if it failed.
   */
  private async mutate<T>(mutation: Mutation<T>): Promise<T | undefined> {
    const patchId = this.nextPatchId++;
    const apply = mutation.optimistic;
    if (apply) this.patches.update((patches) => [...patches, { id: patchId, apply }]);
    this.changePending(mutation.itemId, +1);
    const request = this.request();
    try {
      const weekId = this.weekIdOf(this.currentId(mutation.itemId));
      const result = await this.queue.run(weekId, mutation.request);
      // If the user changed the year or logged out while waiting, this answer is for data that is
      // no longer on screen.
      if (this.request() === request) mutation.onSuccess(result);
      return result;
    } catch (error) {
      const reason = apiErrorMessage(error, '');
      this.notifications.error(
        reason ? `${mutation.errorMessage} ${reason}` : mutation.errorMessage,
      );
      if (mutation.resyncOnError) this.resource.reload();
      return undefined;
    } finally {
      // The patch goes away in both cases. On success `confirmed` already has the change, and
      // Angular has not drawn the screen in between, so nothing flickers.
      this.patches.update((patches) => patches.filter((patch) => patch.id !== patchId));
      this.changePending(mutation.itemId, -1);
    }
  }

  /** Changes the confirmed state. */
  private commit(change: (state: TrackerState) => TrackerState): void {
    // If the last load failed, there is no state to change.
    if (!this.resource.hasValue()) return;
    const wasLoading = this.resource.isLoading();
    this.resource.set(change(this.resource.value()));
    // `set` stops a load in progress, so it has to start again.
    if (wasLoading) this.resource.reload();
  }

  /** The API answers most changes with the whole week. */
  private saveWeek(week: WeekDto): void {
    this.commit((state) => trackerState.mergeWeek(state, week));
  }

  private changePending(key: string, change: number): void {
    this.pendingCounts.update((counts) => {
      const next = new Map(counts);
      const count = (next.get(key) ?? 0) + change;
      if (count > 0) next.set(key, count);
      else next.delete(key);
      return next;
    });
  }

  /**
   * The week an item belongs to, going up from the food to its meal, its day and its week.
   * Requests of the same week wait for each other: each answer brings the whole week, so an old
   * answer arriving late would undo a newer change on screen.
   */
  private weekIdOf(id: string): string {
    const { days, meals, foods } = this.confirmed();
    const meal = meals[foods[id]?.mealId ?? id];
    const day = days[meal?.dayId ?? id];
    return day?.weekId ?? id; // Not a food, a meal or a day: it already is a week.
  }

  /** The current id of a food. A loop, because it may have been moved several times. */
  private currentId(id: string): string {
    let current = id;
    let next = this.movedIds.get(current);
    while (next) {
      current = next;
      next = this.movedIds.get(current);
    }
    return current;
  }

  private hasMealNamed(dayId: string, name: string): boolean {
    return this.mealsOf(dayId).some((meal) => meal.name.toLowerCase() === name.toLowerCase());
  }

  private hasFoodNamed(mealId: string, name: string): boolean {
    return this.foodsOf(mealId).some((food) => food.name.toLowerCase() === name.toLowerCase());
  }

  private findMealId(week: WeekDto, dayId: string, name: string): string | null {
    const day = week.days.find((d) => d.id === dayId);
    return day?.meals.find((meal) => meal.name === name)?.id ?? null;
  }

  // The URLs use `confirmed` and not `state`: they must point to what the server has.

  private dayUrl(dayId: string): string {
    const day = this.confirmed().days[dayId];
    if (!day) throw new Error('Day not found');
    return `${URL}/${day.weekId}/${dayId}`;
  }

  private mealUrl(mealId: string): string {
    const path = trackerState.mealPath(this.confirmed(), mealId);
    if (!path) throw new Error('Meal not found');
    return `${URL}/${path.weekId}/${path.dayId}/${mealId}`;
  }

  private foodUrl(foodId: string): string {
    const food = this.confirmed().foods[foodId];
    if (!food) throw new Error('Food not found');
    return `${this.mealUrl(food.mealId)}/${foodId}`;
  }

  private post(url: string, body: object): Promise<WeekDto> {
    return firstValueFrom(this.http.post<WeekDto>(url, body));
  }
}
