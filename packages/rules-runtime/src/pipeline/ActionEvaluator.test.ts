import { describe, it, expect } from 'vitest';
import { ActionEvaluator } from './ActionEvaluator.js';
import { DegreeOfSuccess } from '@serenexus/core-domain';
import type { ActionDefinition, ActionIntent, DomainEvent } from '@serenexus/core-domain';
import type { GameState } from './Reducer.js';

describe('ActionEvaluator', () => {
  it('should fail if targeting is invalid', () => {
    const intent: ActionIntent = {
      actionId: 'action-1',
      sourceId: 'actor-1',
      targetIds: ['actor-2']
    };

    const action: ActionDefinition = {
      id: 'action-1', name: 'Fireball', description: 'Boom',
      cost: [{ type: 'action', amount: 1 }],
      target: { type: 'creature', distance: 60 },
      resolutionLogicAst: {
        damageRoll: '2d6 + 2'
      }
    };

    const mockValidator = {
      validate: () => false,
      getDistance: () => 40
    };

    const mockState = { actors: {}, effects: [], combat: null } as unknown as GameState;

    const result = ActionEvaluator.evaluate(intent, action, mockState, mockValidator, 'test-seed', 1, 100);
    expect(result.degree).toBe(null);
    expect(result.error).toBe('Invalid targets');
  });

  it('should generate consume and damage events on success', () => {
    const intent: ActionIntent = {
      actionId: 'action-1',
      sourceId: 'actor-1',
      targetIds: ['actor-2']
    };

    const action: ActionDefinition = {
      id: 'action-1',
      name: 'Test Action',
      description: 'A test action',
      cost: [{ type: 'spellSlot', amount: 1, subType: 'level-1' }],
      target: { type: 'creature', count: 1, distance: 30 },
      resolutionLogicAst: {
        damageRoll: '2d6 + 2'
      }
    };

    const mockValidator = {
      validate: () => true,
      getDistance: () => 10
    };

    const mockState = {
      effects: [],
      combat: null,
      actors: {
        'actor-2': {
          system: { resources: { hp: { value: 20 } } }
        }
      }
    } as unknown as GameState;

    const result = ActionEvaluator.evaluate(intent, action, mockState, mockValidator, 'test-seed', 1, 100);
    expect(result.degree).toBe(DegreeOfSuccess.SUCCESS);
    expect(result.eventsGenerated).toHaveLength(5); // 1 consume, 1 alloc, 1 roll, 1 damage, 1 actionRecorded
    
    // Verify Resource Consumed
    expect(result.eventsGenerated[0]?.type).toBe('ResourceConsumed');
    
    // Verify Dice Rolled
    const rollEvent = result.eventsGenerated.find(e => e.type === 'DiceRolled');
    expect(rollEvent).toBeDefined();
    if (rollEvent?.type === 'DiceRolled') {
      // 2d6 results in 2 faces
      expect(rollEvent.payload.faces).toEqual([6, 6]);
    }
    
    // Verify Damage Applied
    const damageEvent = result.eventsGenerated.find(e => e.type === 'DamageApplied');
    expect(damageEvent).toBeDefined();
    if (damageEvent?.type === 'DamageApplied') {
      expect(damageEvent.payload.hpBefore).toBe(20);
      // It's deterministic. 2d6+2 with this seed yields some specific damage.
      // We know it won't be 10 by accident, so we just expect hpAfter to be less than hpBefore
      expect(damageEvent.payload.hpAfter).toBeLessThan(20);
    }
  });

  it('unresolved log detector finds seed-shopping gaps', () => {
    const log: DomainEvent[] = [
      { id: 'e1', v: 1, seq: 10, timestamp: 0, type: 'RollAllocated', payload: { seq: 10, purpose: 'attack', actorId: 'a1' } },
      { id: 'e2', v: 1, seq: 11, timestamp: 0, type: 'RollAllocated', payload: { seq: 11, purpose: 'damage', actorId: 'a1' } },
      { id: 'e3', v: 1, seq: 12, timestamp: 0, type: 'DiceRolled', payload: { seq: 10, purpose: 'attack', faces: [20], result: [15] } }
    ];
    
    // seq 11 was allocated but never rolled.
    const unresolved = ActionEvaluator.unresolved(log);
    expect(unresolved).toHaveLength(1);
    expect(unresolved[0]).toEqual({ seq: 11, purpose: 'damage', actorId: 'a1' });
  });
});
