// 🥁 쿵짝 패드 (2026-11-28 미리보기, 운영자만 /?pad=okay)
//   11-28 사용자 '박자 맞추기 너무 어려워, 영상처럼 한 주사위가 반복되다 딴 거 나오게, 터치 한 번이 주사위 하나 채우게'
//   → 박자 판정 없음. 위 주사위 칸을 왼쪽→오른쪽, 위→아래 순서로 채움 (다 채운 줄은 위로 밀려 올라감)
//     같은 사용자 '눈금 2개면 2번 쳐야 넘어가게' → 맞는 패드 한 번 = 눈 하나(노랗게), 눈을 다 채우면 다음 주사위
//     틀린 패드 = 실수(채운 눈은 그대로, 빨갛게 흔들림·콤보 끊김)
//   노래는 내가 치는 만큼 흐름: 맞게 누를 때마다 곡 멜로디 다음 음 + 화음 + 왼손 베이스 (피아노), 패드 드럼 소리도 같이
//   주사위: 쿵 눈 1(주황) · 짝 눈 2(초록) · 챙 눈 3(파랑) — 8마디마다 '주로 나오는 주사위'가 바뀌고,
//           쉬움 = 4마디 첫 음·멜로디 꼭대기 음만 다른 것 · 보통 = + 바닥 음 · 어려움 = + 홀수 마디 첫 음, 앞 칸 색 없음(눈 개수만)
//   기록 = 걸린 시간 + 실수(별: 실수 0 = 3개, 3 이하 = 2개, 10 이하 = 1개). 폰에만(padBest), 랭킹·코인·서버 요청 없음

import { KICK, SNARE, HAT, parseMelody, pianoHarmony, pianoLeftHand, getLevel } from './charts.js';

export const PADS = [
  { id: 0, name: '쿵', lane: KICK, color: '#ff8a3d', deep: '#d4561a', shape: 1 },
  { id: 1, name: '짝', lane: SNARE, color: '#38c96b', deep: '#1f9447', shape: 2 },
  { id: 2, name: '챙', lane: HAT, color: '#4aa3ff', deep: '#1f6fd0', shape: 3 },
];
export const PAD_SONGS = [1, 3, 5, 7, 12, 15];
export const PAD_DIFFS = [
  { id: 'easy', name: '쉬움', hint: true },
  { id: 'normal', name: '보통', hint: true },
  { id: 'hard', name: '어려움', hint: true }, // 11-29 사용자 '어려움은 왜 색깔이 없어' → 색 있음, 다른 주사위가 더 자주
];
export const PAD_COLS = 4;
/** 주로 나오는 주사위가 바뀌는 마디 수 */
export const PAD_SEG_BARS = 8;
const MAIN_ORDER = [1, 0, 2]; // 짝 → 쿵 → 챙 → …
const FONT = "Jua, 'Apple SD Gothic Neo', 'Malgun Gothic', system-ui, sans-serif";
const font = (px) => `${Math.round(px)}px ${FONT}`;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/**
 * 🎵 멜로디가 멈추는 자리 (2026-11-29 사용자 '박자에 한번 멈추고 몇 초 뒤 다시 시작하는데, 주사위 3인데 2에서 멈추니까 좀 그래')
 *   gap[i] = i 번째 음 뒤에 멈춤(긴 음·쉼)이 있음 = 다음 음까지 이 곡 보통 간격의 1.75배(최소 6칸 = 점4분) 넘음.
 *   주사위는 이 자리를 넘어가지 않게, 멈춤 앞에서 남은 음 수(1·2)에 맞는 주사위로 끝냄 → 멈추는 자리에 딱!
 */
const notePos = (n) => n.bar * 16 + n.step;
export function melodyGaps(notes) {
  const ioi = notes.slice(1).map((n, i) => notePos(n) - notePos(notes[i]));
  const med = [...ioi].sort((a, b) => a - b)[Math.floor(ioi.length / 2)] || 4;
  const th = Math.max(6, med * 1.75);
  return notes.map((n, i) => (i < ioi.length ? ioi[i] >= th : true));
}
/** j 번째 음부터 다음 멈춤까지 음이 몇 개 남았나 (멈춤 앞 음까지 셈) */
function untilGap(gaps, j) {
  let k = j;
  while (k < gaps.length - 1 && !gaps[k]) k++;
  return k - j + 1;
}
/** 남은 음 수 r 보다 눈이 많은 주사위면 r 에 맞는 주사위로 (1 → 쿵, 2 → 짝) */
const fitPad = (pad, r) => (PADS[pad].shape > r ? (r <= 1 ? 0 : 1) : pad);

/** 곡 → 주사위 목록 [{ i, pad, need, got, notes, bar, odd }] (눈 수 = 누를 횟수, 한 번 = 멜로디 음 하나) */
export function padChart(level, diffId = 'normal') {
  const diff = PAD_DIFFS.find((d) => d.id === diffId) || PAD_DIFFS[1];
  // 멜로디가 곡(채보)보다 짧으면 되풀이 (게임 반주처럼)
  const mel = level.song.melody || [];
  const one = parseMelody(mel);
  const bars = Math.max(mel.length, (level.bars || []).length);
  const notes = [];
  for (let r = 0; mel.length && r * mel.length < bars; r++)
    for (const n of one) if (n.bar + r * mel.length < bars) notes.push({ ...n, bar: n.bar + r * mel.length });
  // 음마다 '여기서 다른 주사위가 나올 만한가' (0 = 아님, 1·2 = 주로 나오는 것에서 몇 칸 옆)
  const shifts = notes.map((n, i) => {
    const prev = notes[i - 1];
    const next = notes[i + 1];
    const phraseStart = n.step === 0 && n.bar % 4 === 0 && n.bar % PAD_SEG_BARS !== 0;
    const peak = prev && next && n.midi - prev.midi >= 2 && n.midi - next.midi >= 2;
    const valley = prev && next && prev.midi - n.midi >= 2 && next.midi - n.midi >= 2;
    if (phraseStart || peak) return 1;
    if (diff.id !== 'easy' && valley) return 2;
    if (diff.id === 'hard' && n.step === 0 && n.bar % 2 === 1) return 2;
    return 0;
  });
  // 주사위 하나 = 눈 수만큼 누름, 누를 때마다 멜로디 다음 음 → 주사위는 멜로디 음을 눈 수만큼 가져감
  const gaps = melodyGaps(notes);
  const cells = [];
  let odd = false;
  for (let j = 0; j < notes.length; ) {
    const main = MAIN_ORDER[Math.floor(notes[j].bar / PAD_SEG_BARS) % MAIN_ORDER.length];
    let shift = 0;
    // 바로 앞 주사위가 다른 거였으면 이번엔 주로 나오는 걸로 (다른 게 연달아 나오지 않게)
    if (!odd) for (let k = j; k < Math.min(notes.length, j + PADS[main].shape); k++) if (shifts[k]) { shift = shifts[k]; break; }
    // 끝·멈춤 앞에 남은 음 수에 맞는 주사위 (주사위가 멈춤을 넘어가지 않게)
    const pad = fitPad((main + shift) % 3, untilGap(gaps, j));
    const need = PADS[pad].shape;
    odd = pad !== main && !odd;
    cells.push({ i: cells.length, pad, need, got: 0, notes: notes.slice(j, j + need), bar: notes[j].bar, odd });
    j += need;
  }
  return { cells, taps: notes.length, hint: diff.hint, diff: diff.id };
}

/**
 * 🎯 딱! 스테이지 (2026-11-29 사용자 릴스 영상 '같은 주사위가 쭉 이어지다 중간에 하나 딱!')
 *   main = 주로 나오는 주사위(배열이면 seg 개마다 다음 것) · hit = 딱 하고 끼어드는 주사위
 *   (숫자 / 'next' = main 다음 것 / 'other' = main 아닌 둘을 번갈아) · every = 몇 개마다 딱 하나
 *   at 'end' = 묶음 끝(줄 끝에 딱) · 'mix' = 묶음 안 아무 데나(첫 칸 빼고) · cells = 주사위 수
 *   한 번 = 멜로디 음 하나 (멜로디는 모자라면 되풀이)
 */
export const PAD_STAGES = [
  { song: 1, main: 1, hit: 0, every: 8, at: 'end', cells: 32 },
  { song: 3, main: 1, hit: 0, every: 4, at: 'end', cells: 32 },
  { song: 9, main: 2, hit: 0, every: 8, at: 'end', cells: 32 }, // 11-29 성자들의 행진은 멈춤이 잦아(2음마다) 챙이 쭉 못 이어져서 산왕으로
  { song: 2, main: 2, hit: 1, every: 4, at: 'end', cells: 36 },
  { song: 7, main: 1, hit: 2, every: 8, at: 'mix', cells: 36 },
  { song: 4, main: 0, hit: 2, every: 6, at: 'mix', cells: 40 },
  { song: 12, main: 2, hit: 0, every: 5, at: 'mix', cells: 40 },
  { song: 8, main: [1, 2], seg: 16, hit: 0, every: 6, at: 'mix', cells: 44 },
  { song: 15, main: 1, hit: 'other', every: 4, at: 'mix', cells: 44 },
  { song: 10, main: [1, 0, 2], seg: 12, hit: 'next', every: 4, at: 'mix', cells: 48 },
  { song: 16, main: [2, 1], seg: 8, hit: 'other', every: 3, at: 'mix', cells: 48 },
  { song: 18, main: [1, 2, 0], seg: 8, hit: 'other', every: 3, at: 'mix', cells: 56 },
];

/** 곡 멜로디 음을 끝없이 (모자라면 처음부터 되풀이, 마디 번호는 이어서) */
function* melodyLoop(level) {
  const mel = level.song.melody || [];
  const one = parseMelody(mel);
  if (!one.length) return;
  for (let r = 0; ; r++) for (const n of one) yield { ...n, bar: n.bar + r * mel.length };
}

/** 딱! 스테이지 n(0부터) → 주사위 목록 (padChart 와 같은 모양) */
export function padStageChart(level, n) {
  const sg = PAD_STAGES[n] || PAD_STAGES[0];
  let seed = 1234 + n * 977;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const mains = Array.isArray(sg.main) ? sg.main : [sg.main];
  const it = melodyLoop(level);
  const all = [];
  for (let j = 0; j < sg.cells * 3 + 4; j++) {
    const x = it.next().value;
    if (!x) break;
    all.push(x);
  }
  const gaps = melodyGaps(all);
  const cells = [];
  let other = 0;
  let spot = -1;
  let hitIn = -1; // 이 묶음에서 이미 딱이 나왔나 (멈춤 때문에 나온 것 포함)
  let at = 0;
  for (let i = 0; i < sg.cells && at < all.length; i++) {
    const g = Math.floor(i / sg.every);
    const k = i % sg.every;
    if (k === 0) spot = sg.at === 'end' ? sg.every - 1 : 1 + Math.floor(rnd() * (sg.every - 1));
    const main = mains[Math.floor(i / (sg.seg || 1e9)) % mains.length];
    const prevOdd = cells.length > 0 && cells[cells.length - 1].odd;
    let pad = main;
    if (k === spot && i > 0 && hitIn !== g && !prevOdd) {
      if (typeof sg.hit === 'number') pad = sg.hit === main ? (main + 1) % 3 : sg.hit;
      else if (sg.hit === 'next') pad = (main + 1) % 3;
      else {
        const two = [0, 1, 2].filter((x) => x !== main);
        pad = two[other++ % 2];
      }
    }
    // 멜로디가 멈추는 자리 앞에서 딱 끝나게 (넘어가면 눈 수를 줄임 → 1·2 주사위가 딱!)
    pad = fitPad(pad, Math.min(untilGap(gaps, at), all.length - at));
    const odd = pad !== main && !prevOdd;
    if (odd) hitIn = g;
    const need = PADS[pad].shape;
    const notes = all.slice(at, at + need);
    at += need;
    cells.push({ i, pad, need, got: 0, notes, bar: notes[0].bar, odd, g });
  }
  return { cells, taps: cells.reduce((a, c) => a + c.need, 0), hint: true, diff: 'stage' };
}

