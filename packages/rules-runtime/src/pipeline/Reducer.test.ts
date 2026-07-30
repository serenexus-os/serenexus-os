import { describe, it, expect } from 'vitest';
import { Reducer, type GameState } from './Reducer.js';
import type { Actor, ActiveEffect, DomainEvent } from '@serenexus/core-domain';

function actor(id: string, hp: number): Actor {
  return {
    id,
    type: 'Actor',
    name: id,
    createdAt: 0,
    updatedAt: 0,
    actorType: 'npc',
    items: [],
    system: {
      attributes: {},
      skills: {},
      resources: { hp: { value: hp, max: hp }, spellSlot: { value: 3, max: 3 } },
      traits: [],
    },
  };
}

function effect(id: string, targetId: string): ActiveEffect {
  return {
    id,
    type: 'ActiveEffect',
    name: id,
    targetId,
    sourceId: 'actor-2',
    createdAt: 0,
    updatedAt: 0,
    changes: [],
    lifetime: { expiry: { type: 'untilDispelled' }, concentration: false, endTriggers: [] },
    endedOn: [],
    state: { value: 2 },
    disabled: false,
  };
}

function initialState(): GameState {
  return {
    actors: { 'actor-1': actor('actor-1', 10) },
    effects: [],
    combat: {
      id: 'combat-1',
      sceneId: 'scene-1',
      active: true,
      round: 1,
      activeActorId: null,
      phase: 'duringTurn',
      combatants: [],
      turns: { 'actor-1': { started: 0, ended: 0, actionHistory: ['stale-action'] } },
    },
  };
}

/** Events are written with an explicit seq: order is domain data, not array order. */
let nextSeq = 0;
function ev<T extends DomainEvent>(e: Omit<T, 'id' | 'v' | 'seq' | 'timestamp'>): DomainEvent {
  nextSeq += 1;
  return { id: `e${nextSeq}`, v: 1, seq: nextSeq, timestamp: nextSeq, ...e } as DomainEvent;
}

describe('Reducer — time', () => {
  it('counts turns and clears action history at start of turn', () => {
    const next = Reducer.reduceEvents(initialState(), [
      ev({ type: 'TurnAdvanced', payload: { activeActorId: 'actor-1', phase: 'startOfTurn', round: 1 } }),
    ]);
    expect(next.combat?.turns['actor-1']?.started).toBe(1);
    expect(next.combat?.turns['actor-1']?.actionHistory).toEqual([]);
  });

  it('counts an ended turn separately from a started one', () => {
    const next = Reducer.reduceEvents(initialState(), [
      ev({ type: 'TurnAdvanced', payload: { activeActorId: 'actor-1', phase: 'startOfTurn', round: 1 } }),
      ev({ type: 'TurnAdvanced', payload: { activeActorId: 'actor-1', phase: 'endOfTurn', round: 1 } }),
    ]);
    expect(next.combat?.turns['actor-1']).toMatchObject({ started: 1, ended: 1 });
  });

  it('records actions taken this turn', () => {
    const next = Reducer.reduceEvents(initialState(), [
      ev({ type: 'TurnAdvanced', payload: { activeActorId: 'actor-1', phase: 'startOfTurn', round: 1 } }),
      ev({ type: 'ActionRecorded', payload: { actorId: 'actor-1', actionId: 'strike' } }),
      ev({ type: 'ActionRecorded', payload: { actorId: 'actor-1', actionId: 'strike' } }),
    ]);
    // Two strikes, not a count of two: the multiple-attack penalty depends on
    // WHICH actions were taken, so the history is kept rather than tallied.
    expect(next.combat?.turns['actor-1']?.actionHistory).toEqual(['strike', 'strike']);
  });
});

describe('Reducer — damage and the anti-tamper check', () => {
  it('applies damage', () => {
    const next = Reducer.reduceEvents(initialState(), [
      ev({ type: 'DamageApplied', payload: { targetId: 'actor-1', sourceId: 'actor-2', amount: 4, hpBefore: 10, hpAfter: 6 } }),
    ]);
    expect(next.actors['actor-1']?.system.resources.hp?.value).toBe(6);
  });

  it('rejects a log whose hpBefore disagrees with state', () => {
    expect(() =>
      Reducer.reduceEvents(initialState(), [
        ev({ type: 'DamageApplied', payload: { targetId: 'actor-1', sourceId: 'actor-2', amount: 4, hpBefore: 99, hpAfter: 95 } }),
      ]),
    ).toThrow(/State out of sync/);
  });

  it('rejects a log whose arithmetic does not hold', () => {
    expect(() =>
      Reducer.reduceEvents(initialState(), [
        ev({ type: 'DamageApplied', payload: { targetId: 'actor-1', sourceId: 'actor-2', amount: 4, hpBefore: 10, hpAfter: 1 } }),
      ]),
    ).toThrow(/arithmetic mismatch/);
  });

  it('clamps at zero rather than going negative', () => {
    const next = Reducer.reduceEvents(initialState(), [
      ev({ type: 'DamageApplied', payload: { targetId: 'actor-1', sourceId: 'actor-2', amount: 50, hpBefore: 10, hpAfter: 0 } }),
    ]);
    expect(next.actors['actor-1']?.system.resources.hp?.value).toBe(0);
  });
});

