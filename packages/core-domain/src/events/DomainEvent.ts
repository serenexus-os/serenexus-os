import type { TurnPhase, ActiveEffect } from '../effects/ActiveEffect.js';

export interface EventBase {
  id: string;
  v: number; // Event schema version
  seq: number; // Sequence number indicating global event order
  timestamp: number; // Absolute logical time of creation
  supersedes?: string; // If this event modifies a past event
}

export interface TurnAdvancedEvent extends EventBase {
  type: 'TurnAdvanced';
  payload: {
    activeActorId: string | null;
    phase: TurnPhase; // e.g. 'startOfTurn', 'duringTurn', 'endOfTurn'
    round: number;
  };
}

export interface EffectCreatedEvent extends EventBase {
  type: 'EffectCreated';
  payload: {
    effectId: string;
    targetId: string;
    sourceId: string;
    // The full effect, stored so it can be reconstructed by the reducer.
    // Typed, not `any`: this is the audit trail, and an untyped payload here
    // is how a malformed effect reaches the log without a compile error.
    effectData: ActiveEffect;
  };
}

export interface EffectModifiedEvent extends EventBase {
  type: 'EffectModified';
  payload: {
    effectId: string;
    targetId: string; // Required for routing/validation
    /** Partial merge into ActiveEffect.state, e.g. { value: 1 } to step
     *  Frightened 2 down to Frightened 1. Keyed `unknown`, matching
     *  ActiveEffect.state - `any` here would defeat the reducer's typing. */
    statePatch: Record<string, unknown>;
  };
}

export interface EffectDeletedEvent extends EventBase {
  type: 'EffectDeleted';
  payload: {
    effectId: string;
    targetId: string;
  };
}

export interface DamageAppliedEvent extends EventBase {
  type: 'DamageApplied';
  payload: {
    targetId: string;
    sourceId: string;
    amount: number;
    // Derivable values for verification (anti-tamper)
    hpBefore: number;
    hpAfter: number;
  };
}

export interface ResourceConsumedEvent extends EventBase {
  type: 'ResourceConsumed';
  payload: {
    actorId: string;
    resource: string;
    amount: number;
  };
}

export interface RollAllocatedEvent extends EventBase {
  type: 'RollAllocated';
  payload: {
    seq: number; // The sequence number where this roll was allocated
    purpose: string; // e.g., 'attack', 'damage'
    actorId: string;
  };
}

export interface DiceRolledEvent extends EventBase {
  type: 'DiceRolled';
  payload: {
    seq: number; // Must reference an already allocated roll sequence
    purpose: string; // Must reference an already allocated roll purpose
    faces: number[];
    result: number[];
  };
}

export interface ActionRecordedEvent extends EventBase {
  type: 'ActionRecorded';
  payload: {
    actorId: string;
    actionId: string; // The ID of the action taken
  };
}

export type DomainEvent = 
  | TurnAdvancedEvent 
  | EffectCreatedEvent 
  | EffectModifiedEvent
  | EffectDeletedEvent
  | DamageAppliedEvent 
  | ResourceConsumedEvent 
  | RollAllocatedEvent 
  | ActionRecordedEvent
  | DiceRolledEvent;
