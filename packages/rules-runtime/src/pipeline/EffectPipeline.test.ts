import { describe, it, expect } from 'vitest';
import { EffectPipeline } from './EffectPipeline.js';
import type { ActorState, ActiveEffect } from '@serenexus/core-domain';

describe('EffectPipeline', () => {
  const baseState: ActorState = {
    attributes: { strength: 10, dexterity: 14 },
    skills: { athletics: 2 },
    resources: { hp: { value: 10, max: 10 } },
    traits: []
  };

  it('should apply additive modifiers before multiplicative', () => {
    const effects: ActiveEffect[] = [
      {
        id: 'effect-1',
        type: 'ActiveEffect',
        targetId: 'actor-1',
        sourceId: 'item-1',
        createdAt: 1000,
        updatedAt: 1000,
        name: 'Gauntlets of Strength',
        duration: { startTime: 0 },
        hooks: {},
        disabled: false,
        changes: [{ path: 'attributes.strength', mode: 'ADD', value: 2 }]
      },
      {
        id: 'effect-2',
        type: 'ActiveEffect',
        targetId: 'actor-1',
        sourceId: 'spell-1',
        createdAt: 1001,
        updatedAt: 1001,
        name: 'Enlarge',
        duration: { startTime: 0 },
        hooks: {},
        disabled: false,
        changes: [{ path: 'attributes.strength', mode: 'MULTIPLY', value: 2 }]
      }
    ];

    const derived = EffectPipeline.applyEffects(baseState, effects);
    // (10 + 2) * 2 = 24
    expect(derived.attributes.strength).toBe(24);
  });

  it('should apply overrides last', () => {
    const effects: ActiveEffect[] = [
      {
        id: 'effect-3',
        type: 'ActiveEffect',
        targetId: 'actor-1',
        sourceId: 'item-2',
        createdAt: 1002,
        updatedAt: 1002,
        name: 'Belt of Giant Strength',
        duration: { startTime: 0 },
        hooks: {},
        disabled: false,
        changes: [{ path: 'attributes.strength', mode: 'OVERRIDE', value: 21 }]
      },
      {
        id: 'effect-1',
        type: 'ActiveEffect',
        targetId: 'actor-1',
        sourceId: 'item-1',
        createdAt: 1000,
        updatedAt: 1000,
        name: 'Gauntlets of Strength',
        duration: { startTime: 0 },
        hooks: {},
        disabled: false,
        changes: [{ path: 'attributes.strength', mode: 'ADD', value: 2 }]
      }
    ];

    const derived = EffectPipeline.applyEffects(baseState, effects);
    // (10 + 2) -> overridden by 21 = 21
    expect(derived.attributes.strength).toBe(21);
  });

  it('should resolve ties by timestamp, then by ID', () => {
    const effects: ActiveEffect[] = [
      {
        id: 'effect-a',
        type: 'ActiveEffect',
        targetId: 'actor-1',
        sourceId: 'source-1',
        createdAt: 1000,
        updatedAt: 1000,
        name: 'Mod A',
        duration: { startTime: 0 },
        hooks: {},
        disabled: false,
        changes: [{ path: 'attributes.strength', mode: 'OVERRIDE', value: 18 }]
      },
      {
        id: 'effect-b',
        type: 'ActiveEffect',
        targetId: 'actor-1',
        sourceId: 'source-2',
        createdAt: 1000,
        updatedAt: 1000,
        name: 'Mod B',
        duration: { startTime: 0 },
        hooks: {},
        disabled: false,
        changes: [{ path: 'attributes.strength', mode: 'OVERRIDE', value: 16 }] // Lexicographically later ID, applies last
      }
    ];

    const derived = EffectPipeline.applyEffects(baseState, effects);
    expect(derived.attributes.strength).toBe(16);
  });
});
