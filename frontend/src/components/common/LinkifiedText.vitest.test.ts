import { describe, expect, it } from 'vitest';
import { mount } from '@vue/test-utils';
import LinkifiedText from '@/components/common/LinkifiedText.vue';

function links(text: string) {
  const wrapper = mount(LinkifiedText, { props: { text } });
  return {
    text: wrapper.text(),
    hrefs: wrapper.findAll('a').map((a) => a.attributes('href')),
  };
}

describe('LinkifiedText', () => {
  it('links URLs and emails and keeps the surrounding text', () => {
    const text = 'Book at https://example.com/a?b=1, ask info@example.com.';
    const result = links(text);

    expect(result.text).toBe(text);
    expect(result.hrefs).toEqual([
      'https://example.com/a?b=1',
      'mailto:info@example.com',
    ]);
  });

  it('links a bare domain over https', () => {
    expect(links('see example.com/booking').hrefs).toEqual([
      'https://example.com/booking',
    ]);
  });

  it('leaves links with other schemes as text', () => {
    expect(links('ftp://example.com/file').hrefs).toEqual([]);
  });
});
