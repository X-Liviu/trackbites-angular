import { HttpClient, httpResource } from '@angular/common/http';
import { computed, inject, Service } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { apiErrorMessage } from '../../../core/api/api-errors';
import { API_URL } from '../../../core/api/api-url';
import { AuthStore } from '../../../core/auth/auth.store';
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
}