/** 실수 수 → 별 0~3 */
export function padStars(miss) {
  return miss === 0 ? 3 : miss <= 3 ? 2 : miss <= 10 ? 1 : 0;
}
export function padGrade(miss) {
  return miss === 0 ? 'S' : miss <= 2 ? 'A' : miss <= 5 ? 'B' : miss <= 10 ? 'C' : 'D';
}
/**
 * 🏆 랭킹 기록 (2026-11-29 사용자 '시즌 2처럼 랭킹, 시간·헛침 다 고려해서 1등') —
 *   기록 = 걸린 시간 + 헛침(틀린 패드) 1번당 PAD_MISS_SEC 초 · 짧을수록 위 · 같으면 먼저 낸 사람이 위(서버 at ASC)
 *   서버 점수 칸은 '클수록 위'라 score = PAD_SCORE_BASE − 기록(ms). 총합 판은 score 합 → 깬 스테이지 많은 순, 같으면 기록 합 짧은 순
 */
export const PAD_MISS_SEC = 2;
export const PAD_SCORE_BASE = 10_000_000; // ms (= 10000초)
export const PAD_SLOT0 = 4000; // 랭킹 칸: 스테이지 n(0부터) = 4001 + n (타일은 3000번대)
export const PAD_SLOT_MAX = 4099;
export const PAD_MIN_TAP_MS = 40; // 1초에 25번 넘게는 못 침 (서버 검사) — 12-01 60ms(16번) 였는데 같은 패드를 두 손가락으로 번갈아 치면 18.7번도 나와 진짜 기록이 too_fast 로 막힘
export const padRecMs = (timeMs, miss) => Math.max(0, Math.round(timeMs)) + Math.max(0, Math.round(miss)) * PAD_MISS_SEC * 1000;
export const padScoreOf = (recMs) => Math.max(1, PAD_SCORE_BASE - recMs);
export const padRecOfScore = (score) => Math.max(0, PAD_SCORE_BASE - Number(score || 0));
export const padSlot = (n) => PAD_SLOT0 + 1 + Number(n);
export const isPadSlot = (slot) => slot > PAD_SLOT0 && slot <= PAD_SLOT_MAX;
export const padKey = (n) => 'p' + (Number(n) + 1);
/** 'p3' → { n: 2, key, slot, stage, level } (딱! 스테이지만 랭킹) */
export function padStage(id) {
  const m = /^p(\d{1,2})$/.exec(String(id || ''));
  if (!m) return null;
  const n = Number(m[1]) - 1;
  const stage = PAD_STAGES[n];
  const level = stage && getLevel(stage.song);
  if (!level) return null;
  return { n, key: padKey(n), slot: padSlot(n), stage, level };
}
/** 기록(ms) → '23.45초' */
export const padRecText = (ms) => `${(Math.max(0, ms) / 1000).toFixed(2)}초`;
/** 기록 비교 (폰 내 기록): 기록이 짧은 쪽 */
export function padBetter(a, b) {
  if (!b || !Number.isFinite(b.time)) return true;
  const ra = padRecMs(a.timeMs ?? a.time * 1000, a.miss || 0);
  const rb = padRecMs(b.timeMs ?? b.time * 1000, b.miss || 0);
  return ra < rb;
}
/**
 * 🛡 서버 검사: 판 토큰 뒤 실제로 흐른 시간 안에서, 그 스테이지 주사위를 다 채운 판인지
 *   body = { timeMs, miss, taps, maxCombo } → { ok, score, rec } | { ok: false, error }
 */
export function checkPadRun(n, body, elapsedSec) {
  const st = padStage(padKey(n));
  if (!st) return { ok: false, error: 'bad_level' };
  const chart = padStageChart(st.level, n);
  const timeMs = Number(body && body.timeMs);
  const miss = Number(body && body.miss);
  const taps = Number(body && body.taps);
  if (!Number.isInteger(miss) || miss < 0 || miss > 9999) return { ok: false, error: 'bad_miss' };
  if (taps !== chart.taps) return { ok: false, error: 'not_done' };
  if (!Number.isFinite(timeMs) || timeMs < chart.taps * PAD_MIN_TAP_MS) return { ok: false, error: 'too_fast' };
  if (timeMs > (elapsedSec + 3) * 1000) return { ok: false, error: 'bad_time' };
  const maxCombo = Math.max(0, Math.min(chart.taps, Math.round(Number(body.maxCombo) || 0)));
  if (miss === 0 && maxCombo && maxCombo !== chart.taps) return { ok: false, error: 'bad_combo' };
  const rec = padRecMs(timeMs, miss);
  return { ok: true, score: padScoreOf(rec), rec, miss, maxCombo, timeMs: Math.round(timeMs) };
}

/** 주사위 눈 자리 (가운데 기준, 면 반지름 1) — 쿵 1개 · 짝 2개 · 챙 3개 */
export const PIPS = [
  [[0, 0]],
  [[-0.5, -0.5], [0.5, 0.5]],
  [[-0.55, -0.55], [0, 0], [0.55, 0.55]],
];

/** 주사위 눈 그리기 (cx, cy 가운데, r = 면 반지름). 앞에서 filled 개는 fillColor 로 (채운 눈) */
export function drawShape(g, pips, cx, cy, r, color, filled = 0, fillColor = color) {
  const pr = r * (pips === 1 ? 0.34 : 0.25);
  (PIPS[pips - 1] || PIPS[0]).forEach(([dx, dy], k) => {
    const on = k < filled;
    g.fillStyle = on ? fillColor : color;
    g.beginPath();
    g.arc(cx + dx * r, cy + dy * r, pr * (on ? 1.18 : 1), 0, Math.PI * 2);
    g.fill();
  });
}

function rr(g, x, y, w, h, r) {
  g.beginPath();
  if (g.roundRect) g.roundRect(x, y, w, h, r);
  else g.rect(x, y, w, h);
}

// ---------- 색 ----------
function hexRgb(h) {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
/** a 와 b 를 t 만큼 섞은 색 (#rrggbb) */
function mix(a, b, t) {
  const x = hexRgb(a);
  const y = hexRgb(b);
  return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join('');
}
const rgba = (h, a) => `rgba(${hexRgb(h).join(',')},${a})`;
const IVORY = { hi: '#ffffff', face: '#f7f2e8', edge: '#d8cdb8', side: '#c7b99f', sideDark: '#8b7f68' };
const INK = '#2b3160';
/** 진짜 주사위 색: 'ivory'(아직 안 채운 것, 상아색) · 'color'(채운 것·패드, 패드 색) */
function diePal(p, kind) {
  if (kind === 'ivory') return IVORY;
  return { hi: mix(p.color, '#ffffff', 0.5), face: p.color, edge: p.deep, side: p.deep, sideDark: mix(p.deep, '#000000', 0.4) };
}

// 주사위 모양 (면 f, 옆 두께 d): 면 가운데가 (0, -d/2) 가 되게, 옆은 그 밑으로 d 만큼
const DEPTH = 0.1;
const PIP_R = 0.34; // 눈 자리 반지름 (면 크기 배)
const FLY = 90; // 패드에서 눈이 날아가는 시간(ms)
const FLIP = 210; // 다 채운 주사위가 굴러 뒤집히는 시간
const LAND = 170; // 내려앉아 찌그러졌다 펴지는 시간
const ease = (k) => 1 - Math.pow(1 - k, 3);
const INTRO_MS = 1900; // 영상 맨 처음 손가락 안내 (그 뒤 3·2·1)

const nowMs = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());

export class PadGame {
  /**
   * @param {{ audio, canvas, level, diff, chart?, onEnd, auto?, reel?, maxSec?, mute?, dpr? }} o
   *   auto = 저절로 침(멜로디 박자대로) · reel = 🎬 영상 찍기 {top, bottom, label, end:{big, sub}} · maxSec = 이만큼 치면 끝
   */
  constructor({ audio, canvas, level, diff, chart, onEnd, auto = false, reel = null, maxSec = 0, mute = false, dpr = 0, focusRow = 1, speed = 1, beat = 0, countIn = 0, intro = '' }) {
    this.audio = audio;
    this.canvas = canvas;
    this.g = canvas.getContext('2d');
    this.level = level;
    this.onEnd = onEnd;
    this.auto = auto;
    this.reel = reel;
    this.maxSec = maxSec;
    this.mute = mute;
    this.optDpr = dpr;
    this.speed = speed || 1; // 🎬 자동 연주 빠르기 (곡 빠르기 × speed)
    // 🥁 일정한 박자 (2026-11-29 사용자 '릴스 보는 사람들이 같이 누르는 척 박자를 맞춰야 하는데 막 치니까…')
    //   beat = 한 번 누르는 간격(초) — 멜로디 리듬 대신 메트로놈처럼 똑같이. countIn = 시작 전 「3·2·1」 박 수
    this.beat = beat || 0;
    this.countIn = this.beat ? countIn : 0;
    this._countShown = -1;
    // 👆 영상 맨 처음 「따라 눌러봐!」 + 손가락이 주사위 → 맞는 패드를 톡톡 (2026-11-29 사용자, 자동 연주만)
    this.intro = auto ? String(intro || '').trim() : '';
    this.focusRow = focusRow; // 지금 줄이 위에서 몇 번째 칸에 오게 (썸네일은 더 아래로)
    this.fingerAt = [-1e9, -1e9, -1e9];
    const ch = chart || padChart(level, diff);
    this.cells = ch.cells;
    this.hint = ch.hint;
    this.diff = ch.diff;
    this.rows = Math.ceil(this.cells.length / PAD_COLS);
    this.idx = 0; // 다음에 채울 주사위
    this.miss = 0;
    this.taps = 0; // 맞게 누른 수 (= 채운 눈 수)
    this.totalTaps = ch.taps;
    this.combo = 0;
    this.maxCombo = 0;
    this.t0 = 0; // 시계가 흐르기 시작한 때 (첫 터치·이어 하기)
    this.used = 0; // 그 전까지 걸린 시간(ms)
    this.scroll = 0;
    this.padPress = [0, 0, 0];
    this.padFx = [null, null, null]; // { at, ok }
    this.shakeAt = -1e9;
    this.missAt = -1e9;
    this.comboAt = -1e9;
    this.burst = null; // 10콤보마다 { n, at }
    this.rowFx = null; // 줄 하나 다 채움 { row, at }
    this.orbs = []; // 패드 → 주사위 눈으로 날아가는 빛 { pad, cell, k, at }
    this.parts = []; // 불꽃·먼지·글자 조각
    this.sprites = new Map();
    this.lastNow = 0;
    this.state = 'ready';
    this._onDown = (e) => this._down(e);
    this._onTouch = (e) => {
      if (e.cancelable) e.preventDefault();
    };
  }

