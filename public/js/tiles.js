// 🎹 시즌 2 피아노 타일 — 브라우저와 서버가 같이 씀
//   2026-11-26 밤 다시 만듦 (사용자 '디테일은 전부 피아노 타일을 따라 해'):
//   · 줄(row) 단위: 화면 높이의 1/4 = 한 줄. **보통 타일 크기는 모든 곡·유저 맵에서 똑같고 바뀌지 않음** (TILE_ROWS)
//     곡마다 '한 줄 = 몇 16분 칸'(u)을 정하고(가장 흔한 음 간격), 빠르기는 '초당 줄 수'로 정함 → 곡이 달라도 타일 크기·느낌이 같음
//   · 한 바퀴 = 곡 하나 처음부터 끝까지. 조각만 있던 곡은 TILE_MEL 에 곡 전체(절·후렴 등)를 따로 적음
//   · 첫 바퀴: 별 3개가 1/3·2/3·끝에 차오름 → 🪙 코인 파티 → 둘째 바퀴(빨라짐): 빈 다이아 3개 → 그 뒤로도 바퀴마다 빨라짐
//   🎵 2026-11-26 밤 사용자 '노래를 그냥 틀고 타일 눌러도 노래 안 나오고 박자만 맞춰 타일이 나오게':
//     노래(멜로디 + 왼손 반주)는 판 내내 흐르고, 타일은 그 박자에 맞춰 내려옴. 누르면 소리 없음(코인 타일만 '띵')
//   📱 아이폰: 다른 손가락 터치가 0.2초 안에 붙으면 뒤 터치가 통째로 빠짐(tasks/채보-만들때-주의.md) →
//     이웃 타일은 늘 MIN_TAP_SEC(0.2초) 이상 떨어지게 노래 음에서 고름 (바퀴마다 빨라지면 더 듬성듬성), 동시 타일 없음,
//     긴 타일은 끝난 뒤 다음 타일까지 0.2초 이상 비움 (손 떼는 순간과 다른 손 누르는 순간이 안 겹치게)
//   · 점수 = 친 타일 + 긴 타일 덤. 코인 = 친 타일 하나에 1개 + 코인 파티 타일. 랭킹 = 곡마다(scores 칸 3000+곡 번호) + 시즌 총합(명예의 전당 'tiles')
//   ⚠ 서버는 tileTimes 로 '그 시간 안에 칠 수 있는 점수'를 넘는 기록을 막음

import { parseMelody, parseChord, noteToMidi, STEPS_PER_BAR, getLevel, TempoMap, pointsFor, comboMultiplier } from './charts.js';

/** 화면에 보이는 줄 수 (보통 타일 높이 = 화면 높이 / TILE_ROWS). 바꾸지 말 것 (11-26 사용자) */
// 2026-11-27 사용자 '타일 세로 크기 조금만 더' → 4 → 3.5 (그래도 모든 곡·유저 맵이 같은 크기)
export const TILE_ROWS = 3.5;
/** 난이도별 첫 바퀴 빠르기 (초당 줄 수) */
//   2026-11-27: 마지막 바퀴(×1.3)에서도 한 줄 = 0.2초 이상이 되게 첫 바퀴를 3.8 까지로 (그래야 바퀴마다 똑같은 타일)
//   2026-11-27 저녁 사용자 '전체적으로 너무 느려 — 지옥+ = 지금 다이아 2번째 속도, 지옥 = 지옥+ 다이아 1, 어려움 = 지옥 기본':
//     지옥+ 4.55×1.06 = 4.82 · 지옥 4.55×1.03 = 4.69 · 어려움 4.15 · 보통 3.8(예전 어려움) · 쉬움 3.0
//   2026-11-27 밤 사용자 '타일 쉬움 속도 3 → 2.6'
export const TILE_RPS = [0, 2.6, 3.8, 4.15, 4.69, 4.82];
/** 🎹 2026-11-27 사용자 '빠르기 고정, 곡 끝날 때마다 다이아 하나, 더 빠르게 → 다이아 3개' : 바퀴마다 빠르기 (바퀴 안에선 고정) */
export const LAP_SPEEDS = [1, 1.1, 1.2, 1.3];
/**
 * 🏎 난이도별 바퀴 빠르기 (2026-11-27 사용자 '난이도가 쉬워, 지옥+ 인데 느려 · 쉬움 빼고 전체적으로 더 빠르게'):
 *   이웃 타일 0.2초 규칙은 '제일 빠른 바퀴' 기준이라, 첫 바퀴를 빠르게 하려면 바퀴마다 빨라지는 폭을 줄여야 함
 *   (첫 바퀴 초당 줄 × 마지막 배수 ≤ 5). 쉬움은 예전 그대로.
 */
//   2026-11-27 저녁: 첫 바퀴가 빨라진 만큼 바퀴 배수를 줄임 (마지막 바퀴 초당 줄 ≤ 5 = 이웃 타일 0.2초 규칙)
export const DIFF_SPEEDS = [null, LAP_SPEEDS, [1, 1.06, 1.12, 1.18], [1, 1.05, 1.1, 1.15], [1, 1.022, 1.044, 1.066], [1, 1.012, 1.024, 1.036]];
/** 긴 타일 덤 (줄 하나 더 누를 때마다) */
export const HOLD_PTS = 500;

/** 곡 목록 (쉬운 것부터) */
export const TILE_SONGS = [
  { id: 1, diff: 1 },
  { id: 2, diff: 1 },
  { id: 3, diff: 1 },
  { id: 4, diff: 1 },
  { id: 5, diff: 2 },
  { id: 6, diff: 2 },
  { id: 11, diff: 2 },
  { id: 12, diff: 2 },
  { id: 7, diff: 3 },
  { id: 17, diff: 3 },
  { id: 9, diff: 3 },
  { id: 8, diff: 3 },
  { id: 16, diff: 4 },
  { id: 10, diff: 4 },
  { id: 13, diff: 4 },
  { id: 18, diff: 4 },
  { id: 14, diff: 5 },
  { id: 15, diff: 5 },
  // 🌸 2026-11-28 새 곡 (사용자 '만점 받은 사람이 많아 → 새 곡엔 PERFECT+'): 타일 전용 곡 (드럼 단계엔 없음, TILE_LEVELS)
  { id: 101, diff: 3, pplus: true, newUntil: '2026-12-12' },
  // 🔔 2026-12-01 신곡 라 캄파넬라 (드럼 24번과 같은 곡 — charts.js LEVELS 의 extra 곡) (사용자 '피아노랑 드럼 둘 다')
  //   2026-12-01 같은 날 사용자 '피아노가 내가 알던 노래가 아니야 · 터치 안 되는 건 감안하고 더 빠르게 · 1·3 / 2·4 같이 나오게 · 낮은 폰은 경고':
  //   타일 판은 TILE_MEL[24] 따로(원곡 오른손 16분 그대로 + 왼손, 피아노 독주) · rps 5.5 · 이웃 줄 0.15초(minTap, 0.2초 규칙 예외) · heavy = 낮은 폰 경고
  //   같은 날 사용자 '한도 더 늘려, 마지막 단계인데도 느려' → rps 6.5(195 BPM) · 이웃 줄 0.11초 · 바퀴마다 1→1.1→1.2→1.3 (마지막 바퀴 초당 8.5줄)
  { id: 24, diff: 5, pplus: true, newUntil: '2026-12-15', tag: '🔔', rps: 6, minTap: 0.11, speeds: [1, 1.1, 1.2, 1.3], heavy: true },
  // 🎄 2026-12-03 크리스마스 신곡 (사용자 '신곡 만들자'): 드럼 크리스마스 곡(19·21)은 녹음 파일이라 멜로디가 없어서 타일 전용 곡으로 새로 적음
  { id: 102, diff: 1, pplus: true, newUntil: '2026-12-26', tag: '🎄' },
  { id: 103, diff: 2, pplus: true, newUntil: '2026-12-26', tag: '🎄' },
  // 🔔 2026-12-04 신곡 캐롤 오브 더 벨즈 (드럼 25번과 같은 곡 — charts.js LEVELS 의 extra 곡, 3/4 = 왈츠 반주 song.waltz)
  { id: 25, diff: 3, pplus: true, newUntil: '2026-12-28', tag: '🔔' },
  // 🎹 2026-12-06 신곡 즉흥환상곡 (건의 '피아노 빠른 곡 많이' → 사용자 '빠른 신곡 · 즉흥환상곡'): 타일 전용, 라 캄파넬라처럼 원곡 오른손 16분 피아노 독주
  //   원곡 빠르기 그대로 168 BPM(rps 5.6, 8분 = 한 줄) · 바퀴마다 1→1.3 · 이웃 줄 0.13초(minTap) · 두 칸 7번 · heavy = 낮은 폰 경고
  { id: 104, diff: 5, pplus: true, newUntil: '2026-12-31', tag: '🎹', rps: 5.6, minTap: 0.13, speeds: [1, 1.1, 1.2, 1.3], heavy: true },
  // 🌙 2026-12-07 신곡 월광 3악장 (드럼 26번과 같은 곡 — charts.js LEVELS 의 extra 곡, 타일 판은 TILE_MEL[26] 피아노 독주)
  //   원곡 빠르기 165 BPM(rps 5.5, 8분 = 한 줄) · 바퀴마다 1→1.3 · 이웃 줄 0.13초(minTap) · 두 칸 7번 · heavy = 낮은 폰 경고
  { id: 26, diff: 5, pplus: true, newUntil: '2027-01-07', tag: '🌙', rps: 5.5, minTap: 0.13, speeds: [1, 1.1, 1.2, 1.3], heavy: true },
];

/**
 * ✨ PERFECT+ (2026-11-28 사용자 '새 곡에는 퍼펙트+'): pplus 곡만. PERFECT 중에서도 한가운데 PPLUS_SEC 안이면 PERFECT+
 *   점수 PPLUS_POINTS × 콤보 배수 (PERFECT 1000), 콤보는 PERFECT 와 똑같이 쌓임. 만점 = 전부 PERFECT+ → 실력 차가 남
 */
export const PPLUS_SEC = 0.035;
export const PPLUS_POINTS = 1200;

/**
 * 🎹 타일 전용 곡 (드럼 LEVELS 에 없는 곡, 퍼블릭 도메인만). 모양은 드럼 단계와 같음 (name·composer·song.melody·song.prog·song.hat)
 *   id 는 100 넘게 (드럼 단계 번호와 안 겹치게), scores 칸 = 3000 + id
 */
