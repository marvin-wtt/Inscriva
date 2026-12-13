import type {
  ConfirmationMode,
  Prisma,
  RegistrationStatus,
} from '#generated/prisma/client.js';
import type { PerGroup } from '@inscriva/common/entities';
import { isParticipant } from '@inscriva/common/domain/registration';
import { isFull } from './registration.capacity.js';

interface Submission {
  role: string | null | undefined;
  group: string | null;
  /** Its proof wording differed from what the browser showed. */
  flagged: boolean;
}

/**
 * The status a new registration starts in. Places are only counted for an
 * automatic decision about a participant; staff never wait.
 */
export async function initialStatus(
  tx: Prisma.TransactionClient,
  event: {
    id: string;
    confirmationMode: ConfirmationMode;
    maxParticipants: PerGroup<number>;
  },
  { role, group, flagged }: Submission,
): Promise<RegistrationStatus> {
  if (event.confirmationMode === 'MANUAL' || flagged) {
    return 'PENDING';
  }
  if (!isParticipant(role)) {
    return 'ACCEPTED';
  }

  return (await isFull(tx, event, group)) ? 'WAITLISTED' : 'ACCEPTED';
}
