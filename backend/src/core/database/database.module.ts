import type { CoreModule } from '#core/base/CoreModule';
import {
  disconnectDatabase,
  verifyDatabaseConnection,
} from '#core/database/orm.client';

export class DatabaseModule implements CoreModule {
  async configure(): Promise<void> {
    await verifyDatabaseConnection();
  }

  async shutdown(): Promise<void> {
    await disconnectDatabase();
  }
}
