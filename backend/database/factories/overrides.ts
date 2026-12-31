import type { CreateInput as OrmCreateInput } from '@prisma/orm-postgres/orm-client';
import type { Contract } from '#generated/database/contract';
import type { models } from '#core/database/orm.client';

type ModelName = Extract<keyof ReturnType<typeof models>, string>;

/** What creating a row of a model takes. */
export type CreateInput<M extends ModelName> = OrmCreateInput<
  Contract,
  M,
  'public'
>;

/**
 * What a factory lets its caller set: any field, and those it can't make up,
 * such as the row's parent.
 */
export type Overrides<
  M extends ModelName,
  Required extends keyof CreateInput<M> = never,
> = Partial<CreateInput<M>> & Pick<CreateInput<M>, Required>;
