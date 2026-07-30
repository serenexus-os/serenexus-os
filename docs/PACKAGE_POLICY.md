# Package Policy

This document defines the rules for packages (rulesets, extensions, content packs) distributed through the SereneXus OS package registry.

## Official SaaS Package Rules

All packages distributed through the official SereneXus OS SaaS registry **must** comply with these constraints:

### Execution Constraints

1. **No arbitrary Node/server code** — packages use the constrained declarative runtime only
2. **No unapproved network access** — packages cannot make HTTP requests, open sockets, or access external services
3. **No direct database access** — packages interact with game state through the event/command API only
4. **No direct asset-storage access** — asset operations go through the core asset pipeline
5. **No DOM escape** — UI rendering is restricted to the approved component model
6. **No direct RNG** — packages receive a core-issued roll capability; they cannot generate their own random numbers
7. **Resource limits** — CPU time, memory usage, recursion depth, and evaluation step count are bounded
8. **Deterministic evaluation** — action and effect evaluation must be deterministic given the same inputs

### Distribution Constraints

9. **Signed release artifacts** — every published package version includes a content hash and digital signature
10. **Registry approval** — during alpha/beta, all packages require automated validation followed by manual approval before registry publication

### Package Manifest

Every package must include a manifest file (`manifest.json`) conforming to the package schema defined in `@serenexus/package-schema`. See [ADR-003](adr/003-ruleset-execution-policy.md) for the manifest format.

### Capabilities

Packages declare the capabilities they require:

| Capability | Description |
|-----------|-------------|
| `actor-schema` | Define actor (character) data schemas |
| `item-schema` | Define item data schemas |
| `sheet-renderer` | Provide character sheet UI components |
| `roll-actions` | Define dice roll actions and formulas |
| `initiative-provider` | Provide initiative calculation and ordering |
| `effect-runtime` | Define effects, conditions, and state mutations |
| `compendium-reader` | Access read-only compendium data |

## Self-Hosted Extensions

Self-hosted instances may opt into **trusted extensions** that bypass the sandbox constraints:

- Trusted extensions are **explicitly opted in** by the instance administrator
- Campaigns using trusted extensions display a **nonportable warning**
- These campaigns **cannot be assumed compatible** with the official SaaS
- Trusted extensions are not eligible for the official package registry

## Content Licensing

- Packages containing SRD or OGL content must include proper attribution
- Package authors are responsible for ensuring their content complies with applicable licenses
- The registry may refuse packages with unclear or non-compliant licensing

## Versioning

- Packages use [Semantic Versioning](https://semver.org/)
- The `engineCompatibility` field in the manifest specifies compatible engine versions
- Breaking changes in package schemas require a migration path

## Reporting Issues

Report package policy violations through GitHub Issues using the appropriate template.
