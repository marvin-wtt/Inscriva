# Contributing to Inscriva

Thank you for your interest in contributing to Inscriva!

Contributions of all kinds are welcome, including bug reports,
feature suggestions, translations, documentation, accessibility
improvements, tests and code.

By participating in this project, you agree to follow our
[Code of Conduct](CODE_OF_CONDUCT.md).

Security vulnerabilities must be reported privately according to
our [Security Policy](SECURITY.md).

## Reporting Bugs

Before opening an issue, search the
[existing issues](https://github.com/marvin-wtt/Inscriva/issues)
to avoid duplicates.

A useful bug report includes:

- The affected Inscriva version.
- Relevant environment and configuration details.
- Steps to reproduce the issue.
- The expected behavior.
- The actual behavior.
- Relevant screenshots or sanitized logs, if available.

Never include real participant data, credentials, authentication
tokens or other sensitive information in public issues.

## Suggesting Features

Feature suggestions are welcome.

When proposing a feature, describe:

- The problem you are trying to solve.
- The intended use case.
- The proposed behavior.
- Relevant alternatives or limitations.

For substantial features, architectural changes or breaking changes,
please open an issue before beginning implementation so that the
approach can be discussed.

Small fixes and documentation improvements do not require a
prior discussion.

## Development Setup

Requirements:

- Node.js 24 (see `.nvmrc`)
- npm 10+
- Docker with Docker Compose

Install the dependencies and prepare the development environment:

```bash
npm install
docker compose -f backend/docker-compose.yml --profile dev up -d
npm run build --workspace common
npm run db:migrate --workspace backend
npm run db:seed --workspace backend
```

Start the backend and frontend in separate terminals:

```bash
npm run dev --workspace backend
```

```bash
npm run dev --workspace frontend
```

The Docker services include PostgreSQL, Redis and MailDev.

Outgoing development emails can be viewed at
<http://localhost:1080>.

See the [README](README.md) for the repository structure and
additional configuration details.

## Making Changes

Create a branch based on `main` and keep your changes focused
on a single purpose.

Follow the project conventions documented in:

- [`CLAUDE.md`](CLAUDE.md)
- [`backend/CLAUDE.md`](backend/CLAUDE.md)
- [`frontend/CLAUDE.md`](frontend/CLAUDE.md)

These conventions apply to all contributors, regardless of the
development tools they use.

Important conventions include:

- Primary keys are ULID strings, never integers.
- Authorization must use the existing RBAC permission guards,
  not manual role checks.
- New user-facing strings require translation keys in all five
  supported locales (en, de, fr, cs, pl).
- Use MD3 design tokens (`var(--md3-*)`) instead of hard-coded colors.
- Use `import type` for type-only imports.
- Reuse existing components, utilities and architectural patterns
  where appropriate.
- Avoid unrelated refactoring and formatting changes.

Database changes require a Prisma migration (`prisma migration plan`, see
[`backend/README.md`](backend/README.md#database)).
Never modify a migration that has already been included in a release.

User-facing changes should include corresponding documentation
updates in [`docs/src/`](docs/src).

Add or update tests for the behavior you introduce or change.

## Security and Privacy

Inscriva processes potentially sensitive personal data, including
data relating to minors.

Contributions must respect the project's security and privacy
requirements.

In particular:

- Validate untrusted input on the server.
- Enforce authentication and authorization on the server.
- Preserve organization and event boundaries.
- Avoid logging personal data, credentials or secrets.
- Use synthetic or anonymized data in tests, fixtures and screenshots.
- Respect existing consent, data retention and deletion mechanisms.
- Do not commit credentials, environment secrets or private keys.
- Consider security implications when changing authentication,
  authorization, data exports or file handling.

## Accessibility and Internationalization

Inscriva aims to be accessible and usable across languages and devices.

When changing the user interface:

- Prefer accessible, semantic components.
- Support keyboard navigation and visible focus indicators.
- Provide meaningful labels for interactive elements.
- Do not rely on color alone to communicate information.
- Consider screen readers and sufficient color contrast.
- Ensure layouts work on mobile devices.
- Account for translations of different lengths.
- Avoid hard-coded user-facing text.

## Dependencies

Avoid introducing new dependencies unless they provide a clear benefit.

When adding a dependency, consider:

- Maintenance and long-term availability.
- Security and privacy implications.
- License compatibility.
- Bundle size and performance.
- External service dependencies.
- Impact on self-hosted deployments.

New mandatory external services should be discussed before
implementation.

## AI-Assisted Contributions

The use of AI-assisted development tools is welcome.

Contributors remain responsible for the quality, correctness,
security and licensing of their contributions, regardless of
how they were produced.

AI-generated or AI-assisted code must be reviewed, understood
and tested before submission.

Do not submit generated changes that you cannot explain or maintain.

Do not provide confidential information, credentials or real
participant data to external AI services.

AI attribution in commit messages is optional unless required
by the applicable terms of a particular tool or service.

## Checks

Before opening a pull request, run:

```bash
npm run build
npm run typecheck
npm run lint --workspaces --if-present
npm run knip
npm run format:check --workspaces --if-present
npm run test:unit --workspace backend -- run
npm run test --workspace frontend
```

Integration tests (`npm run test:int --workspace backend`) require
the test database provided by the Docker setup.

Playwright end-to-end tests are located in `e2e/`.

CI runs integration and end-to-end tests on every pull request.
Running these locally is encouraged when changing related behavior.

A pre-commit hook formats staged files using Prettier.

## Commit Messages

Commits follow
[Conventional Commits](https://www.conventionalcommits.org/)
and are validated by commitlint.

Release versions and release notes are generated from commit
messages using release-please.

Examples:

```text
feat(auth): Add passkeys to the web app
fix(rooms): Keep the bed order after a reload
docs: Update deployment instructions
```

Common commit types include:

- `feat`: New functionality.
- `fix`: Bug fixes.
- `refactor`: Changes without intended functional differences.
- `docs`: Documentation changes.
- `test`: Test additions or improvements.
- `chore`: Maintenance and tooling changes.

Mark breaking changes with `!` and describe their impact in the
commit body or a `BREAKING CHANGE` footer.

## Pull Requests

A pull request should:

- Clearly describe the purpose of the change.
- Reference related issues where applicable.
- Explain significant implementation decisions.
- Include relevant tests and documentation updates.
- Include screenshots for substantial visual changes.
- Describe breaking changes or migration requirements.
- Pass the applicable CI checks.

Please be responsive to review feedback and keep discussions
constructive.

Maintainers may request changes or decline contributions that
do not align with the project's goals, architecture, security
requirements or maintenance capacity.

## License

Inscriva is licensed under the
[GNU Affero General Public License v3.0](LICENSE)
(`AGPL-3.0-only`).

By submitting a contribution, you agree that your contribution
is licensed under the same terms.

You are responsible for ensuring that you have the necessary
rights to submit your contribution and that any included
third-party material complies with its applicable license.
