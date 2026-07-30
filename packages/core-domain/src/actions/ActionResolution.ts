export interface ActionIntent {
  actionId: string;
  sourceId: string; // Actor initiating the action
  targetIds: string[]; // UUIDs of the targets
  targetPoints?: Array<{ x: number; y: number; z: number }>; // Coordinates for AoE or grid placement
  seed: string; // The cryptographic seed provided by the server for this resolution
}

export enum DegreeOfSuccess {
  CRITICAL_FAILURE = 0,
  FAILURE = 1,
  SUCCESS = 2,
  CRITICAL_SUCCESS = 3
}

export interface ActionResult {
  degree: DegreeOfSuccess | null;
  diceRolls: Array<{ expression: string; total: number; faces: number[] }>;
  eventsGenerated: any[]; // The DomainEvents produced by resolving this action
  error?: string;
}
