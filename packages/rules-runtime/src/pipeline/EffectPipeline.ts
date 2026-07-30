import type { ActorState, ActiveEffect } from '@serenexus/core-domain';

export class EffectPipeline {
  /**
   * Evaluates all active effects against a base state to produce a derived state.
   * Determinism is guaranteed by strict sorting:
   * 1. Additive -> Multiplicative -> Override
   * 2. By creation timestamp (oldest first)
   * 3. By effect ID (tie-breaker)
   */
  static applyEffects(baseState: ActorState, effects: ActiveEffect[]): ActorState {
    const derived = structuredClone(baseState);

    // Filter out disabled effects
    const active = effects.filter(e => !e.disabled);

    // Flatten all changes from all active effects and sort them
    const allChanges = active.flatMap(e => 
      e.changes.map(c => ({
        effect: e,
        change: c
      }))
    );

    // Sort: Mode -> Timestamp -> ID
    const modePriority = { ADD: 1, MULTIPLY: 2, DOWNGRADE: 3, UPGRADE: 4, OVERRIDE: 5 };
    
    allChanges.sort((a, b) => {
      const modeDiff = modePriority[a.change.mode] - modePriority[b.change.mode];
      if (modeDiff !== 0) return modeDiff;
      
      const timeDiff = a.effect.createdAt - b.effect.createdAt;
      if (timeDiff !== 0) return timeDiff;
      
      return a.effect.id.localeCompare(b.effect.id);
    });

    // Apply changes in sorted order
    for (const { change } of allChanges) {
      this.applyChange(derived, change.path, change.mode, change.value);
    }

    return derived;
  }

  private static applyChange(state: any, path: string, mode: string, value: any) {
    const parts = path.split('.');
    let current = state;
    for (let i = 0; i < parts.length - 1; i++) {
      if (current[parts[i]] === undefined) {
        current[parts[i]] = {};
      }
      current = current[parts[i]];
    }
    
    const key = parts[parts.length - 1];
    const currentValue = current[key];

    switch (mode) {
      case 'ADD':
        current[key] = (Number(currentValue) || 0) + Number(value);
        break;
      case 'MULTIPLY':
        current[key] = (Number(currentValue) || 0) * Number(value);
        break;
      case 'OVERRIDE':
        current[key] = value;
        break;
      case 'UPGRADE':
        if (currentValue === undefined || Number(value) > Number(currentValue)) current[key] = value;
        break;
      case 'DOWNGRADE':
        if (currentValue === undefined || Number(value) < Number(currentValue)) current[key] = value;
        break;
    }
  }
}
