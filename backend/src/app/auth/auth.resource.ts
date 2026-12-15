import type {
  Authentication as AuthenticationResource,
  Token,
} from '@inscriva/common/entities';
import { ProfileResource } from '#app/profile/profile.resource';
import type { ProfileUser } from '#app/profile/profile.types';

interface AuthWithData {
  user: ProfileUser;
  /** Only for clients without cookies; the web client never gets it. */
  access?: { token: string; expires: Date };
}

const authResource = (data: AuthWithData): AuthenticationResource => {
  return {
    profile: new ProfileResource(data.user).transform(),
    ...(data.access && { tokens: { access: convertToken(data.access) } }),
  };
};

const convertToken = (token: { token: string; expires: Date }): Token => {
  return {
    token: token.token,
    expires: token.expires.toISOString(),
  };
};

export default authResource;
