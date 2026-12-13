import { Component, computed, inject, linkedSignal } from '@angular/core';
import { form, FormField, FormRoot, pattern, required, validate } from '@angular/forms/signals';
import { apiErrorMessage } from '../../core/api/api-errors';
import { AuthStore } from '../../core/auth/auth.store';
import { NotificationStore } from '../../core/notifications/notification.store';
import { focusFirstInvalid } from '../../shared/forms/focus-first-invalid';
import { FormFieldBlock } from '../../shared/forms/form-field';
import { serverError } from '../../shared/forms/server-error';
import { SubmitButton } from '../../shared/forms/submit-button';
import { ConfirmService } from '../../shared/ui/confirm-dialog';
import { MESSAGES, NAME_PATTERN, PASSWORD_PATTERN, USERNAME_PATTERN } from '../auth/account-rules';
import { PasswordChecklist } from '../auth/password-checklist';
import { GoalsStore } from '../goals/data/goals.store';

@Component({
  selector: 'app-profile-page',
  imports: [FormField, FormRoot, FormFieldBlock, SubmitButton, PasswordChecklist],
  template: `
    <section class="page narrow">
      <header class="page-header">
        <div>
          <h1>My profile</h1>
          <p>Member since {{ auth.session()?.since }}</p>
        </div>
      </header>

      <form class="form card" [formRoot]="profileForm">
        <h2>Personal data</h2>
        <div class="form-row">
          <app-form-field label="Name">
            <input id="profile-name" autocomplete="name" [formField]="profileForm.name" />
          </app-form-field>
          <app-form-field label="Username">
            <input
              id="profile-username"
              autocomplete="username"
              [formField]="profileForm.username"
            />
          </app-form-field>
        </div>

        <fieldset>
          <legend>Change password</legend>
          <p class="hint">Leave these empty to keep your current password.</p>
          <app-form-field label="Current password">
            <input
              id="profile-current"
              type="password"
              autocomplete="current-password"
              [formField]="profileForm.currentPassword"
            />
          </app-form-field>
          <div class="form-row">
            <!-- The rules only appear once the user starts a new password. -->
            <app-form-field
              label="New password"
              [describedBy]="changingPassword() ? 'profile-new-rules' : ''"
            >
              <input
                id="profile-new"
                type="password"
                autocomplete="new-password"
                [formField]="profileForm.newPassword"
              />
              @if (changingPassword()) {
                <app-password-checklist
                  id="profile-new-rules"
                  [password]="profileForm.newPassword().value()"
                />
              }
            </app-form-field>
            <app-form-field label="Repeat new password">
              <input
                id="profile-repeat"
                type="password"
                autocomplete="new-password"
                [formField]="profileForm.newPasswordRepeated"
              />
            </app-form-field>
          </div>
        </fieldset>

        @if (serverError(); as message) {
          <p class="form-error" role="alert">{{ message }}</p>
        }
        <app-submit-button label="Save changes" [busy]="profileForm().submitting()" />
      </form>

      <section class="card danger" aria-labelledby="danger-title">
        <h2 id="danger-title">Delete account</h2>
        <p>This deletes your account, your catalog and every logged week. It cannot be undone.</p>
        <button type="button" class="btn btn-danger" (click)="deleteAccount()">
          Delete my account
        </button>
      </section>
    </section>
  `,
  styles: `
    .narrow {
      max-width: 44rem;
    }
    h2 {
      margin: 0;
    }
    .form-row {
      display: grid;
      gap: var(--space-3);
      grid-template-columns: repeat(auto-fit, minmax(14rem, 1fr));
      align-items: start;
    }
    fieldset {
      border: 1px solid var(--color-border);
      border-radius: var(--radius-small);
      padding: var(--space-3);
      margin: 0;
      display: grid;
      gap: var(--space-3);
    }
    legend {
      font-weight: 700;
    }
    .hint {
      margin: 0;
      color: var(--color-text-muted);
    }
    .danger {
      margin-top: var(--space-5);
      border-color: var(--color-danger);
      display: grid;
      gap: var(--space-2);
      justify-items: start;
    }
    .danger p {
      margin: 0;
    }
  `,
})
export class ProfilePage {
  protected readonly auth = inject(AuthStore);
  private readonly goals = inject(GoalsStore);
  private readonly notifications = inject(NotificationStore);
  private readonly confirmService = inject(ConfirmService);

  /**
   * Starts from the session. A save changes the session, so the form starts again from the
   * saved values, with the password fields empty.
   */
  private readonly model = linkedSignal(() => ({
    name: this.auth.session()?.name ?? '',
    username: this.auth.session()?.username ?? '',
    currentPassword: '',
    newPassword: '',
    newPasswordRepeated: '',
  }));

  protected readonly serverError = serverError(this.model);
  protected readonly changingPassword = computed(() => this.model().newPassword !== '');

  protected readonly profileForm = form(
    this.model,
    (path) => {
      required(path.name, { message: 'Name is required.' });
      pattern(path.name, NAME_PATTERN, { message: MESSAGES.name });
      required(path.username, { message: 'Username is required.' });
      pattern(path.username, USERNAME_PATTERN, { message: MESSAGES.username });
      // An empty new password keeps the old one: pattern() skips empty values.
      pattern(path.newPassword, PASSWORD_PATTERN, { message: MESSAGES.password });
      required(path.currentPassword, {
        when: ({ valueOf }) => valueOf(path.newPassword) !== '',
        message: 'Enter your current password to set a new one.',
      });
      validate(path.newPasswordRepeated, ({ value, valueOf }) =>
        value() === valueOf(path.newPassword)
          ? null
          : { kind: 'mismatch', message: MESSAGES.mismatch },
      );
    },
    {
      submission: {
        action: async (field) => {
          const { name, username, currentPassword, newPassword } = field().value();
          this.serverError.set(null);
          try {
            await this.auth.updateProfile({
              name,
              username,
              ...(newPassword && { password: { current: currentPassword, next: newPassword } }),
            });
          } catch (error) {
            // For example "Current password is incorrect": the user stays logged in and can retry.
            this.serverError.set(apiErrorMessage(error));
            return;
          }
          this.notifications.success('Profile saved.');
        },
        onInvalid: focusFirstInvalid,
      },
    },
  );

  protected async deleteAccount(): Promise<void> {
    const confirmed = await this.confirmService.confirm({
      title: 'Delete your account?',
      message: 'Your account, catalog and every logged week will be deleted for good.',
      confirmText: 'Delete my account',
      danger: true,
    });
    if (!confirmed) return;
    try {
      await this.auth.deleteAccount();
    } catch (error) {
      this.notifications.error(apiErrorMessage(error, 'Could not delete the account.'));
      return;
    }
    // The goals are only saved in this browser, so the API could not delete them.
    this.goals.forget();
    this.auth.logout();
    this.notifications.info('Your account was deleted.');
  }
}
