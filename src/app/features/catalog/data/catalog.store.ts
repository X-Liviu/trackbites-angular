import { HttpClient, httpResource } from '@angular/common/http';
import { computed, inject, Service } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { apiErrorMessage } from '../../../core/api/api-errors';
import { API_URL } from '../../../core/api/api-url';
import { AuthStore } from '../../../core/auth/auth.store';
import { NutrientKey, NutritionFacts } from '../../../domain/nutrition';
import { byName, CatalogFood } from './catalog.models';

const URL = `${API_URL}/my-aliments`;

/**
 * The personal food catalog. `httpResource` handles loading and error states and
 * refetches when the session changes; mutations then edit its value locally.
 */
@Service()
export class CatalogStore {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthStore);

  // Without a token the request is `undefined`: the resource stays idle and falls back
  // to `[]`, so the previous user's foods are gone as soon as they log out.
  private readonly resource = httpResource<CatalogFood[]>(
    () => (this.auth.token() ? URL : undefined),
    { defaultValue: [] },
  );

  readonly foods = computed(() =>
    this.resource.hasValue() ? [...this.resource.value()].sort(byName) : [],
  );
  readonly byId = computed(() => new Map(this.foods().map((food) => [food.id, food])));
  readonly isLoading = this.resource.isLoading;
  readonly errorMessage = computed(() =>
    this.resource.error()
      ? apiErrorMessage(this.resource.error(), 'Could not load your foods.')
      : null,
  );

  reload(): void {
    this.resource.reload();
  }

  async create(name: string, nutritionFacts: NutritionFacts): Promise<CatalogFood> {
    const food = await firstValueFrom(this.http.post<CatalogFood>(URL, { name, nutritionFacts }));
    this.resource.update((foods) => [...(foods ?? []), food]);
    return food;
  }

  /**
   * The API changes one nutrient per request, so only the changed ones are sent, one after
   * another. If one fails, the earlier ones are already saved and a retry sends only the rest.
   */
  async updateFacts(id: string, next: NutritionFacts): Promise<void> {
    const current = this.byId().get(id);
    if (!current) return;
    const changed = (Object.keys(next) as NutrientKey[]).filter(
      (key) => next[key] !== current.nutritionFacts[key],
    );
    for (const key of changed) {
      // Each response is the full updated food.
      const updated = await firstValueFrom(
        this.http.put<CatalogFood>(`${URL}/${id}`, { [key]: next[key] }),
      );
      this.replace(updated);
    }
  }

  /** Optimistic: the food disappears at once and comes back if the API refuses. */
  async remove(id: string): Promise<void> {
    const removed = this.byId().get(id);
    if (!removed) return;
    this.resource.update((foods) => (foods ?? []).filter((food) => food.id !== id));
    try {
      await firstValueFrom(this.http.delete(`${URL}/${id}`));
    } catch (error) {
      // Re-insert only this food, so other changes made meanwhile are kept.
      this.resource.update((foods) => [...(foods ?? []), removed]);
      throw error;
    }
  }

  private replace(food: CatalogFood): void {
    this.resource.update((foods) => (foods ?? []).map((f) => (f.id === food.id ? food : f)));
  }
}
