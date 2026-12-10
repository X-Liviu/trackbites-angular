import { Component, computed, inject, signal } from '@angular/core';
import { apiErrorMessage } from '../../core/api/api-errors';
import { NotificationStore } from '../../core/notifications/notification.store';
import { EmptyState, ErrorState, LoadingState } from '../../shared/ui/async-states';
import { ConfirmService } from '../../shared/ui/confirm-dialog';
import { CatalogFood } from './data/catalog.models';
import { CatalogStore } from './data/catalog.store';
import { CatalogItem } from './ui/catalog-item';

@Component({
  selector: 'app-catalog-page',
  imports: [CatalogItem, LoadingState, ErrorState, EmptyState],
  template: `
    <section class="page">
      <header class="page-header">
        <div>
          <h1>My foods</h1>
          <p>Foods you eat often, with their nutrition facts per 100 g.</p>
        </div>
      </header>

      <div class="field search">
        <label for="catalog-search">Search my foods</label>
        <!-- aria-controls must name an element that exists: the list is only rendered with foods. -->
        <input
          id="catalog-search"
          type="search"
          [value]="query()"
          (input)="onSearch($event)"
          [attr.aria-controls]="store.foods().length > 0 ? 'catalog-results' : null"
        />
      </div>

      <!-- The spinner only shows on the first load; a reload keeps the current list visible. -->
      @if (store.isLoading() && store.foods().length === 0) {
        <app-loading-state label="Loading your foods…" />
      } @else if (store.errorMessage(); as message) {
        <app-error-state [message]="message" (retry)="store.reload()" />
      } @else if (store.foods().length === 0) {
        <app-empty-state title="Your catalog is empty">
          <p>Add the foods you eat often so you can log them by grams.</p>
        </app-empty-state>
      } @else {
        <!-- role=status announces the new count while the user types in the search box. -->
        <p class="muted" id="catalog-count" role="status">
          {{ filtered().length }} of {{ store.foods().length }} foods
        </p>
        <ul class="entry-list" id="catalog-results">
          @for (food of filtered(); track food.id) {
            <li>
              <app-catalog-item [food]="food" (deleted)="remove($event)" />
            </li>
          } @empty {
            <li><app-empty-state [title]="'No foods match “' + query() + '”'" /></li>
          }
        </ul>
      }
    </section>
  `,
  styles: `
    .search {
      max-width: 24rem;
      margin-bottom: var(--space-3);
    }
  `,
})
export class CatalogPage {
  protected readonly store = inject(CatalogStore);
  private readonly notifications = inject(NotificationStore);
  private readonly confirmService = inject(ConfirmService);

  protected readonly query = signal('');
  protected readonly filtered = computed(() => {
    const query = this.query().trim().toLowerCase();
    return query
      ? this.store.foods().filter((food) => food.name.toLowerCase().includes(query))
      : this.store.foods();
  });

  protected onSearch(event: Event): void {
    this.query.set((event.target as HTMLInputElement).value);
  }

  protected async remove(food: CatalogFood): Promise<void> {
    const confirmed = await this.confirmService.confirm({
      title: `Delete ${food.name}?`,
      // The API keeps logged entries but drops their link to this food, so they lose its facts.
      message: 'Foods already logged with it will count 0 kcal from now on. This cannot be undone.',
      confirmText: 'Delete food',
      danger: true,
    });
    if (!confirmed) return;
    try {
      await this.store.remove(food.id);
      this.notifications.success(`${food.name} deleted.`);
    } catch (error) {
      this.notifications.error(apiErrorMessage(error, `Could not delete ${food.name}.`));
    }
  }
}
