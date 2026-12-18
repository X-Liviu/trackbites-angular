import { TestBed } from '@angular/core/testing';
import { textOf } from '../../../testing/dom';
import { PasswordChecklist } from './password-checklist';

describe('PasswordChecklist', () => {
  it('says which rules the password meets, in words for screen readers too', async () => {
    const fixture = TestBed.createComponent(PasswordChecklist);
    fixture.componentRef.setInput('id', 'signup-password-rules');
    fixture.componentRef.setInput('password', 'secret1');
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;

    // The password field points to this id with aria-describedby.
    expect(element.id).toBe('signup-password-rules');
    expect(Array.from(element.querySelectorAll('li'), textOf)).toEqual([
      '• At least 8 characters (missing)',
      '• An uppercase letter (missing)',
      '✓ A lowercase letter (done)',
      '✓ A number (done)',
      '• A symbol from @ $ ! % * ? & (missing)',
      '✓ Only letters, numbers and those symbols (done)',
    ]);
  });
});
