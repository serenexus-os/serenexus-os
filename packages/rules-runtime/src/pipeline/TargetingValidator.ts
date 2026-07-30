import type { ActionIntent, TargetDefinition } from '@serenexus/core-domain';

/**
 * Interface that decoupling the Rules Engine from Grid Geometry.
 * The `scene-engine` will implement this and provide it to the `rules-runtime` during evaluation.
 */
export interface TargetingValidator {
  /**
   * Validates if the selected targets meet the range and line-of-sight requirements.
   */
  validate(intent: ActionIntent, rules: TargetDefinition): boolean;
  
  /**
   * Returns the grid distance between two entities.
   */
  getDistance(sourceId: string, targetId: string): number;
}