export const TILE_LEVELS = {
  // 비발디 「사계」 중 봄 1악장 (1725년, 퍼블릭 도메인): 리토르넬로(솔#솔#솔# 파#미 시—) → 새소리 → 리토르넬로
  101: {
    id: 101,
    name: '사계 「봄」',
    composer: '비발디',
    difficulty: 3,
    bpm: 120,
    song: {
      hat: 'x.x.x.x.x.x.x.x.',
      prog: ['E', 'E', 'E', 'E B', 'E', 'E', 'E B', 'E', 'E', 'E', 'B E', 'E', 'E', 'E B', 'E B', 'E'],
      melody: [
        'B4:4 E5:4 G#5:4 _:2 E5:2',
        'G#5:2 G#5:2 G#5:2 F#5:1 E5:1 B5:6 B5:1 A5:1',
        'G#5:2 G#5:2 G#5:2 F#5:1 E5:1 B5:6 B5:1 A5:1',
        'G#5:2 A5:2 B5:2 A5:2 G#5:4 F#5:2 E5:2',
        'G#5:2 G#5:2 G#5:2 F#5:1 E5:1 B5:6 B5:1 A5:1',
        'G#5:2 G#5:2 G#5:2 F#5:1 E5:1 B5:6 B5:1 A5:1',
        'G#5:2 A5:2 B5:2 A5:2 G#5:4 F#5:4',
        'E5:8 B4:4 E5:4',
        // 🐦 새소리 (바이올린 지저귐)
        'B5:2 E6:2 B5:2 E6:2 G#5:2 E6:2 G#5:2 E6:2',
        'E6:1 D#6:1 E6:2 B5:2 E6:2 E6:1 D#6:1 E6:2 B5:2 E6:2',
        'F#6:2 E6:2 D#6:2 E6:2 B5:6 E5:2',
        'G#5:2 G#5:2 G#5:2 F#5:1 E5:1 B5:6 B5:1 A5:1',
        'G#5:2 G#5:2 G#5:2 F#5:1 E5:1 B5:6 B5:1 A5:1',
        'G#5:2 A5:2 B5:2 A5:2 G#5:4 F#5:2 E5:2',
        'G#5:2 A5:2 B5:2 A5:2 G#5:2 F#5:2 B4:2 D#5:2',
        'E5:12 _:4',
      ],
    },
  },
  // 🎄 데크 더 홀즈 (웨일스 민요, 퍼블릭 도메인) — 4/4, 다장조. 같은 줄 두 번 → Don we now … → 다시
  102: {
    id: 102,
    name: '데크 더 홀즈',
    composer: '웨일스 민요',
    difficulty: 1,
    bpm: 120,
    song: {
      tbells: true, // 🔔 타일 반주에 썰매 방울 · 글로켄슈필 (2026-12-03 사용자 '반주만 있어서 심심해, 웅장하게')
      tglock: true,
      hat: 'x.x.x.x.x.x.x.x.',
      prog: ['C', 'F C', 'G C', 'G C', 'C', 'F C', 'G C', 'G C', 'G', 'C G', 'D G', 'D G', 'C', 'F C', 'G C', 'G C'],
      melody: [
        'G5:6 F5:2 E5:4 D5:4',
        'C5:4 D5:4 E5:4 C5:4',
        'D5:2 E5:2 F5:2 D5:2 E5:6 D5:2',
        'C5:4 B4:4 C5:8',
        'G5:6 F5:2 E5:4 D5:4',
        'C5:4 D5:4 E5:4 C5:4',
        'D5:2 E5:2 F5:2 D5:2 E5:6 D5:2',
        'C5:4 B4:4 C5:8',
        'D5:6 E5:2 F5:4 D5:4',
        'E5:6 F5:2 G5:4 D5:4',
        'E5:2 F#5:2 G5:4 A5:2 B5:2 C6:4',
        'B5:4 A5:4 G5:8',
        'G5:6 F5:2 E5:4 D5:4',
        'C5:4 D5:4 E5:4 C5:4',
        'D5:2 E5:2 F5:2 D5:2 E5:6 D5:2',
        'C5:4 B4:4 C5:8',
      ],
    },
  },
  // 🎄 위 위시 유 어 메리 크리스마스 (영국 민요, 퍼블릭 도메인) — 원곡 3/4 를 라 캄파넬라처럼 16칸 마디에 이어 붙임
  //   (마디를 넘는 긴 음은 마디 끝에서 끊음) · 4/4 드럼을 얹으면 박이 어긋나서 왈츠 반주(TILE_MEL waltz, 왼손 low)
  //   절 → Good tidings → 절 → Good tidings → 절
  103: {
    id: 103,
    name: '위 위시 유 어 메리 크리스마스',
    composer: '영국 민요',
    difficulty: 2,
    bpm: 120,
    song: {
      tbells: true,
      tglock: true,
      hat: 'x.x.x.x.x.x.x.x.',
      prog: ['G'],
      melody: [
        'D5:4 G5:4 G5:2 A5:2 G5:2 F#5:2',
        'E5:4 E5:4 E5:4 A5:4',
        'A5:2 B5:2 A5:2 G5:2 F#5:4 D5:4',
        'D5:4 B5:4 B5:2 C6:2 B5:2 A5:2',
        'G5:4 E5:4 D5:2 D5:2 E5:4',
        'A5:4 F#5:4 G5:8',
        'D5:4 G5:4 G5:4 G5:4',
        'F#5:8 F#5:4 G5:4',
        'F#5:4 E5:4 D5:8',
        'A5:4 B5:4 A5:4 G5:4',
        'D6:4 D5:4 D5:2 D5:2 E5:4',
        'A5:4 F#5:4 G5:8',
        'D5:4 G5:4 G5:2 A5:2 G5:2 F#5:2',
        'E5:4 E5:4 E5:4 A5:4',
        'A5:2 B5:2 A5:2 G5:2 F#5:4 D5:4',
        'D5:4 B5:4 B5:2 C6:2 B5:2 A5:2',
        'G5:4 E5:4 D5:2 D5:2 E5:4',
        'A5:4 F#5:4 G5:8',
        'D5:4 G5:4 G5:4 G5:4',
        'F#5:8 F#5:4 G5:4',
        'F#5:4 E5:4 D5:8',
        'A5:4 B5:4 A5:4 G5:4',
        'D6:4 D5:4 D5:2 D5:2 E5:4',
        'A5:4 F#5:4 G5:8',
        'D5:4 G5:4 G5:2 A5:2 G5:2 F#5:2',
        'E5:4 E5:4 E5:4 A5:4',
        'A5:2 B5:2 A5:2 G5:2 F#5:4 D5:4',
        'D5:4 B5:4 B5:2 C6:2 B5:2 A5:2',
        'G5:4 E5:4 D5:2 D5:2 E5:4',
        'A5:4 F#5:4 G5:8',
      ],
    },
  },
  // 🎹 쇼팽 「즉흥환상곡」 (1834년, 퍼블릭 도메인) — 타일 판은 TILE_MEL[104] (원곡 오른손·왼손 그대로), 여긴 곡 정보만
  104: {
    id: 104,
    name: '즉흥환상곡',
    composer: '쇼팽',
    difficulty: 5,
    bpm: 168,
    song: {
      hat: 'x.x.x.x.x.x.x.x.',
      prog: ['C#m'],
      melody: ['_:1 G#4:1 A4:1 G#4:1 G4:1 G#4:1 C#5:1 E5:1 D#5:1 C#5:1 D#5:1 C#5:1 C5:1 C#5:1 E5:1 G#5:1', '_:1 G#4:1 A4:1 G#4:1 G4:1 G#4:1 C#5:1 E5:1 D#5:1 C#5:1 D#5:1 C#5:1 C5:1 C#5:1 E5:1 G#5:1', '_:1 A4:1 C#5:1 D#5:1 F#5:1 A5:1 C#6:1 D#6:1 B6:1 A6:1 G#6:1 F#6:1 E6:1 D#6:1 F#6:1 C#6:1', 'C6:1 D#6:1 A5:1 G#5:1 F#5:1 A5:1 E5:1 D#5:1 F#5:1 C#5:1 C5:1 D#5:1 A4:1 G#4:1 B4:1 A4:1'],
    },
  },
};
/** 곡 번호 → 곡 정보 (타일 전용 곡 먼저, 없으면 드럼 단계) */
export const tileLevel = (id) => TILE_LEVELS[Number(id)] || getLevel(id);
/** 이 곡에 ✨ PERFECT+ 가 있나 */
export const hasPplus = (id) => !!(TILE_SONGS.find((s) => s.id === Number(id)) || {}).pplus;
export const TILE_DIFF = ['', '쉬움', '보통', '어려움', '지옥', '지옥+'];
/** 처음 몇 곡은 누구나 (나머지는 드럼 4단계부터처럼 팔로워 인증) */
export const TILE_FREE = 3;
/** 랭킹 저장 칸: scores.level = 3000 + 곡 번호 */
export const TILE_SLOT0 = 3000;
export const TILE_SLOT_MAX = 3999;
/** 이 바퀴까지 돌면 끝 (그 전에 사람은 못 버팀) */
/** 첫 바퀴(별 3개) + 다이아 3바퀴 = 4바퀴에서 끝 (2026-11-27) */
export const MAX_LAPS = 4;
/** 2026-11-27 사용자: 한 번 틀리면 끝 (광고 보고 한 번 이어하기만) */
export const TILE_HEARTS = 1;
/** 이만큼(줄) 화면 아래로 지나가면 놓침 */
export const GONE_ROWS = 0.35;
/** 📱 이웃한 두 타일 사이는 늘(빨라져도) 적어도 이만큼(초) — 아이폰 터치 빠짐 (tasks/채보-만들때-주의.md) */
export const MIN_TAP_SEC = 0.2;
/** 예전 이름 (첫 바퀴 간격) */
export const MIN_GAP = MIN_TAP_SEC;
/** 🪙 코인 파티: 첫 바퀴(별 3개)를 끝내고 빨라지기 전에 한 번 (마디 수, 사용자 11-26)
 *   앞뒤로 PARTY_GAP 마디씩 비워 둠 (2026-11-27 사용자 '보너스 코인 시작할 때 처음이랑 끝 텀 좀 둬줘') → 코인은 가운데 4마디 */
export const PARTY_BARS = 6;
export const PARTY_GAP = 1;
/** 🎹 유저 맵 타일은 코인 파티 없이 이만큼(마디)만 쉬고 다이아 바퀴 (2026-11-27 사용자 '보너스 코인 타임 없애고 몇 초 뒤 다이아'
 *   — 2026-11-28 사용자 '그건 유저 맵에서만 그렇게 하라 했지' → 곡 판은 코인 파티 그대로) */
export const REST_BARS = 2;

