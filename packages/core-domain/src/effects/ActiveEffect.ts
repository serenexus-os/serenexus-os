import type { BaseEntity } from '../entities/Entity.js';

export type ModifierMode = 'ADD' | 'MULTIPLY' | 'DOWNGRADE' | 'UPGRADE' | 'OVERRIDE';

export interface EffectChange {
  /** The dot-notated path to the state property being modified (e.g., 'system.attributes.strength') */
  path: string;
  mode: ModifierMode;
  value: string | number | boolean;
}

export interface Lifetime {
  expiry?: {
    type: 'turn' | 'round' | 'time';
    actorId?: string;
    phase?: string;
    count: number;
  };
  concentration: boolean;
  endTriggers: string[]; // e.g. ['DamageTaken']
  recurrence?: {
    actorId?: string;
    phase: string;
    actionId: string;
  };
}

export interface ActiveEffect extends BaseEntity {
  type: 'ActiveEffect';
  targetId: string; // The UUID of the entity this effect is applied to
  sourceId: string; // The UUID of the entity/item/spell that created this effect
  changes: EffectChange[];
  lifetime: Lifetime;
  endedOn: string[]; // Array of target UUIDs for which this effect has ended
  state: Record<string, any>; // Mutable internal state (e.g. value: 2 for Frightened 2)
  disabled: boolean;
}
