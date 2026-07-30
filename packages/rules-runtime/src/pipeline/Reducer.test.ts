import { describe, it, expect } from 'vitest';
import { Reducer, GameState } from './Reducer.js';
import type { DomainEvent } from '@serenexus/core-domain';

describe('Reducer', () => {
  const getInitialState = (): GameState => ({
    actors: {
      'actor-1': {
        id: 'actor-1',
        type: 'Actor',
        name: 'Goblin',
        createdAt: 0,
        updatedAt: 0,
        actorType: 'npc',
        effects: [],
        items: [],
        system: {
          attributes: {},
          skills: {},
          resources: { hp: { value: 10, max: 10 } },
          traits: []
        }
      }
    },
    combat: {
      id: 'combat-1',
      sceneId: 'scene-1',
      active: true,
      round: 1,
      activeActorId: null,
      phase: 'none',
      combatants: [],
      turns: {
        'actor-1': { started: 0, ended: 0, actionHistory: ['some-old-action'] }
      }
    }
  });

  it('should advance time when TurnAdvanced is reduced', () => {
    const state = getInitialState();
    const event: DomainEvent = {
      id: 'e1',
      v: 1,
      timestamp: 1000,
      type: 'TurnAdvanced',
      payload: {
        activeActorId: 'actor-1',
        phase: 'startOfTurn',
        round: 1
      }
    };

    const nextState = Reducer.reduceEvents(state, [event]);
    expect(nextState.combat!.activeActorId).toBe('actor-1');
    expect(nextState.combat!.phase).toBe('startOfTurn');
    expect(nextState.combat!.turns['actor-1'].started).toBe(1);
    expect(nextState.combat!.turns['actor-1'].actionHistory).toEqual([]); // Reset on turn start
  });

  it('should record ActionRecordedEvent to actionHistory', () => {
    const state = getInitialState();
    state.combat!.turns['actor-1'].actionHistory = [];

    const event: DomainEvent = {
      id: 'e-act', v: 1, timestamp: 1005, type: 'ActionRecorded',
      payload: { actorId: 'actor-1', actionId: 'strike-1' }
    };

    const nextState = Reducer.reduceEvents(state, [event]);
    expect(nextState.combat!.turns['actor-1'].actionHistory).toContain('strike-1');
  });

  it('should modify and delete ActiveEffects', () => {
    const state = getInitialState();
    // Inject an active effect
    state.actors['actor-1'].effects.push({
      id: 'effect-1', targetId: 'actor-1', sourceId: 'actor-2', changes: [],
      lifetime: { expiry: 'never', concentration: false, recurrence: [] },
      endedOn: [], state: { value: 2 }, disabled: false
    });

    const modEvent: DomainEvent = {
      id: 'e-mod', v: 1, timestamp: 1006, type: 'EffectModified',
      payload: { effectId: 'effect-1', targetId: 'actor-1', statePatch: { value: 1 } }
    };

    let nextState = Reducer.reduceEvents(state, [modEvent]);
    expect(nextState.actors['actor-1'].effects[0].state.value).toBe(1);

    const delEvent: DomainEvent = {
      id: 'e-del', v: 1, timestamp: 1007, type: 'EffectDeleted',
      payload: { effectId: 'effect-1', targetId: 'actor-1' }
    };

    nextState = Reducer.reduceEvents(nextState, [delEvent]);
    expect(nextState.actors['actor-1'].effects).toHaveLength(0);
  });

  it('should reduce HP when DamageApplied is reduced', () => {
    const state = getInitialState();
    const event: DomainEvent = {
      id: 'e2',
      v: 1,
      timestamp: 1001,
      type: 'DamageApplied',
      payload: {
        targetId: 'actor-1',
        sourceId: 'actor-2',
        amount: 4,
        hpBefore: 10,
        hpAfter: 6
      }
    };

    const nextState = Reducer.reduceEvents(state, [event]);
    expect(nextState.actors['actor-1'].system.resources.hp.value).toBe(6);
  });

  it('should throw an error if DamageApplied math is tampered with', () => {
    const state = getInitialState();
    const event: DomainEvent = {
      id: 'e3',
      v: 1,
      timestamp: 1002,
      type: 'DamageApplied',
      payload: {
        targetId: 'actor-1',
        sourceId: 'actor-2',
        amount: 4,
        hpBefore: 10,
        hpAfter: 9 // Math is wrong! (10 - 4 = 6)
      }
    };

    expect(() => Reducer.reduceEvents(state, [event])).toThrow(
      'Corrupt log detected on event e3: Damage arithmetic mismatch'
    );
  });

  it('should be perfectly deterministic (identity test)', () => {
    const state1 = getInitialState();
    const state2 = getInitialState();

    const events: DomainEvent[] = [
      {
        id: 'e1', v: 1, timestamp: 1000, type: 'TurnAdvanced',
        payload: { activeActorId: 'actor-1', phase: 'startOfTurn', round: 1 }
      },
      {
        id: 'e2', v: 1, timestamp: 1001, type: 'DamageApplied',
        payload: { targetId: 'actor-1', sourceId: 'actor-2', amount: 4, hpBefore: 10, hpAfter: 6 }
      }
    ];

    const out1 = Reducer.reduceEvents(state1, events);
    const out2 = Reducer.reduceEvents(state2, events);

    // Deep equality check guarantees determinism
    expect(out1).toEqual(out2);
  });
});
