import type { User } from '#core/database/models';
import httpStatus from 'http-status';
import ApiError from '#core/router/ApiError';
import { encryptPassword } from '#core/encryption';
import {
  type AccountDeletionBlocker,
  EMAIL_TAKEN,
  type UserUpdateData,
} from '@inscriva/common/entities';
import { or } from '@prisma/orm-postgres/orm-client';
import { isPast, pageOf } from '#core/database/cursor';
import { orEarliest, sortable } from '#core/database/expressions';
import { found } from '#core/database/found';
import { containing } from '#core/database/like';
import {
  type Condition,
  type ModelFilter,
  models,
  ormTransaction,
} from '#core/database/orm.client';
import { EventService } from '#app/event/event.service';
import { inject, injectable } from 'inversify';
import type { ProfileUser } from '#app/profile/profile.types';
import { AuditService } from '#app/audit/audit.service';
import { AccountLifecycle } from '#app/user/account.lifecycle';

// What `UserResource` needs to tell whether the user has a second factor
/** What `UserResource` shows, so lists never load a password hash. */
const LISTED_COLUMNS = [
  'id',
  'name',
  'email',
  'locale',
  'role',
  'emailVerified',
  'locked',
  'lastSeen',
  'createdAt',
] as const;

const users = () =>
  models()
    .User.include('twoFactor', (twoFactor) => twoFactor.select('confirmedAt'))
    .include('passkeys', (passkeys) => passkeys.count());

const profiles = () =>
  users()
    .include('eventRoles')
    .include('newsletterManagers')
    .include('recoveryCodes', (codes) => codes.where({ usedAt: null }).count())
    .include('organizationMembers', (members) =>
      members.include('organization', (organization) =>
        organization
          .select('id', 'verificationStatus')
          // Needed to project organization-derived event and newsletter access
          // into `eventAccess`/`newsletterAccess`, so the client gates UI
          // exactly as the server gates requests.
          .include('events', (events) => events.select('id'))
          .include('newsletters', (newsletters) => newsletters.select('id')),
      ),
    )
    .include('adminAccessGrants', (grants) =>
      grants
        .where({ endedAt: null })
        .where((grant) => grant.expiresAt.gt(new Date()))
        .orderBy((grant) => grant.expiresAt.asc()),
    );

type LoadedProfile = NonNullable<
  Awaited<ReturnType<ReturnType<typeof profiles>['first']>>
>;

function toProfile({
  password: _password,
  organizationMembers,
  ...user
}: LoadedProfile): ProfileUser {
  return {
    ...user,
    // Always there: a member belongs to its organization.
    organizationMembers: organizationMembers.flatMap(
      ({ organization, ...member }) =>
        organization ? [{ ...member, organization }] : [],
    ),
  };
}

type UserData = Pick<User, 'email' | 'name' | 'password'> &
  Partial<Pick<User, 'role' | 'locale' | 'locked'>>;

interface UserFilter {
  search?: string;
  name?: string;
  email?: string;
  role?: User['role'];
  status?: 'active' | 'locked' | 'unverified';
}

type UserSortColumn =
  | 'name'
  | 'email'
  | 'role'
  | 'lastSeen'
  | 'createdAt'
  | 'emailVerified'
  | 'locked';

@injectable()
export class UserService {
  constructor(
    @inject(EventService) private readonly eventService: EventService,
    @inject(AuditService) private readonly audit: AuditService,
    @inject(AccountLifecycle)
    private readonly accountLifecycle: AccountLifecycle,
  ) {}

  async createUser(data: UserData) {
    if (await this.getUserByEmail(data.email)) {
      throw new ApiError(httpStatus.BAD_REQUEST, 'Email already taken');
    }

    return users().create({
      name: data.name,
      email: data.email,
      password: await encryptPassword(data.password),
      role: data.role,
      locale: data.locale,
      locked: data.locked,
    });
  }

  async queryUsers(
    filter: UserFilter = {},
    options: {
      limit?: number;
      cursor?: string;
      sortBy?: UserSortColumn;
      sortType?: 'asc' | 'desc';
    } = {},
  ) {
    const limit = options.limit ?? 25;
    const sortBy = options.sortBy ?? 'lastSeen';
    const sortType = options.sortType ?? 'desc';

    const matching = users().where(matchesFilter(filter));
    const after = options.cursor
      ? await models().User.first({ id: options.cursor })
      : undefined;

    const sort = sortBy === 'lastSeen' ? orEarliest : sortable;
    const items =
      after === null
        ? []
        : await matching
            .with(
              (rows) =>
                after &&
                rows.where((row, { fns }) =>
                  isPast(
                    fns.raw,
                    { value: sort(fns.raw, row[sortBy]), id: row.id },
                    { value: after[sortBy], id: after.id },
                    sortType,
                  ),
                ),
            )
            .orderBy([
              (row, { fns }) => sort(fns.raw, row[sortBy])[sortType](),
              (row) => row.id[sortType](),
            ])
            .limit(limit + 1)
            .select(...LISTED_COLUMNS)
            .all();

    const { page, nextCursor } = pageOf(items, limit);
    const total = options.cursor
      ? undefined
      : await countUsers(matchesFilter(filter));

    return { users: page, nextCursor, limit, total };
  }

