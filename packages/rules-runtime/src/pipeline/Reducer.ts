import type { Actor, CombatState, DomainEvent, ActiveEffect } from '@serenexus/core-domain';

export interface GameState {
  actors: Record<string, Actor>;
  combat: CombatState | null;
  effects: ActiveEffect[];
}

export class Reducer {
  /**
   * The pure spine of the event-sourced engine.
   * Folds a log of DomainEvents into the GameState.
   * This function MUST NOT roll dice or touch any RNG secret.
   */
  static reduceEvents(baseState: GameState, events: DomainEvent[]): GameState {
    // Deep clone to ensure immutability
    const state: GameState = structuredClone(baseState);

    for (const event of events) {
      switch (event.type) {
        case 'TurnAdvanced': {
          if (!state.combat) break;
          const { activeActorId, phase } = event.payload;
          
          state.combat.activeActorId = activeActorId;
          state.combat.phase = phase;

          if (activeActorId) {
            if (!state.combat.turns[activeActorId]) {
              state.combat.turns[activeActorId] = { started: 0, ended: 0, actionHistory: [] };
            }
            if (phase === 'startOfTurn') {
              state.combat.turns[activeActorId].started += 1;
              state.combat.turns[activeActorId].actionHistory = []; // Reset action history on turn start
            } else if (phase === 'endOfTurn') {
              state.combat.turns[activeActorId].ended += 1;
            }
          }
          break;
        }

        case 'DamageApplied': {
          const { targetId, amount, hpBefore, hpAfter } = event.payload;
          const actor = state.actors[targetId];
          if (!actor) break;

          const hpPool = actor.system.resources.hp;
          if (!hpPool) {
            throw new Error(
              `Corrupt log detected on event ${event.id}: actor ${targetId} has no hp pool`,
            );
          }
          const currentHp = hpPool.value;

          // Anti-tamper verification
          if (currentHp !== hpBefore) {
            throw new Error(`Corrupt log detected on event ${event.id}: State out of sync`);
          }
          const expectedHp = Math.max(0, currentHp - amount);
          if (expectedHp !== hpAfter) {
            throw new Error(`Corrupt log detected on event ${event.id}: Damage arithmetic mismatch`);
          }

          hpPool.value = expectedHp;
          break;
        }

        case 'ActionRecorded': {
          if (!state.combat) break;
          const { actorId, actionId } = event.payload;
          if (!state.combat.turns[actorId]) {
            state.combat.turns[actorId] = { started: 0, ended: 0, actionHistory: [] };
          }
          state.combat.turns[actorId].actionHistory.push(actionId);
          break;
        }

        case 'EffectModified': {
          const { effectId, targetId, statePatch } = event.payload;
          const effect = state.effects.find((e) => e.id === effectId);
          // Silently ignoring an unknown effect makes a broken log look like a
          // working one. The payload names a targetId for validation; use it.
          if (!effect) {
            throw new Error(
              `Corrupt log detected on event ${event.id}: no effect ${effectId}`,
            );
          }
          if (effect.targetId !== targetId) {
            throw new Error(
              `Corrupt log detected on event ${event.id}: effect ${effectId} targets ${effect.targetId}, not ${targetId}`,
            );
          }
          effect.state = { ...effect.state, ...statePatch };
          break;
        }

        case 'EffectDeleted': {
          const { effectId } = event.payload;
          const before = state.effects.length;
          state.effects = state.effects.filter((e) => e.id !== effectId);
          if (state.effects.length === before) {
            throw new Error(
              `Corrupt log detected on event ${event.id}: no effect ${effectId} to delete`,
            );
          }
          break;
        }

        case 'EffectCreated': {
          const { effectId, targetId, effectData } = event.payload;

          // Idempotence: replaying a log must not stack duplicates. An
          // EffectCreated for an id already present is a corrupt log, not a
          // second effect - ids are allocated once.
          if (state.effects.some((e) => e.id === effectId)) {
            throw new Error(
              `Corrupt log detected on event ${event.id}: effect ${effectId} already exists`,
            );
          }
          if (effectData.id !== effectId || effectData.targetId !== targetId) {
            throw new Error(
              `Corrupt log detected on event ${event.id}: payload disagrees with effectData`,
            );
          }
          state.effects.push(structuredClone(effectData));
          break;
        }

        case 'ResourceConsumed': {
          const { actorId, resource, amount } = event.payload;
          const actor = state.actors[actorId];
          if (!actor) break;

          const pool = actor.system.resources[resource];
          if (!pool) {
            throw new Error(
              `Corrupt log detected on event ${event.id}: actor ${actorId} has no resource '${resource}'`,
            );
          }
          // Clamped at zero for the same reason damage is: a resource cannot go
          // negative, and a log that says it did is a log to reject.
          pool.value = Math.max(0, pool.value - amount);
          break;
        }

        // RollAllocated and DiceRolled carry no state change. They exist so a
        // discarded roll leaves a visible hole - see the roll ledger. Listing
        // them explicitly documents that the omission is deliberate.
        case 'RollAllocated':
        case 'DiceRolled':
          break;
      }
    }

    return state;
  }
}
