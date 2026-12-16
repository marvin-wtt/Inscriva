/**
 * Frontend addresses the backend links to — emails, link previews, the
 * sitemap — keyed by the frontend's route names. The frontend router stays the
 * source of truth: `frontend/src/router/webRoutes.vitest.spec.ts` fails when a
 * path, name or param here no longer matches it.
 */
export const webRoutes = {
  home: '/',
  events: '/events',
  event: '/events/:eventId',
  'event.privacy': '/events/:eventId/privacy',
  'event.program': '/events/:eventId/program',
  login: '/login',
  setup: '/setup',
  'reset-password': '/reset-password',
  'forgot-password': '/forgot-password',
  'email-change.confirm': '/email-change/confirm',
  'email-change.revert': '/email-change/revert',
  'settings.security': '/settings/security',
  'newsletter.confirm': '/newsletters/confirm/:token',
  'newsletter.unsubscribe': '/newsletters/unsubscribe/:token',
  'newsletter.signup': '/newsletters/:newsletterId/signup',
  'management.event': '/management/events/:eventId',
  'management.event.dashboard': '/management/events/:eventId/dashboard',
  'management.event.participants': '/management/events/:eventId/participants',
  'management.event.tasks': '/management/events/:eventId/tasks',
  'management.event.settings.audit':
    '/management/events/:eventId/settings/audit',
  'management.organization': '/management/organizations/:organizationId',
  'management.organization.settings':
    '/management/organizations/:organizationId/settings',
  'management.newsletter': '/management/newsletters/:newsletterId',
  'administration.organizations': '/administration/organizations',
} as const;

export type WebRouteName = keyof typeof webRoutes;

type ParamNames<Path extends string> =
  Path extends `${string}:${infer Name}/${infer Rest}`
    ? Name | ParamNames<Rest>
    : Path extends `${string}:${infer Name}`
      ? Name
      : never;

export type WebRouteParams<Name extends WebRouteName> = Record<
  ParamNames<(typeof webRoutes)[Name]>,
  string
>;

const PARAM_PATTERN = /:(\w+)/g;

/** The path of a frontend route, with its params filled in. */
export function webPath<Name extends WebRouteName>(
  name: Name,
  params: WebRouteParams<Name>,
): string {
  const values = new Map<string, string>(Object.entries(params));

  return webRoutes[name].replace(PARAM_PATTERN, (_, key: string) =>
    encodeURIComponent(values.get(key) ?? ''),
  );
}

/**
 * Top-level paths kept out of search engines (`robots.txt`). Every top-level
 * frontend route except `/` must fall under one of them.
 */
export const NON_INDEXED_PATHS = [
  '/setup',
  '/login',
  '/register',
  '/forgot-password',
  '/email-change',
  '/reset-password',
  '/verify-email',
  '/verify-otp',
  '/secure-account',
  '/management',
  '/administration',
  '/settings',
  '/newsletters',
  '/print',
] as const;
