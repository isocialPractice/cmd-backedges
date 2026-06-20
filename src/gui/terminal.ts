/**
 * Minimal default GUI: a standalone terminal renderer that drives the core API.
 *
 * This file is the only place input devices and rendering appear. It is a thin
 * consumer of {@link MazeGenerator} and {@link MazeSession} and can be deleted
 * without affecting the core. Run it with `npm run demo`.
 */

import { ControlBindings, MazeConfig } from '../config';
import { MazeGenerator } from '../generator';
import { MazeSession } from '../player';
import { Direction, MazeCell } from '../types';

/** Half-width/height of the rendered viewport, in cells. */
const VIEW_RADIUS = 6;

/** End-of-text byte sent by Ctrl+C in raw mode. */
const ETX = '\x03';
/** Prefix shared by the arrow-key escape sequences. */
const CSI = '\x1b[';

/** Canonicalizes a raw terminal input chunk into a key name. */
function decodeKey(chunk: string): string {
  switch (chunk) {
    case ETX:
      return 'Ctrl+C';
    case `${CSI}A`:
      return 'ArrowUp';
    case `${CSI}B`:
      return 'ArrowDown';
    case `${CSI}C`:
      return 'ArrowRight';
    case `${CSI}D`:
      return 'ArrowLeft';
    default:
      return chunk;
  }
}

/** Maps a decoded key to a movement direction using the active bindings. */
function directionFor(key: string, controls: ControlBindings): Direction | null {
  if (controls.moveNorth.includes(key)) return 'north';
  if (controls.moveSouth.includes(key)) return 'south';
  if (controls.moveEast.includes(key)) return 'east';
  if (controls.moveWest.includes(key)) return 'west';
  return null;
}

/** Interior glyph for a cell. */
function glyph(cell: MazeCell, isPlayer: boolean): string {
  if (isPlayer) return '@';
  if (cell.feature) return cell.feature.kind === 'column' ? 'o' : '*';
  switch (cell.kind) {
    case 'atrium':
      return '=';
    case 'hall':
      return '.';
    case 'room':
      return ':';
    default:
      return ' ';
  }
}

/**
 * Renders a viewport centered on the player into an ASCII string.
 *
 * @param session - The active session.
 * @returns A multi-line frame ready to print.
 */
export function renderViewport(session: MazeSession): string {
  const { cx: px, cy: py } = session.player;
  const gen = session.generator;
  const lines: string[] = [];

  for (let cy = py - VIEW_RADIUS; cy <= py + VIEW_RADIUS; cy++) {
    let top = '';
    let mid = '';
    for (let cx = px - VIEW_RADIUS; cx <= px + VIEW_RADIUS; cx++) {
      const cell = gen.getCell(cx, cy);
      top += '+' + (cell.edges.north.solid ? '---' : '   ');
      const interior = glyph(cell, cx === px && cy === py);
      mid += (cell.edges.west.solid ? '|' : ' ') + ` ${interior} `;
    }
    // Close the row with the easternmost cell's east wall / corner.
    const eastCell = gen.getCell(px + VIEW_RADIUS, cy);
    top += '+';
    mid += eastCell.edges.east.solid ? '|' : ' ';
    lines.push(top, mid);
  }
  // Bottom boundary from the southern row of cells.
  let bottom = '';
  for (let cx = px - VIEW_RADIUS; cx <= px + VIEW_RADIUS; cx++) {
    const cell = gen.getCell(cx, py + VIEW_RADIUS);
    bottom += '+' + (cell.edges.south.solid ? '---' : '   ');
  }
  bottom += '+';
  lines.push(bottom);

  return lines.join('\n');
}

/** Clears the terminal and prints the current frame plus a status line. */
function paint(session: MazeSession): void {
  const { cx, cy, facing } = session.player;
  const cell = session.currentCell;
  const stats = session.generator.stats();
  const header =
    `cmd-backedges  -  cell (${cx}, ${cy})  facing ${facing}  ` +
    `[${cell.kind}]  cached ${stats.size}`;
  // Clear screen and move cursor home.
  process.stdout.write(`${CSI}2J${CSI}H`);
  process.stdout.write(`${header}\n\n${renderViewport(session)}\n\n`);
  process.stdout.write('@ you   : room   . hall   = atrium   o column   * furniture\n');
  process.stdout.write('Move: W/A/S/D or arrows.  Exit: Ctrl+C.\n');
}

/**
 * Starts the interactive terminal demo. Requires a TTY stdin; when none is
 * available it prints a single static frame and returns.
 *
 * @param overrides - Optional configuration overrides for the demo maze.
 */
export function runTerminalDemo(overrides: Partial<MazeConfig> = {}): void {
  const generator = new MazeGenerator(overrides);
  const session = new MazeSession(generator);
  const controls = generator.config.controls;

  if (!process.stdin.isTTY) {
    paint(session);
    return;
  }

  process.stdin.setRawMode(true);
  process.stdin.resume();
  process.stdin.setEncoding('utf8');

  const quit = (): void => {
    process.stdin.setRawMode(false);
    process.stdin.pause();
    process.stdout.write('\nLeft the rooms.\n');
    process.exit(0);
  };

  session.on('blocked', () => paint(session));
  session.on('move', () => paint(session));

  process.stdin.on('data', (data: string) => {
    const key = decodeKey(data);
    if (controls.exit.includes(key)) {
      quit();
      return;
    }
    const direction = directionFor(key, controls);
    if (direction) {
      session.move(direction);
    }
  });

  paint(session);
}

// Run when invoked directly (e.g., `node dist/src/gui/terminal.js`).
if (require.main === module) {
  const seedArg = process.argv[2];
  const seed = seedArg !== undefined ? Number(seedArg) : undefined;
  runTerminalDemo(seed !== undefined && Number.isFinite(seed) ? { seed } : {});
}
