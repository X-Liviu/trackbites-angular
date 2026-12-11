import { TestBed } from '@angular/core/testing';
import { ConfirmService } from './confirm-dialog';

describe('ConfirmService', () => {
  /** Opens a delete dialog. `answer` is what the user will answer. */
  async function open() {
    const answer = TestBed.inject(ConfirmService).confirm({
      title: 'Delete Oats?',
      message: 'This cannot be undone.',
      confirmText: 'Delete food',
      danger: true,
    });
    await new Promise((resolve) => setTimeout(resolve));
    const dialog = document.querySelector<HTMLElement>('[role="alertdialog"]');
    if (!dialog) throw new Error('No dialog');
    const [cancel, confirm] = Array.from(dialog.querySelectorAll('button'));
    return { answer, dialog, cancel, confirm };
  }

  it('answers true with the confirm button', async () => {
    const { answer, confirm } = await open();
    expect(confirm.textContent?.trim()).toBe('Delete food');
    confirm.click();
    expect(await answer).toBe(true);
  });

  it('answers false with Cancel', async () => {
    const { answer, cancel } = await open();
    cancel.click();
    expect(await answer).toBe(false);
  });

  it('answers false with Escape', async () => {
    const { answer, dialog } = await open();
    dialog.dispatchEvent(new KeyboardEvent('keydown', { keyCode: 27, bubbles: true }));
    expect(await answer).toBe(false);
  });
});
