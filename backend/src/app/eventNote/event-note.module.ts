import type { AppModule, AppRouter, BindOptions } from '#core/base/AppModule';
import type { ScopedPermissions } from '@inscriva/common/permissions';
import { resolve } from '#core/ioc/container';
import { EventNoteRouter } from '#app/eventNote/event-note.routes';
import { EventNoteService } from '#app/eventNote/event-note.service';
import { EventNoteController } from '#app/eventNote/event-note.controller';

export class EventNoteModule implements AppModule {
  bindContainers(options: BindOptions) {
    options.bind(EventNoteService).toSelf().inSingletonScope();
    options.bind(EventNoteController).toSelf().inSingletonScope();
    options.bind(EventNoteRouter).toSelf().inSingletonScope();
  }

  registerApiRoutes(router: AppRouter): void {
    router.useRouter('/events/:eventId/notes', resolve(EventNoteRouter));
  }

  // Kept by the team on site; the treasurer's role is finances only.
  registerPermissions(): ScopedPermissions {
    return {
      event: {
        DIRECTOR: [
          'event.notes.view',
          'event.notes.create',
          'event.notes.edit',
          'event.notes.delete',
        ],
        COORDINATOR: [
          'event.notes.view',
          'event.notes.create',
          'event.notes.edit',
          'event.notes.delete',
        ],
        COUNSELOR: [
          'event.notes.view',
          'event.notes.create',
          'event.notes.edit',
          'event.notes.delete',
        ],
        VIEWER: ['event.notes.view'],
      },
    };
  }
}
