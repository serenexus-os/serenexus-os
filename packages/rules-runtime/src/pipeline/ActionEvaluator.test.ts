import { describe, it, expect } from 'vitest';
import { ActionEvaluator } from './ActionEvaluator.js';
import { DegreeOfSuccess } from '@serenexus/core-domain';
import type { ActionDefinition, ActionIntent } from '@serenexus/core-domain';

describe('ActionEvaluator', () => {
  it('should fail if targeting is invalid', () => {
    const intent: ActionIntent = {
      actionId: 'action-1',
      sourceId: 'actor-1',
      targetIds: ['actor-2'],
      seed: 'mock-seed'
    };

    const action: ActionDefinition = {
      id: 'action-1',
      name: 'Test Action',
      description: 'A test action',
      cost: [],
      target: { type: 'creature', count: 1, distance: 30 },
      resolutionLogicAst: {}
    };

    const mockValidator = {
      validate: () => false,
      getDistance: () => 40
    };

    const mockState: any = { actors: {} };

    const result = ActionEvaluator.evaluate(intent, action, mockState, mockValidator);
    expect(result.degree).toBe(null);
    expect(result.error).toBe('Invalid targets');
  });

  it('should generate consume and damage events on success', () => {
    const intent: ActionIntent = {
      actionId: 'action-1',
      sourceId: 'actor-1',
      targetIds: ['actor-2'],
      seed: 'mock-seed'
    };

    const action: ActionDefinition = {
      id: 'action-1',
      name: 'Test Action',
      description: 'A test action',
      cost: [{ type: 'spellSlot', amount: 1, subType: 'level-1' }],
      target: { type: 'creature', count: 1, distance: 30 },
      resolutionLogicAst: {}
    };

    const mockValidator = {
      validate: () => true,
      getDistance: () => 10
    };

    const mockState: any = {
      actors: {
        'actor-2': {
          system: { resources: { hp: { value: 20 } } }
        }
      }
    };

    const result = ActionEvaluator.evaluate(intent, action, mockState, mockValidator);
    expect(result.degree).toBe(DegreeOfSuccess.SUCCESS);
    expect(result.eventsGenerated).toHaveLength(4); // 1 consume, 1 roll, 1 damage, 1 actionRecorded
    expect(result.eventsGenerated[0].type).toBe('ResourceConsumed');
    expect(result.eventsGenerated[1].type).toBe('DiceRolled');
    expect(result.eventsGenerated[2].type).toBe('DamageApplied');
    expect(result.eventsGenerated[2].payload.hpBefore).toBe(20);
    expect(result.eventsGenerated[2].payload.hpAfter).toBe(10);
    expect(result.eventsGenerated[3].type).toBe('ActionRecorded');
    expect(result.eventsGenerated[3].payload.actionId).toBe('action-1');
  });
});
