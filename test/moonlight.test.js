import test from 'node:test';
import assert from 'node:assert/strict';
import { tileLap, tileLevel, TILE_SONGS, practiceLap } from '../public/js/tiles.js';
import { getLevel, isSideLevel, buildNotes, isQuickAlt } from '../public/js/charts.js';

// 🌙 월광 3악장 (2026-12-07): 드럼(LEVELS 26, extra) + 타일(TILE_SONGS 26, TILE_MEL[26] 피아노 독주)
test('🌙 월광 3악장 타일: 원곡 빠르기·독주·가운데 줄·같은 줄 연속 없음', () => {
  const s = TILE_SONGS.find((x) => x.id === 26);
  assert.ok(s && s.pplus && s.diff === 5 && s.heavy);
  assert.equal(tileLevel(26).name, '월광 3악장');
  const lap = tileLap(26);
  assert.equal(Math.round(lap.bpm), 165);
  assert.equal(lap.bars, 26);
  assert.ok(lap.solo);
  assert.ok(lap.low.length > 150);
  assert.ok(lap.inner.length > 150, '화음 가운데 음');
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
  assert.equal(lap.pattern.length, 209);
  assert.equal(v.filter((x) => x.length === 2).length, 7);
  // 제일 빠른 바퀴(×1.3)에서도 이웃 타일 0.13초 이상
  const at = [...slots.keys()];
  const gap = Math.min(...at.slice(1).map((a, i) => a - at[i]), lap.steps - at[at.length - 1] + at[0]);
  assert.ok((gap * 15) / (lap.bpm * 1.3) >= 0.13 - 1e-9);
  // 느리게 연습도 가운데 줄 그대로
  assert.equal(practiceLap(26, 0.7).inner.length, lap.inner.length);
});

test('🌙 월광 3악장 드럼: 본편 밖 신곡 · 15단계보다 안 빠름 · 쌍은 정박만', () => {
  const lv = getLevel(26);
  assert.ok(lv.extra && isSideLevel(lv));
  assert.ok(lv.bpm <= getLevel(15).bpm);
  assert.equal(lv.song.melody.length, lv.bars.length);
  assert.equal(lv.song.low.length, lv.bars.length);
  for (const v of lv.song.inner) assert.equal(v.length, lv.bars.length);
  const ns = buildNotes(lv, 0, lv.bars.length, 0).sort((a, b) => a.time - b.time);
  const beat = 60 / lv.bpm;
  for (const n of ns) if (n.pair >= 0) assert.ok(Math.abs(n.time / beat - Math.round(n.time / beat)) < 1e-6, `쌍 ${n.time}`);
  let alt = 0;
  for (let i = 0; i < ns.length; i++) if (isQuickAlt(ns, i)) alt++;
  assert.ok(alt <= 40, `번갈아 ${alt}`);
});