  start() {
    try {
      this.audio.ensure();
    } catch {}
    this.resize();
    const c = this.canvas;
    c.addEventListener('pointerdown', this._onDown);
    for (const ev of ['touchstart', 'touchmove', 'touchend']) c.addEventListener(ev, this._onTouch, { passive: false });
    this.state = 'playing';
    if (this.auto) {
      const t = nowMs();
      this.introAt = t + 200;
      this.autoAt = t + (this.intro ? INTRO_MS : 700);
    }
    try {
      if (!this.mute && this.audio.loadTrack) this.audio.loadTrack('assets/sfx/cheer.mp3'); // 끝날 때 환호 (미리 받아 둠)
    } catch {}
    this._loop();
  }

  /** 음 n 이 곡에서 몇 초인지 */
  _noteT(n) {
    return ((n.bar * 16 + n.step) * 60) / (this.level.bpm * this.speed) / 4;
  }

  /** 🎬 자동 연주: 멜로디 박자대로 맞는 패드를 누름 (소리가 곧 노래) */
  _autoStep(now) {
    const first = this.cells[0] && this.cells[0].notes[0];
    if (!first || this.state !== 'playing') return;
    const t0 = this._noteT(first);
    const go = this.autoAt + this.countIn * this.beat * 1000; // 첫 탭 시각
    for (let guard = 0; guard < 64 && this.state === 'playing'; guard++) {
      const c = this.cells[this.idx];
      if (!c) break;
      const at = this.beat ? go + this.taps * this.beat * 1000 : this.autoAt + (this._noteT(c.notes[c.got]) - t0) * 1000;
      if (at > now) break;
      if (this.maxSec && c.got === 0 && at - go > this.maxSec * 1000) {
        this._finish(now, false);
        break;
      }
      this.fingerAt[c.pad] = at;
      this.tap(c.pad, at);
    }
  }

  _loop() {
    cancelAnimationFrame(this.raf);
    const step = () => {
      if (this.dead || (this.state !== 'playing' && this.state !== 'over')) return;
      this._draw(nowMs());
      this.raf = requestAnimationFrame(step);
    };
    this.raf = requestAnimationFrame(step);
  }

  /** 걸린 시간(초) — 첫 터치부터, 멈춘 동안은 빼고 */
  elapsed(now = nowMs()) {
    return (this.used + (this.t0 ? now - this.t0 : 0)) / 1000;
  }

  pause() {
    if (this.state !== 'playing') return false;
    this.wasRunning = !!this.t0;
    if (this.t0) {
      this.used += nowMs() - this.t0;
      this.t0 = 0;
    }
    cancelAnimationFrame(this.raf);
    this.state = 'paused';
    return true;
  }

  resume() {
    if (this.state !== 'paused') return;
    if (this.wasRunning) this.t0 = nowMs();
    this.state = 'playing';
    this.lastNow = 0;
    this._loop();
  }

  stop() {
    this.dead = true;
    cancelAnimationFrame(this.raf);
    if (this.state !== 'over') this.state = 'stopped';
    const c = this.canvas;
    if (!c.removeEventListener) return;
    c.removeEventListener('pointerdown', this._onDown);
    for (const ev of ['touchstart', 'touchmove', 'touchend']) c.removeEventListener(ev, this._onTouch);
  }

  resize() {
    const c = this.canvas;
    this.W = c.clientWidth || window.innerWidth;
    this.H = c.clientHeight || window.innerHeight;
    // 🎬 영상은 1080 너비로 선명하게
    const dpr = this.optDpr || (this.reel ? clamp(1080 / this.W, 1, 3) : Math.min(2, window.devicePixelRatio || 1));
    this.dpr = dpr;
    c.width = Math.round(this.W * dpr);
    c.height = Math.round(this.H * dpr);
    this.g.setTransform(dpr, 0, 0, dpr, 0, 0);
    this._layout();
    this.sprites.clear();
    this.bg = null;
    if (this.state === 'paused') this._draw(nowMs());
  }

  _layout() {
    const { W, H } = this;
    this.topPad = this.reel ? H * 0.075 : 0; // 🎬 위 문구 자리
    this.hudH = Math.max(54, H * 0.085);
    this.padTop = H * (this.reel ? 0.69 : 0.7);
    const side = Math.max(12, W * 0.04);
    const gridTop = this.topPad + this.hudH + H * 0.035;
    const gridH = this.padTop - gridTop - H * 0.055;
    this.gapPx = Math.max(6, W * 0.024);
    this.cell = Math.min((W - side * 2 - 20 - this.gapPx * (PAD_COLS - 1)) / PAD_COLS, (gridH - this.gapPx * 3) / 4.4);
    this.gridW = this.cell * PAD_COLS + this.gapPx * (PAD_COLS - 1);
    this.gridX = (W - this.gridW) / 2;
    this.gridTop = gridTop;
    this.gridH = gridH;
    this.rowH = this.cell + this.gapPx;
    const pg = Math.max(10, W * 0.04);
    const pw = (W - side * 2 - pg * 2) / 3;
    const bottom = H * (this.reel ? 0.935 : 0.97);
    const ph = Math.min(pw * 1.12, bottom - this.padTop - H * 0.02);
    const d = ph * 0.09;
    const fh = ph - d;
    this.pads = PADS.map((p, i) => ({ ...p, x: side + i * (pw + pg), y: this.padTop + (bottom - this.padTop - ph) * 0.5, w: pw, h: ph, fh, d }));
  }

  // ---------- 입력 ----------
  _down(e) {
    e.preventDefault();
    if (this.state !== 'playing' || this.auto) return;
    const r = this.canvas.getBoundingClientRect();
    const x = ((e.clientX - r.left) * this.W) / (r.width || this.W);
    const y = ((e.clientY - r.top) * this.H) / (r.height || this.H);
    if (y < this.padTop - this.H * 0.04) return; // 위 주사위 그림은 안 셈
    this.tap(clamp(Math.floor((x / this.W) * 3), 0, 2));
  }

  /** 패드 pad 누름 → 'ok' | 'miss' | null(끝난 뒤) (시험에서도 부름) */
  tap(pad, now = nowMs()) {
    const c = this.cells[this.idx];
    if (!c || this.state === 'over') return null;
    if (!this.t0) this.t0 = now;
    this.padPress[pad] = 1;
    if (c.pad !== pad) {
      this.miss++;
      this.combo = 0;
      this.shakeAt = now;
      this.missAt = now;
      this.padFx[pad] = { at: now, ok: false };
      this._sound(null, pad);
      this._buzz(35);
      return 'miss';
    }
    // 맞는 패드: 눈 하나 채움 → 눈을 다 채우면 다음 주사위
    const n = c.notes[c.got];
    this.orbs.push({ pad, cell: this.idx, k: c.got, at: now });
    c.got++;
    c.pipAt = now;
    this.taps++;
    this.combo++;
    this.comboAt = now;
    if (this.combo % 10 === 0) this.burst = { n: this.combo, at: now };
    this.maxCombo = Math.max(this.maxCombo, this.combo);
    this.padFx[pad] = { at: now, ok: true };
    this._padSparks(pad);
    this._sound(n, pad);
    if (c.got < c.need) return 'pip';
    c.done = true;
    c.at = now;
    this.idx++;
    if (this.idx % PAD_COLS === 0 || this.idx >= this.cells.length) this.rowFx = { row: Math.floor((this.idx - 1) / PAD_COLS), at: now + FLY + FLIP };
    if (this.idx >= this.cells.length) this._finish(now);
    return 'ok';
  }

  _buzz(ms) {
    try {
      if (typeof navigator !== 'undefined' && navigator.vibrate) navigator.vibrate(ms);
    } catch {}
  }

  /** 맞으면 패드 드럼 + 멜로디 음(c = 음) + 화음 + 왼손, 틀리면 드럼만 */
  _sound(c, pad) {
    const a = this.audio;
    if (this.mute) return;
    try {
      const t = a.ctx.currentTime;
      a.playLane(PADS[pad].lane, t);
      if (!c) return;
      const song = this.level.song;
      const dur = this.beat ? Math.min(0.9, Math.max(0.2, this.beat * 0.95)) : Math.min(1.2, Math.max(0.22, (c.len * 60) / (this.level.bpm * this.speed) / 4));
      if (a.piano) a.pianoNote(t, c.midi, dur, 0.9, a.sfxBus);
      else a.lead(t, c.midi, dur, a.sfxBus);
      for (const h of pianoHarmony(song, c.bar, c.step, c.midi, c.len >= 4)) a.pianoOr('lead', t, h, dur, a.sfxBus, 0.45);
      const lh = pianoLeftHand(song, c.bar, c.step - (c.step % 4));
      if (lh) a.pianoOr('lead', t, lh.midi, Math.max(dur, 0.5), a.sfxBus, lh.vel);
    } catch {}
  }

  result() {
    const time = Math.round(this.elapsed(this.endAt) * 10) / 10;
    const timeMs = Math.round(this.elapsed(this.endAt) * 1000);
    return {
      time,
      timeMs,
      rec: padRecMs(timeMs, this.miss),
      cells: this.cells.length,
      taps: this.taps,
      miss: this.miss,
      maxCombo: this.maxCombo,
      stars: padStars(this.miss),
      grade: padGrade(this.miss),
      full: this.miss === 0,
      speed: time > 0 ? this.taps / time : 0,
      diff: this.diff,
      complete: this.complete !== false,
      done: this.idx,
    };
  }

  _finish(now, complete = true) {
    this.endAt = now;
    this.complete = complete;
    this.state = 'over';
    if (typeof requestAnimationFrame === 'undefined') return this.onEnd(this.result());
    // 🎉 끝 축하 (2026-11-29 사용자 '마지막에 환호 소리 + 위에서 많이 떨어지게·코인도'): 다 채웠을 때 + 영상이 시간 다 돼 끝날 때
    if (complete || this.reel) this.confettiAt = now + (complete ? FLY + FLIP : 120);
    // 마지막 주사위가 굴러 내려앉고 주사위 꽃가루가 쏟아지는 게 보이게 조금 뒤에
    let wait = complete ? 1700 : this.reel ? 1300 : 500;
    const e = this.reel && this.reel.end;
    if (e && (e.big || e.sub)) {
      this.endCardAt = now + wait - 200; // 🎬 끝 문구 화면 3.8초
      wait += 3600;
    } else if (this.reel) wait += 300;
    setTimeout(() => {
      this.stop();
      this.onEnd(this.result());
    }, wait);
  }

  // ---------- 조각 (불꽃·먼지·글자·작은 주사위) ----------
  _part(o) {
    if (this.parts.length < 480) this.parts.push({ born: this.lastNow || nowMs(), life: 500, vx: 0, vy: 0, g: 0, ...o });
  }

  _sparks(x, y, color, n, speed, opt = {}) {
    for (let i = 0; i < n; i++) {
      const a = (opt.a0 ?? 0) + (opt.spread ?? Math.PI * 2) * (opt.spread ? Math.random() : i / n + Math.random() * 0.2);
      const v = speed * (0.55 + Math.random() * 0.6);
      this._part({ kind: 'spark', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: opt.g ?? 600, color, size: (opt.size ?? 3) * (0.7 + Math.random() * 0.6), life: opt.life ?? 420 + Math.random() * 200 });
    }
  }

