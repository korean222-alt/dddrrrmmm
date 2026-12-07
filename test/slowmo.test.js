// 🐢 광고 이어하기 뒤 느리게 (2026-12-07): 2초 0.6배 → 3초 동안 점점 → 원래 빠르기, 끊김 없이 이어짐
import test from 'node:test';
import assert from 'node:assert/strict';
import { REVIVE_SLOW, makeWarp, warpW, warpInv, warpRate, warpSong, warpReal, warpLeft } from '../public/js/slowmo.js';

test('🐢 이어하기 느리게: 2초 느리게 → 점점 → 원래 빠르기', () => {
  assert.equal(REVIVE_SLOW.hold, 2);
  const w = makeWarp(10);
  assert.equal(warpRate(w, 0), REVIVE_SLOW.rate);
  assert.equal(warpRate(w, 1.99), REVIVE_SLOW.rate);
  assert.ok(warpRate(w, 3) > REVIVE_SLOW.rate && warpRate(w, 3) < 1);
  assert.equal(warpRate(w, w.end + 0.01), 1);
  // 빠르기는 줄지 않고 올라가기만
  let prev = 0;
  for (let r = 0; r <= w.end + 1; r += 0.05) {
    const k = warpRate(w, r);
    assert.ok(k >= prev - 1e-9);
    prev = k;
  }
});

test('🐢 곡 시각 ↔ 진짜 시각 되돌리기 · 구간 끝에서 안 튐', () => {
  for (const r0 of [0, 0.7, 2.4, 4.6]) {
    const w = makeWarp(30, r0);
    w.left = warpLeft(w);
    assert.ok(w.left.real >= w.left.song);
    let last = null;
    for (let e = 0; e <= w.left.real; e += 0.01) {
      const s = warpSong(w, e);
      assert.ok(Math.abs(warpReal(w, s) - e) < 1e-6);
      if (last != null) assert.ok(s - last > 0 && s - last <= 0.0101);
      last = s;
    }
    // 끝 = 곡이 left.song 만큼 흐름 → 그 뒤는 곧은 시계 (game·tilegame 이 startTime/perf0 를 real-song 만큼 미룸)
    assert.ok(Math.abs(warpSong(w, w.left.real) - (30 + w.left.song)) < 1e-9);
  }
  const w = makeWarp(0);
  assert.ok(Math.abs(warpInv(w, warpW(w, 3.3)) - 3.3) < 1e-9);
});
