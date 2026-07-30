export interface Combatant {
  id: string; // UUID of the combatant, unique per combat
  actorId: string; // UUID of the base Actor
  initiative: number;
  hidden: boolean;
  defeated: boolean;
}

export interface CombatState {
  id: string;
  sceneId: string;
  active: boolean;
  round: number;
  turn: number; // Index in the combatants array
  phase: string; // Dynamic phase string provided by the ruleset (e.g., 'TurnStart', 'TurnAction', 'TurnEnd')
  combatants: Combatant[];
}
