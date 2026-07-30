# ADR 005: Grid Coordinate Standard

## Status
Accepted

## Context
When building a virtual tabletop environment, we need to decide how to represent spatial positions of entities (tokens, walls, lights) on the map. Using standard pixel coordinates is resolution-dependent, breaks across different displays or scaling factors, and tightly couples game logic to client-side rendering. We need an approach that ensures resolution independence, allows deterministic line-of-sight (LOS) calculations on the server, maintains consistent cross-client rendering, and properly separates game logic from the display layer.

## Decision
All positions for scene entities and interactions will be expressed in world/grid coordinates rather than screen or pixel coordinates.

### Grid Types

The core type representation for positions will be:

```ts
type GridPoint = {
  x: number;       // world/grid x coordinate
  y: number;       // world/grid y coordinate
  elevation?: number;
};

type PointerPresence = {
  sceneId: string;
  participantId: string;
  position: GridPoint;
  anchorX: number; // 0..1 inside the active grid cell
  anchorY: number; // 0..1 inside the active grid cell
  updatedAt: string;
};
```

### Technical Rules
- We will never persist browser pixel positions in the database or share them over the network.
- We will never calculate Line of Sight (LOS) from a screenshot, canvas, or DOM layout.
- The scene transform on each client will be responsible for mapping world/grid units to local pixel display coordinates.
- Pointers will be implemented as ephemeral WebSocket presence events, throttled to 10-20 updates per second, and removed after a short timeout to prevent ghosting.
- All players will see other player pointers. The GM's pointer will be hidden by default and explicitly toggled to show players specific locations.
- There will be no freehand drawing layer in the MVP to keep rendering complexity minimal.

### LOS and Lighting Model
The initial implementation will feature:
- Square-grid-first support.
- Wall segments, along with open and closed door segments.
- Token vision radius calculated in grid units.
- A GM-controlled fog of war (reveal/hide).
- Player visible areas computed from their token's vision minus walls.
- Ambient light and simple point lights.
- NO complex rendering in the alpha (no animated lighting, shaders-as-gameplay, 3D elements, video maps, or soft shadow simulations).
- A spatial index for walls and tokens will be implemented prior to optimizing the rendering pipeline.
- We will profile first, deferring any Rust optimizations unless TypeScript is proven to be a measured bottleneck.

## Consequences
- **Positive:** Ensures resolution-independent design, deterministic geometry, and a fully client-agnostic server architecture.
- **Negative:** Introduces coordinate conversion complexity on the frontend and requires careful handling of potential rounding errors.
- **Neutral:** Hex grid support is deferred to a future iteration.

## Links
- [ADR-001: Events](001-events.md)
