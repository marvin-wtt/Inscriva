import { describe, expect, it } from 'vitest';
import { formVersionOf } from '#app/event/event.form-version';
import type { EventForRegistration } from '#app/event/event.types';

const event = (overrides: Partial<EventForRegistration> = {}) =>
  ({
    id: 'event-1',
    form: { elements: [{ type: 'text', name: 'first_name' }] },
    price: 12000,
    currency: 'EUR',
    freePlaces: 10,
    slotFiles: [],
    ...overrides,
  }) as EventForRegistration;

const linkingForm = {
  elements: [
    {
      type: 'boolean',
      name: 'terms',
      title: 'I accept the [terms]({_file.toc})',
    },
  ],
};
const slotFile = (id: string, field: string, overrides: object = {}) =>
  ({
    id,
    field,
    group: null,
    locale: null,
    accessLevel: 'public',
    uploadStatus: 'READY',
    ...overrides,
  }) as EventForRegistration['slotFiles'][number];

describe('formVersionOf', () => {
  it('changes with the form and with what it shows', () => {
    const version = formVersionOf(event());

    expect(formVersionOf(event({ form: { elements: [] } as never }))).not.toBe(
      version,
    );
    expect(formVersionOf(event({ price: 15000 }))).not.toBe(version);
  });

  it('stays when places fill up, which is compared per group', () => {
    const version = formVersionOf(event({ freePlaces: 10 }));

    expect(formVersionOf(event({ freePlaces: 0 }))).toBe(version);
  });

  it('changes when a file the form links to is replaced', () => {
    const version = formVersionOf(
      event({ form: linkingForm, slotFiles: [slotFile('a', 'toc')] }),
    );

    expect(
      formVersionOf(
        event({ form: linkingForm, slotFiles: [slotFile('b', 'toc')] }),
      ),
    ).not.toBe(version);
  });

  it.each([
    ['group', { group: 'de' }],
    ['locale', { locale: 'de' }],
    ['access level', { accessLevel: 'private' }],
    ['upload status', { uploadStatus: 'PENDING' }],
  ])('changes with the %s of a linked file', (_, overrides) => {
    const versionWith = (file: object) =>
      formVersionOf(
        event({ form: linkingForm, slotFiles: [slotFile('a', 'toc', file)] }),
      );

    expect(versionWith(overrides)).not.toBe(versionWith({}));
  });

  it('finds the files of a slot in any letter case', () => {
    const versionWith = (id: string) =>
      formVersionOf(
        event({ form: linkingForm, slotFiles: [slotFile(id, 'TOC')] }),
      );

    expect(versionWith('b')).not.toBe(versionWith('a'));
  });

  it('stays when the files are listed in another order', () => {
    const files = [slotFile('a', 'toc'), slotFile('b', 'toc')];

    expect(
      formVersionOf(
        event({ form: linkingForm, slotFiles: [...files].reverse() }),
      ),
    ).toBe(formVersionOf(event({ form: linkingForm, slotFiles: files })));
  });

  it('stays when a file the form does not link to changes', () => {
    const version = formVersionOf(
      event({ form: linkingForm, slotFiles: [slotFile('a', 'toc')] }),
    );

    expect(
      formVersionOf(
        event({
          form: linkingForm,
          slotFiles: [slotFile('a', 'toc'), slotFile('l', 'logo')],
        }),
      ),
    ).toBe(version);
  });
});
