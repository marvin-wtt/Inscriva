import type {
  Authentication as AuthenticationResource,
  Token,
} from '@inscriva/common/entities';
import { ProfileResource } from '#app/profile/profile.resource';
import type { ProfileUser } from '#app/profile/profile.types';

/** `access` only for clients without cookies; the web client never gets it. */
const authResource = (
  user: ProfileUser,
  access?: Token,
): AuthenticationResource => ({
  profile: new ProfileResource(user).transform(),
  ...(access && { tokens: { access } }),
});

export default authResource;