  _padSparks(pad) {
    const p = this.pads && this.pads[pad];
    if (!p) return;
    this._sparks(p.x + p.w / 2, p.y + p.fh * 0.12, mix(p.color, '#ffffff', 0.45), 7, 260, { a0: -Math.PI * 0.92, spread: Math.PI * 0.84, size: 3.2, g: 900 });
  }

  _updateParts(dt) {
    const s = dt / 1000;
    const t = this.lastNow;
    this.parts = this.parts.filter((p) => {
      if (t - p.born > p.life) return false;
      p.vy += p.g * s;
      p.x += p.vx * s;
      p.y += p.vy * s;
      if (p.spin) p.rot += p.spin * s;
      return true;
    });
  }

  _drawParts(now, front) {
    const { g } = this;
    for (const p of this.parts) {
      if (!!p.front !== front) continue;
      const k = clamp((now - p.born) / p.life, 0, 1);
      if (p.kind === 'spark') {
        g.globalCompositeOperation = 'lighter';
        g.globalAlpha = 1 - k;
        g.fillStyle = p.color;
        g.beginPath();
        g.arc(p.x, p.y, p.size * (1 - k * 0.6), 0, Math.PI * 2);
        g.fill();
        g.globalCompositeOperation = 'source-over';
      } else if (p.kind === 'ring') {
        g.globalAlpha = (1 - k) * (p.alpha ?? 0.9);
        g.strokeStyle = p.color;
        g.lineWidth = (p.width ?? 4) * (1 - k) + 0.5;
        const w = p.w * (1 + ease(k) * (p.grow ?? 0.5));
        const h = p.h * (1 + ease(k) * (p.grow ?? 0.5));
        rr(g, p.x - w / 2, p.y - h / 2, w, h, Math.min(w, h) * (p.round ?? 0.22));
        g.stroke();
      } else if (p.kind === 'dust') {
        g.globalAlpha = 0.16 * (1 - k) * (1 - k);
        g.fillStyle = '#e8ecff';
        g.beginPath();
        g.arc(p.x, p.y, p.w * (0.5 + ease(k) * 0.7), 0, Math.PI * 2);
        g.fill();
      } else if (p.kind === 'text') {
        const pop = k < 0.18 ? 0.6 + (k / 0.18) * 0.55 : 1.15 - Math.min(0.15, (k - 0.18) * 0.6);
        g.globalAlpha = k < 0.7 ? 1 : 1 - (k - 0.7) / 0.3;
        g.save();
        g.translate(p.x, p.y - ease(k) * (p.rise ?? 24));
        g.scale(pop, pop);
        g.font = font(p.size);
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.lineWidth = p.size * 0.16;
        g.lineJoin = 'round';
        g.strokeStyle = p.stroke || 'rgba(20,16,50,0.85)';
        g.strokeText(p.text, 0, 0);
        g.fillStyle = p.color;
        g.fillText(p.text, 0, 0);
        g.restore();
      } else if (p.kind === 'coin') {
        // 🪙 빙글빙글 도는 금화 (옆에서 보면 얇아짐)
        g.globalAlpha = k < 0.85 ? 1 : 1 - (k - 0.85) / 0.15;
        const r = p.size;
        const sx = Math.abs(Math.cos(p.rot)) * 0.9 + 0.1;
        g.save();
        g.translate(p.x, p.y);
        g.scale(sx, 1);
        g.fillStyle = '#b86e00';
        g.beginPath();
        g.arc(0, r * 0.14, r, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = '#ffcb3a';
        g.beginPath();
        g.arc(0, 0, r, 0, Math.PI * 2);
        g.fill();
        g.strokeStyle = '#fff0a0';
        g.lineWidth = r * 0.16;
        g.beginPath();
        g.arc(0, 0, r * 0.62, 0, Math.PI * 2);
        g.stroke();
        g.fillStyle = 'rgba(255,255,255,0.75)';
        g.beginPath();
        g.arc(-r * 0.36, -r * 0.38, r * 0.2, 0, Math.PI * 2);
        g.fill();
        g.restore();
      } else if (p.kind === 'cube') {
        g.globalAlpha = k < 0.8 ? 1 : 1 - (k - 0.8) / 0.2;
        g.save();
        g.translate(p.x, p.y);
        g.rotate(p.rot);
        g.scale(1, Math.abs(Math.cos(p.rot * 1.7)) * 0.7 + 0.3);
        const s = p.size;
        g.fillStyle = p.deep;
        rr(g, -s / 2, -s / 2 + s * 0.12, s, s, s * 0.24);
        g.fill();
        g.fillStyle = p.color;
        rr(g, -s / 2, -s / 2, s, s, s * 0.24);
        g.fill();
        g.fillStyle = 'rgba(255,255,255,0.35)';
        rr(g, -s / 2 + s * 0.12, -s / 2 + s * 0.08, s * 0.76, s * 0.3, s * 0.14);
        g.fill();
        g.fillStyle = '#ffffff';
        for (const [dx, dy] of PIPS[p.pips - 1]) {
          g.beginPath();
          g.arc(dx * s * 0.3, dy * s * 0.3, s * (p.pips === 1 ? 0.13 : 0.1), 0, Math.PI * 2);
          g.fill();
        }
        g.restore();
      }
      g.globalAlpha = 1;
    }
  }

  // ---------- 그림 조각 (미리 그려 두고 붙임) ----------
  _sprite(key, w, h, draw) {
    let c = this.sprites.get(key);
    if (c) return c;
    c = document.createElement('canvas');
    const dpr = this.dpr || 1;
    c.width = Math.max(1, Math.ceil(w * dpr));
    c.height = Math.max(1, Math.ceil(h * dpr));
    const g = c.getContext('2d');
    g.scale(dpr, dpr);
    draw(g);
    this.sprites.set(key, c);
    return c;
  }

  /** 주사위 윗면 (w×h, 둥근 r). 가운데가 밝고 가장자리로 갈수록 어두운 둥근 모서리 + 위쪽 빛 */
  _faceSprite(w, h, pal) {
    const m = 2;
    const r = Math.min(w, h) * 0.2;
    return this._sprite(`f:${pal.face}:${w | 0}:${h | 0}`, w + m * 2, h + m * 2, (g) => {
      g.translate(m, m);
      const fg = g.createRadialGradient(w * 0.38, h * 0.3, 0, w * 0.5, h * 0.48, Math.max(w, h) * 0.78);
      fg.addColorStop(0, pal.hi);
      fg.addColorStop(0.55, pal.face);
      fg.addColorStop(1, pal.edge);
      g.fillStyle = fg;
      rr(g, 0, 0, w, h, r);
      g.fill();
      // 평평한 가운데 판 (모서리는 둥글게 깎인 것처럼)
      const ins = Math.min(w, h) * 0.075;
      const pg = g.createLinearGradient(0, ins, 0, h - ins);
      pg.addColorStop(0, 'rgba(255,255,255,0.16)');
      pg.addColorStop(1, 'rgba(0,0,0,0.04)');
      g.fillStyle = pg;
      rr(g, ins, ins, w - ins * 2, h - ins * 2, r * 0.7);
      g.fill();
      // 테두리 빛
      const hl = g.createLinearGradient(0, 0, 0, h);
      hl.addColorStop(0, 'rgba(255,255,255,0.85)');
      hl.addColorStop(0.35, 'rgba(255,255,255,0)');
      hl.addColorStop(1, 'rgba(0,0,0,0.12)');
      g.strokeStyle = hl;
      g.lineWidth = 1.5;
      rr(g, 0.75, 0.75, w - 1.5, h - 1.5, r);
      g.stroke();
      // 반짝 (왼쪽 위)
      g.fillStyle = 'rgba(255,255,255,0.32)';
      g.beginPath();
      g.ellipse(w * 0.27, h * 0.17, w * 0.17, h * 0.06, -0.35, 0, Math.PI * 2);
      g.fill();
    });
  }

  /** 주사위 옆면 (아래로 보이는 두께) */
  _sideSprite(w, h, pal) {
    const m = 2;
    const r = Math.min(w, h) * 0.2;
    return this._sprite(`s:${pal.side}:${w | 0}:${h | 0}`, w + m * 2, h + m * 2, (g) => {
      g.translate(m, m);
      const sg = g.createLinearGradient(0, h * 0.5, 0, h);
      sg.addColorStop(0, pal.side);
      sg.addColorStop(1, pal.sideDark);
      g.fillStyle = sg;
      rr(g, 0, 0, w, h, r);
      g.fill();
    });
  }

  /** 눈 하나: 'ink'(상아 주사위에 파인 색 눈) · 'paint'(색 주사위의 하얀 눈) · 'gold'(채운 눈, 빛남) */
  _pipSprite(kind, color, r) {
    const m = kind === 'gold' ? r * 1.6 : 2;
    const S = (r + m) * 2;
    return this._sprite(`p:${kind}:${color}:${r.toFixed(1)}`, S, S, (g) => {
      g.translate(S / 2, S / 2);
      if (kind === 'gold') {
        const gl = g.createRadialGradient(0, 0, r * 0.5, 0, 0, r + m);
        gl.addColorStop(0, 'rgba(255,214,80,0.75)');
        gl.addColorStop(1, 'rgba(255,190,40,0)');
        g.fillStyle = gl;
        g.beginPath();
        g.arc(0, 0, r + m, 0, Math.PI * 2);
        g.fill();
        const cg = g.createRadialGradient(-r * 0.3, -r * 0.35, 0, 0, 0, r);
        cg.addColorStop(0, '#fffbe2');
        cg.addColorStop(0.45, '#ffd84a');
        cg.addColorStop(1, '#e89a0c');
        g.fillStyle = cg;
        g.beginPath();
        g.arc(0, 0, r * 1.08, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = 'rgba(255,255,255,0.9)';
        g.beginPath();
        g.arc(-r * 0.32, -r * 0.36, r * 0.22, 0, Math.PI * 2);
        g.fill();
        return;
      }
      const base = kind === 'paint' ? '#ffffff' : color;
      g.fillStyle = base;
      g.beginPath();
      g.arc(0, 0, r, 0, Math.PI * 2);
      g.fill();
      // 파인 그림자 (위쪽이 어두움)
      g.save();
      g.beginPath();
      g.arc(0, 0, r, 0, Math.PI * 2);
      g.clip();
      const sh = g.createLinearGradient(0, -r, 0, r * 0.4);
      sh.addColorStop(0, kind === 'paint' ? 'rgba(0,0,0,0.32)' : 'rgba(0,0,0,0.5)');
      sh.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = sh;
      g.fillRect(-r, -r, r * 2, r * 2);
      g.restore();
      // 아래 가장자리에 빛
      g.strokeStyle = kind === 'paint' ? 'rgba(255,255,255,0.55)' : 'rgba(255,255,255,0.75)';
      g.lineWidth = Math.max(1, r * 0.16);
      g.beginPath();
      g.arc(0, 0, r * 1.02, Math.PI * 0.15, Math.PI * 0.85);
      g.stroke();
    });
  }

  _shadowSprite(w) {
    const h = w * 0.5;
    return this._sprite(`sh:${w | 0}`, w, h, (g) => {
      const sg = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
      sg.addColorStop(0, 'rgba(0,0,10,0.55)');
      sg.addColorStop(0.6, 'rgba(0,0,10,0.25)');
      sg.addColorStop(1, 'rgba(0,0,10,0)');
      g.fillStyle = sg;
      g.save();
      g.scale(1, 0.5);
      g.beginPath();
      g.arc(w / 2, w / 2, w / 2, 0, Math.PI * 2);
      g.fill();
      g.restore();
    });
  }

  _img(c, x, y, w, h) {
    this.g.drawImage(c, x, y, w, h);
  }

  /**
   * 주사위 하나 그리기. (0,0) = 칸 가운데 (변환은 부르는 쪽에서), f = 면 크기
   * o = { pal, pips, pipKind, pipColor, lit(빛나는 눈 수), sy(세로 눌림 0~1), red }
   */
  _die(f, o) {
    const { g } = this;
    const d = f * DEPTH;
    const top = -(f + d) / 2;
    const sy = o.sy ?? 1;
    g.save();
    g.scale(1, sy);
    const side = this._sideSprite(f, f, o.pal);
    this._img(side, -f / 2 - 2, top + d - 2, f + 4, f + 4);
    const face = this._faceSprite(f, f, o.pal);
    this._img(face, -f / 2 - 2, top - 2, f + 4, f + 4);
    if (o.red) {
      g.globalAlpha = o.red;
      g.fillStyle = '#ff3b55';
      rr(g, -f / 2, top, f, f, f * 0.2);
      g.fill();
      g.globalAlpha = 1;
    }
    // 눈
    const R = f * PIP_R;
    const pr = R * (o.pips === 1 ? 0.4 : 0.3);
    const cy = top + f / 2;
    (PIPS[o.pips - 1] || PIPS[0]).forEach(([dx, dy], k) => {
      const lit = k < (o.lit || 0);
      const kind = lit ? 'gold' : o.pipKind;
      const r = lit ? pr * (1 + 0.25 * (o.litPop?.[k] || 0)) : pr;
      const sp = this._pipSprite(kind, o.pipColor || INK, Math.round(pr * 2) / 2);
      const m = (sp.width / (this.dpr || 1) - pr * 2) / 2;
      const sc = r / pr;
      const S = (pr + m) * 2 * sc;
      this._img(sp, dx * R - S / 2, cy + dy * R - S / 2, S, S);
    });
    g.restore();
  }

  // ---------- 그리기 ----------
  _bgSprite() {
    if (this.bg) return this.bg;
    const { W, H } = this;
    this.bg = this._sprite('bg', W, H, (g) => {
      const base = g.createRadialGradient(W / 2, H * 0.36, 0, W / 2, H * 0.45, H * 0.85);
      base.addColorStop(0, '#1d8a5a');
      base.addColorStop(0.5, '#0f5a3a');
      base.addColorStop(1, '#05281a');
      g.fillStyle = base;
      g.fillRect(0, 0, W, H);
      // 펠트 결 (작은 점)
      let seed = 7;
      const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
      for (let i = 0; i < (W * H) / 260; i++) {
        g.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.08)';
        g.fillRect(rnd() * W, rnd() * H, 1, 1);
      }
      // 위 정보 줄
      const hud = g.createLinearGradient(0, 0, 0, this.hudH);
      hud.addColorStop(0, 'rgba(0,0,0,0.35)');
      hud.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = hud;
      g.fillRect(0, 0, W, this.hudH);
      // 주사위 판 (안쪽이 움푹)
      const tx = this.gridX - 12;
      const ty = this.gridTop - 12;
      const tw = this.gridW + 24;
      const th = this.gridH + 16;
      g.fillStyle = 'rgba(255,255,255,0.07)';
      rr(g, tx - 3, ty - 3, tw + 6, th + 7, 25);
      g.fill();
      const tg = g.createLinearGradient(0, ty, 0, ty + th);
      tg.addColorStop(0, '#06301e');
      tg.addColorStop(1, '#0b432a');
      g.fillStyle = tg;
      rr(g, tx, ty, tw, th, 22);
      g.fill();
      g.save();
      rr(g, tx, ty, tw, th, 22);
      g.clip();
      const ish = g.createLinearGradient(0, ty, 0, ty + 26);
      ish.addColorStop(0, 'rgba(0,0,0,0.55)');
      ish.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = ish;
      g.fillRect(tx, ty, tw, 26);
      g.restore();
      g.strokeStyle = 'rgba(255,255,255,0.1)';
      g.lineWidth = 1;
      rr(g, tx - 2.5, ty - 2.5, tw + 5, th + 6, 24);
      g.stroke();
      // 패드가 놓인 탁자
      const py = this.padTop - this.H * 0.012;
      const pt = g.createLinearGradient(0, py, 0, H);
      pt.addColorStop(0, 'rgba(0,0,0,0.22)');
      pt.addColorStop(1, 'rgba(0,0,0,0.45)');
      g.fillStyle = pt;
      g.fillRect(0, py, W, H - py);
      g.fillStyle = 'rgba(255,255,255,0.08)';
      g.fillRect(0, py, W, 1);
      // 패드 그림자
      for (const p of this.pads) {
        const sh = g.createRadialGradient(p.x + p.w / 2, p.y + p.h, 0, p.x + p.w / 2, p.y + p.h, p.w * 0.62);
        sh.addColorStop(0, 'rgba(0,0,0,0.5)');
        sh.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = sh;
        g.fillRect(p.x - p.w * 0.2, p.y + p.h * 0.6, p.w * 1.4, p.h * 0.6);
      }
    });
    return this.bg;
  }

  _draw(now) {
    const { g, W, H } = this;
    const dt = this.lastNow ? clamp(now - this.lastNow, 0, 50) : 16;
    this.lastNow = now;
    if (this.auto) this._autoStep(now);
    else if (this.maxSec && this.state === 'playing' && this.elapsed(now) > this.maxSec && this.cells[this.idx] && !this.cells[this.idx].got) this._finish(now, false);
    this._img(this._bgSprite(), 0, 0, W, H);
    // 지금 줄이 위에서 두 번째에 오게 (처음 줄은 맨 위)
    const want = clamp(Math.floor(this.idx / PAD_COLS) - this.focusRow, 0, Math.max(0, this.rows - 3));
    this.scroll += (want - this.scroll) * (1 - Math.pow(0.75, dt / 16.7));
    if (Math.abs(want - this.scroll) < 0.002) this.scroll = want;
    this._updateParts(dt);
    if (this.confettiAt && now >= this.confettiAt && !this.confettiDone) this._confetti(now);
    if (this.rainUntil && now < this.rainUntil) this._rain(dt);
    this._drawGrid(now);
    this._drawParts(now, false);
    this._drawOrbs(now);
    this._drawPads(now);
    this._drawHud(now);
    this._drawParts(now, true);
    // 틀리면 가장자리가 잠깐 빨갛게
    const mk = (now - this.missAt) / 320;
    if (mk < 1) {
      const vg = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.75);
      vg.addColorStop(0, 'rgba(255,40,70,0)');
      vg.addColorStop(1, `rgba(255,40,70,${0.35 * (1 - mk)})`);
      g.fillStyle = vg;
      g.fillRect(0, 0, W, H);
    }
    const endCard = this.endCardAt && now >= this.endCardAt;
    if (this.intro && this.state === 'playing') this._drawIntro(now);
    if (this.countIn && this.auto && this.state === 'playing') this._drawCountIn(now);
    if (this.reel) this._drawReel(now, endCard);
    if (endCard) this._drawReelEnd(now);
  }