// ---------------------------------------------------------------
// 곡 전체 (드럼 단계 멜로디가 조각뿐인 곡). 퍼블릭 도메인 곡만. bars = 드럼 단계 마디 번호 또는 새 마디 문자열
// ---------------------------------------------------------------
const JINGLE_VERSE = [
  'G4 E5 D5 C5',
  'G4:12 G4:2 G4:2',
  'G4 E5 D5 C5',
  'A4:16',
  'A4 F5 E5 D5',
  'B4:16',
  'G5 G5 F5 D5',
  'E5:16',
  'G4 E5 D5 C5',
  'G4:16',
  'G4 E5 D5 C5',
  'A4:12 A4:4',
  'A4 F5 E5 D5',
  'G5 G5 G5 G5',
  'A5 G5 F5 D5',
  'C5:8 G5:8',
];
const JINGLE_VERSE_PROG = ['C', 'C', 'C', 'F', 'F', 'G', 'G7', 'C', 'C', 'C', 'C', 'F', 'F', 'G', 'G7', 'C G7'];
const r = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
export const TILE_MEL = {
  // 🔔 캐롤 오브 더 벨즈 (드럼 25번): 왈츠 반주·왼손은 드럼 단계 것 그대로 · tl = 타일 줄 자리 (4음 종소리가 1·2번 줄만 오가지 않게 직접 놓음)
  25: {
    bars: r(0, 29),
    waltz: getLevel(25).song.waltz,
    low: getLevel(25).song.low,
    tl: [
      '2...1.2.0...3...',
      '2.3.1...0...1.0.',
      '2...1...2.1.3...',
      '2...1.2.0...3...',
      '2.3.1...0...1.0.',
      '2...1...2.1.3...',
      '2...1.2.0...3...',
      '2.3.1...0...1.0.',
      '2...1...2.1.3...',
      '2...1.2.0...3...',
      '2.3.1...0...2.0.',
      '3...2...1.2.0...',
      '3...1.3.0...1...',
      '2.1.3...2...1.2.',
      '0...3...........',
      '0...1.0.2...1...',
      '2.1.3...2...1.2.',
      '0...3...2.3.1...',
      '0...2.0.3...2...',
      '1.2.0...3...1.3.',
      '0...3.2.1.0.1.2.',
      '3...2.3.1...2...',
      '1.2.0...3...1.3.',
      '0...1...2.1.3...',
      '2.1.0.1.2.3.0...',
      '1.2.3...2...1.2.',
      '0...3...2.3.1...',
      '0...1.0.2...1...',
      '2.1.3...2...1.2.',
      '0...1...........',
    ]
[ 31, 46, 48, 33 ],
  },
  // 🎄 위 위시 유 (TILE_LEVELS 103): 왈츠 반주 + 왼손(베이스)
  //   2026-12-03 사용자 '반주만 있어서 심심해, 웅장하게' → 피아노 독주 대신 🎻 왈츠 반주(TileGame _musicEvents waltz):
  //   3/4 마디(12칸, 못갖춘마디 4칸 뒤부터)마다 쿵-짝-짝 · 현악·호른·팀파니·썰매 방울, 절마다 커짐. low = 베이스
  103: {
    waltz: {
      pick: 4,
      // 3/4 마디마다 코드 (두 개면 앞 둘째 박까지 · 셋째 박) — 절 / Good tidings 번갈아 40마디
      chords: (() => {
        const V = ['G', 'C', 'A7', 'D', 'B7', 'C', 'C D', 'G'];
        const C = ['G', 'D', 'C', 'D', 'G', 'G', 'C D', 'G'];
        return [...V, ...C, ...V, ...C, ...V];
      })(),
    },
    bars: Array.from({ length: 30 }, (_, i) => i),
    low: [
      '_:4 G2:12',
      'C3:12 A2:4',
      '_:8 D3:8',
      '_:4 B2:12',
      'C3:12 C3:4',
      '_:4 D3:4 G2:8',
      '_:4 G2:12',
      'D3:12 C3:4',
      '_:8 D3:8',
      '_:4 G2:12',
      'B2:12 C3:4',
      '_:4 D3:4 G2:8',
      '_:4 G2:12',
      'C3:12 A2:4',
      '_:8 D3:8',
      '_:4 B2:12',
      'C3:12 C3:4',
      '_:4 D3:4 G2:8',
      '_:4 G2:12',
      'D3:12 C3:4',
      '_:8 D3:8',
      '_:4 G2:12',
      'B2:12 C3:4',
      '_:4 D3:4 G2:8',
      '_:4 G2:12',
      'C3:12 A2:4',
      '_:8 D3:8',
      '_:4 B2:12',
      'C3:12 C3:4',
      '_:4 D3:4 G2:8',
    ],
  },
  // 🔔 라 캄파넬라 타일 판 (2026-12-01): piano-midi.de liz_et3.mid 의 오른손 맨 위 음을 16분 그대로(원곡 6/8 마디는 무시하고 이어 붙임) —
  //   원곡 3~19마디(주제 두 번) + 28~39마디(높은 노래·낮은 G# 종 변주 → 반음 오르막) · low = 왼손 맨 아래 음 · solo = 반주 없이 피아노 독주
  //   tl = 타일 자리 (8분 칸, '0'~'3' 한 칸 · 'a' = 1·3번 줄 같이 · 'b' = 2·4번 줄 같이)
  24: {
    solo: true,
    u: 2,
    bars: [
      'D#5:1 D#6:1 D#6:1 D#7:1 D#6:1 D#7:1 C#6:1 D#7:1 B5:1 D#7:1 B5:1 D#7:1 A#5:1 D#7:1 G#5:1 D#7:1',
      'G5:1 D#7:1 G#5:1 D#7:1 A#5:1 D#7:1 D#5:1 D#7:1 D#5:1 D#6:1 E5:1 D#6:1 D#5:1 D#6:1 C#5:1 D#6:1',
      'B4:1 D#6:1 B4:1 D#6:1 A#4:1 D#6:1 G#4:1 D#6:1 G4:1 D#6:1 G#4:1 D#6:1 A#4:1 D#6:1 D#4:1 D#5:1',
      'D#5:1 D#6:1 D#6:1 D#7:1 D#6:1 D#7:1 C#6:1 D#7:1 B5:1 D#7:1 B5:1 D#7:1 A#5:1 D#7:1 G#5:1 D#7:1',
      'G5:1 D#7:1 G#5:1 D#7:1 A#5:1 D#7:1 D#5:1 D#7:1 D#5:1 D#6:1 E5:1 D#6:1 D#5:1 D#6:1 D#5:1 D#6:1',
      'D#5:1 D#6:1 G#5:1 B5:1 D#6:1 D#7:1 D#5:1 D#6:1 G5:1 A#5:1 D#6:1 D#7:5',
      'D#5:1 D#6:1 D#7:1 D#6:1 D#7:1 D#6:1 D#7:1 C#6:1 B5:1 D#7:1 B5:1 D#7:1 A#5:1 D#7:1 G#5:1 D#7:1',
      'G5:1 D#7:1 G#5:1 D#7:1 A#5:1 D#7:1 D#5:1 D#7:1 D#5:1 D#6:1 E5:1 D#6:1 D#5:1 D#6:1 C#5:1 D#6:1',
      'B4:1 D#6:1 B4:1 D#6:1 A#4:1 D#6:1 G#4:1 D#6:1 G4:1 D#6:1 G#4:1 D#6:1 A#4:1 D#6:1 D#4:1 D#5:1',
      'D#5:1 D#6:1 D#6:1 D#7:1 D#6:1 D#7:1 C#6:1 D#7:1 B5:1 D#7:1 B5:1 D#7:1 A#5:1 D#7:1 G#5:1 D#7:1',
      'G5:1 D#7:1 G#5:1 D#7:1 A#5:1 D#7:1 D#5:1 D#7:1 D#5:1 D#6:1 E5:1 G#6:1 D#5:1 G#6:1 C#5:1 G#6:1',
      'D#5:1 D#6:1 G#5:1 B5:1 D#6:1 D#7:1 D#5:1 D#6:1 G5:1 A#5:1 D#6:1 D#7:3 D#4:1 G#4:1',
      'D#5:1 G#5:1 G#4:1 G#5:1 G#6:1 G#5:1 G#6:1 F#5:1 G#6:1 E5:1 F#7:1 G#5:1 E7:1 G#5:1 D#7:1 G#5:1',
      'C#7:1 G#5:1 D#7:1 G#5:1 E7:1 G#5:1 C#7:1 G#5:3 F#4:1 F#5:1 F#6:1 F#5:1 F#6:1 E5:1',
      'F#6:1 D#5:1 E7:1 F#5:1 D#7:1 F#5:1 C#7:1 F#5:1 B6:1 F#5:1 C#7:1 F#5:1 D#7:1 F#5:1 B6:1 F#5:1',
      '_:2 D#4:1 D#5:1 D#6:1 D#5:1 D#6:1 D5:1 D#6:1 C#5:1 D#6:1 C#5:1 D#6:1 B4:1 E6:1 D#6:1',
      'C#6:1 B5:1 A#5:1 G#5:1 G5:1 A#5:1 B5:1 A#5:3 D#5:1 D#6:1 D#7:1 D#6:1 D#7:1 D6:1',
      'D#7:1 C#6:1 D#7:1 C#6:1 D#7:1 B5:1 E7:1 D#7:1 C#7:1 B6:1 A6:1 G#6:1 G6:1 A#6:3',
      '_:2 D#7:1 D#6:5 D#7:1 D#6:5 D#7:1 D#6:1',
      '_:2 D#7:1 D#6:3 D#7:1 D#6:3 D#7:1 A5:1 D#7:1 A#5:1 D#7:1 B5:1',
      'D#7:1 C6:1 D#7:1 C#6:1 D#7:1 D6:1 D#7:1 D#6:1 D#7:1 D#6:1 D#7:1 D#6:1 G#5:4',
    ],
    low: [
      '_:7 G#3:1 B4:5 B3:1 D#5:2',
      '_:3 D#4:1 G5:5 G4:1 A#4:6',
      'G#4:5 B3:1 F4:5 D#4:1 G4:4',
      '_:7 G#3:1 B4:5 B3:1 D#5:2',
      '_:3 D#4:1 G5:5 G4:1 A#4:6',
      'G#4:6 D#4:6 G#3:1 D#4:1 B4:1 G#5:1',
      '_:8 G#2:2 D#3:4 B2:2',
      'G#3:4 D#3:2 A#3:4 G4:2 G4:4',
      'G#4:2 G#4:4 B3:2 B3:4 D#3:4',
      '_:8 G#2:2 D#3:4 B2:2',
      'G#3:4 D#3:2 A#3:4 C#4:2 D#4:2 E4:2',
      'D#4:6 D#3:6 G#2:1 B3:3',
      '_:4 E4:2 D#4:2 C#4:2 D#5:2 C#5:2 G#3:2',
      'A#4:2 C5:2 C#4:2 E5:2 G4:1 G5:3 D#4:2 C#4:2',
      'B3:2 C#5:2 B4:2 F#3:2 G#4:2 A#4:2 B3:2 D#5:2',
      'D4:1 D5:3 G3:2 G#3:2 A#3:2 A#3:2 B3:2 C#4:2',
      '_:2 D4:2 D#4:4 D5:1 D6:3 G4:2 G#4:2',
      'A#4:2 A#4:2 B4:2 C#5:4 D5:2 D#5:2 D5:1 D6:1',
      'D#5:1 D#6:3 D#5:1 D#6:1 E5:1 E6:3 E5:1 E6:1 F5:1 F6:3',
      'F#5:1 F#6:3 G5:1 G6:3 G#5:1 G#6:7',
      '_:12 G#2:4',
    ],
    prog: ['G#m', 'G#m D#', 'G#m D#', 'G#m', 'G#m D#', 'G#m D#', 'G#m', 'G#m D#', 'G#m D#', 'G#m', 'G#m D#', 'G#m D#', 'E', 'F#', 'B', 'D#', 'G#m D#', 'D#', 'D#', 'D#', 'G#m'],
    // 2026-12-02 사용자 '1·3 2·4 너무 어려워 → 두 칸은 그대로, 덜 자주': 두 칸 마디 앞쪽(3·7·10·14)은 한 칸 지그재그,
    //   나머지는 박마다 두 칸 하나 + 사이 한 칸 (예전: 8분마다 두 칸 번갈아, 한 바퀴 222개 중 두 칸 76쌍)
    tl: [
      '1.3.2.1.0.1.0.1.',
      '0.1.2.0.1.2.1.0.',
      '3.2.1.2.3.2.1.0.',
      'b.2.b.0.b.2.b.0.',
      '1.2.3.1.2.3.2.3.',
      '0.1.2.3.0.2.....',
      '0.1.2.3.2.1.0.1.',
      'a.1.a.3.a.1.a.3.',
      '1.2.1.0.1.2.3.1.',
      '2.3.2.1.0.1.2.3.',
      'a.1.a.3.a.1.a.3.',
      '0.1.2.3.0.2...0.',
      '2.0.2.3.2.1.0.1.',
      '0.1.2.3...2.1.0.',
      'b.2.b.0.b.2.b.0.',
      '..1.3.2.3.2.3.2.',
      '1.0.1.2...0.2.0.', // 끝 = 0 (다음 마디 첫 두 칸 2·4번 줄과 안 겹치게, 2026-12-02)
      'b.2.b.0.b.2.b...',
      '..2.....3.....2.',
      '..1...3...1.2.3.',
      '2.3.2.3.2.3.0...',
    ],
  },
  // 🎹 즉흥환상곡 타일 판 (2026-12-06): piano-midi.de chpn_op66.mid (GitHub cheriell/ClassicalPianoMIDI-dataset) 오른손 맨 위 음을 16분 그대로 —
  //   원곡 5~24마디(주제 두 번 → 옥타브 뛰는 가락 → D# 위 오르내림) + 33~36마디(반음 내려오는 달리기) + 끝 G#
  //   low = 왼손 맨 아래 음 (원곡 셋잇단 6개를 16분 칸에 맞춤) · solo = 피아노 독주
  //   tl = 타일 자리 (8분 칸, 'a' = 1·3번 줄 · 'b' = 2·4번 줄 같이 — 옥타브 뛰는 마디 첫 박만 7번), 같은 줄 연속 없음
  104: {
    solo: true,
    u: 2,
    bars: [
      '_:1 G#4:1 A4:1 G#4:1 G4:1 G#4:1 C#5:1 E5:1 D#5:1 C#5:1 D#5:1 C#5:1 C5:1 C#5:1 E5:1 G#5:1',
      '_:1 G#4:1 A4:1 G#4:1 G4:1 G#4:1 C#5:1 E5:1 D#5:1 C#5:1 D#5:1 C#5:1 C5:1 C#5:1 E5:1 G#5:1',
      '_:1 A4:1 C#5:1 D#5:1 F#5:1 A5:1 C#6:1 D#6:1 B6:1 A6:1 G#6:1 F#6:1 E6:1 D#6:1 F#6:1 C#6:1',
      'C6:1 D#6:1 A5:1 G#5:1 F#5:1 A5:1 E5:1 D#5:1 F#5:1 C#5:1 C5:1 D#5:1 A4:1 G#4:1 B4:1 A4:1',
      '_:1 G#4:1 A4:1 G#4:1 G4:1 G#4:1 C#5:1 E5:1 D#5:1 C#5:1 D#5:1 C#5:1 C5:1 C#5:1 E5:1 G#5:1',
      '_:1 G#4:1 A#4:1 G#4:1 G4:1 G#4:1 C#5:1 E5:1 D#5:1 C#5:1 D#5:1 C#5:1 C5:1 C#5:1 E5:1 G#5:1',
      'D#5:1 E5:1 D#5:1 D5:1 D#5:1 B5:1 A#5:1 G#5:1 G5:1 E6:1 D#6:1 C#6:1 B5:1 A#5:1 G#5:1 G5:1',
      'A#5:1 G#5:1 B5:1 D5:1 E5:1 D#5:1 G#5:1 A#4:1 C#5:1 B4:1 D#5:1 G4:1 A#4:1 G#4:1 G4:1 G#4:1',
      'G#4:1 G#5:1 C5:1 C#5:1 F#4:1 F#5:1 C5:1 C#5:1 F4:1 F5:1 C5:1 C#5:1 F#4:1 F#5:1 C5:1 C#5:1',
      'C#4:1 C#5:1 F#4:1 A4:1 D#4:1 D#5:1 F#4:1 A4:1 E4:1 E5:1 G#4:1 B4:1 G#4:1 G#5:1 B4:1 E5:1',
      'G#4:1 G#5:1 C5:1 C#5:1 F#4:1 F#5:1 C5:1 C#5:1 F4:1 F5:1 C5:1 C#5:1 F#4:1 F#5:1 C5:1 C#5:1',
      'F4:1 F5:1 B4:1 D#5:1 F#4:1 F#5:1 B4:1 D#5:1 A4:1 A5:1 B4:1 E5:1 G#4:1 G#5:1 B4:1 E5:1',
      'G#4:1 G#5:1 C5:1 C#5:1 F#4:1 F#5:1 C5:1 C#5:1 F4:1 F5:1 C5:1 C#5:1 F#4:1 F#5:1 C5:1 C#5:1',
      'C#4:1 C#5:1 F#4:1 A4:1 D#4:1 D#5:1 F#4:1 A4:1 E4:1 E5:1 G#4:1 B4:1 G#4:1 G#5:1 B4:1 E5:1',
      'G#4:1 G#5:1 C5:1 C#5:1 F#4:1 F#5:1 C5:1 C#5:1 D#5:1 D#6:1 F#5:1 A5:1 C#5:1 C#6:1 F#5:1 A5:1',
      'C#5:1 C#6:1 D#5:1 F#5:1 C5:1 C6:1 D#5:1 F#5:1 C5:1 C6:1 D#5:1 F#5:1 C5:1 C6:1 D#5:1 F#5:1',
      'C5:1 C6:1 D#5:1 F#5:1 B4:1 B5:1 D#5:1 F#5:1 B4:1 B5:1 D#5:1 F#5:1 A#4:1 A#5:1 D#5:1 F#5:1',
      'A#4:1 A#5:1 D#5:1 F#5:1 A4:1 A5:1 D#5:1 F#5:1 A4:1 A5:1 D#5:1 F#5:1 A4:1 A5:1 D#5:1 F#5:1',
      'C5:1 C6:1 D#5:1 F#5:1 B4:1 B5:1 D#5:1 F#5:1 B4:1 B5:1 D#5:1 F#5:1 A#4:1 A#5:1 D#5:1 F#5:1',
      'A#4:1 A#5:1 D#5:1 F#5:1 A4:1 A5:1 D#5:1 F#5:1 A4:1 A5:1 D#5:1 F#5:1 G#4:1 G#5:1 D#5:1 F#5:1',
      'G#5:1 A5:1 G#5:1 G5:1 G#5:1 E6:1 D#6:1 D6:1 C#6:1 C6:1 B5:1 A#5:1 A5:1 G#5:1 G5:1 F#5:1',
      'E5:1 F#5:1 E5:1 D#5:1 E5:1 E6:1 D#6:1 D6:1 C#6:1 C6:1 B5:1 A#5:1 A5:1 G#5:1 G5:1 F#5:1',
      'G#5:2 G#6:1 G6:1 F#6:1 F6:1 E6:1 D#6:1 D6:1 C#6:1 C6:1 B5:1 A#5:1 A5:1 G#5:1 G5:1',
      'F#5:1 F5:1 E5:1 D#5:1 D5:1 C#5:1 C5:1 B4:1 A#4:1 A4:1 G#4:1 G4:1 F#4:1 E4:1 D#4:1 C#4:1',
      'G#3:4 _:12',
    ],
    low: [
      'C#3:1 G#3:2 C#4:1 E4:1 C#4:2 G#3:1 E3:1 G#3:2 C#4:1 E4:1 C#4:2 G#3:1',
      'C#3:1 G#3:2 C#4:1 E4:1 C#4:2 G#3:1 E3:1 G#3:2 C#4:1 E4:1 C#4:2 G#3:1',
      'D#3:1 A3:2 C#4:1 F#4:1 C#4:2 A3:1 F#3:1 C#4:2 D#4:1 A4:1 D#4:2 C#4:1',
      'G#2:1 D#3:2 F#3:1 C4:1 F#3:2 D#3:1 G#2:1 D#3:2 F#3:1 C4:1 F#3:2 D#3:1',
      'C#3:1 G#3:2 C#4:1 E4:1 C#4:2 G#3:1 E3:1 G#3:2 C#4:1 E4:1 C#4:2 G#3:1',
      'C#3:1 G#3:2 A#3:1 E4:1 A#3:2 G#3:1 E3:1 G#3:2 A#3:1 C#4:1 A#3:2 G#3:1',
      'D#3:1 G#3:2 B3:1 D#4:1 B3:2 G#3:1 D#3:1 A#3:2 C#4:1 G4:1 C#4:2 A#3:1',
      'G#2:1 D#3:2 G#3:1 B3:1 G#3:2 D#3:1 G#2:1 D#3:2 G#3:1 B3:1 G#3:2 D#3:1',
      'A2:1 C#3:2 F#3:1 A3:1 F#3:2 C#3:1 A2:1 C#3:2 F#3:1 A3:1 F#3:2 C#3:1',
      'B2:1 F#3:2 A3:1 B3:1 A3:2 F#3:1 E2:1 B2:2 E3:1 G#3:1 E3:2 B2:1',
      'A2:1 C#3:2 F#3:1 A3:1 F#3:2 C#3:1 A2:1 C#3:2 F#3:1 A3:1 F#3:2 C#3:1',
      'B2:1 D#3:2 A3:1 B3:1 A3:2 D#3:1 E2:1 B2:2 E3:1 G#3:1 E3:2 B2:1',
      'A2:1 C#3:2 F#3:1 A3:1 F#3:2 C#3:1 A2:1 C#3:2 F#3:1 A3:1 F#3:2 C#3:1',
      'B2:1 F#3:2 A3:1 B3:1 A3:2 F#3:1 E2:1 B2:2 E3:1 G#3:1 E3:2 B2:1',
      'A2:1 C#3:2 F#3:1 A3:1 F#3:2 C#3:1 A2:1 D#3:2 F#3:1 A3:1 F#3:2 D#3:1',
      'G#2:1 D#3:2 F#3:1 C4:1 F#3:2 D#3:1 G#2:1 D#3:2 F#3:1 C4:1 F#3:2 D#3:1',
      'A2:1 D#3:2 F#3:1 B3:1 F#3:2 D#3:1 A#2:1 D#3:2 F#3:1 A#3:1 F#3:2 D#3:1',
      'C3:1 D#3:2 F#3:1 A3:1 F#3:2 D#3:1 C3:1 D#3:2 F#3:1 A3:1 F#3:2 D#3:1',
      'A2:1 D#3:2 F#3:1 B3:1 F#3:2 D#3:1 A#2:1 D#3:2 F#3:1 A#3:1 F#3:2 D#3:1',
      'B2:1 D#3:2 F#3:1 A3:1 F#3:2 D#3:1 C3:1 D#3:2 F#3:1 G#3:1 F#3:2 D#3:1',
      'C#3:1 G#3:2 C#4:1 E4:1 C#4:2 G#3:1 D#3:1 G#3:2 C4:1 F#4:1 C4:2 G#3:1',
      'E3:1 G#3:2 C#4:1 E4:1 C#4:2 G#3:1 F#3:1 C#4:2 D#4:1 A4:1 D#4:2 C#4:1',
      'G#3:8 G3:8',
      '_:16',
      'G#1:4 _:12',
    ],
    tl: [
      '..1.0.1.2.0.2.3.',
      '..2.1.2.3.1.0.1.',
      '..0.1.2.3.2.1.2.',
      '1.0.2.1.2.1.0.1.',
      '..0.2.3.1.3.2.3.',
      '..2.1.2.3.1.0.1.',
      '0.2.0.1.0.1.0.2.',
      '3.1.0.1.0.1.0.2.',
      'b.0.2.3.2.1.0.3.',
      'a.1.3.2.1.0.1.3.',
      'a.3.1.2.0.1.2.1.',
      'a.1.2.3.1.2.0.1.',
      'a.3.2.1.2.3.1.3.',
      'a.1.0.2.1.3.2.0.',
      'b.2.0.1.3.2.3.2.',
      '1.0.1.2.3.2.1.0.',
      '1.2.3.2.1.0.1.2.',
      '3.2.1.0.1.2.3.1.',
      '0.1.2.3.2.1.2.3.',
      '2.1.0.1.2.3.2.1.',
      '3.1.3.1.0.2.1.0.',
      '2.0.2.3.2.1.0.2.',
      '3.1.0.2.1.0.2.1.',
      '0.2.1.0.2.1.0.2.',
      '3...............',
    ],
    prog: ['C#m',  'C#m',  'F#m',  'G#',  'C#m',  'C#m',  'G# D#',  'G#',  'F#m',  'B E',  'F#m',  'B E',  'F#m',  'B E',  'F#m',  'G#',  'D#',  'D#',  'D#',  'B G#',  'C#m G#',  'E F#m',  'C#m',  'C#m',  'G#'],
  },
  // 🌙 월광 3악장 타일 판 (2026-12-07): piano-midi.de mond_3.mid 오른손 맨 위 음을 16분 그대로 (드럼 단계 26 의 멜로디는 게임 음역 55 밑을 잘라서 따로)
  //   원곡 1~14마디(펼침화음 → 알베르티 → 떨림) + 43~52마디(맺음 주제) + 63~64마디(처음으로 돌아가는 길) = 26마디, 끝이 처음과 이어짐
  //   low = 왼손 맨 아래 · inner = 오른손 둘째·셋째 음·왼손 위 음 (드럼 단계 것 그대로, 피아노로 작게) · solo = 피아노 독주
  //   tl = 타일 자리 (8분 칸, 'a' = 1·3번 줄 · 'b' = 2·4번 줄 같이 — 꼭대기 화음·쾅 7번), 같은 줄 연속 없음 (바퀴 이음새까지)
  26: {
    solo: true,
    u: 2,
    bars: [
      '_:1 G#2:1 C#3:1 E3:1 G#3:1 C#3:1 E3:1 G#3:1 C#4:1 E3:1 G#3:1 C#4:1 E4:1 G#3:1 C#4:1 E4:1',
      'G#4:1 C#4:1 E4:1 G#4:1 C#5:1 E4:1 G#4:1 C#5:1 E5:1 G#4:1 C#5:1 E5:1 G#5:1 _:1 G#5:1 _:1',
      '_:1 G#2:1 C3:1 D#3:1 G#3:1 C3:1 D#3:1 G#3:1 C4:1 D#3:1 G#3:1 C4:1 D#4:1 G#3:1 C4:1 D#4:1',
      'G#4:1 C4:1 D#4:1 G#4:1 C5:1 D#4:1 G#4:1 C5:1 D#5:1 G#4:1 C5:1 D#5:1 G#5:1 _:1 G#5:1 _:1',
      '_:1 C#3:1 F3:1 G#3:1 C#4:1 F3:1 G#3:1 C#4:1 F4:1 G#3:1 C#4:1 F4:1 G#4:1 C#4:1 F4:1 G#4:1',
      'C#5:1 F4:1 G#4:1 C#5:1 F5:1 G#4:1 C#5:1 F5:1 G#5:1 C#5:1 F5:1 G#5:1 C#6:1 _:1 C#6:1 _:1',
      '_:1 C#3:1 F#3:1 A3:1 C#4:1 C#4:1 F#4:1 A4:1 C#5:1 C#5:1 F#5:1 A5:1 C#6:1 _:1 C#6:1 _:1',
      '_:1 C#3:1 E3:1 G3:1 C#4:1 C#4:1 E4:1 G4:1 C#5:1 C#5:1 E5:1 G5:1 C#6:1 _:1 C#6:1 _:1',
      'C6:2 G#4:1 G#5:1 G#4:1 G#5:1 A#4:1 G#5:1 C5:1 G#5:1 C#5:1 G#5:1 D#5:1 G#5:1 C5:1 G#5:1',
      'D#5:1 G#5:1 C#5:1 G#5:1 F#5:1 G#5:1 E5:1 G#5:1 D#5:1 G#5:1 C#5:1 G#5:1 C5:1 G#5:1 A4:1 G5:1',
      'G#4:1 G#5:1 G#4:1 G#5:1 G#4:1 G#5:1 A#4:1 G#5:1 C5:1 G#5:1 C#5:1 G#5:1 D#5:1 G#5:1 C5:1 G#5:1',
      'D#5:1 G#5:1 C#5:1 G#5:1 F#5:1 G#5:1 E5:1 G#5:1 D#5:1 G#5:1 C#5:1 G#5:1 C5:1 G#5:1 A4:1 G5:1',
      'G#4:1 G#5:1 A4:1 G5:1 G#4:1 G#5:1 A4:1 G5:1 G#4:1 G#5:1 A4:1 G5:1 G#4:1 G#5:1 A4:1 G5:1',
      'G#5:2 _:2 G#3:12',
      'G#4:2 B4:1 _:1 B4:1 _:1 B4:1 _:1 B4:1 _:1 B4:1 _:1 A#4:1 _:1 G#4:1 _:1',
      'G4:2 D#5:1 _:1 D#5:1 _:1 D#5:1 _:1 D#5:1 _:1 D#5:1 _:1 D#5:1 _:1 D#5:1 _:1',
      'D#5:2 B4:1 _:1 B4:1 _:1 B4:1 _:1 B4:1 _:1 B4:1 _:1 A#4:1 _:1 G#4:1 _:1',
      'G4:2 D#5:1 _:1 D#5:1 _:1 D#5:1 _:1 D#5:1 _:1 D#5:1 _:1 D#5:1 _:1 D#5:1 _:1',
      'D#5:1 _:1 D#5:1 _:1 D#5:2 B4:2 _:2 E5:1 _:1 E5:2 C#5:2',
      '_:2 D#5:1 _:1 D#5:2 B4:2 _:2 D#5:1 _:1 D#5:2 A#4:2',
      'B4:2 B5:1 _:1 B5:1 _:1 B5:1 _:1 B5:1 _:1 B5:1 _:1 A#5:1 _:1 G#5:1 _:1',
      'G5:2 E6:1 _:1 E6:1 _:1 E6:1 _:1 E6:1 _:1 E6:1 _:1 D#6:1 _:1 C#6:1 _:1',
      'B5:2 B5:1 _:1 B5:1 _:1 B5:1 _:1 B5:1 _:1 B5:1 _:1 A#5:1 _:1 G#5:1 _:1',
      'G5:2 E6:1 _:1 E6:1 _:1 E6:1 _:1 E6:1 _:1 E6:1 _:1 D#6:1 _:1 C#6:1 _:1',
      'B3:1 G#4:1 D#4:1 G#4:1 B3:1 G#4:1 D#4:1 G#4:1 B3:1 G#4:1 D#4:1 G#4:1 B3:1 G#4:1 D#4:1 G#4:1',
      'C4:1 F#4:1 D#4:1 F#4:1 C4:1 F#4:1 D#4:1 F#4:1 C4:1 F#4:1 D#4:1 F#4:1 C4:1 F#4:1 D#4:1 F#4:1',
    ],
    low: getLevel(26).song.low.slice(0, 26),
    inner: getLevel(26).song.inner.slice(1).map((v) => v.slice(0, 26)),
    tl: [
      '0.1.2.1.3.2.3.2.', // 1  C#m 펼침화음 (낮은 음 = 왼쪽)
      '1.0.2.1.3.2.b.2.', // 2  꼭대기 화음 두 번
      '3.2.1.2.0.1.0.1.', // 3  G# (거울)
      '2.3.1.2.0.1.a.1.',
      '0.1.2.1.3.2.3.2.', // 5  C#7/B
      '1.0.2.1.3.2.b.2.',
      '0.1.2.3.1.2.b.2.', // 7  F#m/A 곧장 위로
      '0.1.2.3.1.2.b.0.',
      'b.0.2.0.1.2.1.0.', // 9  쾅 + 알베르티
      '2.1.3.2.1.0.1.0.',
      '1.3.0.1.2.3.2.1.',
      '2.1.3.2.1.0.1.0.',
      '1.2.1.2.0.3.0.3.', // 13 G#-A 떨림 (점점 넓게)
      'a...3...........', // 14 쾅 + 낮은 G# 꾹
      '1.2.1.3.0.2.1.0.', // 43 맺음 주제 (같은 화음 되풀이 = 0→2→1→3 돌기)
      '1.3.0.2.1.3.0.2.',
      '1.0.2.1.3.0.1.0.',
      '1.3.0.2.1.3.0.2.',
      '1.3.0.1.3.2.1.0.', // 47 엇박 화음
      '2.3.0.1.3.2.1.0.',
      '1.3.0.2.1.3.2.1.', // 49 옥타브 위
      '0.3.0.2.1.3.2.1.',
      '0.2.1.3.0.2.1.0.',
      '1.3.0.2.1.3.2.1.',
      '0.2.1.3.0.2.1.3.', // 63 낮은 B·높은 D# 번갈아
      '1.3.0.2.1.3.0.2.', // 64 G#7 → 처음 C#m 으로
    ],
    prog: r(0, 25),
  },
  // 징글벨: 절(달리는 썰매) + 후렴
  3: { bars: [...JINGLE_VERSE, ...r(0, 15)], prog: [...JINGLE_VERSE_PROG, ...r(0, 15)] },
  // 오 수재너: 절 + 후렴, 두 번 (2절)
  7: { bars: [...r(0, 7), ...r(0, 7)] },
  // 코로부시카: 앞 가락 두 번 + 뒤 가락 두 번 (민요 그대로)
  12: { bars: [...r(0, 3), ...r(0, 3), ...r(4, 7), ...r(4, 7)] },
  // 엔터테이너: A 가락 (두 번째는 끝맺음)
  11: {
    bars: [0, 1, 2, 3, 0, 1, 'C5:1 D5:1 E5:1 C5:1 D5:1 E5:2 C5:1 D5:1 C5:1 E5:1 C5:1 D5:1 E5:2 C5:1', 'D5:1 C5:1 E5:1 C5:1 D5:1 E5:2 B4:1 D5:2 C5:4 _:2'],
    prog: [0, 1, 2, 3, 0, 1, 'C G7', 'G7 C'],
  },
  // 터키 행진곡: 주제 + 끝맺는 주제
  13: { bars: [0, 1, 2, 3, 0, 1, 2, 'B5:2 A5:2 G#5:2 B5:2 A5:8'], prog: [0, 1, 2, 3, 0, 1, 2, 'E Am'] },
  // 캉캉: 주제 + 끝맺는 주제
  10: { bars: [0, 1, 2, 3, 0, 1, 2, 'D5:2 D5:2 D5:1 F5:1 E5:1 D5:1 C5:2 G5:2 C6:4'], prog: [0, 1, 2, 3, 0, 1, 2, 'G7 C'] },
  // 윌리엄 텔: 달리는 가락 두 번
  15: { bars: [...r(0, 3), ...r(0, 3)] },
  // 캐논: 긴 음 → 4분음표 → 8분음표 가락 → 끝
  4: {
    bars: [
      ...r(0, 11),
      'D5:2 C#5:2 D5:2 D4:2 C#4:2 A4:2 E4:2 F#4:2',
      'D4:2 D5:2 C#5:2 B4:2 C#5:2 F#5:2 A5:2 B5:2',
      'G5:2 F#5:2 E5:2 G5:2 F#5:2 E5:2 D5:2 C#5:2',
      'B4:2 A4:2 G4:2 F#4:2 E4:2 G4:2 F#4:2 E4:2',
      'D4:16',
    ],
    prog: [...r(0, 11), 'D A', 'Bm F#m', 'G D', 'G A', 'D'],
  },
};

