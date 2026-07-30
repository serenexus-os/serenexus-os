import type { BaseEntity } from './Entity.js';

export type ActorType = 'character' | 'npc' | 'vehicle';

export interface ActorState {
  attributes: Record<string, number>;
  skills: Record<string, number>;
  resources: Record<string, { value: number; max: number }>;
  traits: string[];
}

export interface Actor extends BaseEntity {
  type: 'Actor';
  actorType: ActorType;
  system: ActorState;
  effects: string[]; // UUIDs of ActiveEffects attached to this actor
  items: string[]; // UUIDs of Items attached to this actor
}
