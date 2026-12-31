import moment from 'moment';
import type { PrismaClient } from '#generated/prisma/client.js';
import { BaseSeeder } from './BaseSeeder';
import type { PaymentOptionKind } from '@inscriva/common/entities';
import general from '#app/event/presets/general/messageTemplates';
import { localeForCountry } from '@inscriva/common/locales';
import { EVENT_IDS, USER_IDS } from './ids';

/**
 * Registration fees in every state the fees view shows, in a fixed rotation
 * over the accepted registrations, so a reseed looks the same.
 */
type FeeScenario =
  | 'unpaid'
  | 'deposit'
  | 'transfer'
  | 'cash'
  | 'overpaid'
  | 'cancelled'
  | 'adjusted';

const ROTATION: FeeScenario[] = [
  'transfer',
  'deposit',
  'transfer',
  'unpaid',
  'cash',
  'transfer',
  'overpaid',
  'transfer',
  'adjusted',
  'cancelled',
];

const PAYMENT_TRIGGERS = ['payment_requested', 'payment_reminder'] as const;

/** The payment emails the event's groups have no template for yet. */
function missingPaymentTemplates(event: {
  id: string;
  countries: string[];
  messageTemplates: { trigger: string; group: string | null }[];
}) {
  return PAYMENT_TRIGGERS.flatMap((trigger) =>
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

class PaymentSeeder extends BaseSeeder {
  name(): string {
    return 'payment';
  }

  async run(prisma: PrismaClient): Promise<void> {
    await this.seedFees(prisma, EVENT_IDS.spring);
    await this.seedFees(prisma, EVENT_IDS.summer);
    await this.seedCollection(prisma, EVENT_IDS.spring, [
      'bank_transfer',
      'cash',
    ]);
    await this.seedCollection(prisma, EVENT_IDS.summer, ['bank_transfer']);
  }

  /** Makes payment requests work: an account, the ways to pay, the emails. */
  private async seedCollection(
    prisma: PrismaClient,
    eventId: string,
    methods: PaymentOptionKind[],
  ) {
    // The shared funds, which every group's fees go to.
    const fund = await prisma.financeFund.findFirstOrThrow({
      where: { eventId },
      orderBy: { position: 'asc' },
    });
    await prisma.financeFund.update({
      where: { id: fund.id },
      data: {
        bankAccountHolder: 'Youth Events Association',
        bankIban: 'DE89370400440532013000',
        bankBic: 'COBADEFFXXX',
      },
    });
    await prisma.paymentCollection.create({ data: { eventId, methods } });
    // Without its emails, no payment can be requested.
    const event = await prisma.event.findUniqueOrThrow({
      where: { id: eventId },
      select: {
        id: true,
        countries: true,
        messageTemplates: { select: { trigger: true, group: true } },
      },
    });
    await prisma.messageTemplate.createMany({
      data: missingPaymentTemplates(event),
    });
  }

  private async seedFees(prisma: PrismaClient, eventId: string) {
    const event = await prisma.event.findUniqueOrThrow({
      where: { id: eventId },
      select: { startAt: true, currency: true },
    });
    const registrations = await prisma.registration.findMany({
      where: { eventId, status: 'ACCEPTED', quotedAmount: { gt: 0 } },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    });
    // Cash goes into the cash box where the finance seeder made one.
    const funds = await prisma.financeFund.findMany({
      where: { eventId },
      orderBy: { position: 'asc' },
    });
    const fundFor = (method: string) =>
      (method === 'CASH' && funds[1]) || funds[0]!;
    const day = (offset: number) =>
      moment.utc(event.startAt).add(offset, 'days').format('YYYY-MM-DD');

    for (const [index, registration] of registrations.entries()) {
      const due = registration.quotedAmount ?? 0;
      const scenario = ROTATION[index % ROTATION.length]!;
      const base = {
        eventId,
        registrationId: registration.id,
        registrationRef: registration.id,
        payerName: [registration.firstName, registration.lastName]
          .filter(Boolean)
          .join(' '),
        currency: registration.currency ?? event.currency,
        createdByUserId: USER_IDS.john,
      };
      const pay = (amount: number, offset: number, method = 'BANK_TRANSFER') =>
        prisma.payment.create({
          data: {
            ...base,
            amount,
            method: method as 'BANK_TRANSFER' | 'CASH',
            paidOn: day(offset),
            fundId: fundFor(method).id,
          },
        });

      switch (scenario) {
        case 'unpaid':
          break;
        case 'deposit':
          await pay(Math.round(due / 2), -40);
          break;
        case 'transfer':
          await pay(due, -30 + (index % 20));
          break;
        case 'cash':
          await pay(due, 0, 'CASH');
          break;
        case 'overpaid': {
          // The same transfer twice.
          await pay(due, -25);
          await pay(due, -24);
          break;
        }
        case 'adjusted':
          await prisma.registration.update({
            where: { id: registration.id },
            data: {
              amountDueOverride: Math.round(due * 0.8),
              amountDueNote: 'Sibling discount',
              amountDueAdjustedAt: moment
                .utc(event.startAt)
                .subtract(50, 'days')
                .toDate(),
            },
          });
          await pay(Math.round(due * 0.8), -20);
          break;
        case 'cancelled': {
          // Paid, then cancelled with a cancellation fee kept.
          const payment = await pay(due, -45);
          const fee = Math.round(due * 0.2);
          await prisma.paymentRefund.create({
            data: {
              paymentId: payment.id,
              amount: due - fee,
              amountDueReduction: due - fee,
              refundedOn: day(-15),
              reason: 'Cancelled, fee kept',
              createdByUserId: USER_IDS.john,
            },
          });
          break;
        }
      }
    }
  }
}

export default new PaymentSeeder();
