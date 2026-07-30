import { DegreeOfSuccess } from '@serenexus/core-domain';
import type { ActionDefinition, ActionIntent, ActionResult, DomainEvent } from '@serenexus/core-domain';
import type { GameState } from './Reducer.js';
import type { TargetingValidator } from './TargetingValidator.js';
import { RNG } from '@serenexus/core-rng';
import { DiceParser, DiceEvaluator } from '@serenexus/dice-engine';

export class ActionEvaluator {
  /**
   * Resolves an action deterministically.
   * The rootSeed and starting sequence number dictate all RNG and event identity.
   */
  static evaluate(
    intent: ActionIntent, 
    action: ActionDefinition, 
    state: GameState, 
    validator: TargetingValidator,
    rootSeed: string,
    startSeq: number,
    logicalClock: number
  ): ActionResult {
    let currentSeq = startSeq;

    const nextEventBase = () => {
      const seq = currentSeq++;
      return {
        id: `e${seq}`,
        v: 1,
        seq,
        timestamp: logicalClock
      };
    };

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
    const consumptionEvents: DomainEvent[] = action.cost.map(cost => ({
      ...nextEventBase(),
      type: 'ResourceConsumed',
      payload: { actorId: intent.sourceId, resource: cost.type, amount: cost.amount }
    }));

    // 3. Roll Phase & 4. Apply Effects
    const diceRollSummaries: ActionResult['diceRolls'] = [];
    const rollEvents: DomainEvent[] = [];
    
    const applicationEvents = intent.targetIds.flatMap(targetId => {
      const actor = state.actors[targetId];
      if (!actor) return [];

      let damageAmount = 0;
      
      if (typeof action.resolutionLogicAst?.damageRoll === 'string') {
        const purpose = `dmg-${targetId}`;
        const rollSeq = currentSeq; // The sequence number for the allocation event
        
        // Emit RollAllocated BEFORE rolling
        rollEvents.push({
          ...nextEventBase(),
          type: 'RollAllocated',
          payload: {
            rollId: `${rollSeq}-${purpose}`,
            purpose,
            actorId: intent.sourceId
          }
        });

        // Initialize PRNG deterministically for this specific roll
        const rng = new RNG(rootSeed, rollSeq, purpose);
        const diceEvaluator = new DiceEvaluator(rng);

        const damageAst = DiceParser.parse(action.resolutionLogicAst.damageRoll);
        const result = diceEvaluator.evaluate(damageAst);
        damageAmount = result.total;

        diceRollSummaries.push({
          expression: action.resolutionLogicAst.damageRoll,
          total: result.total,
          faces: result.faces.map(f => f.result)
        });

        // Emit DiceRolled AFTER rolling
        rollEvents.push({
          ...nextEventBase(),
          type: 'DiceRolled',
          payload: {
            rollId: `${rollSeq}-${purpose}`,
            faces: result.faces.map(f => f.faces),
            result: result.faces.map(f => f.result)
          }
        });
      }

      const hpBefore = actor.system.resources.hp?.value ?? 0;
      const hpAfter = Math.max(0, hpBefore - damageAmount);

      return {
        ...nextEventBase(),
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
      ...nextEventBase(),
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
