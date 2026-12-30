import type { Registration as RegistrationRow } from '#generated/prisma/client';

export interface Registration extends Omit<RegistrationRow, 'dateOfBirth'> {
  /** `YYYY-MM-DD` */
  dateOfBirth: string | null;
}