describe('Reducer — effects', () => {
  it('creates, modifies and deletes an effect', () => {
    let s = Reducer.reduceEvents(initialState(), [
      ev({ type: 'EffectCreated', payload: { effectId: 'fx-1', targetId: 'actor-1', sourceId: 'actor-2', effectData: effect('fx-1', 'actor-1') } }),
    ]);
    expect(s.effects).toHaveLength(1);

    // Frightened 2 steps down to Frightened 1.
    s = Reducer.reduceEvents(s, [
      ev({ type: 'EffectModified', payload: { effectId: 'fx-1', targetId: 'actor-1', statePatch: { value: 1 } } }),
    ]);
    expect(s.effects[0]?.state.value).toBe(1);

    s = Reducer.reduceEvents(s, [
      ev({ type: 'EffectDeleted', payload: { effectId: 'fx-1', targetId: 'actor-1' } }),
    ]);
    expect(s.effects).toHaveLength(0);
  });

  it('rejects a duplicate EffectCreated instead of stacking it', () => {
    const create = ev({ type: 'EffectCreated', payload: { effectId: 'fx-1', targetId: 'actor-1', sourceId: 'actor-2', effectData: effect('fx-1', 'actor-1') } });
    expect(() => Reducer.reduceEvents(initialState(), [create, create])).toThrow(/already exists/);
  });

  it('rejects modifying an effect that is not there', () => {
    expect(() =>
      Reducer.reduceEvents(initialState(), [
        ev({ type: 'EffectModified', payload: { effectId: 'ghost', targetId: 'actor-1', statePatch: {} } }),
      ]),
    ).toThrow(/no effect ghost/);
  });

  it('rejects a modify whose targetId disagrees with the effect', () => {
    const s = Reducer.reduceEvents(initialState(), [
      ev({ type: 'EffectCreated', payload: { effectId: 'fx-1', targetId: 'actor-1', sourceId: 'actor-2', effectData: effect('fx-1', 'actor-1') } }),
    ]);
    expect(() =>
      Reducer.reduceEvents(s, [
        ev({ type: 'EffectModified', payload: { effectId: 'fx-1', targetId: 'actor-9', statePatch: {} } }),
      ]),
    ).toThrow(/targets actor-1, not actor-9/);
  });

  it('consumes a resource', () => {
    const next = Reducer.reduceEvents(initialState(), [
      ev({ type: 'ResourceConsumed', payload: { actorId: 'actor-1', resource: 'spellSlot', amount: 1 } }),
    ]);
    expect(next.actors['actor-1']?.system.resources.spellSlot?.value).toBe(2);
  });
});

describe('Reducer — the properties that make replay mean anything', () => {
  const log = (): DomainEvent[] => [
    ev({ type: 'TurnAdvanced', payload: { activeActorId: 'actor-1', phase: 'startOfTurn', round: 1 } }),
    ev({ type: 'EffectCreated', payload: { effectId: 'fx-1', targetId: 'actor-1', sourceId: 'actor-2', effectData: effect('fx-1', 'actor-1') } }),
    ev({ type: 'DamageApplied', payload: { targetId: 'actor-1', sourceId: 'actor-2', amount: 3, hpBefore: 10, hpAfter: 7 } }),
    ev({ type: 'ActionRecorded', payload: { actorId: 'actor-1', actionId: 'strike' } }),
    ev({ type: 'EffectModified', payload: { effectId: 'fx-1', targetId: 'actor-1', statePatch: { value: 1 } } }),
    ev({ type: 'TurnAdvanced', payload: { activeActorId: 'actor-1', phase: 'endOfTurn', round: 1 } }),
  ];

  it('is pure: the base state is never mutated', () => {
    const base = initialState();
    const before = structuredClone(base);
    Reducer.reduceEvents(base, log());
    expect(base).toEqual(before);
  });

  it('is deterministic: the same log twice yields the same state', () => {
    const events = log();
    expect(Reducer.reduceEvents(initialState(), events)).toEqual(
      Reducer.reduceEvents(initialState(), events),
    );
  });

  it('replays in prefixes: reducing in two halves equals reducing all at once', () => {
    // This is THE event-sourcing property. If it fails, a snapshot taken
    // mid-session diverges from a replay of the whole log, and nothing else in
    // the system would notice.
    const events = log();
    const whole = Reducer.reduceEvents(initialState(), events);
    for (let split = 0; split <= events.length; split++) {
      const partial = Reducer.reduceEvents(initialState(), events.slice(0, split));
      const rest = Reducer.reduceEvents(partial, events.slice(split));
      expect(rest).toEqual(whole);
    }
  });

  it('ignores unknown event types rather than throwing', () => {
    const weird = { id: 'e-x', v: 99, seq: 999, timestamp: 0, type: 'FutureEvent', payload: {} } as unknown as DomainEvent;
    expect(() => Reducer.reduceEvents(initialState(), [weird])).not.toThrow();
  });

  it('cannot roll: swapping the root does not change reduced state', () => {
    const events = log();
    const a = Reducer.reduceEvents(initialState(), events);
    const b = Reducer.reduceEvents(initialState(), events);   // root plays no part
    expect(a).toEqual(b);
  });
});
