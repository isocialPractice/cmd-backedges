import { test } from 'node:test';
import assert from 'node:assert/strict';

import { MazeGenerator } from '../src/generator';
import { DIRECTIONS, opposite, step } from '../src/types';

test('same seed produces identical cells', () => {
  const a = new MazeGenerator({ seed: 42 });
  const b = new MazeGenerator({ seed: 42 });
  for (let cy = -5; cy <= 5; cy++) {
    for (let cx = -5; cx <= 5; cx++) {
      assert.deepEqual(a.getCell(cx, cy), b.getCell(cx, cy));
    }
  }
});

test('different seeds diverge somewhere in a region', () => {
  const a = new MazeGenerator({ seed: 1 });
  const b = new MazeGenerator({ seed: 2 });
  let differs = false;
  for (let cy = -8; cy <= 8 && !differs; cy++) {
    for (let cx = -8; cx <= 8 && !differs; cx++) {
      if (a.getCell(cx, cy).edges.north.solid !== b.getCell(cx, cy).edges.north.solid) {
        differs = true;
      }
    }
  }
  assert.ok(differs, 'distinct seeds should change the layout');
});

test('revisiting a cell yields an identical layout (path consistency)', () => {
  const gen = new MazeGenerator({ seed: 7, cacheLimit: 4 });
  const first = JSON.stringify(gen.getCell(3, 4));
  // Force eviction by touching many other cells, then revisit.
  for (let i = 0; i < 50; i++) {
    gen.getCell(100 + i, 100 + i);
  }
  const second = JSON.stringify(gen.getCell(3, 4));
  assert.equal(first, second);
});

test('passability is symmetric across a shared edge', () => {
  const gen = new MazeGenerator({ seed: 123 });
  for (let cy = -10; cy <= 10; cy++) {
    for (let cx = -10; cx <= 10; cx++) {
      for (const dir of DIRECTIONS) {
        const { dx, dy } = step(dir);
        const here = gen.isPassable(cx, cy, dir);
        const there = gen.isPassable(cx + dx, cy + dy, opposite(dir));
        assert.equal(here, there, `mismatch at ${cx},${cy} ${dir}`);
      }
    }
  }
});

test('edge solidity agrees with passability', () => {
  const gen = new MazeGenerator({ seed: 99 });
  for (let cy = -6; cy <= 6; cy++) {
    for (let cx = -6; cx <= 6; cx++) {
      const cell = gen.getCell(cx, cy);
      for (const dir of DIRECTIONS) {
        assert.equal(cell.edges[dir].solid, !gen.isPassable(cx, cy, dir));
      }
    }
  }
});

test('default braiding leaves no dead ends (every cell has >= 2 exits)', () => {
  // passageDensity 0 is the worst case: connectivity rests entirely on braiding.
  const gen = new MazeGenerator({ seed: 555, passageDensity: 0, roomFrequency: 0 });
  for (let cy = -20; cy <= 20; cy++) {
    for (let cx = -20; cx <= 20; cx++) {
      const open = DIRECTIONS.filter((d) => gen.isPassable(cx, cy, d));
      assert.ok(open.length >= 2, `cell ${cx},${cy} is a dead end (${open.length} exit)`);
    }
  }
});

test('minConnections tunes the guaranteed exit count', () => {
  for (const min of [1, 2, 3, 4]) {
    const gen = new MazeGenerator({ seed: 19, passageDensity: 0, roomFrequency: 0, minConnections: min });
    for (let cy = -6; cy <= 6; cy++) {
      for (let cx = -6; cx <= 6; cx++) {
        const open = DIRECTIONS.filter((d) => gen.isPassable(cx, cy, d)).length;
        assert.ok(open >= min, `cell ${cx},${cy} had ${open} exits, expected >= ${min}`);
      }
    }
  }
});

test('adjacent room cells merge into one open area', () => {
  // High room frequency guarantees room clusters within the sampled region.
  const gen = new MazeGenerator({ seed: 31, roomFrequency: 0.8 });
  let foundMergedPair = false;
  for (let cy = -10; cy <= 10 && !foundMergedPair; cy++) {
    for (let cx = -10; cx <= 10 && !foundMergedPair; cx++) {
      if (gen.isRoom(cx, cy) && gen.isRoom(cx + 1, cy)) {
        foundMergedPair = true;
        assert.equal(gen.isPassable(cx, cy, 'east'), true, 'room interior must be open');
      }
    }
  }
  assert.ok(foundMergedPair, 'expected at least one adjacent room pair');
});

test('cells exist at large coordinates without precomputed bounds', () => {
  const gen = new MazeGenerator({ seed: 3 });
  const cell = gen.getCell(1_000_000, -2_500_000);
  assert.equal(cell.cx, 1_000_000);
  assert.equal(cell.cy, -2_500_000);
  assert.ok(['room', 'corridor'].includes(cell.kind));
});

test('dimensions respect configured bounds', () => {
  const gen = new MazeGenerator({
    seed: 8,
    width: { min: 0.5, max: 0.9 },
    height: { min: 0.4, max: 0.7 },
    depth: { min: 2, max: 5 },
  });
  for (let cy = -15; cy <= 15; cy++) {
    for (let cx = -15; cx <= 15; cx++) {
      const { width, height, depth } = gen.getCell(cx, cy).dimensions;
      assert.ok(width >= 0.5 && width <= 0.9, `width ${width}`);
      assert.ok(height >= 0.4 && height <= 0.7, `height ${height}`);
      assert.ok(depth >= 2 && depth <= 5, `depth ${depth}`);
    }
  }
});
