import { TestBed } from '@angular/core/testing';
import { axeViolations } from '../../../testing/axe';
import { buttonOf, nextTask, textOf } from '../../../testing/dom';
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
    await nextTask();
    const dialog = document.querySelector<HTMLElement>('[role="alertdialog"]');
    if (!dialog) throw new Error('No dialog');
    return { answer, dialog };
  }

  it('has Cancel first: the browser focuses the first button, so Enter deletes nothing', async () => {
    const { answer, dialog } = await open();
    expect(textOf(dialog)).toContain('This cannot be undone.');
    // Not document.activeElement: without a layout, jsdom focuses the dialog itself.
    expect(Array.from(dialog.querySelectorAll('button'), textOf)).toEqual([
      'Cancel',
      'Delete food',
    ]);
    buttonOf(dialog, 'Cancel').click();
    await answer;
  });

  it('answers true with the confirm button', async () => {
    const { answer, dialog } = await open();
    buttonOf(dialog, 'Delete food').click();
    expect(await answer).toBe(true);
  });

  it('answers false with Cancel', async () => {
    const { answer, dialog } = await open();
    buttonOf(dialog, 'Cancel').click();
    expect(await answer).toBe(false);
  });

  it('answers false with Escape', async () => {
    const { answer, dialog } = await open();
    dialog.dispatchEvent(new KeyboardEvent('keydown', { keyCode: 27, bubbles: true }));
    expect(await answer).toBe(false);
  });

  it('breaks no accessibility rule', async () => {
    const { answer, dialog } = await open();
    expect(await axeViolations(dialog)).toEqual([]);
    buttonOf(dialog, 'Cancel').click();
    await answer;
  });
});
