import { Component, computed, input } from '@angular/core';
import { passwordRules } from './account-rules';

/**
 * The ✓ and • marks are hidden from screen readers, so each rule also says "(done)" or
 * "(missing)". The password input points here with aria-describedby.
 */
@Component({
  selector: 'app-password-checklist',
  template: `
    <ul class="rules">
      @for (rule of rules(); track rule.label) {
        <li [class.met]="rule.met">
          <span aria-hidden="true">{{ rule.met ? '✓' : '•' }}</span>
          {{ rule.label }}
          <span class="visually-hidden">{{ rule.met ? '(done)' : '(missing)' }}</span>
        </li>
      }
    </ul>
  `,
  styles: `
    .rules {
      list-style: none;
      margin: 0;
      padding: 0;
      font-size: 0.875rem;
      color: var(--color-text-muted);
    }
    .met {
      color: var(--color-primary);
      font-weight: 600;
    }
  `,
  host: { '[id]': 'id()' },
})
export class PasswordChecklist {
  readonly id = input.required<string>();
  readonly password = input.required<string>();
  protected readonly rules = computed(() => passwordRules(this.password()));
}
