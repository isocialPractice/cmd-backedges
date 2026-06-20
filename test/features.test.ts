import { test } from 'node:test';
import assert from 'node:assert/strict';

import { MazeGenerator } from '../src/generator';
import { DIRECTIONS, step } from '../src/types';

/** Samples a square region and tallies classifications and props. */
function survey(gen: MazeGenerator, radius: number) {
  let total = 0;
  let hall = 0;
  let room = 0;
  let atrium = 0;
  let props = 0;
  let propsInOpen = 0;
  for (let cy = -radius; cy <= radius; cy++) {
    for (let cx = -radius; cx <= radius; cx++) {
      const cell = gen.getCell(cx, cy);
      total++;
      if (cell.kind === 'hall') hall++;
      if (cell.kind === 'room') room++;
      if (cell.kind === 'atrium') atrium++;
      if (cell.feature) {
        props++;
        if (cell.kind === 'hall' || cell.kind === 'room') propsInOpen++;
      }
    }
  }
  return { total, hall, room, atrium, props, propsInOpen };
}

/** Flood-fills the open block reachable from a cell of the given kind. */
function openBlock(gen: MazeGenerator, start: { cx: number; cy: number }, kind: string) {
  const seen = new Set<string>();
  const queue = [start];
  let minCx = start.cx;
  let maxCx = start.cx;
  let minCy = start.cy;
  let maxCy = start.cy;
  while (queue.length > 0) {
    const { cx, cy } = queue.pop()!;
    const key = `${cx},${cy}`;
    if (seen.has(key)) continue;
    seen.add(key);
    minCx = Math.min(minCx, cx);
    maxCx = Math.max(maxCx, cx);
    minCy = Math.min(minCy, cy);
    maxCy = Math.max(maxCy, cy);
    for (const dir of DIRECTIONS) {
      const { dx, dy } = step(dir);
      const nx = cx + dx;
      const ny = cy + dy;
      if (gen.getCell(nx, ny).kind === kind && gen.isPassable(cx, cy, dir)) {
        queue.push({ cx: nx, cy: ny });
      }
    }
  }
  return { seen, width: maxCx - minCx + 1, height: maxCy - minCy + 1 };
}

test('rectangular halls occur but stay rare (~1% or less)', () => {
  const gen = new MazeGenerator({ seed: 1234 });
  const { total, hall } = survey(gen, 80);
  const pct = (100 * hall) / total;
  assert.ok(hall > 0, 'expected some hall cells in a large region');
  assert.ok(pct <= 1.6, `hall coverage ${pct.toFixed(2)}% should stay near 1% or less`);
});

test('a hall is an open rectangle bounded by hallSize', () => {
  const gen = new MazeGenerator({ seed: 1234, hallSize: { min: 2, max: 4 } });
  // Find a hall cell, then walk its full extent and confirm it stays bounded.
  let anchor: { cx: number; cy: number } | null = null;
  for (let cy = -40; cy <= 40 && !anchor; cy++) {
    for (let cx = -40; cx <= 40 && !anchor; cx++) {
      if (gen.getCell(cx, cy).kind === 'hall') anchor = { cx, cy };
    }
  }
  assert.ok(anchor, 'expected to find a hall');

  // From the anchor, the contiguous hall block reached via open interior edges
  // must fit inside the configured maximum side length.
  const seen = new Set<string>();
  const queue = [anchor!];
  let minCx = anchor!.cx;
  let maxCx = anchor!.cx;
  let minCy = anchor!.cy;
  let maxCy = anchor!.cy;
  while (queue.length > 0) {
    const { cx, cy } = queue.pop()!;
    const key = `${cx},${cy}`;
    if (seen.has(key)) continue;
    seen.add(key);
    minCx = Math.min(minCx, cx);
    maxCx = Math.max(maxCx, cx);
    minCy = Math.min(minCy, cy);
    maxCy = Math.max(maxCy, cy);
    for (const dir of DIRECTIONS) {
      const { dx, dy } = step(dir);
      const nx = cx + dx;
      const ny = cy + dy;
      if (gen.getCell(nx, ny).kind === 'hall' && gen.isPassable(cx, cy, dir)) {
        queue.push({ cx: nx, cy: ny });
      }
    }
  }
  assert.ok(maxCx - minCx + 1 <= 4, `hall width ${maxCx - minCx + 1} exceeds max side`);
  assert.ok(maxCy - minCy + 1 <= 4, `hall height ${maxCy - minCy + 1} exceeds max side`);
  assert.ok(seen.size >= 4, 'a hall should span at least a 2x2 block');
});

