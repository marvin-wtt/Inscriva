# Legal Agreements — Terms of Service and DPA (#730)

**Status: implemented.** An organization accepts the platform's Terms of Service and data processing agreement (Art. 28)
when it is created. Both are versioned Markdown documents, and every acceptance records the exact version shown.

## Decisions

- Three checkboxes at creation: authority to act for the organization, the Terms of Service and the DPA, each
  document name linking to its page.
- A new version never blocks anything. Acceptance is proof of what was shown, not a gate. Organization `ADMIN`s see a
  banner while the current version of either document is unaccepted (existing organizations, or a newly published
  version).
- An acceptance stores the user id and a snapshot of the user's name and the organization's name. It outlives the
  organization and is deleted 3 years after the organization is (Art. 6(1)(f), 17(3)(e)).
- Renaming an organization is allowed; switching it to a different legal entity is not (hint on the settings page).
- All four legal documents (imprint, privacy policy, Terms, DPA) live in one append-only `LegalDocumentVersion` table:
  every save adds a version, the current text is the latest. They are Markdown, edited in one panel
  (`LegalDocumentPanel`) with history. Only Terms and DPA are accepted. Registrations reference the privacy-policy
  version. The migration moves the old `legal_documents` rows in as version 1 (SQL, before dropping the table), and
  its data migration converts their HTML with `turndown` (underline is dropped).

## Data model

`LegalDocumentVersion` (type, version, content, publishedAt; unique per type and version) and
`LegalAgreementAcceptance` (version, organization and user with name snapshots, acceptedAt, organizationDeletedAt).
See `backend/database/contract.prisma`.

One row per document, so a new DPA version is accepted without touching the terms. Content is rendered with
`markdown-it` (`html: false`), so it needs no HTML sanitizing.

## Backend (`legal` module)

- `LegalService` (documents): `getCurrent(type)`, `getCurrentVersions()`, `publish(type, content)` (identical content
  reuses the current version; an agreement can't be emptied), `listVersions(type)`, `getVersion(type, version)`.
  `LegalAgreementService` (acceptance): pending, accept, deletion stamp, retention purge.
- Routes: public `GET /legal` (current versions), `GET /legal/:type/versions` and `GET /legal/:type/versions/:version`;
  system-admin `POST /legal/:type` (bare `guard()`).
- `POST /organizations` takes `acceptedVersionIds: { TERMS_OF_SERVICE, DATA_PROCESSING_AGREEMENT }`. A version that is
  not current → `409`; a type never published is not required. Organization and acceptances are written in one
  transaction.
- `GET /organizations/:id/agreements` lists the pending versions (for the banner); `POST` accepts them. Accepting
  binds the organization, so it reuses `organization.edit` (ADMIN only) rather than a new permission.
- `deleteOrganization` stamps `organizationDeletedAt` on the acceptances in the same transaction.
- Daily job in `RetentionModule.registerJobs` deletes acceptances whose `organizationDeletedAt` is over 3 years old.

## Frontend

- `OrganizationCreateDialog` becomes a `q-stepper`: contact → registered address and reviewer note → agreements (each
  document rendered in a scroll area with its checkbox; create enabled on this step only).
- Banner for `ADMIN`s when the organization has pending agreements, opening a dialog with the pending documents; shared
  `AgreementAcceptanceFields.vue`.
- Rename hint under the name field in `OrganizationSettingsPage.vue`.
- `LegalSettingsAdminPage`: Terms and DPA tabs with a Markdown editor per locale, version history, publish.
- Public `/legal/terms` and `/legal/dpa`, linked in the footer. All 5 locales.

## Docs and privacy

- `privacy.md` §1: the DPA is now accepted in the app (replaces "concluded outside the app"); §7: platform-held
  organization data with purpose and basis per field (contact email, phone and address are personal data for sole
  traders or home-registered associations; question whether phone is needed); §8: acceptance retention.
- `organizations.md`: agreements at creation, rename vs. entity change, acceptances outlive the organization.
- `docs/src`: creating an organization. The platform privacy policy (operator's text) must mention acceptance records.

## Tests

- Unit: publish reuses identical content; stale version → `409`; unpublished type not required; pending agreements;
  permission registry snapshot.
- Integration: two acceptances in one transaction; deletion keeps and stamps them; retention removes only those over
  3 years; re-acceptance `ADMIN` vs `MEMBER`.
- E2E: create flow through the stepper; seed one version of each document.
