/**
 * Public API surface for the maze generator.
 *
 * Import from this barrel to consume the core as an embeddable dependency. The
 * default GUI under `src/gui` is a separate, optional consumer and is not
 * re-exported here, keeping the core free of any renderer or input concerns.
 *
 * @example
 * ```ts
 * import { MazeGenerator, MazeSession } from 'cmd-backedges';
 *
 * const generator = new MazeGenerator({ seed: 1234 });
 * const session = new MazeSession(generator);
 * session.on('blocked', ({ direction }) => console.log(`wall to the ${direction}`));
 * session.move('east');
 * ```
 */

export {
  MazeConfig,
  ResolvedConfig,
  Range,
  ControlBindings,
  DEFAULT_CONFIG,
  DEFAULT_CONTROLS,
  resolveConfig,
} from './config';

export {
  Rng,
  RngFactory,
  mulberry32,
  defaultRngFactory,
  hashCoords,
  unitFromHash,
  mix32,
  hashCombine,
} from './rng';

export {
  Vec2,
  Direction,
  DIRECTIONS,
  CellKind,
  SurfaceType,
  SURFACE_TYPES,
  FeatureKind,
  FEATURE_KINDS,
  CellFeature,
  EdgeMetadata,
  MazeEdge,
  CellDimensions,
  MazeCell,
  opposite,
  step,
} from './types';

export { MazeGenerator, CacheStats } from './generator';

export {
  MazeSession,
  PlayerState,
  MoveEvent,
  BlockedEvent,
  SessionEvents,
} from './player';

export { EventEmitter, Listener, Unsubscribe } from './events';
