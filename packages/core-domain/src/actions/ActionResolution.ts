import type { DomainEvent } from '../events/DomainEvent.js';

export interface ActionIntent {
  actionId: string;
  sourceId: string; // Actor initiating the action
  targetIds: string[]; // UUIDs of the targets
  targetPoints?: Array<{ x: number; y: number; z: number }>; // Coordinates for AoE or grid placement
}

export enum DegreeOfSuccess {
  CRITICAL_FAILURE = 0,
  FAILURE = 1,
  SUCCESS = 2,
  CRITICAL_SUCCESS = 3
}

export interface ActionResult {
  degree: DegreeOfSuccess | null;
  diceRolls: Array<{ expression: string; total: number; faces: number[] }>;
  eventsGenerated: DomainEvent[]; // The DomainEvents produced by resolving this action
  error?: string;
}