/** 곡의 멜로디·코드 (TILE_MEL 이 있으면 곡 전체) */
export function tileSource(songId) {
  const level = tileLevel(songId);
  if (!level || !level.song || !level.song.melody) return null;
  const base = level.song;
  const prog0 = base.prog || ['C'];
  const progAt = (i) => prog0[i % prog0.length];
  const f = TILE_MEL[songId];
  // 🎻 왈츠 반주 곡(드럼 단계에 song.waltz 가 있는 곡, 🔔 캐롤 오브 더 벨즈): 반주·왼손도 드럼 단계 것 그대로
  if (!f) return { melody: base.melody, prog: base.melody.map((_, i) => progAt(i)), ...(base.waltz ? { waltz: base.waltz, low: base.low || null } : {}) };
  const melody = f.bars.map((b) => (typeof b === 'number' ? base.melody[b] : b));
  const pl = f.prog || f.bars;
  const prog = melody.map((_, i) => {
    const p = pl[i];
    return typeof p === 'number' ? progAt(p) : typeof p === 'string' && !/[_:]/.test(p) && /^[A-G]/.test(p) ? p : progAt(i);
  });
  return { melody, prog, low: f.low || null, inner: f.inner || null, tl: f.tl || null, solo: !!f.solo, waltz: f.waltz || null, u: f.u || 0 };
}

