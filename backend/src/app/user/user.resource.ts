import { type User, Role } from '#generated/prisma/client.js';
import type { User as UserResourceData } from '@inscriva/common/entities';
import { JsonResource } from '#core/resource/JsonResource';
import {
  hasSecondFactor,
  type SecondFactorUser,
} from '#core/auth/second-factor';

type PartialUser = Pick<
  User,
  | 'id'
  | 'name'
  | 'email'
  | 'locale'
  | 'role'
  | 'emailVerified'
  | 'locked'
  | 'lastSeen'
  | 'createdAt'
> &
  Required<SecondFactorUser>;

export class UserResource extends JsonResource<PartialUser, UserResourceData> {
  transform(): UserResourceData {
    return {
      id: this.data.id,
      name: this.data.name,
      email: this.data.email,
      locale: this.data.locale,
      role: convertRole(this.data.role),
      emailVerified: this.data.emailVerified,
      secondFactorEnabled: hasSecondFactor(this.data),
      locked: this.data.locked,
      lastSeen: this.data.lastSeen?.toISOString() ?? null,
      createdAt: this.data.createdAt.toISOString(),
    };
  }
}

const convertRole = (role: Role): UserResourceData['role'] => {
  switch (role) {
    case Role.ADMIN:
      return 'ADMIN';
    case Role.USER:
      return 'USER';
  }
};
