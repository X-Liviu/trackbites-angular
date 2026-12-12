import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';

export interface Crumb {
  label: string;
  /** Where the crumb goes. The last crumb is the current page and has no link. */
  link?: readonly string[];
}

/** "Weeks › Week 48 › Monday": where the page is, with links to the pages above it. */
@Component({
  selector: 'app-breadcrumbs',
  imports: [RouterLink],
  template: `
    <nav aria-label="Breadcrumb">
      <ol>
        @for (crumb of crumbs(); track $index; let last = $last) {
          <li>
            @if (last) {
              <span aria-current="page">{{ crumb.label }}</span>
            } @else {
              <a [routerLink]="crumb.link">{{ crumb.label }}</a>
            }
          </li>
        }
      </ol>
    </nav>
  `,
  styles: `
    ol {
      display: flex;
      flex-wrap: wrap;
      gap: var(--space-1);
      list-style: none;
      margin: 0 0 var(--space-3);
      padding: 0;
      font-size: 0.9rem;
    }
    li:not(:last-child)::after {
      /* The empty text after "/" keeps screen readers from reading the arrow. */
      content: '›' / '';
      margin-left: var(--space-1);
      color: var(--color-text-muted);
    }
    span {
      color: var(--color-text-muted);
    }
  `,
})
export class Breadcrumbs {
  readonly crumbs = input.required<readonly Crumb[]>();
}