  /** 칸 i 의 가운데 (화면 좌표, 지금 스크롤 기준) */
  _cellXY(i) {
    const r = Math.floor(i / PAD_COLS);
    return {
      x: this.gridX + (i % PAD_COLS) * (this.cell + this.gapPx) + this.cell / 2,
      y: this.gridTop + (r - this.scroll) * this.rowH + this.cell / 2,
    };
  }

  _drawGrid(now) {
    const { g, cell } = this;
    const f = cell * 0.9;
    const lifted = []; // 판 밖으로 튀어나와도 되는 것 (지금 주사위·굴러가는 주사위)
    g.save();
    rr(g, this.gridX - 12, this.gridTop - 10, this.gridW + 24, this.gridH + 14, 22);
    g.clip();
    const r0 = Math.max(0, Math.floor(this.scroll) - 1);
    const r1 = Math.min(this.rows, Math.ceil(this.scroll + this.gridH / this.rowH) + 1);
    const sock = this._sprite(`sock:${cell | 0}`, cell + 4, cell + 4, (s) => {
      s.translate(2, 2);
      s.fillStyle = 'rgba(0,0,0,0.3)';
      rr(s, 0, 0, cell, cell, cell * 0.22);
      s.fill();
      s.save();
      rr(s, 0, 0, cell, cell, cell * 0.22);
      s.clip();
      const ig = s.createLinearGradient(0, 0, 0, cell * 0.3);
      ig.addColorStop(0, 'rgba(0,0,0,0.4)');
      ig.addColorStop(1, 'rgba(0,0,0,0)');
      s.fillStyle = ig;
      s.fillRect(0, 0, cell, cell * 0.3);
      s.restore();
      s.strokeStyle = 'rgba(255,255,255,0.07)';
      s.lineWidth = 1;
      rr(s, 0.5, 1, cell - 1, cell - 0.5, cell * 0.22);
      s.stroke();
    });
    for (let i = r0 * PAD_COLS; i < Math.min(this.cells.length, r1 * PAD_COLS); i++) {
      const c = this.cells[i];
      const { x: cx, y: cy } = this._cellXY(i);
      if (cy - cell / 2 > this.gridTop + this.gridH + 4 || cy + cell / 2 < this.gridTop - 10) continue;
      this._img(sock, cx - cell / 2 - 2, cy - cell / 2 - 2, cell + 4, cell + 4);
      const cur = i === this.idx && this.state !== 'over';
      const rolling = c.done && now - c.at < FLY + FLIP + LAND;
      // 판 위로 밀려 올라간 줄은 판 안에서만 (정보 줄을 가리지 않게)
      if ((cur || rolling) && cy - cell / 2 > this.gridTop - 4) {
        lifted.push(i);
        continue;
      }
      this._drawCell(i, cx, cy, f, now);
    }
    g.restore();
    // 아래 끝은 판 색으로 흐리게
    const y0 = this.gridTop + this.gridH - this.rowH * 0.55;
    const y1 = this.gridTop + this.gridH + 4;
    const lg = g.createLinearGradient(0, y0, 0, y1);
    lg.addColorStop(0, 'rgba(11,67,42,0)');
    lg.addColorStop(1, 'rgba(11,67,42,0.96)');
    g.fillStyle = lg;
    g.fillRect(this.gridX - 10, y0, this.gridW + 20, y1 - y0);
    // 줄 하나 다 채우면 빛이 왼쪽→오른쪽으로 쓸고 지나감
    const rf = this.rowFx;
    if (rf && now >= rf.at && now - rf.at < 420) {
      const k = (now - rf.at) / 420;
      const ry = this.gridTop + (rf.row - this.scroll) * this.rowH;
      const sx = this.gridX - cell + (this.gridW + cell * 2) * ease(k);
      g.save();
      rr(g, this.gridX - 4, ry - 4, this.gridW + 8, cell + 8, cell * 0.24);
      g.clip();
      g.globalCompositeOperation = 'lighter';
      const sg = g.createLinearGradient(sx - cell, 0, sx + cell * 0.4, 0);
      sg.addColorStop(0, 'rgba(255,255,255,0)');
      sg.addColorStop(0.7, `rgba(255,255,255,${0.45 * (1 - k)})`);
      sg.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = sg;
      g.fillRect(sx - cell, ry - 4, cell * 1.4, cell + 8);
      g.restore();
    }
    for (const i of lifted) {
      const { x, y } = this._cellXY(i);
      this._drawCell(i, x, y, f, now);
    }
    // 시작 전 안내 · 10콤보마다 크게
    const ty = this.padTop - this.H * 0.04;
    const b = this.burst;
    if (b && now - b.at < 900) {
      const k = (now - b.at) / 900;
      const pop = k < 0.15 ? 0.5 + (k / 0.15) * 0.7 : 1.2 - Math.min(0.2, (k - 0.15) * 0.8);
      g.save();
      g.globalAlpha = k < 0.7 ? 1 : 1 - (k - 0.7) / 0.3;
      g.translate(this.W / 2, ty);
      g.scale(pop, pop);
      g.font = font(Math.min(30, this.W * 0.07));
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.lineJoin = 'round';
      g.lineWidth = 6;
      g.strokeStyle = 'rgba(40,20,70,0.9)';
      g.strokeText(`${b.n} COMBO!`, 0, 0);
      const tg = g.createLinearGradient(0, -14, 0, 14);
      tg.addColorStop(0, '#fff6c2');
      tg.addColorStop(1, '#ffb52e');
      g.fillStyle = tg;
      g.fillText(`${b.n} COMBO!`, 0, 0);
      g.restore();
    } else if (this.idx === 0 && !this.miss && !this.intro) {
      g.fillStyle = 'rgba(255,255,255,0.85)';
      g.font = font(Math.min(20, this.W * 0.045));
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText('같은 눈 패드를 눈 개수만큼 눌러요', this.W / 2, ty);
    }
  }

