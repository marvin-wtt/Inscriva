# CLAUDE.md — permission scopes

Permissions are scoped RBAC. All three scopes — `event`, `newsletter`,
`organization` — run through **one** generic mechanism, declared in
`common/src/permissions/scopes.ts`:

```ts
export interface PermissionScopes {
  event: { role: EventManagerRole; permission: EventScopedPermission };
  newsletter: { role: NewsletterManagerRole; permission: NewsletterPermission };
  organization: { role: OrganizationRole; permission: OrganizationPermission };
}
```

- **Declare**: a module returns its grants from `registerPermissions()`, keyed by scope. `boot.ts` merges them into the
  single `permissionRegistry`
  (`permissionRegistry.for('event').getPermissions(role)`). Registration is additive, so no one file holds the whole
  policy — `tests/unit/core/permission-registry.test.ts`
  snapshots the assembled result.
- **Guard**: `scoped(scope, permission)` (`#core/permission/permission.guard`) reads the bound model named by the scope's
  `ScopeResolver` and asks it for the user's permission set. `hasEventPermission(p)`, `newsletterManager(p)` and
  `organizationMember(p)` are one-line aliases of it. The owning module declares its resolver by returning it from
  `registerScopeResolvers()`; `boot.ts` registers each one and then calls `assertScopeResolversComplete()`, so a scope
  left unwired fails the boot instead of 500-ing on the first guarded request. Exactly one module owns a scope —
  registering a second resolver for it throws. Both the resolver and its alias live in the **subject** module's guard
  file, named after the scope's bound model (`event/event.guard.ts`, `newsletter/newsletter.guard.ts`,
  `organization/organization.guard.ts`) — not in the membership module whose service they call. Guards over a membership
  _record_ (`eventManagerSelf`, `eventManagerSubscriber`) stay with that record's module.
- **Resolve once per scope**: `EventManagerService.getManagerAuthorization`,
  `NewsletterManagerService.getManagerPermissions` and
  `OrganizationMemberService.getMemberPermissions` are the only places their scope's permissions are computed; the
  guard, the profile resource and (for events) the SSE subscriber all go through them. A bulk lookup over many
  records (`EventManagerService.usersWithManagerPermission`) resolves each record with the same helper
  (`recordPermissions`) instead of a role list of its own.
- **Type safety**: use `ScopePermission<'event'>` (or `EventScopedPermission`) for event-only APIs. `Permission` is the
  union of all three scopes — passing an organization string to a event API must be a compile error, not a silent
  `false`.
- **Adding a permission**: use the `add-permission` skill.
- **Never hardcode the matrix in the frontend.** `GET /permissions` serves
  `permissionRegistry.toMatrix()`; `usePermissionMatrix(scope)` consumes it.
- **Own records** (`:own` grants): see `backend/CLAUDE.md`.

State rules (`registrationOpen`, `eventOrganizationVerified`,
`eventManagerSelf`, `organizationMemberSelf`, `inPublicDirectory`, `file.guard.ts`)
are deliberately **not** permissions — they stay plain `GuardFn`s composed with
`or`/`and`.
