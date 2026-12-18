import { NAME_PATTERN, PASSWORD_PATTERN, passwordRules, USERNAME_PATTERN } from './account-rules';

describe('account rules', () => {
  it.each([
    ['Secret123!', true],
    ['Secret1!', true], // exactly 8 characters
    ['Secr12!', false], // too short
    ['secret123!', false], // no uppercase
    ['SECRET123!', false], // no lowercase
    ['SecretSecret!', false], // no number
    ['Secret1234', false], // no symbol
    ['Secret123!#', false], // "#" is not one of the allowed symbols
    ['', false],
  ])('the checklist and the pattern agree on "%s"', (password, valid) => {
    expect(PASSWORD_PATTERN.test(password)).toBe(valid);
    expect(passwordRules(password).every((rule) => rule.met)).toBe(valid);
  });

  it('accepts real names and refuses odd ones', () => {
    for (const name of ["Anne-Marie O'Neill", 'José', 'Li', 'x'.repeat(50)]) {
      expect(NAME_PATTERN.test(name)).toBe(true);
    }
    for (const name of ['A', 'Ana  Ruiz', 'Ana2', ' Ana', 'x'.repeat(51)]) {
      expect(NAME_PATTERN.test(name)).toBe(false);
    }
  });

  it('checks usernames', () => {
    expect(USERNAME_PATTERN.test('ana_92')).toBe(true);
    for (const username of ['ab', 'ana 92', 'josé', 'x'.repeat(21)]) {
      expect(USERNAME_PATTERN.test(username)).toBe(false);
    }
  });
});
