import test from 'node:test';
import assert from 'node:assert/strict';
import { tileLap } from '../public/js/tiles.js';

// 🔔 라 캄파넬라 타일: 같은 줄이 바로 이어서 두 번 나오지 않음 (두 칸 타일 포함, 바퀴 이음새까지) — 2026-12-02 사용자 '같은 라인에 두 번 바로 나와'
test('🔔 라 캄파넬라 타일: 같은 줄 연속 없음', () => {
  const lap = tileLap(24);
  const slots = new Map();
  for (const p of lap.pattern) {
    if (!slots.has(p.at)) slots.set(p.at, []);
    slots.get(p.at).push(p.lane);
  }
  const s = [...slots.values()];
  for (let i = 0; i < s.length; i++) {
    const prev = s[(i - 1 + s.length) % s.length];
    assert.deepEqual(s[i].filter((x) => prev.includes(x)), [], `${i}번째 자리`);
  }
  assert.equal(lap.pattern.length, 172);
});
