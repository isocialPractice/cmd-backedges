# cmd-backedges

![cmd-backedges - an infinite liminal corridor receding to a vanishing point](hero.svg)

A procedural, deterministic, effectively infinite 2D maze and level generator
written in strict TypeScript. It produces endless, braided corridors with no
dead ends, interrupted sparingly by larger open rooms, so a player can travel
and backtrack forever.

The generator emits its world as lines and edges. Those edges are the intended
attachment point for whatever renders on top: a 2D canvas can stroke them
directly, and a 3D pipeline can extrude walls and surfaces from them using the
per-edge metadata each one carries. Possible uses include an infinite
backrooms-style level, level generation for other games, a standalone way to
pass the time, or an embeddable source of geometry for a GUI framework, editor
extension, or web app that layers richer graphics onto the edges.

The core is framework-agnostic: it has no dependency on any renderer, DOM, GUI
library, or IDE API. A small terminal demo ships alongside it as a separable
consumer.

## Features

- **Infinite generation** - cells are produced on demand with no precomputed
  bounds and bounded memory under extended play.
- **No dead ends** - braiding guarantees every cell has at least two passages,
  so traversal and backtracking never get stuck. The minimum is configurable.
- **Sparse open rooms** - adjacent room cells merge into a single open area,
  breaking up the corridors without flooding the layout.
- **Rare rectangular halls** - roughly 1% of cells form bounded rectangular
  open spaces, with a smaller fraction (~0.25%) holding interior props such as
  columns or furniture for a renderer to place.
- **Very rare open atriums** - about 0.1% of cells form larger, always fully
  open rectangular spaces that never contain props.
- **Determinism** - a given seed and configuration always produce the same
  maze; revisiting a path yields the exact same layout.
- **Pluggable RNG** - supply your own random strategy for cosmetic metadata;
  swapping it never changes the maze layout.
- **3D-ready metadata** - each edge exposes height, thickness, surface-type, and
  a stable material seed for future extrusion and material rendering.
- **Typed configuration** - one configuration object with sensible defaults for
  dimension bounds, seed, RNG, controls, and cache size.
- **Event hooks** - subscribe to player movement, blocked moves, and first cell
  visits.

## Installation

```bash
npm install cmd-backedges
```

Build from source:

```bash
npm install
npm run build
```

## Quick start

```ts
import { MazeGenerator, MazeSession } from 'cmd-backedges';

const generator = new MazeGenerator({ seed: 1234 });
const session = new MazeSession(generator);

session.on('move', ({ to, cell }) => {
  console.log(`Entered ${cell.kind} at (${to.cx}, ${to.cy})`);
});
session.on('blocked', ({ direction }) => {
  console.log(`A wall blocks the way ${direction}.`);
});

session.move('east');
session.move('south');
```

## Public API

### `MazeGenerator`

The framework-agnostic core. Construct it with a partial configuration; omitted
fields take their defaults.

| Member | Description |
| --- | --- |
| `new MazeGenerator(config?)` | Create a generator from a partial config. |
| `getCell(cx, cy)` | Return the cell at integer grid coordinates (memoized). |
| `getRegion(minCx, minCy, maxCx, maxCy)` | Return every cell in an inclusive rectangle. |
| `isPassable(cx, cy, direction)` | Whether the player may cross an edge. |
| `isRoom(cx, cy)` | Whether a cell belongs to a blob-shaped room. |
| `isHall(cx, cy)` | Whether a cell belongs to a rectangular hall. |
| `isAtrium(cx, cy)` | Whether a cell belongs to a fully open atrium. |
| `clearCache()` | Empty the memoization cache. |
| `stats()` | Cache size, limit, hits, misses, and evictions. |
| `config` | The resolved, frozen configuration in effect. |

### `MazeSession`

Binds a generator to a movable player and emits events. Movement is confined by
the maze's boundary lines.

| Member | Description |
| --- | --- |
| `new MazeSession(generator, start?)` | Bind a player at an optional start cell. |
| `move(direction)` | Attempt a move; returns `true` on success. |
| `warpTo(cx, cy)` | Teleport, bypassing wall checks. |
| `player` | A copy of the current `{ cx, cy, facing }` state. |
| `currentCell` | The cell the player occupies. |
| `on(event, listener)` | Subscribe; returns an unsubscribe function. |

Events: `move`, `blocked`, and `enterCell` (fired once per newly visited cell).

### Coordinate and dimension conventions

- **Cell coordinates** (`cx`, `cy`) are integers indexing the infinite grid.
- **Plane coordinates** (`x`, `y`) are continuous units, derived by scaling cell
  coordinates by `cellSize`.
