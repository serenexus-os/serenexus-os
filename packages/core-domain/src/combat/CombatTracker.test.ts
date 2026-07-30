import { describe, it, expect } from 'vitest';
import { sortCombatants, type Combatant } from './CombatTracker.js';

describe('CombatTracker', () => {
  describe('sortCombatants', () => {
    it('sorts by initiative descending', () => {
      const combatants: Combatant[] = [
        { id: '1', actorId: 'a1', initiative: 10, tiebreaker: 0, hidden: false, defeated: false },
        { id: '2', actorId: 'a2', initiative: 20, tiebreaker: 0, hidden: false, defeated: false },
        { id: '3', actorId: 'a3', initiative: 15, tiebreaker: 0, hidden: false, defeated: false },
      ];
      const sorted = sortCombatants(combatants);
      expect(sorted.map(c => c.id)).toEqual(['2', '3', '1']);
    });

    it('falls back to tiebreaker descending on tied initiative', () => {
      const combatants: Combatant[] = [
        { id: '1', actorId: 'a1', initiative: 15, tiebreaker: 2, hidden: false, defeated: false },
        { id: '2', actorId: 'a2', initiative: 15, tiebreaker: 5, hidden: false, defeated: false },
        { id: '3', actorId: 'a3', initiative: 15, tiebreaker: 1, hidden: false, defeated: false },
      ];
      const sorted = sortCombatants(combatants);
      expect(sorted.map(c => c.id)).toEqual(['2', '1', '3']);
    });

    it('falls back to lexicographical ID order on fully tied initiative and tiebreaker', () => {
      const combatants: Combatant[] = [
        { id: 'c', actorId: 'a1', initiative: 10, tiebreaker: 5, hidden: false, defeated: false },
        { id: 'a', actorId: 'a2', initiative: 10, tiebreaker: 5, hidden: false, defeated: false },
        { id: 'b', actorId: 'a3', initiative: 10, tiebreaker: 5, hidden: false, defeated: false },
      ];
      const sorted = sortCombatants(combatants);
      expect(sorted.map(c => c.id)).toEqual(['a', 'b', 'c']);
    });
  });
});
