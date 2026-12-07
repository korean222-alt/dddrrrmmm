// 🐢 광고 보고 이어하기 뒤 잠깐 느리게 (2026-12-07 사용자 '광고 보고 2초 동안 느려졌다가 점점 빨라지면서 원래 속도로')
//   진짜 시간 r 초 동안 곡은 W(r) 초 흐름: 처음 HOLD 초는 RATE 배 → RAMP 초 동안 RATE → 1 로 곧게 올라감 → 그 뒤 원래대로.
//   화면·판정은 곡 시각(W)으로, 소리는 곡 시각 t 의 음을 진짜 시각 Winv(t) 에 예약 (음 높이는 그대로, 음 사이만 벌어짐).
//   곡 시각 기준이라 타일·콩 자리·판정 칸·점수·서버 검사(진짜 시간이 늘기만 함)는 그대로.

export const REVIVE_SLOW = { rate: 0.6, hold: 2, ramp: 3 };

/** 느리게 구간: 곡 시각 s0 에서 시작, 진짜 시간 r0 초 지난 자리부터 (일시정지했다 다시 이어 갈 때 r0) */
export function makeWarp(s0, r0 = 0, o = REVIVE_SLOW) {
  const k = Math.min(1, Math.max(0.1, o.rate));
  const H = Math.max(0, o.hold);
  const R = Math.max(0, o.ramp);
  const w = { s0, r0, k, H, R, end: H + R, wEnd: k * H + (R * (1 + k)) / 2 };
  w.w0 = warpW(w, r0);
  return w;
}

/** 진짜 시간 r(느리게 시작부터) → 곡이 흐른 시간 */
export function warpW(w, r) {
  const { k, H, R } = w;
  if (r <= H) return k * r;
  if (r <= H + R) {
    const x = r - H;
    return k * H + k * x + ((1 - k) * x * x) / (2 * R || 1);
  }
  return w.wEnd + (r - H - R);
}

/** 곡이 흐른 시간 u → 진짜 시간 */
export function warpInv(w, u) {
  const { k, H, R } = w;
  if (u <= k * H) return u / k;
  if (u <= w.wEnd) {
    const c = u - k * H;
    const a = (1 - k) / (2 * R || 1);
    if (a < 1e-9) return H + c / k;
    return H + (-k + Math.sqrt(k * k + 4 * a * c)) / (2 * a);
  }
  return H + R + (u - w.wEnd);
}

/** 진짜 시간 r 의 빠르기 (1 = 원래) */
export function warpRate(w, r) {
  if (r <= w.H) return w.k;
  if (r <= w.H + w.R) return w.k + (1 - w.k) * ((r - w.H) / (w.R || 1));
  return 1;
}

/** 느리게 시작한 뒤 진짜 시간 e(초, 이 구간 기준) → 곡 시각 */
export function warpSong(w, e) {
  return w.s0 + warpW(w, w.r0 + e) - w.w0;
}

/** 곡 시각 t → 이 구간 시작부터 진짜 시간(초) */
export function warpReal(w, t) {
  return warpInv(w, w.w0 + (t - w.s0)) - w.r0;
}

/** 이 구간이 끝나기까지 남은 진짜 시간 · 그때까지 곡이 흐르는 시간 */
export function warpLeft(w) {
  return { real: w.end - w.r0, song: w.wEnd - w.w0 };
}
