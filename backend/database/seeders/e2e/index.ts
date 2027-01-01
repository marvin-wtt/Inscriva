import { disconnectDatabase } from '#core/database/orm.client';

import { seedE2e } from './seed.js';

seedE2e()
  .then(async () => {
    await disconnectDatabase();
  })
  .catch(async (e) => {
    console.error(e);
    await disconnectDatabase();
    process.exit(1);
  });
