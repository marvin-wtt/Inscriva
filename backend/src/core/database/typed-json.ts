import type { JsonValue } from '@prisma/orm-framework/contract/types';
import {
  CodecImpl,
  type CodecInstanceContext,
  type DataTypeValue,
} from '@prisma/orm-framework/components/codec';
import {
  CastExpr,
  type ProjectionExpr,
} from '@prisma/orm-family-sql/relational-core/ast';
import {
  definePostgresCodecs,
  PostgresCodecDescriptor,
} from '@prisma/orm-target-postgres/target/codec-descriptor';
import {
  pgJsonb,
  pgJsonbEnumRefusal,
} from '@prisma/orm-target-postgres/target/data-types';
import type { SqlControlExtensionDescriptor } from '@prisma/orm-family-sql/family/control';
import type { SqlRuntimeExtensionDescriptor } from '@prisma/orm-family-sql/runtime';
import { z } from 'zod';

/**
 * The TypeScript types of `jsonb` columns, by the name the contract uses:
 * `name json.Translatable`. Prisma can't express maps and unions itself. Each
 * is written into the generated types as it stands here, so it must resolve
 * globally. Compile time only: nothing checks the stored value.
 *
 * Modelled on prisma-orm-extension-typed-json (MIT, Omar Dulaimi) and Prisma's
 * own arktype-json extension.
 */
const JSON_TYPES = {
  AuditDetails: 'PrismaJson.AuditDetails',
  InternalFieldOptions: 'PrismaJson.InternalFieldOptions',
  LanguageSkills: 'PrismaJson.LanguageSkills',
  NumberPerGroup: 'PrismaJson.PerGroup<number>',
  Object: 'Record<string, unknown>',
  PaymentOptionKinds: 'PrismaJson.PaymentOptionKind[]',
  PrivacyNoticeContent: 'PrismaJson.PrivacyNoticeContent',
  StringList: 'string[]',
  StringPerGroup: 'PrismaJson.PerGroup<string>',
  Translatable: 'PrismaJson.Translatable',
} as const;

const CODEC_ID = 'typed/json@1' as const;

interface TypedJsonParams {
  readonly tsType: string;
}

class TypedJsonCodec extends CodecImpl<
  typeof CODEC_ID,
  readonly ['equality'],
  string | JsonValue
> {
  constructor(descriptor: TypedJsonDescriptor) {
    super(descriptor, pgJsonb);
  }

  toWire(value: unknown): Promise<string> {
    return Promise.resolve(JSON.stringify(value));
  }

  fromWire(wire: string | JsonValue): Promise<unknown> {
    return Promise.resolve(typeof wire === 'string' ? JSON.parse(wire) : wire);
  }

  fromDataTypeValue(value: DataTypeValue): unknown {
    return value.value;
  }

  toDataTypeValue(input: unknown): DataTypeValue {
    return this.dataTypeValueOf(JSON.parse(JSON.stringify(input)) as JsonValue);
  }
}

class TypedJsonDescriptor extends PostgresCodecDescriptor<TypedJsonParams> {
  override readonly codecId = CODEC_ID;
  override readonly dataType = pgJsonb.id;
  override readonly jsonType = 'any' as const;
  override readonly traits = ['equality'] as const;
  override readonly enumRefusal = pgJsonbEnumRefusal;
  override readonly paramsSchema = z.strictObject({
    tsType: z.string().min(1),
  });

  /** As text, so a document that is a plain string stays quoted for `fromWire`. */
  protected override jsonProjection(
    expression: ProjectionExpr,
  ): ProjectionExpr {
    return CastExpr.as(expression, 'text');
  }

  override renderOutputType({ tsType }: TypedJsonParams): string {
    return tsType;
  }

  override factory(): (ctx: CodecInstanceContext) => TypedJsonCodec {
    return () => new TypedJsonCodec(this);
  }
}

const codecDescriptors = definePostgresCodecs([new TypedJsonDescriptor()]);

/**
 * Read by the generated `contract.d.ts`; the column's own type replaces
 * `unknown`. Not an interface: Prisma takes this for a `Record`, and falls back
 * to `unknown` for every aggregate if it isn't one.
 *
 * @public
 */
// eslint-disable-next-line @typescript-eslint/consistent-type-definitions
export type CodecTypes = {
  readonly [CODEC_ID]: {
    readonly input: unknown;
    readonly output: unknown;
    readonly json: JsonValue;
    readonly traits: 'equality';
  };
};

const extension = {
  kind: 'extension',
  id: 'typed-json',
  familyId: 'sql',
  targetId: 'postgres',
  version: '1.0.0',
} as const;

const createInstance = () =>
  ({ familyId: 'sql', targetId: 'postgres' }) as const;

/** For `prisma.config.ts`: emitting the contract and planning migrations. */
export const typedJsonControl: SqlControlExtensionDescriptor<'postgres'> = {
  ...extension,
  authoring: {
    type: {
      json: Object.fromEntries(
        Object.entries(JSON_TYPES).map(([name, tsType]) => [
          name,
          {
            kind: 'typeAlias',
            output: { type: { codecId: CODEC_ID, typeParams: { tsType } } },
          } as const,
        ]),
      ),
    },
  },
  types: {
    codecTypes: {
      codecDescriptors,
      import: {
        package: '#core/database/typed-json',
        named: 'CodecTypes',
        alias: 'TypedJsonTypes',
      },
    },
  },
  create: createInstance,
};

/** For the client. */
export const typedJsonRuntime: SqlRuntimeExtensionDescriptor<'postgres'> = {
  ...extension,
  types: { codecTypes: { codecDescriptors } },
  codecs: () => [...codecDescriptors],
  create: createInstance,
};
