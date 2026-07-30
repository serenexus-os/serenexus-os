# ADR 001: Event Sourcing and Snapshots

* Status: Accepted
* Date: 2026-07-29

## Context and Problem Statement

For a Virtual Tabletop (VTT), we need a robust way to manage state changes over time. Traditional CRUD operations mutate state in place, which causes the application to lose the history of how the state arrived at its current form. This approach fails to provide an audit trail for rolls and actions, makes undo/redo difficult to implement correctly, loses the campaign history, and weakens the trust model between the GM and players. If a GM needs to correct a mistake, a mutation destroys the original record. We need a system that preserves history, enables a strong trust model, allows for undo/redo functionality, and supports campaign recovery.

## Decision Drivers

* **Auditability:** Complete, unalterable trail of all actions and rolls.
* **Trust:** Players and GMs need to trust the system's fairness and history.
* **Resilience:** The ability to undo mistakes or recover from catastrophic states without losing the entire future timeline.
* **Performance:** Writing events must be fast, while reading state requires efficient reconstruction.

## Considered Options

* **Traditional Relational Database (CRUD):** Overwriting state in place.
* **Event Sourcing with Snapshots:** Storing every state change as an immutable event and periodically saving materialized state to avoid long replays.

## Decision Outcome

Chosen option: **Event Sourcing with Snapshots**, because it inherently provides a complete audit trail, enables deterministic replay, supports undo/redo by appending compensatory events or branching, and establishes a strong trust model.

### Event Structure

Every durable state change creates an immutable event. The `DomainEvent<TPayload>` type is defined as follows:

```ts
type DomainEvent<TPayload> = {
  eventId: string;          // UUIDv7
  campaignId: string;
  sequence: bigint;         // monotonically increasing per campaign
  occurredAt: string;       // UTC ISO-8601
  actor: {
    kind: "user" | "guest" | "system";
    id: string;
  };
  causationId: string;
  correlationId: string;
  type: string;
  schemaVersion: number;
  visibility: {
    kind: "campaign" | "gm" | "members" | "custom";
    memberIds?: string[];
  };
  payload: TPayload;
  previousHash: string;
  eventHash: string;
};
```

### Event Logging Rules

* **Sequence Allocation:** Sequence numbers are allocated inside the PostgreSQL transaction to ensure a gapless, monotonically increasing sequence per campaign.
* **Event Chaining:** Each canonical event is hashed with the prior event's hash, creating a detectable mutation chain.
* **Trust Model Limitations:** Do NOT claim blockchain or "provably fair" properties without an external protocol review.
* **Corrections:** A GM correction is a new event linked to the original event, not an in-place mutation.
* **Immutability:** Events are never physically changed by normal application behavior.
* **Recovery:** Restoring from a snapshot creates a new `campaign.restored_from_snapshot` event. It does NOT delete future history.

### Snapshot Policy

To mitigate the performance impact of replaying a long history of events, we will implement a snapshot mechanism.

* **Event Log:** Provides a granular, compact, durable history.
* **Compressed Checkpoint:** Contains the materialized state plus asset references (we will never duplicate image binaries in snapshots).
* **Auto Checkpoints:** Triggered automatically every 60 active seconds.
* **Forced Checkpoints:** Triggered on combat start/end, scene activation/change, import completion, explicit GM save points, and important campaign configuration changes.
* **Retention (Free Tier):** Rolling automatic checkpoints are kept for 14 days.
* **Retention (Explicit GM Saves):** Persist for the life of the campaign, provided they fit within the storage quota.
* **Restore Behavior:** Restoring creates a recorded branch/recovery event. The initial UI will offer a simple "restore to this time" feature. True branching timelines are deferred to the beta phase.

## Consequences

### Positive
* **Complete Audit:** Every action is recorded.
* **Deterministic Replay:** State can be reliably reconstructed at any point in time.
* **Trust Model:** Cryptographic chaining provides tamper detection.
* **Undo/Redo:** Easy to implement via compensatory events.
* **Debugging:** Historical states can be reproduced exactly.

### Negative
* **Storage Growth:** The event log grows indefinitely (mitigated by snapshots and potential future compaction strategies).
* **Query Complexity:** Reading current state requires materializing views from events rather than simple `SELECT` statements.
* **Learning Curve:** Developers must adopt an event-driven mindset.

### Neutral
* **Event Versioning:** Requires a robust strategy (e.g., upcasting) to handle schema evolution.
* **Snapshot Versioning:** Snapshot formats must also be versioned.
* **Migration Tooling:** Requires tools to manage large-scale migrations if fundamental event structures change.

## Related Decisions

* [ADR-002: RNG Protocol](./002-rng-protocol.md) (Pending)
* [ADR-003: Ruleset Execution](./003-ruleset-execution.md) (Pending)