  /** 칸 하나: 아직 안 채운 상아 주사위 → (지금 것은 떠올라 숨쉼) → 눈 다 채우면 굴러 뒤집혀 색 주사위로 */
  _drawCell(i, cx, cy, f, now) {
    const { g, cell } = this;
    const c = this.cells[i];
    const p = PADS[c.pad];
    const ivory = { pal: this.hint ? { ...IVORY, edge: mix(IVORY.edge, p.color, 0.28) } : IVORY, pips: p.shape, pipKind: 'ink', pipColor: this.hint ? mix(p.color, '#000000', 0.12) : INK };
    const colored = { pal: diePal(p, 'color'), pips: p.shape, pipKind: 'paint' };
    // 눈이 날아와 닿은 뒤에야 노랗게 (날아오는 중인 눈은 아직)
    let lit = c.got;
    if (c.got && now - c.pipAt < FLY) lit = c.got - 1;
    const litPop = [];
    for (let k = 0; k < lit; k++) litPop[k] = k === lit - 1 ? Math.max(0, 1 - (now - c.pipAt - FLY) / 160) : 0;
    // 눈이 닿는 순간 반짝 불꽃
    if ((c.sparked || 0) < lit) {
      const R = f * PIP_R;
      const d = f * DEPTH;
      for (let k = c.sparked || 0; k < lit; k++) {
        const [dx, dy] = PIPS[p.shape - 1][k];
        this._sparks(cx + dx * R, cy - d / 2 + dy * R, '#ffd84a', 8, 170, { g: 250, size: 2.6, life: 380 });
      }
      c.sparked = lit;
    }
    const cur = i === this.idx && this.state !== 'over';
    if (cur) {
      // 지금 누를 주사위: 살짝 떠올라 숨쉼 + 밑에 빛
      const k = 0.5 + 0.5 * Math.sin(now / 170);
      const lift = cell * (0.06 + 0.025 * k);
      const glow = this.hint ? p.color : '#ffffff';
      g.save();
      g.globalCompositeOperation = 'lighter';
      for (let j = 0; j < 3; j++) {
        g.strokeStyle = rgba(glow, (0.32 - j * 0.09) * (0.7 + 0.3 * k));
        g.lineWidth = 3 + j * 4;
        rr(g, cx - cell / 2 - 1, cy - cell / 2 - 1, cell + 2, cell + 2, cell * 0.24);
        g.stroke();
      }
      g.restore();
      const sh = this._shadowSprite(f * 1.1);
      this._img(sh, cx - f * 0.55, cy + f * 0.42 - f * 0.25, f * 1.1, f * 0.55);
      const shake = now - this.shakeAt;
      const bad = shake < 280;
      const sx = bad ? Math.sin(shake / 20) * cell * 0.08 * (1 - shake / 280) : 0;
      const pipPop = c.got && now - c.pipAt >= FLY ? Math.max(0, 1 - (now - c.pipAt - FLY) / 140) : 0;
      g.save();
      g.translate(cx + sx, cy - lift);
      g.rotate(bad ? Math.sin(shake / 26) * 0.08 * (1 - shake / 280) : Math.sin(now / 340) * 0.025);
      g.scale(1 + pipPop * 0.08, 1 + pipPop * 0.08);
      this._die(f, { ...ivory, lit, litPop, red: bad ? 0.45 * (1 - shake / 280) : 0 });
      g.restore();
      return;
    }
    if (c.done) {
      const t = now - c.at - FLY;
      if (t < 0) {
        // 마지막 눈이 날아가는 중
        g.save();
        g.translate(cx, cy - cell * 0.07);
        this._die(f, { ...ivory, lit, litPop });
        g.restore();
        return;
      }
      if (t < FLIP) {
        // 굴러 뒤집힘: 상아 면이 눕고 → 색 면이 일어섬
        const k = t / FLIP;
        const lift = Math.sin(Math.PI * k) * cell * 0.32 + cell * 0.07 * (1 - k);
        const sh = this._shadowSprite(f * 1.1);
        const ss = 1 - Math.sin(Math.PI * k) * 0.3;
        g.globalAlpha = 0.6 + 0.4 * (1 - Math.sin(Math.PI * k));
        this._img(sh, cx - f * 0.55 * ss, cy + f * 0.42 - f * 0.25 * ss, f * 1.1 * ss, f * 0.55 * ss);
        g.globalAlpha = 1;
        g.save();
        g.translate(cx, cy - lift);
        g.rotate((k - 0.5) * 0.3);
        const sy = Math.max(0.05, Math.abs(Math.cos(Math.PI * k)));
        if (k < 0.5) this._die(f, { ...ivory, lit: c.need, sy });
        else this._die(f, { ...colored, sy });
        g.restore();
        return;
      }
      // 내려앉음: 찌그러졌다 펴짐 + 먼지·불꽃 (한 번)
      const j = Math.min(1, (t - FLIP) / LAND);
      if (!c.landed) {
        c.landed = true;
        if (cy - cell / 2 < this.gridTop - 4) return this._drawCell(i, cx, cy, f, now); // 판 위로 밀려난 줄은 조용히
        for (const sgn of [-1, 1]) for (let q = 0; q < 3; q++) this._part({ kind: 'dust', x: cx + sgn * f * (0.3 + q * 0.08), y: cy + f * 0.44, vx: sgn * (60 + q * 40), vy: -12 - q * 8, w: f * (0.16 - q * 0.03), life: 340 + q * 40 });
        this._part({ kind: 'ring', x: cx, y: cy, w: cell, h: cell, color: mix(p.color, '#ffffff', 0.3), width: 5, grow: 0.45, life: 380 });
        this._sparks(cx, cy, mix(p.color, '#ffffff', 0.35), 12, 240, { g: 500, size: 3.2 });
        if (c.odd) {
          // 🎯 다른 주사위는 「딱!」 (2026-11-29 사용자)
          this._part({ kind: 'ring', x: cx, y: cy, w: cell, h: cell, color: '#ffffff', width: 6, grow: 1.1, life: 460 });
          this._sparks(cx, cy, '#fff3b0', 14, 380, { g: 400, size: 3.6, life: 520 });
          this._part({ kind: 'text', front: true, x: cx, y: cy - cell * 0.62, text: '딱!', size: cell * 0.5, color: mix(p.color, '#ffffff', 0.25), stroke: 'rgba(255,255,255,0.95)', life: 620, rise: cell * 0.3 });
        }
      }
      const e = Math.pow(1 - j, 2) * Math.cos(j * Math.PI * 1.5);
      g.save();
      g.translate(cx, cy + f * 0.5);
      g.scale(1 + 0.12 * e, 1 - 0.12 * e);
      g.translate(0, -f * 0.5);
      this._die(f, colored);
      g.restore();
      return;
    }
    // 아직 안 온 주사위
    g.save();
    g.translate(cx, cy);
    this._die(f, { ...ivory, lit });
    g.restore();
  }

  /** 패드에서 주사위 눈으로 날아가는 빛 */
  _drawOrbs(now) {
    const { g } = this;
    if (!this.pads) return;
    this.orbs = this.orbs.filter((o) => now - o.at < FLY);
    for (const o of this.orbs) {
      const k = ease(clamp((now - o.at) / FLY, 0, 1));
      const p = this.pads[o.pad];
      const c = this.cells[o.cell];
      const f = this.cell * 0.9;
      const { x: cx, y: cy } = this._cellXY(o.cell);
      const [dx, dy] = PIPS[PADS[c.pad].shape - 1][o.k];
      const tx = cx + dx * f * PIP_R;
      const ty = cy - this.cell * 0.08 + dy * f * PIP_R;
      const sx = p.x + p.w / 2;
      const sy = p.y + p.fh * 0.4;
      g.save();
      g.globalCompositeOperation = 'lighter';
      for (let j = 5; j >= 0; j--) {
        const kk = Math.max(0, k - j * 0.07);
        const x = sx + (tx - sx) * kk;
        const y = sy + (ty - sy) * kk - Math.sin(Math.PI * kk) * this.cell * 0.4;
        g.fillStyle = `rgba(255,220,110,${(1 - j / 6) * 0.7})`;
        g.beginPath();
        g.arc(x, y, (this.cell * 0.07) * (1 - j / 8), 0, Math.PI * 2);
        g.fill();
      }
      g.restore();
    }
  }

