import { injectable } from 'inversify';
import { BaseService } from '#core/base/BaseService';
import type { PrismaTransaction } from '#core/database/transaction';

/**
 * Reads the fields an event has. Apart from `InternalFieldService`, which
 * changes them and needs the registrations for that: they in turn need the
 * definitions to check their values.
 */
@injectable()
export class InternalFieldDefinitions extends BaseService {
  /** All of them, archived ones included, in the order they were made. */
  async ofEvent(eventId: string) {
    return this.db.internalField.findMany({
      where: { eventId },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    });
  }

  /**
   * The event's fields, held as they are until the transaction ends, so no
   * value is written to a field being archived, changed or deleted. Take it
   * before locking a registration: a deletion locks in that order too.
   */
  async lockShared(tx: PrismaTransaction, eventId: string) {
    // MariaDB knows no `FOR SHARE`.
    await tx.$queryRaw`SELECT id FROM internal_fields WHERE event_id = ${eventId} LOCK IN SHARE MODE`;

    return this.ofEvent(eventId);
  }
}
