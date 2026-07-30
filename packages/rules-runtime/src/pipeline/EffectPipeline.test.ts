import { describe, it, expect } from 'vitest';
import { EffectPipeline } from './EffectPipeline.js';
import type { ActorState, ActiveEffect, EffectChange } from '@serenexus/core-domain';

const baseState: ActorState = {
  attributes: { strength: 10, dexterity: 14 },
  skills: { athletics: 2 },
  resources: { hp: { value: 10, max: 10 } },
  traits: [],
};

/** Builds a well-formed ActiveEffect so each test states only what it varies. */
function effect(
  id: string,
  createdAt: number,
  changes: EffectChange[],
  overrides: Partial<ActiveEffect> = {},
): ActiveEffect {
  return {
    id,
    type: 'ActiveEffect',
    name: id,
    targetId: 'actor-1',
    sourceId: 'source-1',
    createdAt,
    updatedAt: createdAt,
    changes,
    lifetime: { expiry: { type: 'untilDispelled' }, concentration: false, endTriggers: [] },
    endedOn: [],
    state: {},
    disabled: false,
    ...overrides,
  };
}

describe('EffectPipeline', () => {
  it('applies additive modifiers before multiplicative', () => {
    const derived = EffectPipeline.applyEffects(baseState, [
      effect('effect-1', 1000, [{ field: 'strength', mode: 'ADD', value: 2 }]),
      effect('effect-2', 1001, [{ field: 'strength', mode: 'MULTIPLY', value: 2 }]),
    ]);
    // (10 + 2) * 2 = 24, not 10 + (2 * 2)
    expect(derived.attributes.strength).toBe(24);
  });

  it('applies overrides last regardless of input order', () => {
    const derived = EffectPipeline.applyEffects(baseState, [
      effect('effect-3', 1002, [{ field: 'strength', mode: 'OVERRIDE', value: 21 }]),
      effect('effect-1', 1000, [{ field: 'strength', mode: 'ADD', value: 2 }]),
    ]);
    expect(derived.attributes.strength).toBe(21);
  });

  it('resolves ties by createdAt, then by id', () => {
    const derived = EffectPipeline.applyEffects(baseState, [
      effect('effect-a', 1000, [{ field: 'strength', mode: 'OVERRIDE', value: 18 }]),
      effect('effect-b', 1000, [{ field: 'strength', mode: 'OVERRIDE', value: 16 }]),
    ]);
    // Same mode, same createdAt -> 'effect-b' sorts after 'effect-a' and wins.
    expect(derived.attributes.strength).toBe(16);
  });

  it('produces the same result regardless of the order effects arrive in', () => {
    // The ordering guarantee is the whole point of the pipeline: a caller that
    // hands effects over in a different order must still get one answer, or
    // replay depends on iteration order somewhere upstream.
    const a = effect('effect-a', 1000, [{ field: 'strength', mode: 'ADD', value: 3 }]);
    const b = effect('effect-b', 1000, [{ field: 'strength', mode: 'MULTIPLY', value: 2 }]);
    const c = effect('effect-c', 999, [{ field: 'strength', mode: 'ADD', value: 1 }]);

    const forward = EffectPipeline.applyEffects(baseState, [a, b, c]);
    const reverse = EffectPipeline.applyEffects(baseState, [c, b, a]);
    const shuffled = EffectPipeline.applyEffects(baseState, [b, a, c]);

    expect(forward).toEqual(reverse);
    expect(forward).toEqual(shuffled);
    expect(forward.attributes.strength).toBe(28); // ((10 + 1) + 3) * 2
  });

  it('ignores disabled effects', () => {
    const derived = EffectPipeline.applyEffects(baseState, [
      effect('off', 1000, [{ field: 'strength', mode: 'ADD', value: 5 }], { disabled: true }),
    ]);
    expect(derived.attributes.strength).toBe(10);
  });

  it('does not mutate the base state', () => {
    const before = structuredClone(baseState);
    EffectPipeline.applyEffects(baseState, [
      effect('effect-1', 1000, [{ field: 'strength', mode: 'ADD', value: 2 }]),
    ]);
    expect(baseState).toEqual(before);
  });

  it('addresses resources through the field table', () => {
    const derived = EffectPipeline.applyEffects(baseState, [
      effect('tough', 1000, [
        { field: 'hp.max', mode: 'ADD', value: 5 },
        { field: 'hp', mode: 'ADD', value: 5 },
      ]),
    ]);
    expect(derived.resources.hp).toEqual({ value: 15, max: 15 });
  });

  it('creates an attribute that did not exist rather than writing undefined', () => {
    const derived = EffectPipeline.applyEffects(baseState, [
      effect('shield', 1000, [{ field: 'ac', mode: 'ADD', value: 2 }]),
    ]);
    expect(derived.attributes.ac).toBe(2);
  });

  it('rejects a non-numeric value instead of silently producing NaN', () => {
    expect(() =>
      EffectPipeline.applyEffects(baseState, [
        effect('bad', 1000, [{ field: 'strength', mode: 'ADD', value: 'two' }]),
      ]),
    ).toThrow(/non-numeric/);
  });
});