  _drawPads(now) {
    const { g } = this;
    const dt = this._padDt(now);
    for (const p of this.pads) {
      this.padPress[p.id] *= Math.pow(0.78, dt / 16.7);
      const k = this.padPress[p.id];
      const fx = this.padFx[p.id];
      const since = fx ? now - fx.at : 1e9;
      const bad = fx && !fx.ok && since < 320;
      const pal = diePal(p, 'color');
      const off = p.d * 0.8 * k;
      const r = p.w * 0.17;
      const side = this._sideSprite(p.w, p.fh, pal);
      this._img(side, p.x - 2, p.y + p.d - 2, p.w + 4, p.fh + 4);
      const face = this._faceSprite(p.w, p.fh, pal);
      this._img(face, p.x - 2, p.y + off - 2, p.w + 4, p.fh + 4);
      const fy = p.y + off;
      // 눌리면 면이 밝게
      if (k > 0.05) {
        g.save();
        g.globalCompositeOperation = 'lighter';
        g.globalAlpha = k * (bad ? 0 : 0.35);
        g.fillStyle = '#ffffff';
        rr(g, p.x, fy, p.w, p.fh, r);
        g.fill();
        g.restore();
      }
      if (bad) {
        const a = 1 - since / 320;
        g.globalAlpha = 0.55 * a;
        g.fillStyle = '#ff2448';
        rr(g, p.x, fy, p.w, p.fh, r);
        g.fill();
        g.globalAlpha = 1;
      }
      // 하얀 눈 (파인 모양) — 맞게 누르면 금빛으로 잠깐
      const cx = p.x + p.w / 2;
      const cy = fy + p.fh * 0.42;
      const R = Math.min(p.w, p.fh) * 0.27;
      const pr = R * (p.shape === 1 ? 0.4 : 0.3);
      const okLit = fx && fx.ok && since < 140;
      for (const [dx, dy] of PIPS[p.shape - 1]) {
        const sp = this._pipSprite(okLit ? 'gold' : 'paint', '#ffffff', Math.round(pr * 2) / 2);
        const m = (sp.width / (this.dpr || 1) - pr * 2) / 2;
        const S = (pr + m) * 2;
        this._img(sp, cx + dx * R - S / 2, cy + dy * R - S / 2, S, S);
      }
      g.font = font(Math.min(p.w, p.fh) * 0.16);
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillStyle = 'rgba(0,0,0,0.22)';
      g.fillText(p.name, cx, fy + p.fh * 0.85 + 1.5);
      g.fillStyle = 'rgba(255,255,255,0.95)';
      g.fillText(p.name, cx, fy + p.fh * 0.85);
      if (bad) {
        // 빨간 ✕
        const a = 1 - since / 320;
        const s = R * 0.9 * (1 + 0.3 * a);
        g.strokeStyle = `rgba(255,255,255,${a})`;
        g.lineWidth = 7 * a + 2;
        g.lineCap = 'round';
        g.beginPath();
        g.moveTo(cx - s, cy - s);
        g.lineTo(cx + s, cy + s);
        g.moveTo(cx + s, cy - s);
        g.lineTo(cx - s, cy + s);
        g.stroke();
        g.lineCap = 'butt';
      }
      // 🎬 자동 연주: 손끝이 톡 누르는 그림자
      const fa = now - this.fingerAt[p.id];
      if (this.auto && fa >= 0 && fa < 170) {
        const k = fa / 170;
        const fr = Math.min(p.w, p.fh) * (0.2 + 0.06 * (1 - k));
        g.save();
        g.globalAlpha = 0.5 * (1 - k);
        g.fillStyle = '#ffffff';
        g.beginPath();
        g.arc(cx + p.w * 0.12, cy + p.fh * 0.12, fr, 0, Math.PI * 2);
        g.fill();
        g.globalAlpha = 0.8 * (1 - k);
        g.strokeStyle = '#ffffff';
        g.lineWidth = 3;
        g.beginPath();
        g.arc(cx + p.w * 0.12, cy + p.fh * 0.12, fr * (1 + k * 0.8), 0, Math.PI * 2);
        g.stroke();
        g.restore();
      }
      // 퍼지는 고리 두 겹
      if (since < 360) {
        for (const lag of [0, 70]) {
          const t = since - lag;
          if (t < 0) continue;
          const a = 1 - t / (360 - lag);
          if (a <= 0) continue;
          const sp = ease(t / 360) * p.w * 0.22;
          g.strokeStyle = fx.ok ? rgba(mix(p.color, '#ffffff', 0.6), a) : `rgba(255,80,100,${a})`;
          g.lineWidth = 4 * a + 1;
          rr(g, p.x - sp, fy - sp, p.w + sp * 2, p.fh + sp * 2, r + sp);
          g.stroke();
        }
      }
    }
  }

  _padDt(now) {
    const dt = this._padLast ? clamp(now - this._padLast, 0, 50) : 16.7;
    this._padLast = now;
    return dt;
  }

  /** 위에서 작은 주사위 하나·금화 하나 떨어뜨림 */
  _dropCube(spread = 0.12) {
    const { W, H } = this;
    const p = PADS[Math.floor(Math.random() * 3)];
    this._part({
      kind: 'cube',
      front: true,
      x: W * (0.04 + Math.random() * 0.92),
      y: -16 - Math.random() * H * spread,
      vx: (Math.random() - 0.5) * 160,
      vy: 220 + Math.random() * 280,
      g: 900,
      rot: Math.random() * 6,
      spin: (Math.random() - 0.5) * 12,
      size: 14 + Math.random() * 13,
      color: p.color,
      deep: p.deep,
      pips: p.shape,
      life: 1700,
    });
  }
  _dropCoin(spread = 0.12) {
    const { W, H } = this;
    this._part({
      kind: 'coin',
      front: true,
      x: W * (0.03 + Math.random() * 0.94),
      y: -14 - Math.random() * H * spread,
      vx: (Math.random() - 0.5) * 120,
      vy: 200 + Math.random() * 300,
      g: 1000,
      rot: Math.random() * 6,
      spin: 8 + Math.random() * 10,
      size: 7 + Math.random() * 6,
      life: 1800,
    });
  }

  /** 쏟아지는 동안: 화면 위에서 주사위·금화가 계속 (1초에 주사위 40개·금화 90개쯤) */
  _rain(dt) {
    this._rainAcc = (this._rainAcc || 0) + dt / 1000;
    while (this._rainAcc > 0) {
      this._rainAcc -= 1 / 130;
      if (Math.random() < 0.3) this._dropCube(0.02);
      else this._dropCoin(0.02);
    }
  }

  /** 다 끝나면: 환호 + 위에서 주사위·금화가 와르르 (1.6초 동안 계속 떨어짐) */
  _confetti(now = this.lastNow) {
    this.confettiDone = true;
    const { W } = this;
    for (let i = 0; i < 36; i++) this._dropCube(0.25);
    for (let i = 0; i < 50; i++) this._dropCoin(0.3);
    this.rainUntil = now + 1600;
    if (!this.mute) {
      try {
        this.audio.sfxFile('cheer', 0.9);
      } catch {}
    }
    if (this.complete === false) return; // 영상이 시간 다 돼 끝난 거면 글자는 끝 문구 화면이
    if (!this.miss) this._part({ kind: 'text', front: true, x: W / 2, y: this.gridTop + this.gridH * 0.45, text: 'PERFECT!', size: Math.min(46, W * 0.11), color: '#ffe27a', life: 1100, rise: 10 });
    else this._part({ kind: 'text', front: true, x: W / 2, y: this.gridTop + this.gridH * 0.45, text: 'CLEAR!', size: Math.min(46, W * 0.11), color: '#ffffff', life: 1100, rise: 10 });
  }

  _drawHud(now) {
    const { g, W } = this;
    g.save();
    g.translate(0, this.topPad);
    this._drawHudIn(now);
    g.restore();
  }

  _drawHudIn(now) {
    const { g, W } = this;
    const y = this.hudH * 0.52;
    g.textBaseline = 'middle';
    // 걸린 시간 (오른쪽, 작은 상자)
    const tt = `${this.elapsed(this.state === 'over' ? this.endAt : now).toFixed(1)}초`;
    g.font = font(this.hudH * 0.38);
    const tw = g.measureText(tt).width;
    g.fillStyle = 'rgba(255,255,255,0.1)';
    rr(g, W - 16 - tw - 22, y - this.hudH * 0.3, tw + 30, this.hudH * 0.6, this.hudH * 0.3);
    g.fill();
    g.fillStyle = '#ffffff';
    g.textAlign = 'right';
    g.fillText(tt, W - 20, y + 1);
    // 곡 이름 · 몇 개째 · 실수
    g.textAlign = 'left';
    g.font = font(this.hudH * 0.26);
    g.fillStyle = 'rgba(255,255,255,0.82)';
    g.fillText(this.level.name, 58, y - this.hudH * 0.13);
    g.font = font(this.hudH * 0.22);
    const a = `🎲 ${this.idx} / ${this.cells.length}`;
    g.fillStyle = 'rgba(255,255,255,0.6)';
    g.fillText(a, 58, y + this.hudH * 0.17);
    const aw = g.measureText(a + '  ').width;
    const mk = (now - this.missAt) / 300;
    g.fillStyle = this.miss ? (mk < 1 ? '#ffffff' : '#ff9a9a') : 'rgba(255,255,255,0.45)';
    g.fillText(`✕ ${this.miss}`, 58 + aw, y + this.hudH * 0.17);
    // 콤보 (늘 때마다 톡)
    if (this.combo >= 3) {
      const k = clamp((now - this.comboAt) / 160, 0, 1);
      const pop = 1 + 0.28 * (1 - ease(k));
      const hot = this.combo >= 30 ? '#ff9de2' : this.combo >= 20 ? '#ffb347' : this.combo >= 10 ? '#ffe27a' : '#ffffff';
      g.save();
      g.translate(W / 2, this.hudH + this.H * 0.008);
      g.scale(pop, pop);
      g.textAlign = 'center';
      g.font = font(this.hudH * 0.34);
      g.lineJoin = 'round';
      g.lineWidth = 5;
      g.strokeStyle = 'rgba(12,14,40,0.85)';
      g.strokeText(`${this.combo} COMBO`, 0, 0);
      g.fillStyle = hot;
      g.fillText(`${this.combo} COMBO`, 0, 0);
      g.restore();
    }
    // 진행 막대 (빛나는 끝)
    const k = this.taps / this.totalTaps;
    const by = this.hudH * 0.92;
    g.fillStyle = 'rgba(255,255,255,0.1)';
    g.fillRect(0, by, W, 4);
    const pg = g.createLinearGradient(0, 0, W, 0);
    pg.addColorStop(0, '#ff8a3d');
    pg.addColorStop(0.5, '#38c96b');
    pg.addColorStop(1, '#4aa3ff');
    g.fillStyle = pg;
    g.fillRect(0, by, W * k, 4);
    if (k > 0 && k < 1) {
      g.save();
      g.globalCompositeOperation = 'lighter';
      const gl = g.createRadialGradient(W * k, by + 2, 0, W * k, by + 2, 12);
      gl.addColorStop(0, 'rgba(255,255,255,0.9)');
      gl.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gl;
      g.fillRect(W * k - 12, by - 10, 24, 24);
      g.restore();
    }
  }

  // ---------- 🎬 영상 찍기 ----------
  /** 위 문구(처음 5초만) · 곡 이름 배지 · 아래 문구 (테두리 글씨, 주사위 판·패드는 안 가림) */
  _drawReel(now, endCard) {
    const { g, W, H } = this;
    const r = this.reel;
    if (this._reelAt == null) this._reelAt = now;
    const age = (now - this._reelAt) / 1000;
    const line = (txt, y, px, color, alpha) => {
      if (!txt || alpha <= 0) return;
      g.save();
      g.globalAlpha = alpha;
      g.font = font(px);
      const fp = px * Math.min(1, (W * 0.92) / Math.max(1, g.measureText(txt).width));
      g.font = font(fp);
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.lineJoin = 'round';
      g.lineWidth = fp * 0.22;
      g.strokeStyle = 'rgba(14,12,44,0.9)';
      g.strokeText(txt, W / 2, y);
      g.fillStyle = color;
      g.fillText(txt, W / 2, y);
      g.restore();
    };
    const top = Math.min(26, W * 0.06);
    line(r.top, this.topPad * 0.36, top, '#ffffff', 1);
    if (r.label) line(r.label, this.topPad * 0.36 + top * 1.05, Math.min(15, W * 0.035), '#FFD84A', clamp((6 - age) / 0.6, 0.75, 1));
    if (!endCard) line(r.bottom, H * 0.972, Math.min(20, W * 0.047), '#ffffff', 0.92);
  }

