import type { Actor, CombatState, DomainEvent } from '@serenexus/core-domain';

export interface GameState {
  actors: Record<string, Actor>;
  combat: CombatState | null;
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

          const currentHp = actor.system.resources.hp.value;
          
          // Anti-tamper verification
          if (currentHp !== hpBefore) {
            throw new Error(`Corrupt log detected on event ${event.id}: State out of sync`);
          }
          const expectedHp = Math.max(0, currentHp - amount);
          if (expectedHp !== hpAfter) {
            throw new Error(`Corrupt log detected on event ${event.id}: Damage arithmetic mismatch`);
          }

          actor.system.resources.hp.value = expectedHp;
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
          const { targetId, effectId, statePatch } = event.payload;
          const actor = state.actors[targetId];
          if (!actor) break;
          const effect = actor.effects.find((e: any) => e.id === effectId);
          if (effect) {
            effect.state = { ...effect.state, ...statePatch };
          }
          break;
        }

        case 'EffectDeleted': {
          const { targetId, effectId } = event.payload;
          const actor = state.actors[targetId];
          if (!actor) break;
          actor.effects = actor.effects.filter((e: any) => e.id !== effectId);
          break;
        }

        // Additional events like EffectCreated, ResourceConsumed would go here
      }
    }

    return state;
  }
}
