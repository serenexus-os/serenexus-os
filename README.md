# SereneXus OS

**Open-source virtual tabletop platform** — event-sourced, rule-agnostic, community-extensible.

> ⚠️ **Pre-alpha**: This project is in early development. APIs, data formats, and features will change.

## What is SereneXus OS?

SereneXus OS is a virtual tabletop (VTT) platform built from the ground up with:

- **Event-sourced campaign history** — every action is recorded, auditable, and undoable
- **Rule-agnostic core** — the engine makes no assumptions about any specific game system
- **Extensible rulesets** — game systems are sandboxed packages, not hard-coded behavior
- **Server-authoritative RNG** — auditable, commitment-based dice rolls
- **Grid-native scene model** — resolution-independent coordinates, not pixel positions

## Getting Started

### Prerequisites

- [Node.js](https://nodejs.org/) 24+ (LTS)
- [pnpm](https://pnpm.io/) 10+
- [Docker](https://www.docker.com/) or [OrbStack](https://orbstack.dev/) (for PostgreSQL)

### Setup

```bash
# Clone the repository
git clone https://github.com/<org>/serenexus-os.git
cd serenexus-os

# Install dependencies
pnpm install

# Start PostgreSQL
docker compose up db -d

# Copy environment template
cp .env.example .env

# Start development servers
pnpm dev
```

The web client runs at `http://localhost:3000` and the API at `http://localhost:4000`.

## Repository Structure

```
serenexus-os/
  apps/
    web/                    # Next.js desktop VTT
    api/                    # HTTP API + websocket gateway
    worker/                 # imports, derivatives, snapshots, cleanup
    docs/                   # public docs site
  packages/
    core-domain/            # aggregates, events, invariants
    core-rng/               # commitments, proof records, PRNG interfaces
    dice-engine/            # parser + deterministic evaluator
    scene-engine/           # grid, walls, LOS, visibility contracts
    renderer-2d/            # PixiJS rendering and spatial indexing
    rules-runtime/          # constrained declarative action/effect runtime
    rules-sdk/              # Apache-2.0 author tooling
    package-schema/         # CC0 manifests and schemas
    import-uvtt/            # parser, validator, normalizer
    asset-pipeline/         # decode, strip, resize, encode
    api-contracts/          # REST/WebSocket types
    ui-kit/                 # application UI components
    test-fixtures/          # safe UVTT and ruleset test data
  rulesets/
    dnd-srd-5-2/            # D&D SRD 5.2 (CC-BY-4.0)
    apex-brut-5e/           # Apex Brut 5e
    serenexus-native/       # future design alpha only
  docs/
    adr/                    # architecture decision records
    rfc/                    # request for comments
    architecture/           # system design documents
    runbooks/               # operational guides
  infra/
    docker/                 # container configurations
    github/                 # GitHub-specific configs
    terraform/              # infrastructure as code (future)
```

## Development

```bash
pnpm dev          # Start all dev servers
pnpm build        # Build all packages
pnpm lint         # Lint all packages
pnpm typecheck    # Type-check all packages
pnpm test         # Run all tests
pnpm clean        # Clean build artifacts
pnpm format       # Format all files with Prettier
```

## Architecture

See the [Architecture Decision Records](docs/adr/) for detailed technical decisions.

## License

SereneXus OS uses a multi-license structure:

| Component | License |
|-----------|---------|
| Core engine | [AGPL-3.0-or-later](LICENSE) |
| Rules SDK & CLI | [Apache-2.0](packages/rules-sdk/LICENSE) |
| Package schemas | [CC0-1.0](packages/package-schema/LICENSE) |
| Documentation | [CC-BY-4.0](docs/LICENSE) |

See individual package directories for specific license files.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for development guidelines, coding standards, and the contribution workflow.

## Security

See [SECURITY.md](SECURITY.md) for reporting vulnerabilities.
