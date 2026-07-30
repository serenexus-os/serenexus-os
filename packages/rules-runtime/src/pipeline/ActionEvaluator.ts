import { DegreeOfSuccess } from '@serenexus/core-domain';
import type { ActionDefinition, ActionIntent, ActionResult, DomainEvent } from '@serenexus/core-domain';
import type { GameState } from './Reducer.js';
import { RNG } from '@serenexus/core-rng';
import { DiceParser, DiceEvaluator } from '@serenexus/dice-engine';

export class ActionEvaluator {
  /**
   * Resolves an action deterministically.
   * The Seed provided in the ActionIntent dictates all RNG during the roll phase.
   */
  static evaluate(intent: ActionIntent, action: ActionDefinition, state: GameState, validator: any): ActionResult {
    // 1. Validate Targeting
    const validTargets = validator.validate(intent, action.target);
    if (!validTargets) {
      return {
        degree: null,
        diceRolls: [],
        eventsGenerated: [],
        error: 'Invalid targets'
      };
    }

    // 2. Consume Resources (events generated to update state later)
    const consumptionEvents = action.cost.map(cost => ({
      type: 'ResourceConsumed',
      payload: { actorId: intent.sourceId, resource: cost.type, amount: cost.amount }
    }));

    // 3. Roll Phase
    // Instantiate PRNG deterministically from the intent seed
    const rng = new RNG(intent.seed);
    const diceEvaluator = new DiceEvaluator(rng);
    const diceRollSummaries: any[] = [];
    const rollEvents: DomainEvent[] = [];

    // 4. Apply Effects
    // Based on the ActionDefinition AST, generate damage/condition application events
    const applicationEvents = intent.targetIds.flatMap(targetId => {
      const actor = state.actors[targetId];
      if (!actor) return [];

      let damageAmount = 0;
      
      // Look for a damageRoll string in the AST, e.g. "2d6kh1 + 3"
      if (typeof action.resolutionLogicAst?.damageRoll === 'string') {
        const damageAst = DiceParser.parse(action.resolutionLogicAst.damageRoll);
        const result = diceEvaluator.evaluate(damageAst);
        damageAmount = result.total;

        diceRollSummaries.push({
          expression: action.resolutionLogicAst.damageRoll,
          total: result.total,
          faces: result.faces.map(f => f.result)
        });

        rollEvents.push({
          id: `roll-${targetId}-${Date.now()}`,
          v: 1,
          timestamp: Date.now(),
          type: 'DiceRolled',
          payload: {
            rollId: `dmg-${targetId}`,
            seed: intent.seed,
            faces: result.faces.map(f => f.faces),
            result: result.faces.map(f => f.result)
          }
        });
      }

      const hpBefore = actor.system.resources.hp.value ?? 0;
      const hpAfter = Math.max(0, hpBefore - damageAmount);

      return {
        id: `dmg-evt-${targetId}-${Date.now()}`,
        v: 1,
        timestamp: Date.now(),
        type: 'DamageApplied' as const,
        payload: { 
          sourceId: intent.sourceId, 
          targetId, 
          amount: damageAmount,
          hpBefore,
          hpAfter
        }
      };
    });

    const actionRecordedEvent: DomainEvent = {
      id: `act-rec-${Date.now()}`,
      v: 1,
      timestamp: Date.now(),
      type: 'ActionRecorded',
      payload: { actorId: intent.sourceId, actionId: action.id }
    };

    return {
      degree: DegreeOfSuccess.SUCCESS, // To be dynamically resolved by dice AST later
      diceRolls: diceRollSummaries,
      eventsGenerated: [
        ...consumptionEvents,
        ...rollEvents,
        ...applicationEvents,
        actionRecordedEvent
      ]
    };
  }
}
