import { test } from 'node:test';
import assert from 'node:assert/strict';

import { MazeGenerator } from '../src/generator';
import { MazeSession, MoveEvent, BlockedEvent } from '../src/player';
import { DIRECTIONS, opposite, step } from '../src/types';

test('movement is confined by walls', () => {
  const gen = new MazeGenerator({ seed: 21 });
  const session = new MazeSession(gen);
  const dir = 'east';
  const passable = gen.isPassable(0, 0, dir);
  const moved = session.move(dir);
  assert.equal(moved, passable);
  if (passable) {
    assert.equal(session.player.cx, 1);
  } else {
    assert.equal(session.player.cx, 0);
  }
});

test('a successful move emits a move event with correct coordinates', () => {
  const gen = new MazeGenerator({ seed: 21, passageDensity: 1 });
  const session = new MazeSession(gen);
  const events: MoveEvent[] = [];
  session.on('move', (e) => events.push(e));
  session.move('south');
  assert.equal(events.length, 1);
  assert.deepEqual(events[0]!.from, { cx: 0, cy: 0 });
  assert.deepEqual(events[0]!.to, { cx: 0, cy: 1 });
});

test('a blocked move emits a blocked event and does not move', () => {
  const gen = new MazeGenerator({ seed: 21, passageDensity: 0, roomFrequency: 0 });
  const session = new MazeSession(gen);
  const blocked: BlockedEvent[] = [];
  session.on('blocked', (e) => blocked.push(e));

  // Find a sealed direction at the origin and attempt it.
  const sealed = DIRECTIONS.find((d) => !gen.isPassable(0, 0, d));
  assert.ok(sealed, 'origin should have at least one wall under density 0');
  const moved = session.move(sealed!);
  assert.equal(moved, false);
  assert.equal(blocked.length, 1);
  assert.deepEqual(session.player, { cx: 0, cy: 0, facing: sealed });
});

test('backtracking returns the player to the same cell', () => {
  const gen = new MazeGenerator({ seed: 21, passageDensity: 1 });
  const session = new MazeSession(gen);
  session.move('east');
  session.move('west');
  assert.deepEqual({ cx: session.player.cx, cy: session.player.cy }, { cx: 0, cy: 0 });
});

test('enterCell fires once per newly visited cell', () => {
  const gen = new MazeGenerator({ seed: 21, passageDensity: 1 });
  const session = new MazeSession(gen);
  let entered = 0;
  session.on('enterCell', () => entered++);
  session.move('east'); // new cell -> fires
  session.move('west'); // back to origin (already visited) -> no fire
  session.move('east'); // revisit -> no fire
  assert.equal(entered, 1);
});

test('facing always updates even when blocked', () => {
  const gen = new MazeGenerator({ seed: 21, passageDensity: 0, roomFrequency: 0 });
  const session = new MazeSession(gen);
  const sealed = DIRECTIONS.find((d) => !gen.isPassable(0, 0, d))!;
  session.move(sealed);
  assert.equal(session.player.facing, sealed);
});
