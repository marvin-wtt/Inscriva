import { z, type ZodType } from 'zod';
import { EmailSchema, PasswordSchema } from '#core/validation/helper';
import { refinePasswordContext } from '#core/validation/password';
import type {
  AuthConfirmData,
  LoginData,
  PasskeyLoginData,
} from '@inscriva/common/entities';
import { authenticationResponse } from '#app/passkey/passkey.validation';

const register = z.object({
  body: z
    .object({
      name: z.string(),
      email: EmailSchema,
      password: PasswordSchema,
    })
    .superRefine(refinePasswordContext),
});

const login = z.object({
  body: z.object({
    email: EmailSchema,
    password: z.string(),
    remember: z.boolean().default(false),
  }) satisfies ZodType<LoginData>,
});

const verifyOTP = z.object({
  body: z.object({
    token: z.string(),
    otp: z.string(),
    remember: z.boolean().default(false),
  }),
});

const loginWithPasskey = z.object({
  body: z.object({
    response: authenticationResponse,
    remember: z.boolean().default(false),
  }) satisfies ZodType<PasskeyLoginData>,
});

const confirm = z.object({
  body: z.union([
    z.object({
      password: z.string(),
      // Either a 6-digit TOTP or a longer recovery code.
      otp: z.string().min(6).optional(),
    }),
    z.object({ response: authenticationResponse }),
  ]) satisfies ZodType<AuthConfirmData>,
});

const forgotPassword = z.object({
  body: z.object({
    email: EmailSchema,
  }),
});

const resetPassword = z.object({
  body: z
    .object({
      token: z.string(),
      email: EmailSchema,
      password: PasswordSchema,
    })
    .superRefine(refinePasswordContext),
});

const verifyEmail = z.object({
  body: z.object({
    token: z.string(),
  }),
});

const emailChange = z.object({
  body: z.object({
    token: z.string(),
  }),
});

const sendEmailVerification = z.object({
  body: z.object({
    token: z.string(),
  }),
});

export default {
  register,
  login,
  verifyOTP,
  loginWithPasskey,
  confirm,
  forgotPassword,
  resetPassword,
  verifyEmail,
  emailChange,
  sendEmailVerification,
};
