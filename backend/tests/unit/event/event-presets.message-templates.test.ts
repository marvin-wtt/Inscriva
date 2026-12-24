import { describe, expect, it } from 'vitest';
import { MessageTemplateReferenceChecker } from '@inscriva/common/message-template';
import { EVENT_PRESET_NAMES } from '@inscriva/common/entities';
import { EVENT_PRESETS } from '#app/event/presets/index';

describe('event preset message templates', () => {
  it.each(EVENT_PRESET_NAMES)(
    '%s templates only reference what a mail can print',
    (name) => {
      const { form, messageTemplates } = EVENT_PRESETS[name];
      const checker = new MessageTemplateReferenceChecker(form, []);

      const issues = Object.entries(messageTemplates).flatMap(
        ([trigger, { subject, body }]) =>
          [...Object.values(subject), ...Object.values(body)].flatMap(
            (source) =>
              checker
                .checkSource(source)
                .map((issue) => ({ trigger, ...issue })),
          ),
      );

      expect(issues).toEqual([]);
    },
  );
});
