import type { TurnPhase } from '../effects/ActiveEffect.js';

export interface Combatant {
  id: string; // UUID of the combatant, unique per combat
  actorId: string; // UUID of the base Actor
  initiative: number;
  tiebreaker: number; // e.g. creation timestamp or modifier, for stable sorting
  hidden: boolean;
  defeated: boolean;
}

export interface CombatState {
  id: string;
  sceneId: string;
  active: boolean;
  round: number;
  activeActorId: string | null;
  phase: TurnPhase;
  combatants: Combatant[];
  turns: Record<string, { 
    started: number; 
    ended: number;
    actionHistory: string[]; // IDs of actions taken this turn (e.g. for MAP)
  }>;
}
