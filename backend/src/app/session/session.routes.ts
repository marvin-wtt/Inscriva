import { auth } from '#core/auth/auth.middleware';
import { SessionController } from '#app/session/session.controller';
import { controller } from '#core/router/bindController';
import { ModuleRouter } from '#core/router/ModuleRouter';
import { resolve } from '#core/ioc/container';

export class SessionRouter extends ModuleRouter {
  protected registerBindings() {
    // Sessions are looked up scoped to the authenticated user by the service
  }

  protected defineRoutes() {
    const sessionController = resolve(SessionController);

    this.router.use(auth({ secondFactor: 'optional' }));

    this.router.get('/', controller(sessionController, 'index'));
    this.router.delete('/', controller(sessionController, 'destroyOthers'));
    this.router.delete('/:sessionId', controller(sessionController, 'destroy'));
  }
}