/** 한 줄 = 몇 16분 칸: 가장 흔한 음 간격 (1~8) */
export function rowUnit(notes) {
  const cnt = new Map();
  for (let i = 0; i < notes.length; i++) {
    const g = i + 1 < notes.length ? notes[i + 1].at - notes[i].at : notes[i].len;
    if (g >= 1 && g <= 8) cnt.set(g, (cnt.get(g) || 0) + 1);
  }
  let best = 4;
  let bc = -1;
  for (const [g, c] of [...cnt.entries()].sort((a, b) => a[0] - b[0])) if (c > bc) (best = g), (bc = c);
  // 16분 한 칸을 한 줄로 하면 8분음표마다 빈 줄이 생기고 4분음표가 4줄 긴 타일이 됨 → 적어도 8분 = 한 줄
  return Math.max(2, best);
}

/**
 * 한 바퀴(곡 하나) 만들기: melody(마디 문자열) · prog(마디 코드) · rps(첫 바퀴 초당 줄)
 *   → { u, bpm, bars, steps, notes, prog, first, pattern, tiles, points }
 *   notes = 노래(반주가 치는 멜로디 전부), pattern = 한 바퀴 타일 (모든 바퀴가 똑같음 — 2026-11-27 사용자 '띄엄띄엄 이상해')
 */
