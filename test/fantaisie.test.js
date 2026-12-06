import test from 'node:test';
import assert from 'node:assert/strict';
import { tileLap, tileLevel, TILE_SONGS } from '../public/js/tiles.js';

// 🎹 즉흥환상곡 타일 (2026-12-06 건의 '피아노 빠른 곡'): 원곡 빠르기 168 BPM · 피아노 독주 · 같은 줄 연속 없음 (두 칸 타일·바퀴 이음새까지)
test('🎹 즉흥환상곡 타일: 빠르기·독주·같은 줄 연속 없음', () => {
  const s = TILE_SONGS.find((x) => x.id === 104);
  assert.ok(s && s.pplus && s.diff === 5);
  assert.equal(tileLevel(104).name, '즉흥환상곡');
  const lap = tileLap(104);
  assert.equal(Math.round(lap.bpm), 168);
  assert.ok(lap.solo);
  assert.ok(lap.low.length > 100);
  const slots = new Map();
  for (const p of lap.pattern) {
    if (!slots.has(p.at)) slots.set(p.at, []);
    slots.get(p.at).push(p.lane);
  }
  const v = [...slots.values()];
  for (let i = 0; i < v.length; i++) {
    const prev = v[(i - 1 + v.length) % v.length];
    assert.deepEqual(v[i].filter((x) => prev.includes(x)), [], `${i}번째 자리`);
  }
  assert.equal(lap.pattern.length, 195);
  assert.equal(v.filter((x) => x.length === 2).length, 7);
  // 제일 빠른 바퀴(×1.3)에서도 이웃 타일 0.13초 이상
  const gap = Math.min(...[...slots.keys()].slice(1).map((a, i) => a - [...slots.keys()][i]));
  assert.ok((gap * 15) / (lap.bpm * 1.3) >= 0.13 - 1e-9);
});
