import type { Prisma } from '#generated/prisma/client.js';
import general from '#app/event/presets/general/messageTemplates';
import { localeForCountry } from '@inscriva/common/locales';

const TRIGGERS = ['payment_requested', 'payment_reminder'] as const;

/**
 * New events get these emails from their preset; events from before had none,
 * so no payment could be requested. Sends nothing: a request takes a manager,
 * or a switch that is off by default.
 */
export function missingPaymentTemplates(event: {
  id: string;
  countries: string[];
  messageTemplates: { trigger: string; group: string | null }[];
}) {
  return TRIGGERS.flatMap((trigger) =>
    event.countries
      .filter(
        (group) =>
          // One without a group is every group's.
          !event.messageTemplates.some(
            (template) =>
              template.trigger === trigger &&
              (template.group === null || template.group === group),
          ),
      )
      .map((group) => {
        const locale = localeForCountry(group);

        return {
          eventId: event.id,
          trigger,
          group,
          subject: general[trigger].subject[locale],
          body: general[trigger].body[locale],
        };
      }),
  );
}

export async function up(tx: Prisma.TransactionClient): Promise<void> {
  const events = await tx.event.findMany({
    select: {
      id: true,
      countries: true,
      messageTemplates: {
        where: { trigger: { in: [...TRIGGERS] } },
        select: { trigger: true, group: true },
      },
    },
  });

  await tx.messageTemplate.createMany({
    data: events.flatMap(missingPaymentTemplates),
  });
}
