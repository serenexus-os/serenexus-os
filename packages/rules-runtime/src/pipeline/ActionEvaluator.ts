import type { ActionDefinition, ActionIntent, ActionResult } from '@serenexus/core-domain';
import type { GameState } from './Reducer.js';

export class ActionEvaluator {
  /**
   * Resolves an action deterministically.
   * The Seed provided in the ActionIntent dictates all RNG during the roll phase.
   */
  static evaluate(intent: ActionIntent, action: ActionDefinition, state: GameState, validator: any): ActionResult {
    // 1. Validate Targeting
    const validTargets = validator.validate(intent, action.target);
    if (!validTargets) {
      return { success: false, diceRolls: [], eventsGenerated: [], error: 'Invalid targets' };
    }

    // 2. Consume Resources (events generated to update state later)
    const consumptionEvents = action.cost.map(cost => ({
      type: 'ResourceConsumed',
      payload: { actorId: intent.sourceId, resource: cost.type, amount: cost.amount }
    }));

    // 3. Roll Dice (deterministically using intent.seed)
    // TODO: Connect to dice-engine AST evaluation
    const rollEvent = {
      type: 'DiceRolled',
      payload: { seed: intent.seed, result: 15 } // placeholder
    };

    // 4. Apply Effects
    // Based on the ActionDefinition AST, generate damage/condition application events
    const applicationEvents = intent.targetIds.map(targetId => {
      const actor = state.actors[targetId];
      const hpBefore = actor?.system.resources.hp.value ?? 0;
      const damageAmount = 10; // placeholder until AST parsing
      const hpAfter = Math.max(0, hpBefore - damageAmount);

      return {
        type: 'DamageApplied',
        payload: { 
          sourceId: intent.sourceId, 
          targetId, 
          amount: damageAmount,
          hpBefore,
          hpAfter
        }
      };
    });

    return {
      success: true,
      diceRolls: [{ expression: '1d20+5', total: 15, faces: [10] }],
      eventsGenerated: [...consumptionEvents, rollEvent, ...applicationEvents]
    };
  }
}
