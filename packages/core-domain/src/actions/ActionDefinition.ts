export type TargetType = 'self' | 'creature' | 'object' | 'point' | 'cone' | 'sphere' | 'cube' | 'cylinder' | 'line';

export interface TargetDefinition {
  type: TargetType;
  count?: number; // Number of targets (e.g., 3 creatures)
  distance?: number; // Range in grid units
  size?: number; // Size of the area of effect
}

export interface ResourceCost {
  type: string; // e.g., 'spellSlot', 'actionPoint', 'health'
  amount: number;
  subType?: string; // e.g., 'level-3'
}

export interface ActionDefinition {
  id: string;
  name: string;
  description: string;
  cost: ResourceCost[];
  target: TargetDefinition;
  // A JSON AST representing the effects to apply and dice to roll upon resolution.
  // This avoids arbitrary JS execution while remaining expressive.
  resolutionLogicAst: Record<string, unknown>; 
}