  /** 첫 탭 시각 (자동 연주) */
  _firstTapAt() {
    if (!this.autoAt) return 0;
    return this.beat ? this.autoAt + this.countIn * this.beat * 1000 : this.autoAt;
  }

  /** 👆 맨 처음: 「따라 눌러봐!」 + 손가락이 지금 주사위를 톡 → 맞는 패드로 내려가 톡 (첫 탭까지 되풀이) */
  _drawIntro(now) {
    const first = this._firstTapAt();
    if (!this.introAt || !first || now < this.introAt || this.taps > 0 || now > first + 250) return;
    const { g, W, cell } = this;
    const age = now - this.introAt;
    const fade = Math.min(1, age / 250) * Math.min(1, Math.max(0, (first + 250 - now) / 250));
    // 문구 (주사위 판과 패드 사이, 톡 튀어나오고 살짝 숨쉼)
    const pk = Math.min(1, age / 320);
    const pop = (pk < 1 ? 0.5 + 0.62 * ease(pk) - 0.12 * Math.sin(pk * Math.PI) : 1) * (1 + 0.035 * Math.sin(now / 160));
    const px = Math.min(40, W * 0.095);
    g.save();
    g.globalAlpha = fade;
    g.translate(W / 2, this.padTop - this.H * 0.045);
    g.scale(pop, pop);
    g.font = font(px);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineJoin = 'round';
    g.lineWidth = px * 0.2;
    g.strokeStyle = 'rgba(16,12,46,0.95)';
    g.strokeText(this.intro, 0, 0);
    const tg = g.createLinearGradient(0, -px / 2, 0, px / 2);
    tg.addColorStop(0, '#fff6c2');
    tg.addColorStop(1, '#ffb52e');
    g.fillStyle = tg;
    g.fillText(this.intro, 0, 0);
    g.restore();
    // 손가락: 주사위로 → 톡 → 맞는 패드로 → 톡 (한 바퀴 1.5초)
    const c = this.cells[this.idx];
    const p = c && this.pads && this.pads[c.pad];
    if (!p) return;
    const die = this._cellXY(this.idx);
    const pad = { x: p.x + p.w * 0.5, y: p.y + p.fh * 0.42 };
    const k = (age % 1500) / 1500;
    let x;
    let y;
    let press = 0;
    let ring = null;
    if (k < 0.18) {
      const m = ease(k / 0.18);
      x = pad.x + (die.x - pad.x) * m;
      y = pad.y + (die.y - pad.y) * m;
    } else if (k < 0.42) {
      x = die.x;
      y = die.y;
      press = Math.sin(((k - 0.18) / 0.24) * Math.PI);
      ring = { x, y, t: (k - 0.18) / 0.24, w: cell };
    } else if (k < 0.62) {
      const m = ease((k - 0.42) / 0.2);
      x = die.x + (pad.x - die.x) * m;
      y = die.y + (pad.y - die.y) * m;
    } else {
      x = pad.x;
      y = pad.y;
      press = k < 0.86 ? Math.sin(((k - 0.62) / 0.24) * Math.PI) : 0;
      if (k < 0.86) ring = { x, y, t: (k - 0.62) / 0.24, w: p.w * 0.8 };
    }
    if (ring) {
      g.save();
      g.globalAlpha = fade * (1 - ring.t) * 0.9;
      g.strokeStyle = '#ffffff';
      g.lineWidth = 3 + 3 * (1 - ring.t);
      const r = ring.w * (0.35 + 0.35 * ease(ring.t));
      g.beginPath();
      g.arc(ring.x, ring.y, r, 0, Math.PI * 2);
      g.stroke();
      g.restore();
    }
    g.save();
    g.globalAlpha = fade;
    this._finger(x, y, cell * 0.95, press);
    g.restore();
  }

  /** 하얀 장갑 손가락 (끝이 x, y) — press 0~1 이면 살짝 눌리며 작아짐 */
  _finger(x, y, s, press = 0) {
    const { g } = this;
    const fw = s * 0.24;
    const fl = s * 0.5;
    g.save();
    g.translate(x + s * 0.05, y + s * 0.04 + press * s * 0.05);
    g.rotate(-0.42);
    g.scale(1 - press * 0.08, 1 - press * 0.08);
    // 그림자
    g.fillStyle = 'rgba(0,0,0,0.28)';
    rr(g, -fw / 2 + s * 0.05, s * 0.06, fw, fl, fw / 2);
    g.fill();
    rr(g, -fw * 0.6 + s * 0.05, fl * 0.62 + s * 0.06, fw * 2.6, s * 0.48, s * 0.16);
    g.fill();
    g.lineWidth = Math.max(2, s * 0.045);
    g.strokeStyle = '#2b2140';
    g.fillStyle = '#ffffff';
    // 손바닥
    rr(g, -fw * 0.6, fl * 0.62, fw * 2.6, s * 0.48, s * 0.16);
    g.fill();
    g.stroke();
    // 접은 손가락 셋
    for (let i = 0; i < 3; i++) {
      g.beginPath();
      g.ellipse(fw * (0.78 + i * 0.62), fl * 0.7, fw * 0.36, fw * 0.42, 0, 0, Math.PI * 2);
      g.fill();
      g.stroke();
    }
    // 엄지
    g.beginPath();
    g.ellipse(-fw * 0.62, fl * 0.98, fw * 0.32, fw * 0.55, -0.5, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    // 집게손가락 (끝이 0,0)
    rr(g, -fw / 2, 0, fw, fl + fw * 0.4, fw / 2);
    g.fill();
    g.stroke();
    // 손톱 줄·빛
    g.lineWidth = Math.max(1, s * 0.02);
    g.beginPath();
    g.moveTo(-fw * 0.25, fl * 0.42);
    g.lineTo(fw * 0.25, fl * 0.42);
    g.stroke();
    g.fillStyle = 'rgba(160,170,210,0.35)';
    rr(g, fw * 0.12, fw * 0.3, fw * 0.24, fl * 0.7, fw * 0.12);
    g.fill();
    g.restore();
  }

  /** 🥁 시작 전 「3 · 2 · 1」 — 한 박마다 하나씩 + 똑딱 소리, 다음 박에 첫 탭 (보는 사람이 첫 박을 맞추게) */
  _drawCountIn(now) {
    if (!this.autoAt) return;
    const ms = this.beat * 1000;
    const k = Math.floor((now - this.autoAt) / ms);
    if (k < 0 || k >= this.countIn) return;
    if (k !== this._countShown) {
      this._countShown = k;
      try {
        if (!this.mute) this.audio.playLane(HAT, this.audio.ctx.currentTime);
      } catch {}
    }
    const { g, W } = this;
    const txt = String(this.countIn - k); // 3 · 2 · 1 → 다음 박에 첫 탭
    const ph = ((now - this.autoAt) % ms) / ms;
    const pop = 1.25 - 0.25 * ease(Math.min(1, ph * 3));
    const px = Math.min(110, W * 0.26);
    g.save();
    g.globalAlpha = 1 - Math.max(0, ph - 0.7) / 0.3 * 0.6;
    g.translate(W / 2, this.gridTop + this.gridH * 0.42);
    g.scale(pop, pop);
    g.font = font(px);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineJoin = 'round';
    g.lineWidth = px * 0.16;
    g.strokeStyle = 'rgba(16,12,46,0.92)';
    g.strokeText(txt, 0, 0);
    g.fillStyle = k === this.countIn - 1 ? '#FFD84A' : '#FFFFFF';
    g.fillText(txt, 0, 0);
    g.restore();
  }

  /** 끝 문구: 결과 한 줄 → 큰 문구 톡 → 주황 버튼 (타일 영상과 같은 모양) */
  _drawReelEnd(now) {
    const { g, W, H } = this;
    const e = this.reel.end;
    const age = (now - this.endCardAt) / 1000;
    g.fillStyle = `rgba(12,10,36,${0.6 * clamp(age / 0.5, 0, 1)})`;
    g.fillRect(0, 0, W, H);
    const fitPx = (txt, maxW, px) => {
      g.font = font(px);
      return px * Math.min(1, maxW / Math.max(1, g.measureText(txt).width));
    };
    g.save();
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineJoin = 'round';
    g.strokeStyle = 'rgba(16,12,46,0.95)';
    const time = this.elapsed(this.endAt).toFixed(1);
    const head = this.complete === false ? `주사위 ${this.idx}개 완성!` : this.miss ? `${time}초 클리어!` : `실수 0 · ${time}초 클리어!`;
    const hs = fitPx(head, W * 0.82, W * 0.085);
    const y0 = H * 0.3;
    g.globalAlpha = clamp((age - 0.15) / 0.2, 0, 1);
    g.font = font(hs);
    g.lineWidth = hs * 0.2;
    g.strokeText(head, W / 2, y0);
    g.fillStyle = '#FFD84A';
    g.fillText(head, W / 2, y0);
    g.globalAlpha = 1;
    const a2 = age - 0.6;
    const words = String(e.big || '').trim();
    let lines = [words];
    if (words.length > 9) {
      const sp = [...words.matchAll(/ /g)].map((m) => m.index);
      if (sp.length) {
        const cut = sp.reduce((b, i) => (Math.abs(i - words.length / 2) < Math.abs(b - words.length / 2) ? i : b), sp[0]);
        lines = [words.slice(0, cut), words.slice(cut + 1)];
      }
    }
    const fs = words ? Math.min(...lines.map((l) => fitPx(l, W * 0.92, W * 0.15))) : 0;
    const yc = y0 + hs * 0.9 + (fs * 1.15 * lines.length) / 2;
    if (words && a2 > 0) {
      const pop = a2 < 0.3 ? 0.6 + 0.4 * ease(a2 / 0.3) + Math.sin((a2 / 0.3) * Math.PI) * 0.15 : 1 + Math.sin(a2 * 5) * 0.02;
      g.save();
      g.translate(W / 2, yc);
      g.scale(pop, pop);
      g.font = font(fs);
      g.lineWidth = fs * 0.18;
      lines.forEach((l, i) => {
        const y = (i - (lines.length - 1) / 2) * fs * 1.15;
        g.strokeText(l, 0, y);
        g.fillStyle = '#FFFFFF';
        g.fillText(l, 0, y);
      });
      g.restore();
    }
    const sub = String(e.sub || '').trim();
    if (sub && a2 > 0.5) {
      const bs = fitPx(sub, W * 0.8, W * 0.05);
      g.font = font(bs);
      g.globalAlpha = clamp((a2 - 0.5) / 0.3, 0, 1);
      const tw = g.measureText(sub).width + bs * 1.4;
      const by = (words ? yc + (fs * 1.15 * lines.length) / 2 : y0 + hs) + bs * 1.6;
      rr(g, W / 2 - tw / 2, by - bs, tw, bs * 2, bs);
      g.fillStyle = '#FF8A4C';
      g.fill();
      g.lineWidth = Math.max(2, bs * 0.12);
      g.stroke();
      g.fillStyle = '#FFFFFF';
      g.fillText(sub, W / 2, by + bs * 0.05);
    }
    g.restore();
  }
}