export function buildLap(melody, prog, rps, speeds = LAP_SPEEDS, tl = null, opt = {}) {
  const parsed = parseMelody(melody).map((n) => ({ ...n, at: n.bar * STEPS_PER_BAR + n.step }));
  const uniq = [];
  for (const n of parsed) {
    const last = uniq[uniq.length - 1];
    if (last && last.at === n.at) {
      if (n.midi > last.midi) uniq[uniq.length - 1] = n;
    } else uniq.push(n);
  }
  // ✍ 유저가 직접 놓은 타일(tl, 마디마다 16칸 '.'/'0'~'3' = 줄) — 있으면 멜로디 대신 이 자리·줄 (2026-11-27 사용자 '타일도 자유롭게')
  const free = Array.isArray(tl) ? freeTiles(tl, uniq) : null;
  // opt.src = 타일 자리를 따로 줌 (노래 빠르기 그대로 맵의 채운 타일), opt.u = 한 줄 칸 수를 정해 줌 — 반주 멜로디(notes)는 그대로 uniq
  const src = free || opt.src || uniq;
  if (!src.length) return null;
  const u = opt.u || rowUnit(src);
  const bars = melody.length;
  const steps = bars * STEPS_PER_BAR;
  // 📱 제일 빠른 바퀴(×1.3)에서도 한 줄이 0.2초 이상이 되게 빠르기 상한
  const maxSp = speeds[speeds.length - 1];
  //   opt.minTap = 이 곡만 이웃 타일 간격을 0.2초보다 짧게 (🔔 라 캄파넬라 — 사용자 '터치 안 되는 거 감안하고 더 빠르게')
  const minTap = opt.minTap || MIN_TAP_SEC;
  rps = Math.min(rps, 1 / (minTap * maxSp) - 1e-6);
  const bpm = 15 * u * rps;
  const fastStep = 15 / (bpm * maxSp); // 제일 빠른 바퀴의 16분 한 칸(초)
  const minSteps = Math.max(u, Math.ceil(minTap / fastStep - 1e-9));
  // 타일 고르기: 한 줄 + 0.2초(제일 빠른 바퀴 기준) 이상 떨어진 음만 → 모든 바퀴에서 같은 타일
  //   직접 놓은 타일은 같은 줄(시각)에 두 칸(1·3 / 2·4) 도 됨
  const pat = [];
  for (const n of src) {
    const last = pat[pat.length - 1];
    if (last && free && n.at === last.at && n.lane !== last.lane) {
      pat.push({ at: n.at, bar: n.bar, len: n.len, midi: n.midi, fixed: n.lane });
      continue;
    }
    if (last && n.at - last.at < minSteps) continue;
    pat.push({ at: n.at, bar: n.bar, len: n.len, midi: n.midi, fixed: n.lane });
  }
  // 바퀴 이음새(마지막 타일 → 다음 바퀴 첫 타일)도 같은 간격
  while (pat.length > 2 && steps - pat[pat.length - 1].at + pat[0].at < minSteps) pat.pop();
  // 긴 타일: 쉼 없이 두 줄 이상 끄는 음, 끝난 뒤 다음 타일까지 0.2초(제일 빠른 바퀴) 이상 비움
  pat.forEach((t, i) => {
    let j = i + 1;
    while (j < pat.length && pat[j].at === t.at) j++;
    const nx = j < pat.length ? pat[j].at : steps + pat[0].at;
    const gap = nx - t.at;
    let rows = Math.floor(Math.min(t.len, gap) / u + 1e-9);
    while (rows >= 2 && gap - rows * u < minSteps) rows--;
    t.rows = Math.max(1, Math.min(rows, 6));
    t.hold = t.rows >= 2;
  });
  if (free) pat.forEach((t) => Object.assign(t, { abs: t.at, lane: t.fixed }));
  else assignLanes(pat.map((t) => Object.assign(t, { abs: t.at })), u);
  pat.forEach((t) => delete t.fixed);
  // 이음새에서 같은 줄 연속 안 되게
  if (!free && pat.length > 2 && pat[pat.length - 1].lane === pat[0].lane) {
    const last = pat[pat.length - 1];
    const prev = pat[pat.length - 2].lane;
    last.lane = [0, 1, 2, 3].find((x) => x !== prev && x !== pat[0].lane && Math.abs(x - last.lane) <= 2) ?? last.lane;
  }
  const lap = { speeds, u, bpm, bars, steps, notes: uniq.map((n) => ({ at: n.at, bar: n.bar, len: n.len, midi: n.midi })), prog: melody.map((_, i) => String(prog[i] || 'C')), first: pat[0].at, pattern: pat };
  const two = buildCourse(lap, { laps: 2, party: true });
  lap.tiles = two.tiles.filter((t) => t.k === 0);
  lap.points = two.lapPts[0];
  return lap;
}

/** 직접 놓은 타일 → [{ at, bar, len, midi, lane }] (음 높이는 그때 울리는 멜로디 음, 없으면 72) — 긴 타일 없음 */
export function freeTiles(tl, notes = []) {
  const out = [];
  tl.forEach((row, bar) => {
    for (let e = 0; e < STEPS_PER_BAR; e++) {
      const c = String(row || '')[e];
      if (c >= '0' && c <= '3') out.push({ at: bar * STEPS_PER_BAR + e, bar, lane: Number(c) });
      // 두 칸 같이: 'a' = 1·3번 줄, 'b' = 2·4번 줄 (곡 판만 — 유저 맵 cleanMap 은 '.0123' 만 받음)
      else if (c === 'a' || c === 'b') for (const L of c === 'a' ? [0, 2] : [1, 3]) out.push({ at: bar * STEPS_PER_BAR + e, bar, lane: L });
    }
  });
  out.forEach((t, i) => {
    let j = i + 1;
    while (out[j] && out[j].at === t.at) j++;
    const nx = out[j] ? out[j].at : t.at + 4;
    t.len = Math.max(1, Math.min(4, nx - t.at));
    let m = 72;
    for (const n of notes) if (n.at <= t.at) m = n.midi;
    t.midi = m;
  });
  return out;
}

/** 판정에 따른 점수 (드럼처럼: PERFECT 1000·GREAT 700·GOOD 400 × 콤보 배수, 콤보는 PERFECT 만 쌓임) · ✨ PERFECT+ 1200 */
export const tilePoints = (word, combo) => (word === 'pplus' ? Math.round(PPLUS_POINTS * comboMultiplier(combo)) : pointsFor(word, combo));

/**
 * 판 전체(코스): 바퀴 0(별 3개) → 🪙 코인 파티 → 바퀴 1·2·3(점점 빠르게, 다이아 하나씩) — 바퀴마다 같은 타일·같은 줄
 *   → { tempo, t0, B, P, laps, segs, tiles, points(만점), lapEnd, lapPts, u }
 *     tiles[i] = { abs, step, row, rows, hold, pts(만점), lane, k(바퀴, 파티는 -1), coin, t(초, 첫 타일 = 0), midi, len }
 */
