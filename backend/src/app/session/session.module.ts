import type { AppModule, AppRouter, BindOptions } from '#core/base/AppModule';
import type { JobScheduler } from '#core/scheduler/JobScheduler';
import { SessionRouter } from '#app/session/session.routes';
import { SessionController } from '#app/session/session.controller';
import { SessionService } from '#app/session/session.service';
import { registerAuthStrategies } from '#app/session/session.strategy';
import { resolve } from '#core/ioc/container';
import logger from '#core/logger';

export class SessionModule implements AppModule {
  bindContainers(options: BindOptions) {
    options.bind(SessionService).toSelf().inSingletonScope();
    options.bind(SessionController).toSelf().inSingletonScope();
  }

  configure(): void {
    registerAuthStrategies();
  }

  registerApiRoutes(router: AppRouter): void {
    router.useRouter('/sessions', new SessionRouter());
  }

  registerJobs(scheduler: JobScheduler): void {
    scheduler.schedule('expired-session-cleanup', '20 * * * *', async () => {
      const count = await resolve(SessionService).purgeExpiredSessions();
      logger.info(`Removed ${count.toString()} expired session(s)`);
    });
  }
}
