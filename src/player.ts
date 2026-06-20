/**
 * Player state and a session object that binds a player to a generator and
 * emits movement events. This layer is still framework-agnostic: it has no
 * knowledge of rendering or input devices.
 */

import { EventEmitter, Unsubscribe } from './events';
import { MazeGenerator } from './generator';
import { Direction, MazeCell, step } from './types';

/** The player's discrete position on the cell grid plus its facing. */
export interface PlayerState {
  /** Integer cell X coordinate the player occupies. */
  cx: number;
  /** Integer cell Y coordinate the player occupies. */
  cy: number;
  /** Direction the player most recently faced. */
  facing: Direction;
}

/** Payload emitted after the player successfully moves. */
export interface MoveEvent {
  from: { cx: number; cy: number };
  to: { cx: number; cy: number };
  direction: Direction;
  cell: MazeCell;
}

/** Payload emitted when movement is blocked by a wall. */
export interface BlockedEvent {
  at: { cx: number; cy: number };
  direction: Direction;
}

/** Events surfaced by a {@link MazeSession}. */
export interface SessionEvents extends Record<string, unknown> {
  /** Fired after a successful move into a new cell. */
  move: MoveEvent;
  /** Fired when an attempted move is stopped by a wall. */
  blocked: BlockedEvent;
  /** Fired the first time the player enters a given cell this session. */
  enterCell: MazeCell;
}

/**
 * Binds a {@link MazeGenerator} to a movable player and exposes event hooks.
 *
 * Movement is confined by the maze's boundary lines: a move only succeeds when
 * the shared edge in that direction is a passage.
 */
export class MazeSession {
  /** The underlying maze generator. */
  readonly generator: MazeGenerator;

  private readonly emitter = new EventEmitter<SessionEvents>();
  private readonly visited = new Set<string>();
  private state: PlayerState;

  /**
   * @param generator - The maze to traverse.
   * @param start - Optional starting cell (defaults to the origin).
   */
  constructor(generator: MazeGenerator, start: { cx?: number; cy?: number } = {}) {
    this.generator = generator;
    this.state = {
      cx: start.cx ?? 0,
      cy: start.cy ?? 0,
      facing: 'south',
    };
    this.markVisited(this.state.cx, this.state.cy);
  }

  /** Returns a copy of the current player state. */
  get player(): PlayerState {
    return { ...this.state };
  }

  /** The cell the player currently occupies. */
  get currentCell(): MazeCell {
    return this.generator.getCell(this.state.cx, this.state.cy);
  }

  /**
   * Attempts to move the player one cell in a direction.
   *
   * Always updates {@link PlayerState.facing}. On success the player advances
   * and a `move` event (plus an `enterCell` event for first visits) fires; on
   * failure a `blocked` event fires and the position is unchanged.
   *
   * @returns `true` if the player moved, `false` if blocked by a wall.
   */
  move(direction: Direction): boolean {
    this.state.facing = direction;
    const { cx, cy } = this.state;
    if (!this.generator.isPassable(cx, cy, direction)) {
      this.emitter.emit('blocked', { at: { cx, cy }, direction });
      return false;
    }
    const { dx, dy } = step(direction);
    const to = { cx: cx + dx, cy: cy + dy };
    this.state.cx = to.cx;
    this.state.cy = to.cy;
    const cell = this.generator.getCell(to.cx, to.cy);
    this.emitter.emit('move', { from: { cx, cy }, to, direction, cell });
    if (this.markVisited(to.cx, to.cy)) {
      this.emitter.emit('enterCell', cell);
    }
    return true;
  }

  /** Teleports the player to an arbitrary cell, bypassing wall checks. */
  warpTo(cx: number, cy: number): void {
    this.state.cx = cx;
    this.state.cy = cy;
    const cell = this.generator.getCell(cx, cy);
    if (this.markVisited(cx, cy)) {
      this.emitter.emit('enterCell', cell);
    }
  }

  /** Registers a listener for a session event; returns an unsubscribe fn. */
  on<K extends keyof SessionEvents>(
    event: K,
    listener: (payload: SessionEvents[K]) => void,
  ): Unsubscribe {
    return this.emitter.on(event, listener);
  }

  /** Records a visit; returns `true` only on the first visit to the cell. */
  private markVisited(cx: number, cy: number): boolean {
    const key = `${cx},${cy}`;
    if (this.visited.has(key)) {
      return false;
    }
    this.visited.add(key);
    return true;
  }
}
