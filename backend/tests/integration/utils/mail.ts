import type { BuiltMail } from '#core/mail/mail.types';
import { expect, vi } from 'vitest';
import { NoOpMailer } from '#core/mail/drivers/noop.mailer';

export const mailer = NoOpMailer.prototype;

export function expectEmailWith(data: Partial<BuiltMail>) {
  expect(mailer.sendMail).toHaveBeenCalledWith(expect.objectContaining(data));
}

export function expectNoEmailWith(data: Partial<BuiltMail>) {
  expect(mailer.sendMail).not.toHaveBeenCalledWith(
    expect.objectContaining(data),
  );
}

export function expectEmailCount(count: number) {
  expect(mailer.sendMail).toBeCalledTimes(count);
}

export function expectEmailTo(address: string, name?: string) {
  expect(mailer.sendMail).toBeCalledTimes(1);
  expect(mailer.sendMail).toHaveBeenCalledWith(
    expect.toSatisfy((mail) => {
      const to = mail.to;

      if (name) {
        return (
          typeof to === 'object' &&
          to !== null &&
          to.name === name &&
          to.address === address
        );
      }

      return (
        to === address ||
        (typeof to === 'object' &&
          to !== null &&
          to.address === address &&
          typeof to.name === 'string')
      );
    }),
  );
}

// Only its hash is stored, so the token comes from the confirmation mail
export const mailedToken = (address: string): string => {
  const mail = vi
    .mocked(mailer.sendMail)
    .mock.calls.map(([sent]) => sent)
    .findLast((sent) =>
      [sent.to]
        .flat()
        .some((to) => (typeof to === 'string' ? to : to.address) === address),
    );
  const token = /token=([\w-]+)/.exec(mail?.html ?? '')?.[1];
  if (!token) {
    throw new Error(`No token mailed to ${address}`);
  }

  return token;
};
