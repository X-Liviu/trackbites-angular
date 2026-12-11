/*
 * Same rules as the backend, so the user sees the errors before sending the form.
 *
 * How to read them: `^` and `$` are the start and the end, so the whole text must match.
 * `(?=...)` is a check: it looks ahead to see if something is there, without moving forward.
 */

/**
 * 2–50 characters, with at least two letters (À-ÖØ-öø-ÿ are the accented ones). It must be made of
 * words joined by one space, apostrophe or hyphen, such as "Anne-Marie O'Neill".
 */
export const NAME_PATTERN =
  /^(?=.{2,50}$)(?=(?:.*[A-Za-zÀ-ÖØ-öø-ÿ]){2,})[A-Za-zÀ-ÖØ-öø-ÿ]+(?:['\-\s][A-Za-zÀ-ÖØ-öø-ÿ]+)*$/;

/** 3–20 letters, numbers, dots, underscores or hyphens. */
export const USERNAME_PATTERN = /^[a-zA-Z0-9._-]{3,20}$/;

/**
 * Four checks (a lowercase letter, an uppercase letter, a number and a symbol), and then at least
 * 8 characters, all of them letters, numbers or those symbols.
 */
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
