import { describe, expect, it } from 'vitest';
import validation from '#app/messageTemplate/message-template.validation';
import { ulid } from '#utils/ulid';

const params = { eventId: ulid(), messageTemplateId: ulid() };
const accepts = (body: object) =>
  validation.update.safeParse({ params, body }).success;

describe('message template validation', () => {
  it('refuses a subject or body that cannot be rendered', () => {
    expect(accepts({ subject: '{{ event.name' })).toBe(false);
    expect(accepts({ body: '{{#if event.name}}x' })).toBe(false);
  });

  it('accepts unknown references, which only warn', () => {
    expect(accepts({ body: '{{ registration.data.gone }}' })).toBe(true);
  });

  // Whatever its text holds, as that isn't sent along.
  it('accepts pausing', () => {
    expect(accepts({ paused: true })).toBe(true);
  });
});
