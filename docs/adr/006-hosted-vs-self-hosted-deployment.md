# ADR 006: Hosted vs Self-Hosted Deployment Policy

## Status
Accepted

## Context
SereneXus OS aims to be both an open, accessible platform and a sustainable business. We need a deployment and licensing strategy that balances open-source values (user freedom, trust, power-user flexibility) with business realities. The AGPL license ensures source availability and guarantees users freedom. A SaaS model provides convenience, trust, and managed infrastructure. A self-hosted model preserves power-user flexibility.

## Decision
The official SaaS offering will be our primary distribution channel. However, self-hosting is a first-class right protected under the AGPL.

### SaaS Guarantees
For users on the official SaaS:
- Package sandbox enforcement (per ADR-003).
- Strict use of verified/signed packages from our registry.
- Fully managed infrastructure, regular backups, and seamless updates.
- Guaranteed data portability, allowing users to export their campaign data at any time.

### Self-Hosted Rights
For users choosing to self-host:
- Full access to the source code under the AGPL license.
- The ability to use custom trusted extensions (which are opt-in and not sandboxed, for max flexibility).
- Deployment on their own hardware or preferred infrastructure.
- No telemetry requirement; self-hosters own their data entirely.

### Compatibility Boundary
- **SaaS Campaigns:** Fully portable. They adhere to all sandboxing and registry rules, meaning an export from SaaS will always run correctly on any standard self-hosted instance.
- **Self-Hosted Campaigns:** Campaigns utilizing custom, non-sandboxed trusted extensions are flagged as nonportable. They may not import cleanly into the SaaS environment, as the SaaS environment enforces strict execution rules.

### Monetization Strategy
- Revenue will be generated primarily via SaaS convenience features (e.g., storage capacity, bandwidth limits, premium tools, and higher usage quotas).
- We will NOT monetize by artificially restricting the license.
- The AGPL ensures that no proprietary forks can directly compete with the SaaS without also sharing their source code, protecting the business model.

## Consequences
- **Positive:** Preserves user freedom, establishes a clear revenue model without compromising values, and builds strong community trust.
- **Negative:** Adds complexity to support (two deployment types), carries a risk of forks, and may lead to feature divergence if self-hosters rely heavily on custom extensions.
- **Neutral:** Monetization relies strictly on value-added services rather than artificial software restrictions.

## Links
- [ADR-003: Ruleset Execution](003-ruleset-execution.md)
- [ADR-004: Asset Lifecycle](004-asset-lifecycle.md)
