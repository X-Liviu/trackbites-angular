import { Component, computed, ElementRef, inject, signal, viewChild } from '@angular/core';
import { apiErrorMessage } from '../../core/api/api-errors';
import { NotificationStore } from '../../core/notifications/notification.store';
import { EmptyState, ErrorState, LoadingState } from '../../shared/ui/async-states';
import { ConfirmService } from '../../shared/ui/confirm-dialog';
import { CatalogFood } from './data/catalog.models';
import { CatalogStore } from './data/catalog.store';
import { CatalogItem } from './ui/catalog-item';
import { FoodForm, FoodFormValue } from './ui/food-form';

@Component({
  selector: 'app-catalog-page',
  imports: [CatalogItem, FoodForm, LoadingState, ErrorState, EmptyState],
  template: `
    <section class="page">
      <header class="page-header">
        <div>
          <h1 #heading tabindex="-1">My foods</h1>
          <p>Foods you eat often, with their nutrition facts per 100 g.</p>
        </div>
      </header>

      <!-- The spinner only shows on the first load; a reload keeps the current list visible. -->
      @if (store.isLoading() && store.foods().length === 0) {
        <app-loading-state label="Loading your foods…" />
      } @else if (store.errorMessage(); as message) {
        <app-error-state [message]="message" (retry)="store.reload()" />
      } @else {
        <!-- Foods can only be added to a loaded list: the store cannot update one that failed. -->
        <details class="card add" [open]="addOpen()" (toggle)="onToggle($event)">
          <summary>Add a food</summary>
          <app-food-form submitLabel="Add food" [saveAction]="create" />
        </details>

        @if (store.foods().length === 0) {
          <app-empty-state title="Your catalog is empty">
            <p>Add the foods you eat often so you can log them by grams.</p>
          </app-empty-state>
        } @else {
          <div class="field search">
            <label for="catalog-search">Search my foods</label>
            <input
              id="catalog-search"
              type="search"
              [value]="query()"
              (input)="onSearch($event)"
              aria-controls="catalog-results"
            />
          </div>
          <!-- role=status announces the new count while the user types in the search box. -->
          <p class="muted" id="catalog-count" role="status">
            {{ matchCount() }} of {{ store.foods().length }} foods
          </p>
          <ul class="entry-list" id="catalog-results">
            <!-- Foods that do not match are only hidden: removing one would also remove its edit
                 form, with everything the user typed in it. -->
            @for (food of store.foods(); track food.id) {
              <li [hidden]="!matches(food)">
                <app-catalog-item [food]="food" [saveAction]="update" (deleted)="remove($event)" />
              </li>
            }
            @if (matchCount() === 0) {
              <li><app-empty-state [title]="'No foods match “' + query() + '”'" /></li>
            }
          </ul>
        }
      }
    </section>
  `,
  styles: `
    .add {
      margin-bottom: var(--space-4);
    }
    summary {
      font-weight: 700;
      cursor: pointer;
    }
    .add[open] summary {
      margin-bottom: var(--space-3);
    }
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

  private readonly heading = viewChild.required<ElementRef<HTMLElement>>('heading');

  protected readonly query = signal('');
  protected readonly matchCount = computed(
    () => this.store.foods().filter((food) => this.matches(food)).length,
  );

  /** Starts open and only the user closes it, so several foods can be added in a row. */
  protected readonly addOpen = signal(true);

  // Arrow functions: the forms receive them as values, so they must keep their own `this`.
  protected readonly create = async (value: FoodFormValue): Promise<void> => {
    const food = await this.store.create(value.name, value.nutritionFacts);
    this.notifications.success(`${food.name} added to your foods.`);
  };

  protected readonly update = async (id: string, value: FoodFormValue): Promise<void> => {
    await this.store.updateFacts(id, value.nutritionFacts);
    this.notifications.success(`${value.name} updated.`);
  };

  /** True if the name contains the search text. With no text, every food matches. */
  protected matches(food: CatalogFood): boolean {
    return food.name.toLowerCase().includes(this.query().trim().toLowerCase());
  }

  protected onSearch(event: Event): void {
    this.query.set((event.target as HTMLInputElement).value);
  }

  protected onToggle(event: Event): void {
    this.addOpen.set((event.target as HTMLDetailsElement).open);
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
    // The Delete button disappears with its food: without this, focus falls back to <body>.
    this.heading().nativeElement.focus();
    try {
      await this.store.remove(food.id);
      this.notifications.success(`${food.name} deleted.`);
    } catch (error) {
      this.notifications.error(apiErrorMessage(error, `Could not delete ${food.name}.`));
    }
  }
}
