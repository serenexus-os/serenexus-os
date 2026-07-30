# Security Policy

## Supported Versions

| Version | Supported |
|---------|-----------|
| Pre-alpha (current) | ✅ Best effort |

## Reporting a Vulnerability

**Do not open a public GitHub issue for security vulnerabilities.**

Instead, please report vulnerabilities through one of these channels:

1. **GitHub Security Advisories**: Use the [Security tab](../../security/advisories/new) to privately report the vulnerability
2. **Email**: Send details to `security@serenexus.com` (placeholder — will be updated)

### What to Include

- Description of the vulnerability
- Steps to reproduce
- Potential impact
- Suggested fix (if any)

### Response Timeline

- **Acknowledgment**: Within 48 hours
- **Initial assessment**: Within 1 week
- **Fix timeline**: Depends on severity, but we aim for:
  - Critical: 24–72 hours
  - High: 1–2 weeks
  - Medium: 1 month
  - Low: Next release

### Disclosure Policy

We follow a **responsible disclosure** process:

1. Reporter notifies us privately
2. We acknowledge and assess
3. We develop and test a fix
4. We release the fix and publish a security advisory
5. Reporter may publish their findings after the fix is released

## Security Design Principles

SereneXus OS follows these security principles:

- **No production credentials in code**: API keys, database passwords, and signing keys are never committed
- **Agent credential restrictions**: AI agents never receive production database credentials, R2 keys, deployment secrets, signing keys, or unrestricted cloud access
- **Sandboxed ruleset execution**: Community packages run in a constrained sandbox (see ADR-003)
- **Server-authoritative RNG**: Dice rolls are generated server-side with cryptographic commitments (see ADR-002)
- **Event immutability**: Campaign events are append-only with hash chain integrity (see ADR-001)
- **Metadata stripping**: Uploaded assets have EXIF/XMP/IPTC metadata stripped (see ADR-004)

## Scope

The following are in scope for security reports:

- Authentication and authorization bypasses
- Ruleset sandbox escapes
- RNG manipulation or prediction
- Event history tampering
- Asset pipeline vulnerabilities (path traversal, SSRF, image parsing exploits)
- SQL injection or other injection attacks
- Cross-site scripting (XSS) or cross-site request forgery (CSRF)
- Sensitive data exposure

The following are **out of scope**:

- Issues in dependencies (report upstream, but let us know)
- Social engineering
- Denial of service (unless trivially exploitable)
- Issues in self-hosted deployments with trusted extensions enabled