export function buildCourse(lap, { laps = MAX_LAPS, party = true, coins = true } = {}) {
  const B = lap.bars;
  const u = lap.u;
  // coins = 🪙 코인 파티 (곡 판), false = 코인 없이 쉬는 마디만 (유저 맵)
  const P = party && laps >= 2 ? (coins ? PARTY_BARS : REST_BARS) : 0;
  const segs = [{ kind: 'lap', k: 0, bar0: 0, bars: B }];
  if (P) segs.push({ kind: 'party', k: -1, bar0: B, bars: P });
  for (let k = 1; k < laps; k++) segs.push({ kind: 'lap', k, bar0: B + P + (k - 1) * B, bars: B });
  const sp = lap.speeds || LAP_SPEEDS;
  const speedAt = (bar) => {
    if (bar < B) return lapSpeed(0, sp);
    if (bar < B + P) return lapSpeed(1, sp);
    return lapSpeed(1 + Math.floor((bar - B - P) / B), sp);
  };
  const tempo = new TempoMap((bar) => lap.bpm * speedAt(bar));
  const t0 = tempo.stepTime(lap.first);
  const timeOf = (abs) => tempo.stepTime(abs) - t0;
  const tiles = [];
  let seed = 7 + lap.bars * 13 + lap.notes.length;
  const rnd = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
  for (const sg of segs) {
    const a0 = sg.bar0 * STEPS_PER_BAR;
    if (sg.kind === 'party') {
      if (!coins) continue; // 유저 맵: 쉬는 마디 (코인 없음)
      // 🪙 코인 파티: 반 줄마다 코인이 마구잡이로 (한두 개씩, 같은 줄은 안 겹치게) — 벌 없음, 앞뒤 PARTY_GAP 마디는 비움
      const endAt = [-1e9, -1e9, -1e9, -1e9];
      const half = Math.max(1, u / 2);
      for (let a = a0 + PARTY_GAP * STEPS_PER_BAR; a < a0 + (P - PARTY_GAP) * STEPS_PER_BAR - 1e-9; a += half) {
        const n = rnd() < 0.35 ? 2 : 1;
        for (let j = 0; j < n; j++) {
          const free = [0, 1, 2, 3].filter((x) => endAt[x] <= a + 1e-9);
          if (!free.length) break;
          const L = free[Math.floor(rnd() * free.length)];
          endAt[L] = a + u;
          tiles.push({ abs: a, k: -1, coin: true, len: u, midi: 0, rows: 1, hold: false, lane: L });
        }
      }
      continue;
    }
    for (const p of lap.pattern) tiles.push({ abs: a0 + p.at, k: sg.k, coin: false, len: p.len, midi: p.midi, rows: p.rows, hold: p.hold, lane: p.lane });
  }
  tiles.sort((x, y) => x.abs - y.abs || x.lane - y.lane);
  // 만점: PERFECT 로 계속 쳤을 때 (콤보 배수) + 긴 타일 덤
  let combo = 0;
  let pts = 0;
  let n = 0;
  const lapEnd = [];
  const lapPts = [];
  for (const c of tiles) {
    c.t = timeOf(c.abs);
    c.step = c.abs;
    c.row = c.abs / u;
    if (c.coin) {
      c.pts = 0;
      continue;
    }
    while (lapEnd.length < c.k) lapEnd.push(n), lapPts.push(pts);
    combo++;
    c.pts = tilePoints(lap.pplus ? 'pplus' : 'perfect', combo) + (c.rows - 1) * HOLD_PTS;
    pts += c.pts;
    n++;
  }
  while (lapEnd.length < laps) lapEnd.push(n), lapPts.push(pts);
  return { tempo, t0, B, P, laps, segs, tiles, points: pts, lapEnd, lapPts, u };
}

/**
 * 4줄 고르기: 올라가면 오른쪽, 내려가면 왼쪽(크게 뛰면 두 칸), 같은 음은 옆 줄 · 코인 파티는 계단.
 *   같은 줄 연속 없음 + 그 줄에 아직 앞 타일(긴 타일)이 남아 있으면 다른 줄
 */
export function assignLanes(tiles, u = 4) {
  if (!tiles.length) return;
  const song = tiles.filter((t) => !t.coin);
  const avg = song.length ? song.reduce((a, t) => a + t.midi, 0) / song.length : 60;
  const endAt = [-1e9, -1e9, -1e9, -1e9];
  let prev = -1;
  let prevMidi = null;
  let stair = 0;
  tiles.forEach((t, i) => {
    let L;
    if (t.coin) {
      L = [0, 1, 2, 3, 2, 1][stair++ % 6];
    } else if (prev < 0 || prevMidi == null) L = t.midi >= avg ? 2 : 1;
    else {
      const d = t.midi - prevMidi;
      const st = Math.abs(d) >= 5 ? 2 : 1;
      if (d > 0) L = prev + st <= 3 ? prev + st : prev - 1 - (i % 2);
      else if (d < 0) L = prev - st >= 0 ? prev - st : prev + 1 + (i % 2);
      else L = prev === 0 ? 1 : prev === 3 ? 2 : prev + (i % 2 ? 1 : -1);
      L = Math.max(0, Math.min(3, L));
    }
    const free = (x) => x !== prev && endAt[x] <= t.abs + 0.01;
    if (!free(L)) {
      const order = [1, -1, 2, -2, 3, -3].map((k) => L + k).filter((x) => x >= 0 && x <= 3);
      L = order.find(free) ?? order.find((x) => x !== prev) ?? (prev === 0 ? 1 : 0);
    }
    t.lane = L;
    endAt[L] = t.abs + t.rows * u;
    prev = L;
    if (!t.coin) prevMidi = t.midi;
  });
}

/** 한 바퀴가 이보다 짧은 곡(초): 한 옥타브 바꾼 변주를 뒤에 붙임 (같은 높이로 되풀이하지 않게) */
export const LAP_MIN_SEC = 28;
const PCN = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
/** 멜로디 한 마디를 semis 반음 옮김 */
export function transposeBar(line, semis) {
  return line
    .trim()
    .split(/\s+/)
    .map((tok) => {
      const [name, l] = tok.split(':');
      if (name === '_') return tok;
      const m = noteToMidi(name) + semis;
      return `${PCN[m % 12]}${Math.floor(m / 12) - 1}${l === undefined ? '' : ':' + l}`;
    })
    .join(' ');
}
const lapSec = (lap) => (lap.steps * 15) / lap.bpm;

const _laps = new Map();
/** 곡 번호 → 한 바퀴 (곡마다 기억) */
export function tileLap(songId) {
  if (_laps.has(songId)) return _laps.get(songId);
  const s = TILE_SONGS.find((x) => x.id === songId);
  const src = s && tileSource(songId);
  const rps = (s && s.rps) || (s && TILE_RPS[s.diff]);
  let lap = src ? buildLap(src.melody, src.prog, rps, s.speeds || DIFF_SPEEDS[s.diff], src.tl, { u: src.u || 0, minTap: s.minTap || 0 }) : null;
  if (lap && !src.tl && lapSec(lap) < LAP_MIN_SEC) {
    // 짧은 곡: 두 번째는 한 옥타브 위(너무 높으면 아래)로 — 반짝이는 변주처럼
    const ns = parseMelody(src.melody);
    const hi = Math.max(...ns.map((n) => n.midi));
    const sh = hi + 12 <= 88 ? 12 : -12;
    lap = buildLap([...src.melody, ...src.melody.map((b) => transposeBar(b, sh))], [...src.prog, ...src.prog], TILE_RPS[s.diff], DIFF_SPEEDS[s.diff]);
  }
  if (lap) {
    lap.songId = songId;
    lap.pplus = !!(s && s.pplus);
    // 🎹 피아노 독주 곡: 반주(드럼·베이스·오케스트라) 없이 오른손 전부 + 왼손 (TileGame _musicEvents)
    if (src.solo) lap.solo = true;
    // 🎻 왈츠 반주 곡 (3/4 를 이어 붙인 곡): 쿵-짝-짝 · 오케스트라
    if (src.waltz) lap.waltz = src.waltz;
    if (src.solo || src.waltz) lap.low = src.low ? parseMelody(src.low).map((n) => ({ at: n.bar * STEPS_PER_BAR + n.step, bar: n.bar, len: n.len, midi: n.midi })) : [];
    // 🌙 가운데 줄 (월광 — 오른손 화음 가운데 음·왼손 위 음): 독주 곡에서 피아노로 작게
    if (src.solo && src.inner) lap.inner = src.inner.flatMap((v) => parseMelody(v).map((n) => ({ at: n.bar * STEPS_PER_BAR + n.step, bar: n.bar, len: n.len, midi: n.midi })));
    if (s.minTap) lap.minTap = s.minTap;
    if (lap.pplus) {
      const two = buildCourse(lap, { laps: 2, party: true });
      lap.points = two.lapPts[0];
    }
  }
  _laps.set(songId, lap);
  return lap;
}

/** 🐢 타일 느리게 연습 빠르기 (2026-12-01 DM '피아노도 속도조절 연습 기능') */
export const TILE_PRACTICE_RATES = [0.5, 0.7, 0.85, 1];
/**
 * 🐢 느리게 연습 판: 그 곡과 똑같은 타일·줄을 rate 배 빠르기로, 한 바퀴(곡 하나)만 · 바퀴마다 안 빨라짐
 *   (TileGame 이 maxLaps 1 로 쓰면 코인 파티·다이아 바퀴 없음). 곡 판 캐시(_laps)는 건드리지 않고 새 물건으로
 */
export function practiceLap(songId, rate) {
  const lap = tileLap(songId);
  const r = Number(rate);
  if (!lap || !TILE_PRACTICE_RATES.includes(r)) return null;
  const out = { ...lap, bpm: lap.bpm * r, speeds: [1], practice: r };
  // 원래 빠르기로 잰 타일 시각·만점이라 뺌
  delete out.tiles;
  delete out.points;
  return out;
}

/** 🎹 유저 맵(타일) → 한 바퀴. 빠르기는 맵 BPM 을 초당 줄로 바꿔 2.6~5 사이로 */
export function mapTileLap(map) {
  if (!map || !Array.isArray(map.melody)) return null;
  try {
    const prog = map.prog || map.melody.map(() => 'C');
    const tl = Array.isArray(map.tl) ? map.tl : null;
    // 올릴 때 고른 난이도(tdiff 1~5)가 있으면 곡 타일과 같은 빠르기
    const d = Number(map.tdiff);
    // 🎵 노래 빠르기 그대로(tsync): 첫 바퀴 = 맵 BPM, 난이도는 타일 수로
    if (map.tsync && d >= 1 && d <= 5) return syncTileLap(map.melody, prog, map.bpm, d, tl);
    if (d >= 1 && d <= 5) return buildLap(map.melody, prog, TILE_RPS[d], DIFF_SPEEDS[d], tl);
    const probe = buildLap(map.melody, prog, 1, LAP_SPEEDS, tl);
    if (!probe) return null;
    const rps = Math.max(2.6, Math.min(3.8, map.bpm / (15 * probe.u)));
    return buildLap(map.melody, prog, rps, LAP_SPEEDS, tl);
  } catch {
    return null;
  }
}
/**
 * 🎵 노래 빠르기 그대로 타일 (2026-11-28 사용자 '유저 맵 타일, 노래 속도에 맞게 하는데 난이도는 어렵게')
 *   모든 바퀴 BPM = 맵 BPM (반주가 원곡 빠르기, 다이아 바퀴도 안 빨라짐). 난이도는 빠르기가 아니라 타일 수:
 *   한 줄 칸 수 u = 초당 줄이 그 난이도 곡 빠르기(TILE_RPS)에 가장 가깝고 제일 빠른 바퀴도 0.2초 규칙을 지키는 것 (지옥+ 는 되는 한 가장 촘촘)
 *   쉬움 = 멜로디 음 중 4분 이상 떨어진 것 · 보통 = 멜로디 음 · 어려움 = + 박마다 빈 곳 채움 · 지옥·지옥+ = + 줄마다 빈 곳 채움
 *   채운 타일은 소리 없이 박자만 (반주 멜로디는 원래 음 그대로)
 */
