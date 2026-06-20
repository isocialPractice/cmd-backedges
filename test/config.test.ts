import { test } from 'node:test';
import assert from 'node:assert/strict';

import { resolveConfig, DEFAULT_CONFIG, DEFAULT_CONTROLS } from '../src/config';
import { MazeGenerator } from '../src/generator';
import { DIRECTIONS } from '../src/types';
import { Rng } from '../src/rng';

test('resolveConfig fills omitted fields from defaults', () => {
  const cfg = resolveConfig({ seed: 99 });
  assert.equal(cfg.seed, 99);
  assert.equal(cfg.cellSize, DEFAULT_CONFIG.cellSize);
  assert.deepEqual(cfg.controls, DEFAULT_CONTROLS);
});

test('inverted ranges are normalized so min <= max', () => {
  const cfg = resolveConfig({ depth: { min: 9, max: 2 } });
  assert.equal(cfg.depth.min, 2);
  assert.equal(cfg.depth.max, 9);
});

test('probabilities are clamped to [0, 1]', () => {
  assert.equal(resolveConfig({ passageDensity: 5 }).passageDensity, 1);
  assert.equal(resolveConfig({ passageDensity: -3 }).passageDensity, 0);
  assert.equal(resolveConfig({ roomFrequency: 2 }).roomFrequency, 1);
});

test('invalid cellSize and seed fall back to defaults', () => {
  assert.equal(resolveConfig({ cellSize: 0 }).cellSize, DEFAULT_CONFIG.cellSize);
  assert.equal(resolveConfig({ cellSize: -4 }).cellSize, DEFAULT_CONFIG.cellSize);
  assert.equal(resolveConfig({ seed: Number.NaN }).seed, DEFAULT_CONFIG.seed);
});

test('partial controls merge over defaults', () => {
  const cfg = resolveConfig({ controls: { ...DEFAULT_CONTROLS, exit: ['q'] } });
  assert.deepEqual(cfg.controls.exit, ['q']);
  assert.deepEqual(cfg.controls.moveNorth, DEFAULT_CONTROLS.moveNorth);
});

test('negative cacheLimit falls back to default', () => {
  assert.equal(resolveConfig({ cacheLimit: -1 }).cacheLimit, DEFAULT_CONFIG.cacheLimit);
});

test('minConnections is clamped to an integer in 0..4', () => {
  assert.equal(resolveConfig({ minConnections: 9 }).minConnections, 4);
  assert.equal(resolveConfig({ minConnections: -2 }).minConnections, 0);
  assert.equal(resolveConfig({ minConnections: 2.9 }).minConnections, 2);
});

test('passageDensity of 1 opens every internal edge', () => {
  const gen = new MazeGenerator({ seed: 4, passageDensity: 1 });
  for (let cy = -5; cy <= 5; cy++) {
    for (let cx = -5; cx <= 5; cx++) {
      for (const dir of DIRECTIONS) {
        assert.equal(gen.isPassable(cx, cy, dir), true);
      }
    }
  }
});

test('roomFrequency of 1 makes every cell a room; 0 makes none', () => {
  const allRooms = new MazeGenerator({ seed: 4, roomFrequency: 1 });
  const noRooms = new MazeGenerator({ seed: 4, roomFrequency: 0 });
  for (let cy = -5; cy <= 5; cy++) {
    for (let cx = -5; cx <= 5; cx++) {
      assert.equal(allRooms.getCell(cx, cy).kind, 'room');
      assert.equal(noRooms.getCell(cx, cy).kind, 'corridor');
    }
  }
});

test('swapping the RNG changes only metadata, not structure', () => {
  // A custom RNG that always returns a fixed value: structure must be untouched.
  const constantRng = (): Rng => ({ next: () => 0.123 });
  const base = new MazeGenerator({ seed: 77 });
  const swapped = new MazeGenerator({ seed: 77, rng: constantRng });

  for (let cy = -6; cy <= 6; cy++) {
    for (let cx = -6; cx <= 6; cx++) {
      const a = base.getCell(cx, cy);
      const b = swapped.getCell(cx, cy);
      // Structure identical.
      assert.equal(a.kind, b.kind);
      assert.deepEqual(a.dimensions, b.dimensions);
      assert.deepEqual(a.bounds, b.bounds);
      assert.deepEqual(a.feature, b.feature);
      for (const dir of DIRECTIONS) {
        assert.equal(a.edges[dir].solid, b.edges[dir].solid);
        assert.deepEqual(a.edges[dir].start, b.edges[dir].start);
        assert.deepEqual(a.edges[dir].end, b.edges[dir].end);
        // Material seed is structural, so it is stable across RNG swaps.
        assert.equal(a.edges[dir].metadata.materialSeed, b.edges[dir].metadata.materialSeed);
      }
    }
  }

  // Metadata differs for at least one edge.
  let metadataDiffers = false;
  for (let cy = -6; cy <= 6 && !metadataDiffers; cy++) {
    for (let cx = -6; cx <= 6 && !metadataDiffers; cx++) {
      const a = base.getCell(cx, cy);
      const b = swapped.getCell(cx, cy);
      for (const dir of DIRECTIONS) {
        if (a.edges[dir].metadata.heightBase !== b.edges[dir].metadata.heightBase) {
          metadataDiffers = true;
          break;
        }
      }
    }
  }
  assert.ok(metadataDiffers, 'swapping the RNG should change cosmetic metadata');
});
