# Governance

## Decision-Making Model

### Current Phase: BDFL (Alpha)

During the alpha development phase, project direction and final decisions rest with the project founder. This includes:

- Architecture and technical decisions (via ADRs)
- Feature prioritization
- Dependency choices
- Release management
- Contributor access and permissions

### Future: Community Governance

As the project matures, governance will transition toward a community model:

1. **Maintainer team**: Core contributors with merge access and architectural authority
2. **Contributors**: Community members with accepted contributions
3. **RFC process**: Major features and changes proposed through Request for Comments
4. **ADR reviews**: Architectural decisions reviewed by maintainer team

The timeline and structure for this transition will be defined in a future RFC.

## Architecture Decision Records (ADRs)

Any meaningful change in the following areas **requires** an ADR:

- Storage or database schema
- Event semantics
- Security or permissions model
- Ruleset runtime behavior
- Public API changes
- Licensing or legal matters

### ADR Process

1. Open a GitHub issue using the ADR template
2. Draft the ADR using [MADR format](https://adr.github.io/madr/)
3. Submit as a PR to `docs/adr/`
4. Review and discussion
5. Merge with status "Accepted" or "Rejected"

See [docs/adr/](docs/adr/) for existing records.

## Request for Comments (RFCs)

RFCs are used for significant feature proposals that affect multiple packages or user-facing behavior. The RFC process will be formalized after Milestone 1.

See [docs/rfc/](docs/rfc/) for future proposals.

## Working Rules

These rules apply to all contributors, including AI agents:

1. **Never commit directly to main** — all changes via PR
2. **One issue, one branch, one test suite per task**
3. **Never let two agents edit the same worktree**
4. **Require `pnpm lint`, `pnpm typecheck`, `pnpm test`, and `pnpm build` before merge**
5. **Never give an AI agent production credentials**
6. **Use an ADR for meaningful changes** in storage, events, security, rulesets, APIs, or licensing

## Release Process

Release cadence and versioning strategy will be defined after Milestone 1. During alpha:

- No stability guarantees
- Breaking changes expected
- Changelog maintained in GitHub Releases
