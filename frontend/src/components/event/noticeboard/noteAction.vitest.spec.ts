import { describe, expect, it } from 'vitest';
import { noteAction, notePreview } from './noteAction';

describe('noteAction', () => {
  it('opens a link shared from a maps app as a map', () => {
    expect(noteAction('https://maps.app.goo.gl/CUAcuQntDhtNbXox8')).toEqual({
      kind: 'map',
      href: 'https://maps.app.goo.gl/CUAcuQntDhtNbXox8',
    });
    expect(
      noteAction('[Hostel](https://www.google.com/maps/place/x)')?.kind,
    ).toBe('map');
  });

  it('calls the first phone number', () => {
    expect(noteAction('Hospital: 030 123456', 'de')).toEqual({
      kind: 'call',
      href: 'tel:+4930123456',
    });
  });

  it('takes whatever comes first', () => {
    expect(
      noteAction('Call +49 30 123456 or see https://example.org', 'de')?.kind,
    ).toBe('call');
    expect(
      noteAction('See https://example.org or call +49 30 123456', 'de'),
    ).toEqual({
      kind: 'link',
      href: 'https://example.org',
      host: 'example.org',
    });
  });

  it('labels a web link by its domain and drops trailing punctuation', () => {
    expect(noteAction('Files: https://www.drive.example/x/1.')).toEqual({
      kind: 'link',
      href: 'https://www.drive.example/x/1',
      host: 'drive.example',
    });
  });

  it('does not read digits in an address as a phone number', () => {
    expect(noteAction('https://example.org/030123456', 'de')?.kind).toBe(
      'link',
    );
  });

  it('mails an email link', () => {
    expect(noteAction('[Office](mailto:office@example.org)')?.kind).toBe(
      'mail',
    );
  });

  it('mails an address written as plain text', () => {
    expect(noteAction('Office: office@example.org.')).toEqual({
      kind: 'mail',
      href: 'mailto:office@example.org',
    });
  });

  it('has none for plain text', () => {
    expect(noteAction('Wi-Fi password is on the fridge')).toBeNull();
  });
});

describe('notePreview', () => {
  it('skips a line that is only an address', () => {
    expect(
      notePreview('https://maps.app.goo.gl/abc\n\nKey at the reception'),
    ).toBe('Key at the reception');
    expect(notePreview('[https://a.example](https://a.example)')).toBe('');
  });

  it('keeps the text of a link and drops Markdown marks', () => {
    expect(notePreview('- **Hostel** [Am See](https://a.example) 4')).toBe(
      'Hostel Am See 4',
    );
  });
});
