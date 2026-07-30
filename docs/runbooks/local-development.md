# Local Development Setup

## Prerequisites

| Tool | Version | Purpose |
|------|---------|---------|
| [Node.js](https://nodejs.org/) | 24+ LTS | Runtime |
| [pnpm](https://pnpm.io/) | 10+ | Package manager |
| [Docker](https://www.docker.com/) or [OrbStack](https://orbstack.dev/) | Latest | PostgreSQL container |
| [Git](https://git-scm.com/) | Latest | Version control |

## Quick Start

```bash
# 1. Clone and install
git clone https://github.com/<org>/serenexus-os.git
cd serenexus-os
pnpm install

# 2. Start PostgreSQL
docker compose up db -d

# 3. Wait for health check
docker compose exec db pg_isready -U serenexus

# 4. Set up environment
cp .env.example .env

# 5. Start development servers
pnpm dev
```

## Services

| Service | URL | Description |
|---------|-----|-------------|
| Web | http://localhost:3000 | Next.js desktop VTT |
| API | http://localhost:4000 | Fastify HTTP API |
| PostgreSQL | localhost:5432 | Database |

## Common Commands

```bash
# Development
pnpm dev              # Start all dev servers
pnpm build            # Build all packages
pnpm lint             # Lint all packages
pnpm typecheck        # Type-check all packages
pnpm test             # Run all tests
pnpm clean            # Clean build artifacts
pnpm format           # Format code with Prettier
pnpm format:check     # Check formatting

# Docker
docker compose up db -d       # Start PostgreSQL
docker compose down            # Stop all containers
docker compose logs db         # View PostgreSQL logs
docker compose exec db psql -U serenexus  # Connect to database

# Package-specific
pnpm --filter @serenexus/api dev      # Run just the API
pnpm --filter @serenexus/web dev      # Run just the web app
pnpm --filter @serenexus/api test     # Test just the API
```

## OrbStack vs Docker Desktop

This project uses a standard `docker-compose.yml` that works with both:

- **[OrbStack](https://orbstack.dev/)** (macOS): Lighter, faster, drop-in Docker Desktop replacement
- **[Docker Desktop](https://www.docker.com/products/docker-desktop/)**: Cross-platform (macOS, Windows, Linux)
- **[Podman](https://podman.io/)**: Alternative container engine (Linux, macOS)

All three run the same Docker Compose configuration. No lock-in.

## Troubleshooting

### PostgreSQL won't start
```bash
# Check if port 5432 is in use
lsof -i :5432

# Remove existing volume and restart
docker compose down -v
docker compose up db -d
```

### pnpm install fails
```bash
# Clear pnpm cache
pnpm store prune

# Try again
pnpm install
```

### TypeScript errors after branch switch
```bash
# Clean and rebuild
pnpm clean
pnpm install
pnpm build
```
