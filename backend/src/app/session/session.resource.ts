import type { Session } from '#core/database/models';
import type { UserSession } from '@inscriva/common/entities';
import { JsonResource } from '#core/resource/JsonResource';

export class SessionResource extends JsonResource<
  Session & { current: boolean },
  UserSession
> {
  transform(): UserSession {
    return {
      id: this.data.id,
      userAgent: this.data.userAgent,
      remember: this.data.remember,
      startedAt: this.data.startedAt.toISOString(),
      lastUsedAt: this.data.lastUsedAt.toISOString(),
      current: this.data.current,
    };
  }
}