- The three tunable dimensions map to axes as follows:
  - `width` - extent along the plane X axis (cell footprint)
  - `height` - extent along the plane Y axis (cell footprint)
  - `depth` - extent along the future extrusion Z axis (wall/ceiling height)

## Configuration

All tunable parameters live in a single object. Pass any subset; the rest are
filled from defaults.

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `seed` | `number` | `1` | Controls all structural generation. |
| `cellSize` | `number` | `1` | Plane units per grid cell. |
| `width` | `{ min, max }` | `{ 0.6, 1 }` | Footprint width bounds (plane X). |
| `height` | `{ min, max }` | `{ 0.6, 1 }` | Footprint height bounds (plane Y). |
| `depth` | `{ min, max }` | `{ 2.5, 4 }` | Extrusion depth bounds (Z). |
| `passageDensity` | `number` | `0.34` | Probability an internal edge is open before braiding. |
| `minConnections` | `number` | `2` | Guaranteed open edges per cell (`0..4`). `2` removes dead ends. |
| `roomFrequency` | `number` | `0.09` | How often cells cluster into merged open rooms. |
| `hallFrequency` | `number` | `0.0011` | Per-cell chance of anchoring a rectangular hall (~1% coverage). |
| `hallSize` | `{ min, max }` | `{ 2, 4 }` | Hall side length in cells. |
| `propFrequency` | `number` | `0.082` | Chance an open cell holds a prop (~0.25% of all cells). |
| `atriumFrequency` | `number` | `0.00014` | Per-cell chance of anchoring a fully open atrium (~0.1% coverage). |
| `rng` | `RngFactory` | `mulberry32` | Factory for cosmetic metadata RNG. |
| `controls` | `ControlBindings` | WASD + arrows | Key bindings for the default GUI. |
| `cacheLimit` | `number` | `4096` | Max cached cells (`0` = unbounded). |

Ranges with `min > max` are normalized; probabilities are clamped to `[0, 1]`;
`minConnections` is clamped to an integer in `0..4`; `hallSize` is normalized to
integers `>= 1`; an invalid `cellSize`, `seed`, or `cacheLimit` falls back to its
default rather than throwing.

Lowering `passageDensity` lengthens corridors, while `minConnections` braids the
result so those corridors still loop back instead of ending. Raising
`roomFrequency` opens up more and larger blob-shaped rooms, since neighbouring
room cells merge into one space. `hallFrequency` and `propFrequency` control the
rarer rectangular halls and their interior props, and `atriumFrequency` controls
the rarest, fully open atriums; all default to sparse values and can be set to
`0` to disable that feature entirely. Atrium size is derived from `hallSize`
(about 5% larger, with 10% variance), so atriums run a little larger than halls.

### Controls

Key bindings are fully configurable and never hardcoded in the GUI. The defaults
are WASD plus arrow keys for movement and `Ctrl+C` to exit:

```ts
const controls = {
  moveNorth: ['w', 'ArrowUp'],
  moveSouth: ['s', 'ArrowDown'],
  moveEast: ['d', 'ArrowRight'],
  moveWest: ['a', 'ArrowLeft'],
  exit: ['Ctrl+C'],
};

const generator = new MazeGenerator({ controls });
```

## Injecting a custom RNG

The generator separates two kinds of randomness:

- **Structural** randomness (walls, rooms, footprint) comes only from the seed.
- **Cosmetic** randomness (per-edge extrusion metadata) comes from a pluggable
  RNG.

Supplying your own RNG factory therefore changes only the metadata, never the
layout. An RNG is any object with a `next(): number` method returning values in
`[0, 1)`; a factory turns a 32-bit seed into one.

```ts
import { MazeGenerator, RngFactory } from 'cmd-backedges';

// A simple linear congruential generator as a custom strategy.
const lcg: RngFactory = (seed) => {
  let state = seed >>> 0;
  return {
    next() {
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
      return state / 4294967296;
    },
  };
};

const generator = new MazeGenerator({ seed: 1234, rng: lcg });
```

## Cell kinds and props

Every cell reports a `kind`:

- `corridor` - a narrow through-passage.
- `room` - part of an organic, blob-shaped merged open area.
- `hall` - part of a rare, bounded rectangular open space.
- `atrium` - part of a very rare, larger rectangular space that is always fully
  open and never holds props.

Rooms and halls may carry a `feature`: a deterministic interior prop a renderer
can place. Atriums and corridors never do. Like the rest of the layout the prop
is reproducible per seed and independent of the cosmetic RNG.