export const SYNC_SPEEDS = [1, 1, 1, 1];
export function syncTileLap(melody, prog, bpm, d, tl = null) {
  // 다이아 바퀴도 노래 빠르기 그대로 (빨라지면 '노래 속도에 맞게'가 아니라서)
  const speeds = SYNC_SPEEDS;
  const maxSp = 1;
  const okU = [1, 2, 4, 8].filter((u) => (15 * u) / (bpm * maxSp) >= MIN_TAP_SEC - 1e-9);
  if (!okU.length) return null;
  let u = okU[0];
  if (d < 5) for (const x of okU) if (Math.abs(bpm / (15 * x) - TILE_RPS[d]) < Math.abs(bpm / (15 * u) - TILE_RPS[d])) u = x;
  const rps = bpm / (15 * u);
  if (Array.isArray(tl)) return buildLap(melody, prog, rps, speeds, tl, { u });
  const ns = parseMelody(melody).map((n) => ({ at: n.bar * STEPS_PER_BAR + n.step, bar: n.bar, len: n.len, midi: n.midi }));
  if (!ns.length) return null;
  const steps = melody.length * STEPS_PER_BAR;
  let src = [];
  for (const n of ns) if (!src.length || src[src.length - 1].at !== n.at) src.push({ ...n });
  if (d === 1) {
    const out = [];
    for (const n of src) if (!out.length || n.at - out[out.length - 1].at >= Math.max(4, u)) out.push(n);
    src = out;
  } else if (d >= 3) {
    // 빈 곳 채우기: 어려움 = 박(4칸)마다, 지옥 이상 = 줄(u칸)마다. 가까이(u칸 안)에 타일이 있으면 안 넣음
    const grid = d === 3 ? Math.max(4, u) : u;
    const has = new Uint8Array(steps);
    for (const n of src) has[n.at] = 1;
    const near = (at) => {
      for (let k = Math.max(0, at - u + 1); k < Math.min(steps, at + u); k++) if (has[k]) return true;
      return false;
    };
    const add = [];
    for (let at = 0; at < steps; at += grid) {
      if (near(at)) continue;
      let m = src[0].midi;
      for (const n of ns) if (n.at <= at) m = n.midi;
      add.push({ at, bar: Math.floor(at / STEPS_PER_BAR), len: grid, midi: m });
      has[at] = 1;
    }
    src = [...src, ...add].sort((a, b) => a.at - b.at);
    // 채운 타일 앞 음은 길게 끌지 않게 (긴 타일이 채운 자리를 덮지 않도록)
    src.forEach((n, i) => {
      if (src[i + 1]) n.len = Math.min(n.len, src[i + 1].at - n.at);
    });
  }
  return buildLap(melody, prog, rps, speeds, null, { u, src });
}

/** 유저 맵 타일은 2바퀴(별 3개 → 코인 파티 → 다이아 3개)에서 끝 */
export const MAP_TILE_LAPS = 2;
export const mapTileMax = (map) => {
  const lap = mapTileLap(map);
  return lap ? buildCourse(lap, { laps: MAP_TILE_LAPS, coins: false }).points : 0;
};

/** 바퀴 k(0부터)의 빠르기 배수: 첫 곡은 그대로, 그 뒤 바퀴마다 +0.12 */
export function lapSpeed(k, sp = LAP_SPEEDS) {
  return sp[Math.max(0, Math.min(sp.length - 1, k))];
}
/**
 * 별 · 다이아: 첫 바퀴에서 별 3개가 차오름 (frac = 그 바퀴 진행 0~1, 1/3·2/3·끝), 둘째 바퀴에서 다이아 3개가 똑같이
 *   laps = 다 돈 바퀴 수
 */
export function lapStars(laps, frac = 0) {
  const k = Math.max(0, Math.min(2, Math.floor(frac * 3 + 1e-9)));
  if (laps <= 0) return { stars: k, gems: 0 };
  // 2026-11-27: 다이아는 빨라진 바퀴(곡 하나)를 끝낼 때마다 하나씩
  return { stars: 3, gems: Math.max(0, Math.min(3, laps - 1)) };
}

export const tileId = (songId) => `t${songId}`;
/** 't3' → 곡 정보 { id, diff, order(1부터), level } (아니면 null) */
export function tileSong(id) {
  const m = /^t(\d{1,3})$/.exec(String(id || ''));
  if (!m) return null;
  const i = TILE_SONGS.findIndex((s) => s.id === Number(m[1]));
  if (i < 0) return null;
  const level = tileLevel(TILE_SONGS[i].id);
  if (!level) return null;
  return { ...TILE_SONGS[i], order: i + 1, level, key: tileId(TILE_SONGS[i].id) };
}
export const tileSlot = (songId) => TILE_SLOT0 + Number(songId);
export const isTileSlot = (slot) => slot > TILE_SLOT0 && slot <= TILE_SLOT_MAX;
export const tileClosed = (song) => !!song && song.order > TILE_FREE;

const _courses = new Map();
/** 곡 번호 → 혼자 치는 판 전체 코스 (코인 파티 포함, MAX_LAPS 바퀴) — 서버 검사도 이걸로 */
export function tileCourse(songId) {
  if (_courses.has(songId)) return _courses.get(songId);
  const lap = tileLap(songId);
  const c = lap ? buildCourse(lap, { laps: MAX_LAPS, party: true }) : null;
  _courses.set(songId, c);
  return c;
}

const _times = new Map();
/** 점수 타일(코인 빼고) 시각(초, 정렬)과 그때까지 쌓인 점수 — 서버가 '이 시간 안에 칠 수 있는 점수'를 셈 */
export function tileTimes(songId) {
  if (_times.has(songId)) return _times.get(songId);
  const c = tileCourse(songId);
  if (!c) return null;
  const t = [];
  const cum = [];
  let sum = 0;
  for (const tl of c.tiles) {
    if (tl.coin) continue;
    t.push(tl.t);
    sum += tl.pts;
    cum.push(sum);
  }
  const out = { t, cum };
  _times.set(songId, out);
  return out;
}

/** 판 시작부터 sec 초 안에 화면에 들어온(칠 수 있었던) 타일들의 점수 — 여유 slack 초 */
export function tilesWithin(songId, sec, slack = 4) {
  const tt = tileTimes(songId);
  if (!tt) return 0;
  let lo = 0;
  let hi = tt.t.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (tt.t[mid] <= sec + slack) lo = mid + 1;
    else hi = mid;
  }
  return lo ? tt.cum[lo - 1] : 0;
}

/**
 * 점수 검증 (서버): body { tiles(=점수, 2026-11-27 부터 드럼처럼 판정 점수 × 콤보 배수), laps, maxCombo }, 판 토큰 시작부터 지난 초 elapsed
 *   → { ok, tiles, laps, maxCombo } | { ok:false, error }
 */
export function checkTileRun(songId, body, elapsedSec) {
  const c = tileCourse(songId);
  if (!c) return { ok: false, error: 'bad_level' };
  const tiles = body.tiles;
  const laps = body.laps;
  if (!Number.isInteger(tiles) || tiles < 0 || tiles > c.points) return { ok: false, error: 'bad_score' };
  if (!Number.isInteger(laps) || laps < 0 || laps > MAX_LAPS) return { ok: false, error: 'bad_score' };
  if (elapsedSec > 3 * 3600) return { ok: false, error: 'run_expired' };
  // 그 시간 안에 화면에 들어올 수 있는 타일 점수보다 많이 칠 순 없음
  if (tiles > tilesWithin(songId, elapsedSec)) return { ok: false, error: 'too_fast' };
  // 바퀴 수: 다 돈 바퀴의 타일(놓친 건 하트 3개 + 바퀴마다 회복분까지만)을 가장 낮은 판정(GOOD 400)으로 쳤을 때보다 적을 순 없음
  if (laps > 0 && tiles < (c.lapEnd[laps - 1] - 3 * (laps + 1)) * 400) return { ok: false, error: 'bad_score' };
  // 지금 치던 바퀴까지의 점수보다 많이 칠 순 없음
  if (tiles > c.lapPts[Math.min(laps, MAX_LAPS - 1)]) return { ok: false, error: 'bad_score' };
  const maxCombo = Number.isInteger(body.maxCombo) ? Math.max(0, Math.min(body.maxCombo, c.lapEnd[MAX_LAPS - 1])) : 0;
  return { ok: true, tiles, laps, maxCombo };
}

/**
 * 🩹 서버에 못 올라간 타일 기록 한 번 올리기 (2026-12-02 건의 '랭킹 기록과 내 최고 기록이 달라요')
 *   시즌 2 시작 ~ TLOST_TO 사이 폰 '내 최고'(tileBest)에만 남은 판 — 판 토큰이 없어 점수·바퀴가 코스 안에 들어가는지만 봄
 *   🔔 라 캄파넬라(24)는 12-01 채보를 바꿔 예전 판 기록을 지웠으니 안 받음
 */
export const TLOST_FROM = Date.UTC(2026, 10, 26, 15, 0, 0); // 시즌 2 시작 (11-27 00:00 KST)
export const TLOST_TO = Date.UTC(2026, 11, 2, 9, 0, 0); // 이 고침이 나간 때 (그 뒤 판은 판 토큰으로 올라감)
export function validateTileLost(e) {
  if (!e || typeof e !== 'object') return { ok: false, key: null };
  const key = String(e.song);
  const bad = (error) => ({ ok: false, key, error });
  const song = tileSong(tileId(e.song));
  if (!song || song.id === 24) return bad('bad_level');
  if (!Number.isInteger(e.at) || e.at < TLOST_FROM || e.at >= TLOST_TO) return bad('bad_at');
  const c = tileCourse(song.id);
  const tiles = e.tiles;
  const laps = Number.isInteger(e.laps) ? e.laps : 0;
  if (!Number.isInteger(tiles) || tiles <= 0 || tiles > c.points) return bad('bad_score');
  if (laps < 0 || laps > MAX_LAPS) return bad('bad_score');
  if (laps > 0 && tiles < (c.lapEnd[laps - 1] - 3 * (laps + 1)) * 400) return bad('bad_score');
  if (tiles > c.lapPts[Math.min(laps, MAX_LAPS - 1)]) return bad('bad_score');
  return { ok: true, key, songId: song.id, slot: tileSlot(song.id), tiles, laps, at: e.at };
}

/** 랭킹 표의 grade 칸에 바퀴 수를 적음 ('L5') */
export const lapGrade = (laps) => `L${Math.max(0, Math.min(MAX_LAPS, laps | 0))}`;
export const gradeLaps = (g) => {
  const m = /^L(\d+)$/.exec(String(g || ''));
  return m ? Number(m[1]) : 0;
};

/**
 * 🎵 노래 파일 타일 (최신곡으로 치기·영상 찍기): beatsync songTiles 결과 → 한 바퀴. 빠르기는 노래 BPM 그대로(바퀴 하나, 안 빨라짐)
 *   노래 파일이 판 내내 흐르고(TileGame songAudio), 타일은 노래 박자 자리에 — 기록·랭킹·코인 없음
 */
export function songTileLap({ bpm, bars, u, tiles }) {
  if (!Array.isArray(tiles) || tiles.length < 4 || !(bpm > 0)) return null;
  const steps = bars * STEPS_PER_BAR;
  const minSteps = Math.max(u, Math.ceil(MIN_TAP_SEC / (15 / bpm) - 1e-9));
  const pat = [];
  for (const n of [...tiles].sort((a, b) => a.at - b.at)) {
    if (n.at >= steps) break;
    const last = pat[pat.length - 1];
    if (last && n.at - last.at < minSteps) continue;
    pat.push({ at: n.at, bar: Math.floor(n.at / STEPS_PER_BAR), len: n.len || u, midi: n.midi ?? 64 });
  }
  if (pat.length < 4) return null;
  pat.forEach((t, i) => {
    const gap = (i + 1 < pat.length ? pat[i + 1].at : steps + minSteps) - t.at;
    let rows = Math.floor(Math.min(t.len, gap) / u + 1e-9);
    while (rows >= 2 && gap - rows * u < minSteps) rows--;
    t.rows = Math.max(1, Math.min(rows, 4));
    t.hold = t.rows >= 2;
    t.abs = t.at;
  });
  assignLanes(pat, u);
  const lap = { speeds: [1], u, bpm, bars, steps, notes: [], prog: new Array(bars).fill('C'), first: pat[0].at, pattern: pat, fromSong: true };
  const c = buildCourse(lap, { laps: 1, party: false });
  lap.tiles = c.tiles;
  lap.points = c.points;
  return lap;
}
