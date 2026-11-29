// 🥁 쿵짝 패드 미리보기: 주사위 만들기 · 눈 수만큼 눌러야 다음 주사위 (박자 판정 없음)
import test from 'node:test';
import assert from 'node:assert/strict';
import { padChart, padStars, padBetter, PAD_SONGS, PAD_DIFFS, PADS, PadGame } from '../public/js/padgame.js';
import { getLevel } from '../public/js/charts.js';

test('주사위: 눈 수 = 누를 횟수 = 가져간 멜로디 음 수, 대부분 같은 주사위, 어려울수록 더 바뀜', () => {
  for (const id of PAD_SONGS) {
    const lv = getLevel(id);
    let prev = -1;
    for (const d of PAD_DIFFS) {
      const { cells, taps } = padChart(lv, d.id);
      assert.ok(cells.length >= 15, `${lv.name} ${d.id} ${cells.length}개`);
      let sum = 0;
      for (const c of cells) {
        assert.ok(c.pad >= 0 && c.pad <= 2);
        assert.equal(c.need, PADS[c.pad].shape);
        assert.equal(c.notes.length, c.need);
        sum += c.need;
      }
      assert.equal(sum, taps);
      const odd = cells.filter((c) => c.odd).length / cells.length;
      assert.ok(odd < 0.5, `${lv.name} ${d.id} 바뀜 ${odd}`);
      assert.ok(odd >= prev - 0.02, `${lv.name} ${d.id} 어려울수록 더 바뀜`);
      prev = odd;
      for (let i = 1; i < cells.length; i++) assert.ok(!(cells[i].odd && cells[i - 1].odd), '다른 주사위가 연달아 안 나옴');
    }
  }
});

function fakeGame(id = 1, diff = 'normal') {
  const g = new PadGame({ audio: { playLane() {} }, canvas: { getContext: () => ({}) }, level: getLevel(id), diff, onEnd: (r) => (g.res = r) });
  return g;
}

test('맞는 패드 한 번 = 눈 하나, 눈을 다 채워야 다음 주사위 · 틀리면 실수(채운 눈 그대로)', () => {
  const g = fakeGame();
  const c = g.cells[0];
  const wrong = (c.pad + 1) % 3;
  let t = 1000;
  for (let k = 1; k < c.need; k++) {
    assert.equal(g.tap(c.pad, (t += 100)), 'pip');
    assert.equal(g.idx, 0);
    assert.equal(c.got, k);
  }
  assert.equal(g.tap(wrong, (t += 100)), 'miss');
  assert.equal(c.got, c.need - 1);
  assert.equal(g.combo, 0);
  assert.equal(g.tap(c.pad, (t += 100)), 'ok');
  assert.equal(g.idx, 1);
  assert.equal(g.miss, 1);
  assert.equal(g.elapsed(1100 + 2000), 2); // 시계는 첫 터치(1100)부터
});

test('다 채우면 끝 · 실수 없으면 별 3개', () => {
  const g = fakeGame(12, 'hard');
  let t = 0;
  for (const c of g.cells) for (let k = 0; k < c.need; k++) g.tap(c.pad, (t += 150));
  assert.ok(g.res);
  assert.equal(g.res.stars, 3);
  assert.equal(g.res.miss, 0);
  assert.equal(g.res.taps, g.totalTaps);
  assert.equal(g.tap(0, t + 100), null);
});

test('별·기록 비교', () => {
  assert.equal(padStars(0), 3);
  assert.equal(padStars(3), 2);
  assert.equal(padStars(10), 1);
  assert.equal(padStars(11), 0);
  assert.ok(padBetter({ stars: 3, time: 30 }, { stars: 2, time: 10 }));
  assert.ok(padBetter({ stars: 2, time: 10 }, { stars: 2, time: 12 }));
  assert.ok(!padBetter({ stars: 2, time: 13 }, { stars: 2, time: 12 }));
  assert.ok(padBetter({ stars: 0, time: 99 }, { score: 5000, stars: 3 }));
});
