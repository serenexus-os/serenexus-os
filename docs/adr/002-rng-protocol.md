# ADR 002: RNG Protocol

## Context and Problem Statement

A core requirement of any virtual tabletop is a fair, trusted, and verifiable Random Number Generation (RNG) system. We must decide on the architecture for our RNG protocol. 

We require a system that prevents cheating, enables auditing, and allows for independent verification. 
- **Client-side RNG** is easily tampered with by malicious actors.
- **Blockchain-based solutions** introduce unnecessary complexity and cost for our use case.
- **Player entropy contributions** (requiring players to provide seeds) add latency without solving practical problems in a meaningful way for this context.

## Decision Drivers

*   **Trust and Verifiable Fairness**: The system must be demonstrably fair to all participants.
*   **Auditability**: Past rolls must be auditable to detect and prove tampering.
*   **Latency**: Roll resolution should be fast and not blocked by unnecessary consensus mechanisms.
*   **Simplicity**: The initial implementation should avoid over-engineering (e.g., blockchain).

## Considered Options

*   **Server-Authoritative RNG with Commit-Reveal** (Selected)
*   Client-side RNG
*   Blockchain-based RNG
*   Multi-party computation / Player-contributed entropy

## Decision Outcome

Chosen option: **Server-Authoritative RNG with Commit-Reveal**.

**Status**: Accepted

We will implement one audited server-authoritative flow in v1. 

### Implementation Flow

The exact 8-step flow is as follows:

1. Validate the ruleset-defined roll request and visibility
2. Canonicalize its expression/action inputs
3. Generate a fresh cryptographically secure secret nonce
4. Immediately record and broadcast a commitment hash covering: roll ID, campaign ID, canonical request, nonce commitment, and evaluator version
5. Derive the individual roll seed from the secret nonce and canonical request
6. Evaluate through a deterministic dice AST evaluator
7. Persist the result and the completed proof material
8. Reveal proof only to viewers authorized for that roll

### Data Structures

The core of this system is the `RollRecord`, defined as follows:

```ts
type RollRecord = {
  rollId: string;
  rulesetId: string;
  rulesetVersion: string;
  evaluatorVersion: string;
  requestedBy: string;
  canonicalExpression: string;
  normalizedAst: unknown;
  inputVariables: Record<string, unknown>;
  commitmentHash: string;
  revealedNonce: string; // only after roll; visibility-aware
  derivationHash: string;
  result: unknown;
  visibility: "public" | "gm" | "custom";
  correctionOf?: string;
};
```

### Requirements

To ensure the integrity of the protocol, the following requirements must be met:

- Every roll receives fresh independent entropy.
- No future roll can be derived from a completed roll record.
- Hidden GM rolls show players that a concealed roll happened, but reveal no formula, modifiers, result, or secret data.
- GM override/correction remains permanently linked to the original roll.
- Optional reason field; no reason required.
- GM selects whether a correction notification is sent.

### Explicit MVP exclusions

The following features are explicitly excluded from the v1 MVP:

- No mandatory player entropy contributions.
- No blockchain.
- No public beacons.
- No 3D dice physics (this can be implemented purely as a visual client-side overlay later without affecting the core protocol).

## Pros and Cons of the Options

### Server-Authoritative RNG with Commit-Reveal (Selected)

*   **Positive**: Auditable, cheat-resistant, independently verifiable after reveal, trust-building.
*   **Negative**: Server dependency for every roll, latency overhead, implementation complexity compared to naive random generation.
*   **Neutral**: Future client-side mode possible for offline play, 3D dice can be a visual overlay later.

## Links

*   Related to ADR-001 (Event Sourcing)
*   Related to ADR-003 (Ruleset Execution)
