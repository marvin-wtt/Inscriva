# Security Policy

Inscriva processes personal and potentially sensitive data of event
participants, including minors. We welcome responsible security research
and vulnerability reports.

## Supported Versions

Security fixes are included in new releases and are not backported.
Instance operators should keep their installations up to date.
See the [upgrade documentation](docs/src/self-hosting/upgrading.md).

| Version                                          | Supported |
| ------------------------------------------------ | --------- |
| 1.12.0 <!-- x-release-please-version --> (latest) | ✅        |
| Older releases                                   | ❌        |
| `edge` / `main`                                  | ❌        |

## Reporting a Vulnerability

**Do not report security vulnerabilities through public issues,
discussions or pull requests.**

Report vulnerabilities through
[GitHub's private vulnerability reporting](https://github.com/marvin-wtt/Inscriva/security/advisories/new).

Where possible, include:

- The affected version and component.
- Relevant deployment and configuration details.
- Steps to reproduce or a proof of concept.
- The potential security or privacy impact.

Do not include real participant data, credentials, tokens or other
sensitive information. Use synthetic test data instead.

Inscriva is maintained by volunteers. Security reports are prioritized,
but fixed response or resolution times cannot be guaranteed.

We encourage coordinated vulnerability disclosure and aim to agree on
a disclosure timeline with the reporter. Reporters may receive credit
in published security advisories unless they prefer to remain anonymous.

## Scope

The scope includes this repository, its documented deployment
configurations and the official container image
`ghcr.io/marvin-wtt/inscriva`.

Examples of relevant vulnerabilities include:

- Authentication, session management and account recovery flaws.
- Broken access control and privilege escalation.
- Unauthorized access to personal data, files or secrets.
- Injection vulnerabilities, XSS, CSRF and SSRF.
- Abuse of email functionality.
- Insecure default configurations.

The following are generally out of scope unless a concrete security
impact on Inscriva can be demonstrated:

- Third-party vulnerabilities without an impact on Inscriva.
- Deployment misconfigurations contrary to the documentation.
- Volumetric denial-of-service and social engineering attacks.
- Missing rate limits or security headers without concrete impact.
- Unsubstantiated automated scanner findings.

## Responsible Security Research

- Test only on your own instance or with explicit authorization.
- Use synthetic data and avoid disrupting services.
- Do not access, modify or disclose other people's data.
- Stop testing if you encounter real participant data.

Actual security incidents involving independently operated instances
should be reported to the responsible instance operator.
Underlying vulnerabilities in Inscriva should also be reported
through the private reporting channel.