test('atriums occur but are very rare (~0.1%)', () => {
  const gen = new MazeGenerator({ seed: 1234 });
  const { total, atrium } = survey(gen, 110);
  const pct = (100 * atrium) / total;
  assert.ok(atrium > 0, 'expected some atrium cells in a large region');
  assert.ok(pct <= 0.35, `atrium coverage ${pct.toFixed(4)}% should stay near 0.1%`);
});

test('an atrium is a larger, fully open rectangle with no props', () => {
  const gen = new MazeGenerator({ seed: 1234, hallSize: { min: 2, max: 4 } });
  let start: { cx: number; cy: number } | null = null;
  for (let cy = -110; cy <= 110 && !start; cy++) {
    for (let cx = -110; cx <= 110 && !start; cx++) {
      if (gen.getCell(cx, cy).kind === 'atrium') start = { cx, cy };
    }
  }
  assert.ok(start, 'expected to find an atrium');

  const block = openBlock(gen, start!, 'atrium');
  // Bounded above by hallSize.max * 1.05 * 1.10 rounded -> 5 cells per side.
  assert.ok(block.width <= 5, `atrium width ${block.width} exceeds the derived max`);
  assert.ok(block.height <= 5, `atrium height ${block.height} exceeds the derived max`);
  assert.ok(block.seen.size >= 4, 'an atrium should span at least a 2x2 block');
  // Fully open and prop-free.
  for (const key of block.seen) {
    const [cx, cy] = key.split(',').map(Number);
    assert.equal(gen.getCell(cx!, cy!).feature, null, 'atrium cells must be fully open');
  }
});

test('props are rare (~0.25%) and appear only in open cells', () => {
  const gen = new MazeGenerator({ seed: 1234 });
  const { total, props, propsInOpen } = survey(gen, 80);
  const pct = (100 * props) / total;
  assert.ok(props > 0, 'expected some props in a large region');
  assert.equal(props, propsInOpen, 'every prop must sit in a room or hall');
  assert.ok(pct <= 0.6, `prop coverage ${pct.toFixed(3)}% should stay near 0.25%`);
});

test('corridor cells never carry a prop', () => {
  const gen = new MazeGenerator({ seed: 99 });
  for (let cy = -30; cy <= 30; cy++) {
    for (let cx = -30; cx <= 30; cx++) {
      const cell = gen.getCell(cx, cy);
      if (cell.kind === 'corridor') {
        assert.equal(cell.feature, null);
      }
    }
  }
});

test('a prop carries a position inside its own cell', () => {
  const gen = new MazeGenerator({ seed: 1234 });
  for (let cy = -40; cy <= 40; cy++) {
    for (let cx = -40; cx <= 40; cx++) {
      const cell = gen.getCell(cx, cy);
      if (!cell.feature) continue;
      const { position } = cell.feature;
      assert.ok(position.x >= cell.bounds.min.x && position.x <= cell.bounds.max.x);
      assert.ok(position.y >= cell.bounds.min.y && position.y <= cell.bounds.max.y);
      assert.ok(cell.feature.size > 0);
      assert.ok(['column', 'furniture'].includes(cell.feature.kind));
    }
  }
});

test('halls and props are reproducible for a given seed', () => {
  const a = new MazeGenerator({ seed: 2024 });
  const b = new MazeGenerator({ seed: 2024 });
  for (let cy = -20; cy <= 20; cy++) {
    for (let cx = -20; cx <= 20; cx++) {
      assert.equal(a.getCell(cx, cy).kind, b.getCell(cx, cy).kind);
      assert.deepEqual(a.getCell(cx, cy).feature, b.getCell(cx, cy).feature);
    }
  }
});

test('disabling halls, atriums, and props removes them entirely', () => {
  const gen = new MazeGenerator({
    seed: 1234,
    hallFrequency: 0,
    atriumFrequency: 0,
    propFrequency: 0,
  });
  const { hall, atrium, props } = survey(gen, 60);
  assert.equal(hall, 0);
  assert.equal(atrium, 0);
  assert.equal(props, 0);
});
