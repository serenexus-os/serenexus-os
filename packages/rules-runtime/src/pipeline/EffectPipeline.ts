import type { ActorState, ActiveEffect, EffectChange, EffectField, ModifierMode } from '@serenexus/core-domain';

/**
 * A resolved read/write pair for one EffectField.
 *
 * Effects address state through this table and nothing else. The previous
 * implementation split a dot-notated `path` string at runtime and walked the
 * object, which meant a typo ('strenght') silently created a new property and
 * no schema could say which paths were legal. `EffectField` is a closed union,
 * and `resolve` is exhaustive over it, so adding a field to the union is a
 * COMPILE ERROR here until it is handled.
 */
interface Slot {
  get(): number;
  set(v: number): void;
}

function ensureAttr(state: ActorState, key: string): Slot {
  return {
    get: () => state.attributes[key] ?? 0,
    set: (v) => {
      state.attributes[key] = v;
    },
  };
}

function ensureResource(state: ActorState, key: string, part: 'value' | 'max'): Slot {
  return {
    get: () => state.resources[key]?.[part] ?? 0,
    set: (v) => {
      const existing = state.resources[key] ?? { value: 0, max: 0 };
      state.resources[key] = { ...existing, [part]: v };
    },
  };
}

function resolve(state: ActorState, field: EffectField): Slot {
  switch (field) {
    case 'strength':
    case 'dexterity':
    case 'constitution':
    case 'intelligence':
    case 'wisdom':
    case 'charisma':
    case 'ac':
    case 'speed':
    case 'initiative':
      return ensureAttr(state, field);
    case 'hp':
      return ensureResource(state, 'hp', 'value');
    case 'hp.max':
      return ensureResource(state, 'hp', 'max');
    default: {
      // Exhaustiveness guard: if EffectField gains a member and it is not
      // handled above, `field` is no longer `never` and this fails to compile.
      const unreachable: never = field;
      throw new Error(`Unhandled EffectField: ${String(unreachable)}`);
    }
  }
}

/**
 * Mode application order. Lower runs first.
 *
 * Additive before multiplicative before clamps before override, so that
 * (10 + 2) * 2 = 24 rather than 10 + (2 * 2). OVERRIDE is last by construction:
 * it is meant to win.
 */
const MODE_PRIORITY: Record<ModifierMode, number> = {
  ADD: 1,
  MULTIPLY: 2,
  DOWNGRADE: 3,
  UPGRADE: 4,
  OVERRIDE: 5,
};

/**
 * Total order over (mode, createdAt, id).
 *
 * The id comparison is a plain byte comparison, NOT `localeCompare`.
 * `localeCompare` consults the runtime's ICU data and collation rules, so two
 * engines - or the same engine under a different locale - can order the same
 * two effect ids differently. In an event-sourced system that is a replay
 * divergence with no error message.
 *
 * This comparator returns 0 only when both ids are identical, which cannot
 * happen for two distinct effects. A comparator that can return 0 for distinct
 * items leaves ordering to the sort's stability guarantee, which is a promise
 * about the runtime rather than about this program.
 */
function compareChanges(
  a: { effect: ActiveEffect; change: EffectChange },
  b: { effect: ActiveEffect; change: EffectChange },
): number {
  const modeDiff = MODE_PRIORITY[a.change.mode] - MODE_PRIORITY[b.change.mode];
  if (modeDiff !== 0) return modeDiff;

  const timeDiff = a.effect.createdAt - b.effect.createdAt;
  if (timeDiff !== 0) return timeDiff;

  if (a.effect.id < b.effect.id) return -1;
  if (a.effect.id > b.effect.id) return 1;
  return 0;
}

export class EffectPipeline {
  /**
   * Evaluates all active effects against a base state to produce a derived state.
   *
   * Effects never call each other. Changes are collected, sorted by a total
   * order, then folded. An effect that would trigger another effect must emit a
   * proposal that re-enters the queue rather than recursing - that bounds depth
   * structurally instead of with a recursion counter, and keeps the triggered
   * effect in the log where it can be audited.
   */
  static applyEffects(baseState: ActorState, effects: ActiveEffect[]): ActorState {
    const derived = structuredClone(baseState);

    const allChanges = effects
      .filter((e) => !e.disabled)
      .flatMap((e) => e.changes.map((c) => ({ effect: e, change: c })));

    allChanges.sort(compareChanges);

    for (const { change } of allChanges) {
      EffectPipeline.applyChange(derived, change.field, change.mode, change.value);
    }

    return derived;
  }

  private static applyChange(
    state: ActorState,
    field: EffectField,
    mode: ModifierMode,
    value: string | number | boolean,
  ): void {
    const slot = resolve(state, field);
    const current = slot.get();
    const operand = Number(value);

    if (!Number.isFinite(operand)) {
      throw new Error(`EffectChange on '${field}' has non-numeric value: ${String(value)}`);
    }

    switch (mode) {
      case 'ADD':
        slot.set(current + operand);
        break;
      case 'MULTIPLY':
        slot.set(current * operand);
        break;
      case 'OVERRIDE':
        slot.set(operand);
        break;
      case 'UPGRADE':
        if (operand > current) slot.set(operand);
        break;
      case 'DOWNGRADE':
        if (operand < current) slot.set(operand);
        break;
      default: {
        const unreachable: never = mode;
        throw new Error(`Unhandled ModifierMode: ${String(unreachable)}`);
      }
    }
  }
}
