# ADR 003: Ruleset Execution Policy

## Status
Accepted

## Context
SereneXus OS must support a rich ecosystem of tabletop roleplaying game rulesets and extensions. This requires executing custom logic provided by third parties, often from untrusted community sources. We need a secure approach to ruleset execution that guarantees:
- **Multi-tenant SaaS Safety**: Preventing malicious or poorly written code from impacting the platform, other tenants, or accessing unauthorized resources.
- **Deterministic Evaluation**: Ensuring that identical inputs always produce identical outputs for event resolution, state syncing, and playback.
- **Portability**: Allowing packages to be seamlessly exported and imported across different environments (e.g., self-hosted to SaaS and vice-versa) without runtime dependency issues.

Allowing arbitrary Node.js or server-side code execution is unacceptable. It poses significant security risks, introduces nondeterministic behavior (e.g., relying on the system clock, local file system, or external network calls), and ties the package to a specific runtime environment, breaking portability.

## Decision
We will use **constrained declarative packages** combined with **sandboxed deterministic scripts** that possess explicit, requested capabilities. 

### Package Manifest Format
The package manifest explicitly defines the package's metadata, requirements, and capabilities:

```json
{
  "id": "org.serenexus.dnd-srd-5-2",
  "name": "D&D SRD 5.2",
  "version": "0.1.0",
  "engineCompatibility": "^0.1.0",
  "license": "CC-BY-4.0",
  "contentNotices": ["Required SRD 5.2 attribution here"],
  "capabilities": [
    "actor-schema", "item-schema", "sheet-renderer", "roll-actions",
    "initiative-provider", "effect-runtime", "compendium-reader"
  ],
  "schemas": {},
  "actions": {},
  "effects": {},
  "migrations": {},
  "tests": {}
}
```

### Official SaaS Package Rules
All packages hosted on or executed within the official SereneXus OS SaaS platform must strictly adhere to the following 10 rules:

1. No arbitrary Node/server code execution.
2. No unapproved network access (outbound or inbound).
3. No direct database access.
4. No direct asset-storage access.
5. No DOM escape from the approved UI component model.
6. No direct RNG (Random Number Generation); packages must use a core-issued roll capability.
7. Strict CPU, memory, recursion, and evaluation limits enforced by the runtime.
8. Deterministic action and effect evaluation.
9. Packages must include a signed release artifact and content hash.
10. Automated validation plus manual registry approval during alpha/beta phases.

### Self-Hosted Policy
For self-hosted instances of SereneXus OS, administrators may opt-in to explicitly unsafe trusted extensions. However, these come with a strict warning that they are non-portable. Campaigns utilizing these self-hosted escape hatches cannot be assumed to be compatible with or exportable to the official SaaS environment.

## Consequences
### Positive
- Ensures safe multi-tenant execution.
- Guarantees deterministic behavior for state consistency.
- Highly auditable and secure.
- Maximizes portability of campaigns and rulesets across environments.

### Negative
- Limits the expressiveness of third-party packages compared to arbitrary code.
- Requires building and maintaining a custom sandboxed runtime.
- Introduces a learning curve for community developers adapting to the constrained model.

### Neutral
- Provides a self-hosted escape hatch for advanced users, at the cost of portability.

## Links
- [ADR-001 (Events)](./001-events.md)
- [ADR-006 (Deployment)](./006-deployment.md)
