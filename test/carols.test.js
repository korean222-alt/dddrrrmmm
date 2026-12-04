import test from 'node:test';
import assert from 'node:assert/strict';
import { tileLap, tileCourse } from '../public/js/tiles.js';
import { encodeTileChallenge, decodeTileChallenge } from '../public/js/versus.js';

// 🎄 위 위시 유(103) = 3/4 를 이어 붙인 곡 → 왈츠 반주 (2026-12-03 사용자 '반주만 있어서 심심해, 웅장하게')
test('🎄 위 위시 유: 왈츠 반주 — 3/4 마디 40개 코드, 베이스 줄', () => {
  const lap = tileLap(103);
  assert.ok(lap.waltz, 'waltz');
  assert.ok(!lap.solo, '피아노 독주 아님');
  assert.equal(lap.waltz.pick, 4);
  assert.equal(lap.waltz.chords.length, 40);
  // 노래 길이(16칸 마디 30개 = 480칸) = 못갖춘마디 4칸 + 3/4 마디(12칸) 40개 − 마지막 음 뒤 남는 칸
  assert.ok(4 + 12 * 39 < 30 * 16 && 30 * 16 <= 4 + 12 * 40);
  assert.ok(lap.low.length > 30, '베이스');
  assert.ok(!tileLap(102).waltz, '데크 더 홀즈는 4/4 그대로');
});

// ⚔️ 타일 도전장 링크 (2026-12-03 사용자 '도전장 만들자')
test('⚔️ 타일 도전장: 코드 → 그대로 돌아옴, 이상한 값은 버림', () => {
  const ch = { name: '쿵짝왕', song: 102, score: 12345, laps: 2, stars: 3, gems: 1 };
  assert.deepEqual(decodeTileChallenge(encodeTileChallenge(ch)), ch);
  const max = tileCourse(102).points;
  assert.equal(decodeTileChallenge(encodeTileChallenge({ ...ch, score: max + 1 })), null, '만점 넘음');
  assert.equal(decodeTileChallenge(encodeTileChallenge({ ...ch, song: 999 })), null, '없는 곡');
  assert.equal(decodeTileChallenge(encodeTileChallenge({ ...ch, score: 0 })), null, '0점');
  assert.equal(decodeTileChallenge('망가진코드'), null);
});

// 🔔 캐롤 오브 더 벨즈 (2026-12-04 사용자 '응 싹다 만들어' = 드럼·타일 둘 다)
test('🔔 캐롤 오브 더 벨즈: 드럼 신곡(25) · 타일 · 왈츠 반주', async () => {
  const { getLevel, isSideLevel, buildNotes, parseMelody, STEPS_PER_BAR } = await import('../public/js/charts.js');
  const { waltzStep, waltzChord } = await import('../public/js/orchestra.js');
  const lv = getLevel(25);
  assert.ok(lv && lv.extra && isSideLevel(lv), '본편 밖 신곡');
  assert.equal(lv.bars.length, lv.song.melody.length);
  // 3/4 마디 40개 = 16칸 마디 30개, 코드도 40개
  assert.equal(lv.song.melody.length * STEPS_PER_BAR, 40 * 12);
  assert.equal(lv.song.waltz.chords.length, 40);
  // 채보: 콩은 8분 칸에만 (144 BPM = 0.21초, 아이폰 터치 빠짐 규칙)
  for (const row of lv.bars) for (let e = 1; e < 16; e += 2) assert.equal(row[e], '.', row);
  assert.ok(buildNotes(lv).length > 120);
  // 멜로디 음은 3/4 마디를 넘지 않음 (박이 어긋나지 않게)
  for (const n of parseMelody(lv.song.melody)) {
    const at = n.bar * 16 + n.step;
    assert.ok(Math.floor(at / 12) === Math.floor((at + n.len - 1) / 12), `마디 넘음 ${n.bar}:${n.step}`);
  }
  // 슬래시 코드 = 베이스 음 (Gm/F → F), bassLo 로 내려가는 베이스가 이어짐
  const w = lv.song.waltz;
  assert.equal(waltzChord(w, 5, 0).bass % 12, 5);
  assert.ok(waltzChord(w, 4, 0).bass > waltzChord(w, 5, 0).bass && waltzChord(w, 5, 0).bass > waltzChord(w, 6, 0).bass);
  assert.equal(waltzChord(w, 0, 0), null, "'_' = 화음 없음");
  // 절 첫 마디(sections)에만 심벌, 끝 페이드엔 없음
  const crashAt = (wb) => waltzStep(w, wb * 12, 4, 1).some((o) => o.crash);
  assert.ok(crashAt(12) && crashAt(28));
  assert.ok(!crashAt(36));
  // 타일: 같은 곡 · 왈츠 반주 · 같은 줄 연속 없음
  const lap = tileLap(25);
  assert.ok(lap.waltz && lap.low.length > 30);
  for (let i = 1; i < lap.pattern.length; i++) assert.notEqual(lap.pattern[i].lane, lap.pattern[i - 1].lane, `타일 ${i}`);
  assert.ok(tileCourse(25).points > 0);
});
