import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { form, FormField, FormRoot, minLength, required } from '@angular/forms/signals';
import { FormFieldBlock } from './form-field';
import { serverError } from './server-error';
import { SubmitButton } from './submit-button';

@Component({
  imports: [FormField, FormRoot, FormFieldBlock, SubmitButton],
  template: `
    <form [formRoot]="testForm">
      <app-form-field label="Name">
        <input id="name" [formField]="testForm.name" />
      </app-form-field>
      <app-form-field label="Code" describedBy="code-hint" [hideLabel]="true">
        <input [formField]="testForm.code" />
        <p id="code-hint">Four letters.</p>
      </app-form-field>
      <app-submit-button label="Send" busyLabel="Sending…" [busy]="busy()" />
    </form>
  `,
})
class TestForm {
  readonly model = signal({ name: '', code: '' });
  readonly testForm = form(this.model, (path) => {
    required(path.name, { message: 'Name is required.' });
    minLength(path.code, 4, { message: 'Too short.' });
  });
  readonly busy = signal(false);
  readonly error = serverError(this.model);
}

describe('shared form pieces', () => {
  async function setup() {
    const fixture = TestBed.createComponent(TestForm);
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;
    const inputs = Array.from(element.querySelectorAll('input'));
    const labels = Array.from(element.querySelectorAll('label'));
    return { fixture, element, inputs, labels };
  }

  it('links each label to its control, keeping an id the control already has', async () => {
    const { inputs, labels } = await setup();
    expect(labels[0].htmlFor).toBe('name');
    expect(labels[0].classList).not.toContain('visually-hidden');
    expect(inputs[0].id).toBe('name');
    expect(inputs[1].id).toMatch(/^form-field-\d+$/);
    expect(labels[1].htmlFor).toBe(inputs[1].id);
    expect(labels[1].classList).toContain('visually-hidden');
  });

  it('shows the errors only after the user leaves the field, and links them to it', async () => {
    const { fixture, element, inputs } = await setup();
    const errors = () => Array.from(element.querySelectorAll('.errors li'), (li) => li.textContent);
    expect(errors()).toEqual([]);
    expect(inputs[0].getAttribute('aria-invalid')).toBe('false');

    inputs[0].dispatchEvent(new Event('blur'));
    await fixture.whenStable();
    expect(errors()).toEqual(['Name is required.']);
    expect(inputs[0].getAttribute('aria-invalid')).toBe('true');
    const errorsId = inputs[0].getAttribute('aria-describedby') ?? '';
    expect(element.querySelector(`#${errorsId}`)?.textContent).toContain('Name is required.');
  });

  it('adds other descriptions before the errors', async () => {
    const { inputs } = await setup();
    const [hint, errors] = (inputs[1].getAttribute('aria-describedby') ?? '').split(' ');
    expect(hint).toBe('code-hint');
    expect(errors).toMatch(/-errors$/);
  });

  it('keeps the send button usable while sending, but says that it is busy', async () => {
    const { fixture, element } = await setup();
    const button = element.querySelector('button');
    expect(button?.textContent?.trim()).toBe('Send');

    fixture.componentInstance.busy.set(true);
    await fixture.whenStable();
    expect(button?.textContent?.trim()).toBe('Sending…');
    expect(button?.getAttribute('aria-disabled')).toBe('true');
    expect(button?.disabled).toBe(false);
  });

  it('clears the server error when the user edits a field', async () => {
    const { fixture } = await setup();
    const page = fixture.componentInstance;
    page.error.set('The name is already taken');
    page.model.update((value) => ({ ...value, name: 'Ana' }));
    expect(page.error()).toBeNull();
  });
});
