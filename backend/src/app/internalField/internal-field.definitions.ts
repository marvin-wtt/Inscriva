import { injectable } from 'inversify';
import { models } from '#core/database/orm.client';

/**
 * Reads the fields an event has. Apart from `InternalFieldService`, which
 * changes them and needs the registrations for that: they in turn need the
 * definitions to check their values.
 */
@injectable()
export class InternalFieldDefinitions {
  /** All of them, archived ones included, in the order they were made. */
  async ofEvent(eventId: string) {
    return models()
      .InternalField.where({ eventId })
      .orderBy([(field) => field.createdAt.asc(), (field) => field.id.asc()])
      .all();
  }

  /**
   * Holds the event's fields as they are until the transaction ends, so no
   * value is written to a field being archived, changed or deleted. Take it
   * before locking a registration: a deletion locks in that order too.
   */
  async lockShared(eventId: string): Promise<void> {
    await models()
      .InternalField.select('id')
      .where({ eventId })
      .forShare()
      .all();
  }
}
