import { test } from 'node:test';
import assert from 'node:assert/strict';

import { MazeGenerator } from '../src/generator';

test('repeated access returns the same cached instance', () => {
  const gen = new MazeGenerator({ seed: 11 });
  const first = gen.getCell(2, 2);
  const second = gen.getCell(2, 2);
  assert.equal(first, second, 'should be referentially identical from cache');
});

test('cache records hits and misses', () => {
  const gen = new MazeGenerator({ seed: 11 });
  gen.getCell(0, 0); // miss
  gen.getCell(0, 0); // hit
  gen.getCell(1, 0); // miss
  const stats = gen.stats();
  assert.equal(stats.misses, 2);
  assert.equal(stats.hits, 1);
});

test('cacheLimit bounds memory via LRU eviction', () => {
  const gen = new MazeGenerator({ seed: 11, cacheLimit: 10 });
  for (let i = 0; i < 100; i++) {
    gen.getCell(i, 0);
  }
  const stats = gen.stats();
  assert.ok(stats.size <= 10, `size ${stats.size} should not exceed limit`);
  assert.ok(stats.evictions >= 90, `expected evictions, got ${stats.evictions}`);
});

test('evicted cells regenerate identically', () => {
  const gen = new MazeGenerator({ seed: 11, cacheLimit: 5 });
  const original = JSON.stringify(gen.getCell(0, 0));
  for (let i = 1; i <= 20; i++) {
    gen.getCell(i, 0); // evicts (0,0)
  }
  const regenerated = JSON.stringify(gen.getCell(0, 0));
  assert.equal(original, regenerated);
});

test('cacheLimit of 0 disables eviction', () => {
  const gen = new MazeGenerator({ seed: 11, cacheLimit: 0 });
  for (let i = 0; i < 200; i++) {
    gen.getCell(i, 0);
  }
  const stats = gen.stats();
  assert.equal(stats.evictions, 0);
  assert.equal(stats.size, 200);
});

test('clearCache empties the cache without changing output', () => {
  const gen = new MazeGenerator({ seed: 11 });
  const before = JSON.stringify(gen.getCell(4, 4));
  gen.clearCache();
  assert.equal(gen.stats().size, 0);
  const after = JSON.stringify(gen.getCell(4, 4));
  assert.equal(before, after);
});
