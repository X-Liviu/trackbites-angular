import { Component, inject, linkedSignal, signal } from '@angular/core';
import {
  email,
  form,
  FormField,
  FormRoot,
  pattern,
  required,
  validate,
} from '@angular/forms/signals';
import { Router, RouterLink } from '@angular/router';
import { apiErrorMessage } from '../../core/api/api-errors';
import { AuthStore } from '../../core/auth/auth.store';
import { NotificationStore } from '../../core/notifications/notification.store';
import { focusFirstInvalid } from '../../shared/forms/focus-first-invalid';
import { FieldErrors } from '../../shared/ui/field-errors';
import { MESSAGES, NAME_PATTERN, PASSWORD_PATTERN, USERNAME_PATTERN } from './account-rules';
import { PasswordChecklist } from './password-checklist';

@Component({
  selector: 'app-signup-page',
  imports: [FormField, FormRoot, FieldErrors, PasswordChecklist, RouterLink],
  template: `
    <section class="page auth">
      <h1>Create an account</h1>
      <form class="form card" [formRoot]="signupForm">
        <div class="field">
          <label for="signup-name">Name</label>
          <input
            id="signup-name"
            autocomplete="name"
            [formField]="signupForm.name"
            [attr.aria-invalid]="signupForm.name().touched() && signupForm.name().invalid()"
            aria-describedby="signup-name-errors"
          />
          <app-field-errors
            id="signup-name-errors"
            [errors]="signupForm.name().errors()"
            [show]="signupForm.name().touched()"
          />
        </div>
        <div class="field">
          <label for="signup-username">Username</label>
          <input
            id="signup-username"
            autocomplete="username"
            [formField]="signupForm.username"
            [attr.aria-invalid]="signupForm.username().touched() && signupForm.username().invalid()"
            aria-describedby="signup-username-errors"
          />
          <app-field-errors
            id="signup-username-errors"
            [errors]="signupForm.username().errors()"
            [show]="signupForm.username().touched()"
          />
        </div>
        <div class="field">
          <label for="signup-email">E-mail</label>
          <input
            id="signup-email"
            type="email"
            autocomplete="email"
            [formField]="signupForm.email"
            [attr.aria-invalid]="signupForm.email().touched() && signupForm.email().invalid()"
            aria-describedby="signup-email-errors"
          />
          <app-field-errors
            id="signup-email-errors"
            [errors]="signupForm.email().errors()"
            [show]="signupForm.email().touched()"
          />
        </div>
        <div class="field">
          <label for="signup-password">Password</label>
          <input
            id="signup-password"
            type="password"
            autocomplete="new-password"
            [formField]="signupForm.password"
            [attr.aria-invalid]="signupForm.password().touched() && signupForm.password().invalid()"
            aria-describedby="signup-password-rules signup-password-errors"
          />
          <app-password-checklist
            id="signup-password-rules"
            [password]="signupForm.password().value()"
          />
          <app-field-errors
            id="signup-password-errors"
            [errors]="signupForm.password().errors()"
            [show]="signupForm.password().touched()"
          />
        </div>
        <div class="field">
          <label for="signup-repeat">Repeat password</label>
          <input
            id="signup-repeat"
            type="password"
            autocomplete="new-password"
            [formField]="signupForm.passwordRepeated"
            [attr.aria-invalid]="
              signupForm.passwordRepeated().touched() && signupForm.passwordRepeated().invalid()
            "
            aria-describedby="signup-repeat-errors"
          />
          <app-field-errors
            id="signup-repeat-errors"
            [errors]="signupForm.passwordRepeated().errors()"
            [show]="signupForm.passwordRepeated().touched()"
          />
        </div>
        @if (serverError(); as message) {
          <p class="form-error" role="alert">{{ message }}</p>
        }
        <!-- Not disabled, which would drop keyboard focus; a second submit is ignored anyway. -->
        <button
          type="submit"
          class="btn btn-primary"
          [attr.aria-disabled]="signupForm().submitting() || null"
        >
          {{ signupForm().submitting() ? 'Creating account…' : 'Sign up' }}
        </button>
        <p class="muted">Already registered? <a routerLink="/login">Log in</a></p>
      </form>
    </section>
  `,
  styles: `
    .auth {
      max-width: 30rem;
    }
  `,
})
export class SignupPage {
  private readonly auth = inject(AuthStore);
  private readonly router = inject(Router);
  private readonly notifications = inject(NotificationStore);

  private readonly model = signal({
    name: '',
    username: '',
    email: '',
    password: '',
    passwordRepeated: '',
  });

  // Not returned from the submit action: Signal Forms would count it as a validation error and
  // block a second try until a field changes. Editing a field clears it.
  protected readonly serverError = linkedSignal<unknown, string | null>({
    source: this.model,
    computation: () => null,
  });

  protected readonly signupForm = form(
    this.model,
    (path) => {
      required(path.name, { message: 'Name is required.' });
      pattern(path.name, NAME_PATTERN, { message: MESSAGES.name });
      required(path.username, { message: 'Username is required.' });
      pattern(path.username, USERNAME_PATTERN, { message: MESSAGES.username });
      required(path.email, { message: 'E-mail is required.' });
      email(path.email, { message: 'Enter a valid e-mail address.' });
      required(path.password, { message: 'Password is required.' });
      pattern(path.password, PASSWORD_PATTERN, { message: MESSAGES.password });
      // Cross-field rule: valueOf() reads the password field from inside this validator.
      validate(path.passwordRepeated, ({ value, valueOf }) =>
        value() === valueOf(path.password)
          ? null
          : { kind: 'mismatch', message: MESSAGES.mismatch },
      );
    },
    {
      submission: {
        action: async (field) => {
          // passwordRepeated stays in the browser: the API's Joi schema rejects unknown keys.
          const { name, username, email: mail, password } = field().value();
          this.serverError.set(null);
          try {
            await this.auth.signup({ name, username, email: mail, password });
          } catch (error) {
            this.serverError.set(apiErrorMessage(error));
            return;
          }
          // The user just typed these credentials: asking for them again on /login adds nothing.
          try {
            await this.auth.login({ email: mail, password });
            this.notifications.success(`Welcome to TrackBites, ${name}!`);
            await this.router.navigate(['/']);
          } catch {
            // The account exists even if this login fails (e.g. the login rate limit),
            // so the form must not show an error that suggests retrying the sign-up.
            this.notifications.info('Account created. Log in to continue.');
            await this.router.navigate(['/login']);
          }
        },
        onInvalid: focusFirstInvalid,
      },
    },
  );
}
