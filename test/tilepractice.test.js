// 🐢 타일 느리게 연습 (2026-12-01): 같은 타일을 느리게, 한 바퀴만, 원래 곡 판은 그대로
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TILE_SONGS, tileLap, tileCourse, buildCourse, practiceLap, TILE_PRACTICE_RATES } from '../public/js/tiles.js';

test('🐢 연습 판: 모든 곡·빠르기에서 타일·줄 그대로, 시각만 1/빠르기 배', () => {
  for (const s of TILE_SONGS) {
    const lap = tileLap(s.id);
    assert.ok(lap, `곡 ${s.id}`);
    const before = JSON.stringify({ bpm: lap.bpm, speeds: lap.speeds, n: lap.tiles.length, pts: lap.points });
    const full = buildCourse({ ...lap, speeds: [1] }, { laps: 1, party: true, coins: false });
    for (const r of TILE_PRACTICE_RATES) {
      const p = practiceLap(s.id, r);
      assert.ok(p, `곡 ${s.id} ${r}`);
      assert.equal(p.practice, r);
      assert.deepEqual(p.speeds, [1]);
      assert.ok(Math.abs(p.bpm - lap.bpm * r) < 1e-9);
      assert.equal(p.tiles, undefined);
      assert.equal(p.points, undefined);
      // TileGame 이 쓰는 코스 그대로 (maxLaps 1 → 코인 파티 없음)
      const c = buildCourse(p, { laps: 1, party: true, coins: false });
      assert.equal(c.P, 0, '코인 파티 없음');
      assert.equal(c.segs.length, 1);
      assert.ok(c.tiles.every((t) => !t.coin && t.k === 0));
      assert.equal(c.tiles.length, lap.pattern.length);
      assert.equal(c.lapEnd[0], lap.pattern.length);
      c.tiles.forEach((t, i) => {
        assert.equal(t.lane, full.tiles[i].lane);
        assert.equal(t.rows, full.tiles[i].rows);
        assert.ok(Math.abs(t.t - full.tiles[i].t / r) < 1e-6);
      });
      // 느려질수록 이웃 타일 간격도 넓어짐 (0.2초 규칙은 원래 판보다 더 잘 지킴)
      for (let i = 1; i < c.tiles.length; i++) if (c.tiles[i].abs !== c.tiles[i - 1].abs) assert.ok(c.tiles[i].t - c.tiles[i - 1].t >= (full.tiles[i].t - full.tiles[i - 1].t) - 1e-9);
      // solo·low·pplus 같은 곡 정보는 그대로
      assert.equal(p.solo, lap.solo);
      assert.equal(p.pplus, lap.pplus);
      assert.equal(p.songId, s.id);
    }
    // 곡 판(기억해 둔 것)·서버 검사 코스는 그대로
    assert.equal(JSON.stringify({ bpm: lap.bpm, speeds: lap.speeds, n: lap.tiles.length, pts: lap.points }), before);
    assert.equal(tileLap(s.id), lap);
    assert.ok(tileCourse(s.id).P > 0, '곡 판엔 코인 파티 그대로');
  }
});

test('🐢 연습 판: 이상한 빠르기·없는 곡은 null (랭킹 판으로 안 바뀜)', () => {
  const id = TILE_SONGS[0].id;
  for (const r of [0, -1, 0.6, 2, NaN, '0.7x', null]) assert.equal(practiceLap(id, r), null, String(r));
  assert.ok(practiceLap(id, '0.7'), '숫자 글자는 됨');
  assert.equal(practiceLap(99999, 0.7), null);
});
