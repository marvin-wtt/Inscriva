# CLAUDE.md — organizations

Events and newsletters are owned by an `Organization`, moderated by system administrators — full design in
`architecture/organizations.md`. Roles are `ADMIN`/`MEMBER`, resolved through the
`organization` permission scope (`#core/permission`).

- `organizationId` is **required** on `POST /events` and `POST /newsletters`; there is no server-side default. The id
  arrives in the body and guards run before validation, so
  `organizationFromBody()` binds it as the `organization` model ahead of
  `guard(organizationMember(…))`.
- An unverified organization may build events and newsletters freely, publication settings included — reach is **gated at
  the outward-facing action**, never at write time. The gates are
  `inPublicDirectory` (public listing, in `event.service.ts`), the event `show` route guard,
  `eventPubliclyVisible` (link previews — see below), `registrationOpen`
  combined with `eventOrganizationVerified` (registrations), and
  `newsletterOrganizationVerified` (sending newsletter messages, and adding or importing subscribers, since each is
  mailed a confirmation). Management UI reads
  `Event.organizationVerificationStatus` / `Newsletter.organizationVerificationStatus` to explain why an event isn't
  reaching anyone or why sending is disabled.
- Organization `ADMIN`s hold exactly `ORGANIZATION_EVENT_PERMISSIONS`
  (`event.view`, `event.edit`, `event.managers.view`) on every event their organization owns, merged in
  `EventManagerService.getManagerAuthorization()`, and exactly `ORGANIZATION_NEWSLETTER_PERMISSIONS`
  (`newsletter.view`, `newsletter.managers.view`) on every newsletter it owns, merged in
  `NewsletterManagerService.getManagerPermissions()`. **Never extend either constant to personal data** — registrations
  for events, subscribers for newsletters — nor to `newsletter.messages.*`; tests assert both sets' exact contents.
- Those implicit grants carry no manager record, so the owning entities never appear under
  `GET /profile/events` or `GET /profile/newsletters`. `GET /organizations/:id/events` and
  `GET /organizations/:id/newsletters` exist to make them reachable — add the matching listing whenever a new implicit
  grant is introduced, or the permission is unreachable outside a direct link.
