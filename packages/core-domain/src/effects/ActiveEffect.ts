import type { BaseEntity } from '../entities/Entity.js';

export type ModifierMode = 'ADD' | 'MULTIPLY' | 'DOWNGRADE' | 'UPGRADE' | 'OVERRIDE';

export interface EffectChange {
  /** The dot-notated path to the state property being modified (e.g., 'system.attributes.strength') */
  path: string;
  mode: ModifierMode;
  value: string | number | boolean;
}

export interface EffectDuration {
  startTime: number;
  rounds?: number;
  turns?: number;
  combatId?: string;
  startRound?: number;
  startTurn?: number;
}

export interface EffectHook {
  phase: string;
  actionId: string; // ID of an action/macro to execute when this hook triggers
}

export interface ActiveEffect extends BaseEntity {
  type: 'ActiveEffect';
  targetId: string; // The UUID of the entity this effect is applied to
  sourceId: string; // The UUID of the entity/item/spell that created this effect
  changes: EffectChange[];
  duration: EffectDuration;
  hooks: Record<string, EffectHook[]>; // Keyed by hook name (e.g., 'TurnStart')
  disabled: boolean;
}