  async getOverviewCounts() {
    const [total, unverified] = await Promise.all([
      countUsers(),
      countUsers((user) => user.emailVerified.eq(false)),
    ]);

    return { total, unverified };
  }

  async getProfileUserById(id: string): Promise<ProfileUser> {
    return toProfile(found(await profiles().where({ id }).first()));
  }

  /** System administrators, for notifications that need a human moderator. */
  async getAdministrators() {
    return models()
      .User.select('name', 'email', 'locale')
      .where({ role: 'ADMIN', locked: false })
      .all();
  }

  async getUserById(id: string) {
    return users().where({ id }).first();
  }

  async getUserByIdOrFail(id: string): Promise<User> {
    return found(await models().User.first({ id }));
  }

  async updateUserLastSeenByIdWithEvents(userId: string) {
    const user = toProfile(
      found(
        await profiles()
          .where({ id: userId })
          .updateFirst({ lastSeen: new Date() }),
      ),
    );

    const events = await this.eventService.getEventsByUserId(userId);

    return {
      ...user,
      events,
    };
  }

  async getUserByEmail(email: string): Promise<User | null> {
    return models().User.first({ email });
  }

  async updateUserById(userId: string, data: UserUpdateData) {
    // Verify email not taken yet
    if (data.email !== undefined) {
      const user = await this.getUserByEmail(data.email);

      if (user && user.id !== userId) {
        throw new ApiError(httpStatus.BAD_REQUEST, 'Email already taken', {
          code: EMAIL_TAKEN,
        });
      }
    }

    const password = data.password
      ? await encryptPassword(data.password)
      : undefined;

    return ormTransaction(async () => {
      const user = found(
        await users().where({ id: userId }).updateFirst({
          name: data.name,
          email: data.email,
          emailVerified: data.emailVerified,
          password,
          role: data.role,
          locale: data.locale,
          locked: data.locked,
        }),
      );

      // A verified address may now match pending invitations.
      if (user.emailVerified && (data.emailVerified || data.email)) {
        await this.accountLifecycle.emailVerified(user);
      }

      return user;
    });
  }

  async deleteUserById(userId: string) {
    await ormTransaction(async () => {
      const user = await this.getUserByIdOrFail(userId);
      const blockers = await this.getDeletionBlockers(userId);
      if (blockers.length > 0) {
        throw new ApiError(
          httpStatus.CONFLICT,
          'The account is the only director, owner or administrator of an event, newsletter or organization. Hand it over or delete it first.',
        );
      }

      await this.accountLifecycle.deleting(user);
      await this.audit.rememberDeletedUser(user);

      found(await models().User.where({ id: userId }).deleteFirst());
    });
  }

  async getDeletionBlockers(userId: string): Promise<AccountDeletionBlocker[]> {
    return this.accountLifecycle.deletionBlockers(userId);
  }

  /** For a user who lost their second factor: TOTP and passkeys alike. */
  async resetTwoFactorById(userId: string) {
    await ormTransaction(async () => {
      await models().UserTwoFactor.where({ userId }).deleteAndCount();
      await models().TwoFactorRecoveryCode.where({ userId }).deleteAndCount();
      await models().UserPasskey.where({ userId }).deleteAndCount();
      await models()
        .Session.where({ userId })
        .updateAndCount({ secondFactor: false });
    });

    return found(await this.getUserById(userId));
  }
}

async function countUsers(filter?: ModelFilter<'User'>): Promise<number> {
  const { count } = await models()
    .User.with((rows) => filter && rows.where(filter))
    .aggregate((rows) => ({ count: rows.count() }));

  return count;
}

function matchesFilter(filter: UserFilter): ModelFilter<'User'> {
  const { search, name, email, role, status } = filter;

  return (user, { fns }) => {
    const conditions: Condition[] = [];
    if (search) {
      const pattern = containing(search);
      conditions.push(or(user.name.ilike(pattern), user.email.ilike(pattern)));
    }
    if (name) {
      conditions.push(user.name.ilike(containing(name)));
    }
    if (email) {
      conditions.push(user.email.ilike(containing(email)));
    }
    if (role) {
      conditions.push(user.role.eq(role));
    }
    if (status === 'locked') {
      conditions.push(user.locked.eq(true));
    } else if (status === 'unverified') {
      conditions.push(user.emailVerified.eq(false));
    } else if (status === 'active') {
      conditions.push(user.locked.eq(false), user.emailVerified.eq(true));
    }

    return fns.and(...conditions);
  };
}
