// 🥁 쿵짝 패드 미리보기: 주사위 만들기 · 눈 수만큼 눌러야 다음 주사위 (박자 판정 없음)
import test from 'node:test';
import assert from 'node:assert/strict';
import { padChart, padStageChart, melodyGaps, padStars, padBetter, PAD_SONGS, PAD_DIFFS, PAD_STAGES, PADS, PadGame } from '../public/js/padgame.js';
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
  // 기록 = 시간 + 헛침 × 2초 (11-29 랭킹 규칙): 짧은 쪽이 좋음
  assert.ok(padBetter({ time: 10, miss: 0 }, { time: 12, miss: 0 }));
  assert.ok(!padBetter({ time: 13, miss: 0 }, { time: 12, miss: 0 }));
  assert.ok(!padBetter({ time: 10, miss: 2 }, { time: 13, miss: 0 }), '헛침 2번 = +4초');
  assert.ok(padBetter({ time: 10, miss: 1 }, { time: 13, miss: 0 }));
  assert.ok(padBetter({ time: 99, miss: 9 }, { score: 5000, stars: 3 }), '예전 기록(time 없음)이면 새 것');
});

test('🎯 딱! 스테이지: 같은 주사위가 쭉 → 묶음마다 하나만 딱, 연달아 안 나옴 · 눈 수 = 멜로디 음 수', () => {
  assert.equal(PAD_STAGES.length, 12);
  PAD_STAGES.forEach((sg, n) => {
    const lv = getLevel(sg.song);
    const { cells, taps } = padStageChart(lv, n);
    assert.equal(cells.length, sg.cells, `${n + 1}단계 주사위 수`);
    assert.equal(taps, cells.reduce((a, c) => a + c.need, 0));
    for (const c of cells) {
      assert.equal(c.need, PADS[c.pad].shape);
      assert.equal(c.notes.length, c.need);
      assert.ok(c.notes.every((x) => Number.isFinite(x.midi)));
    }
    // 묶음(every 개)마다 딱은 하나 (멈춤에 맞춘 주사위가 그 묶음의 딱이 됨), 첫 묶음 첫 칸은 빼고
    for (let g = 0; g * sg.every < cells.length; g++) {
      const grp = cells.slice(g * sg.every, (g + 1) * sg.every);
      if (grp.length < sg.every) break;
      assert.ok(grp.filter((c) => c.odd).length <= 2, `${n + 1}단계 ${g + 1}묶음`);
    }
    const odds = cells.filter((c) => c.odd).length;
    assert.ok(odds >= Math.floor(cells.length / sg.every) * 0.5 && odds <= cells.length * 0.5, `${n + 1}단계 딱 ${odds}개`);
    for (let i = 1; i < cells.length; i++) assert.ok(!(cells[i].odd && cells[i - 1].odd), '딱이 연달아 안 나옴');
    const oddPads = cells.filter((c) => c.odd);
    assert.ok(oddPads.every((c) => cells.some((d) => !d.odd && d.pad !== c.pad)));
    // 음은 곡 순서대로 (되풀이하면 마디 번호가 이어짐)
    const ns = cells.flatMap((c) => c.notes);
    for (let i = 1; i < ns.length; i++) assert.ok(ns[i].bar * 16 + ns[i].step > ns[i - 1].bar * 16 + ns[i - 1].step);
  });
});

test('🎬 자동 연주: 멜로디 박자대로 맞는 패드만 · 실수 0 · 시간 다 되면 끝(완주 아님)', () => {
  const lv = getLevel(PAD_STAGES[1].song);
  const chart = padStageChart(lv, 1);
  const g = new PadGame({ audio: {}, canvas: { getContext: () => ({}) }, level: lv, chart, auto: true, mute: true, maxSec: 5, onEnd: (r) => (g.res = r) });
  g.state = 'playing';
  g.autoAt = 0;
  for (let t = 0; t < 60000 && !g.res; t += 33) g._autoStep(t);
  assert.ok(g.res);
  assert.equal(g.res.miss, 0);
  assert.equal(g.res.complete, false);
  assert.ok(g.res.done > 0 && g.res.done < chart.cells.length);
  assert.ok(g.res.time <= 6, `${g.res.time}초`);
});

test('🎵 주사위가 멜로디 멈춤(긴 음·쉼)을 걸치지 않음 — 멈춤 앞에서 1·2 주사위로 딱 끝남', () => {
  const pos = (x) => x.bar * 16 + x.step;
  const check = (cells, name) => {
    const ns = cells.flatMap((c) => c.notes);
    const gaps = melodyGaps(ns);
    let at = 0;
    for (const c of cells) {
      for (let k = 0; k < c.notes.length - 1; k++) assert.ok(!gaps[at + k], `${name}: ${c.i}번째 주사위가 멈춤을 걸침`);
      at += c.notes.length;
    }
    for (let i = 1; i < ns.length; i++) assert.ok(pos(ns[i]) > pos(ns[i - 1]));
  };
  PAD_STAGES.forEach((sg, n) => check(padStageChart(getLevel(sg.song), n).cells, `스테이지 ${n + 1}`));
  for (const id of PAD_SONGS) for (const d of PAD_DIFFS) check(padChart(getLevel(id), d.id).cells, `${id} ${d.id}`);
});

test('🥁 일정한 박자 자동 연주: 3·2·1 뒤 첫 탭, 그 뒤 탭 간격이 늘 한 박 (멜로디 리듬과 상관없이)', () => {
  const lv = getLevel(PAD_STAGES[0].song);
  const chart = padStageChart(lv, 0);
  const beat = 60 / 150;
  const g = new PadGame({ audio: {}, canvas: { getContext: () => ({}) }, level: lv, chart, auto: true, mute: true, beat, countIn: 3, maxSec: 10, onEnd: (r) => (g.res = r) });
  const times = [];
  const tap = g.tap.bind(g);
  g.tap = (pad, at) => (times.push(at), tap(pad, at));
  g.state = 'playing';
  g.autoAt = 0;
  for (let t = 0; t < 30000 && !g.res; t += 16) g._autoStep(t);
  assert.ok(g.res);
  assert.equal(g.res.miss, 0);
  assert.ok(Math.abs(times[0] - 3 * beat * 1000) < 1e-6, `첫 탭 ${times[0]}`);
  for (let i = 1; i < times.length; i++) assert.ok(Math.abs(times[i] - times[i - 1] - beat * 1000) < 1e-6, `${i}번째 간격`);
  assert.ok(times.length >= 24 && times.length <= 27, `10초 · 150 BPM = 25번쯤 (${times.length})`);
});