```ts
const cell = generator.getCell(0, 0);
if (cell.feature) {
  // { kind: 'column' | 'furniture', position: { x, y }, size, variantSeed }
  console.log(cell.kind, cell.feature.kind, cell.feature.position);
}
```

## Metadata for 3D extrusion

Each edge exposes an `EdgeMetadata` record. None of these values affect
gameplay or layout; they exist to drive a later extrusion and material pass.

```ts
const cell = generator.getCell(0, 0);
const north = cell.edges.north;

console.log(north.solid);              // wall (true) or passage (false)
console.log(north.start, north.end);   // line segment in plane coordinates
console.log(north.metadata);
// {
//   heightBase: 3.1,        // base wall height along the Z axis
//   heightVariance: 0.4,    // permitted deviation from heightBase
//   thickness: 0.12,        // wall thickness along the Z axis
//   surfaceType: 'wallpaper',
//   materialSeed: 287512094, // stable per-edge seed for a renderer
//   classification: 'corridor',
// }
```

Because `materialSeed` is derived structurally, it stays stable across RNG
swaps, giving a renderer a fixed handle on each edge even when the cosmetic
values change.

## Determinism and memoization

- The same seed and configuration always generate the same maze.
- Cells are computed as pure functions of the seed and their coordinates, then
  memoized in an LRU cache. Backtracking returns identical cells whether they
  are served from cache or recomputed after eviction.
- `cacheLimit` bounds memory during extended play; set it to `0` for an
  unbounded cache.

```ts
const generator = new MazeGenerator({ seed: 1234, cacheLimit: 2048 });
const a = JSON.stringify(generator.getCell(7, 7));

// Wander far enough to evict (7, 7), then return to it.
for (let i = 0; i < 5000; i++) generator.getCell(i, i);
const b = JSON.stringify(generator.getCell(7, 7));

console.log(a === b); // true
```

## Default terminal demo

A minimal standalone GUI renders a viewport around the player as ASCII and reads
WASD or arrow keys. It is a thin consumer of the core and can be removed without
affecting the API.

```bash
npm run demo          # default seed
npm run demo -- 1234  # explicit seed
```

The demo imports the same public API any external consumer would:

```ts
import { runTerminalDemo } from 'cmd-backedges/dist/src/gui/terminal';

runTerminalDemo({ seed: 1234, roomFrequency: 0.25 });
```

## Embedding in an external consumer

The core carries no rendering or input assumptions, so any host can drive it.
The sketch below shows a browser canvas consumer drawing a region of edges; the
same `getRegion` output could instead feed a 3D extruder.

```ts
import { MazeGenerator, MazeSession } from 'cmd-backedges';

const generator = new MazeGenerator({ seed: 2024, cellSize: 32 });
const session = new MazeSession(generator);
const ctx = (document.getElementById('view') as HTMLCanvasElement).getContext('2d')!;

function draw(): void {
  const { cx, cy } = session.player;
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  for (const cell of generator.getRegion(cx - 8, cy - 8, cx + 8, cy + 8)) {
    for (const dir of ['north', 'east', 'south', 'west'] as const) {
      const edge = cell.edges[dir];
      if (!edge.solid) continue;
      ctx.beginPath();
      ctx.moveTo(edge.start.x, edge.start.y);
      ctx.lineTo(edge.end.x, edge.end.y);
      ctx.stroke();
    }
  }
}

const bindings = {
  ArrowUp: 'north',
  ArrowDown: 'south',
  ArrowLeft: 'west',
  ArrowRight: 'east',
} as const;

window.addEventListener('keydown', (event) => {
  const direction = bindings[event.key as keyof typeof bindings];
  if (direction) {
    session.move(direction);
    draw();
  }
});

draw();
```

## Testing

```bash
npm test
```

The suite covers generation determinism across seeds, path consistency on
revisit, passability symmetry, braiding (no dead ends), rare bounded halls and
sparse props, memoization and LRU eviction, configuration boundary handling,
RNG-swap isolation, and player movement and events.

## Project layout

```
src/
  index.ts          Public API barrel
  config.ts         Configuration types, defaults, and resolution
  rng.ts            RNG interface, default PRNG, coordinate hashing
  types.ts          Cell, edge, and metadata types
  generator.ts      Infinite deterministic memoized generator
  player.ts         Player state, movement, and events
  events.ts         Minimal typed event emitter
  gui/terminal.ts   Default standalone terminal demo
test/               Unit tests
```

## License

MIT
