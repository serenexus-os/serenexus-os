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

/**
 * Sorts combatants by initiative descending.
 * On a tie, falls back to the tiebreaker descending.
 * Finally, falls back to the combatant ID (ascending, byte-wise) to guarantee stable sorting.
 */
export function sortCombatants(combatants: Combatant[]): Combatant[] {
  return [...combatants].sort((a, b) => {
    if (a.initiative !== b.initiative) {
      return b.initiative - a.initiative; // Descending (highest goes first)
    }
    if (a.tiebreaker !== b.tiebreaker) {
      return b.tiebreaker - a.tiebreaker; // Descending (highest tiebreaker goes first)
    }
    // Final tiebreaker: lexicographical order of IDs, to guarantee determinism
    const aId = a.id;
    const bId = b.id;
    return aId < bId ? -1 : aId > bId ? 1 : 0;
  });
}
