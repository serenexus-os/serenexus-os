# Contributing to SereneXus OS

Thank you for your interest in contributing! This guide covers the development workflow, coding standards, and contribution process.

## Development Setup

### Prerequisites

- [Node.js](https://nodejs.org/) 24+ (LTS)
- [pnpm](https://pnpm.io/) 10+
- [Docker](https://www.docker.com/) or [OrbStack](https://orbstack.dev/) (for PostgreSQL)
- [Git](https://git-scm.com/)

### Quick Start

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

## Development Workflow

### Branch Naming

All work happens on feature branches off `main`. Never commit directly to `main`.

| Prefix | Purpose | Example |
|--------|---------|---------|
| `feat/` | New feature | `feat/m1-campaign-shell` |
| `fix/` | Bug fix | `fix/token-visibility-calc` |
| `docs/` | Documentation | `docs/adr-007-websocket-protocol` |
| `adr/` | Architecture Decision Record | `adr/008-migration-strategy` |
| `refactor/` | Code refactor | `refactor/event-store-interface` |
| `ci/` | CI/CD changes | `ci/add-e2e-tests` |
| `chore/` | Maintenance | `chore/update-dependencies` |

### Commit Messages

We use [Conventional Commits](https://www.conventionalcommits.org/):

```
<type>(<scope>): <description>

[optional body]

[optional footer(s)]
Signed-off-by: Your Name <your-email@example.com>
```

**Types**: `feat`, `fix`, `docs`, `style`, `refactor`, `perf`, `test`, `build`, `ci`, `chore`

**Scopes**: Package names without `@serenexus/` prefix, e.g., `core-domain`, `dice-engine`, `web`, `api`

### DCO Sign-Off

All commits must include a `Signed-off-by` trailer, certifying the [Developer Certificate of Origin](docs/DCO.md):

```bash
git commit -s -m "feat(core-domain): add campaign event types"
```

### Pull Request Process

1. Create a GitHub issue (use the task, bug, or ADR template)
2. Create a branch: `git checkout -b feat/short-description`
3. Make changes with signed-off commits
4. Ensure all checks pass locally:
   ```bash
   pnpm lint
   pnpm typecheck
   pnpm test
   pnpm build
   ```
5. Push and open a Pull Request
6. Fill in the PR template — complete the checklist
7. Wait for CI to pass and a maintainer review
8. Address feedback if needed

### ADR Requirement

If your change involves any of the following, you **must** create or update an ADR:

- Storage or database schema
- Event semantics
- Security or permissions
- Ruleset runtime behavior
- Public API changes
- Licensing

See [docs/adr/](docs/adr/) for existing ADRs and the MADR format.

## Code Standards

### TypeScript

- Strict mode enabled
- Explicit return types on exported functions
- Use `type` imports: `import type { Foo } from './foo';`
- No `any` (use `unknown` and narrow)
- Prefer `readonly` where applicable

### Testing

- Unit tests colocated with source or in `__tests__/` directories
- Use Vitest
- Name test files `*.test.ts` or `*.spec.ts`
- Test behavior, not implementation details

### Project Structure

Each package follows this structure:

```
packages/<name>/
  src/
    index.ts          # Public exports
    *.ts              # Source files
    __tests__/        # Test files
  package.json
  tsconfig.json
  vitest.config.ts
```

## License

By contributing, you agree that your contributions will be licensed under the same license as the package you're contributing to. See the root [LICENSE](LICENSE) for details.
