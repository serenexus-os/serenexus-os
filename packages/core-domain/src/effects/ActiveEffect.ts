import type { BaseEntity } from '../entities/Entity.js';

export type ModifierMode = 'ADD' | 'MULTIPLY' | 'DOWNGRADE' | 'UPGRADE' | 'OVERRIDE';

export type EffectField = 
  | 'strength' | 'dexterity' | 'constitution' | 'intelligence' | 'wisdom' | 'charisma'
  | 'hp' | 'hp.max' | 'ac' | 'speed' | 'initiative';

export interface EffectChange {
  field: EffectField;
  mode: ModifierMode;
  value: string | number | boolean;
}


export type TurnPhase = 'startOfTurn' | 'duringTurn' | 'endOfTurn';

export type EffectExpiry =
  | { type: 'instantaneous' }
  | { type: 'untilDispelled' }
  | { type: 'special' }
  | { type: 'duration'; actorId: string; phase: TurnPhase; count: number };

export type EffectTrigger = 'damageTaken' | 'turnStart' | 'turnEnd';

export interface Lifetime {
  expiry: EffectExpiry;
  concentration: boolean;
  endTriggers: EffectTrigger[];
  recurrence?: {
    actorId?: string;
    phase: TurnPhase;
    actionId?: string;
  };
}

export interface ActiveEffect extends BaseEntity {
  type: 'ActiveEffect';
  targetId: string; // The UUID of the entity this effect is applied to
  sourceId: string; // The UUID of the entity/item/spell that created this effect
  changes: EffectChange[];
  lifetime: Lifetime;
  endedOn: string[]; // Array of target UUIDs for which this effect has ended
  state: Record<string, unknown>; // Mutable internal state (e.g. value: 2 for Frightened 2)
  disabled: boolean;
}
