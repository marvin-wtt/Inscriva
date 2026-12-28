import type { Request } from 'express';
import { type ZodObject, type z, ZodError } from 'zod';
import { fromError } from 'zod-validation-error';
import ApiError from '#core/router/ApiError';
import httpStatus from 'http-status';
import { removeRequestFiles } from '#core/storage/tmp-files';

export async function validateRequest<T extends ZodObject>(
  req: Request,
  schema: T,
): Promise<Readonly<z.infer<T>>> {
  try {
    // It is important to await here to catch the error
    return (await schema.readonly().parseAsync(req)) as Readonly<z.infer<T>>;
  } catch (err) {
    await removeRequestFiles(req);

    if (err instanceof ZodError) {
      const validationError = fromError(err);

      throw new ApiError(httpStatus.BAD_REQUEST, validationError.toString(), {
        code: errorCode(err),
      });
    }

    throw err;
  }
}

// A refinement names a code the client can explain, as `params.errorCode`
function errorCode(err: ZodError): string | undefined {
  for (const issue of err.issues) {
    const code: unknown =
      issue.code === 'custom' ? issue.params?.errorCode : undefined;
    if (typeof code === 'string') {
      return code;
    }
  }

  return undefined;
}
