/** Same rules the backend enforces with Joi, so the user sees errors before submitting. */
export const NAME_PATTERN =
  /^(?=.{2,50}$)(?=(?:.*[A-Za-zÀ-ÖØ-öø-ÿ]){2,})[A-Za-zÀ-ÖØ-öø-ÿ]+(?:['\-\s][A-Za-zÀ-ÖØ-öø-ÿ]+)*$/;
export const USERNAME_PATTERN = /^[a-zA-Z0-9._-]{3,20}$/;
export const PASSWORD_PATTERN =
  /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{8,}$/;

export interface PasswordRule {
  label: string;
  met: boolean;
}

/**
 * Live checklist shown under the password field. It splits PASSWORD_PATTERN into one rule
 * per line, including "only these symbols", so no password looks valid here and then fails
 * on the server.
 */
export function passwordRules(password: string): PasswordRule[] {
  return [
    { label: 'At least 8 characters', met: password.length >= 8 },
    { label: 'An uppercase letter', met: /[A-Z]/.test(password) },
    { label: 'A lowercase letter', met: /[a-z]/.test(password) },
    { label: 'A number', met: /\d/.test(password) },
    { label: 'A symbol from @ $ ! % * ? &', met: /[@$!%*?&]/.test(password) },
    {
      label: 'Only letters, numbers and those symbols',
      met: password.length === 0 || /^[A-Za-z\d@$!%*?&]+$/.test(password),
    },
  ];
}

export const MESSAGES = {
  name: 'Use 2–50 letters (spaces, apostrophes and hyphens allowed).',
  username: 'Use 3–20 letters, numbers, dots, underscores or hyphens.',
  password: 'The password does not meet all the rules below.',
  mismatch: 'Passwords do not match.',
};
