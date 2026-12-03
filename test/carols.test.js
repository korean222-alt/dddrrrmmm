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
