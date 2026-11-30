// 🎲 쿵짝 패드 랭킹 (2026-11-29 사용자 '시즌 2처럼 랭킹, 시간·헛침 다 고려해서 1등'):
//   판 토큰 → 점수(기록 = 시간 + 헛침 × 2초, 짧을수록 위) → 스테이지 랭킹 · 패드 총합 판
import { test } from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs';
import { createHandler } from '../server/handler.js';
import { loadConfig } from '../server/config.js';
import { JsonStore } from '../server/store.js';
import { sign } from '../server/session.js';
import { padStage, padStageChart, checkPadRun, padRecMs, padScoreOf, padRecOfScore, PAD_MISS_SEC, PAD_STAGES } from '../public/js/padgame.js';

const KINDS = ['json', 'd1', 'pg'];
async function makeStore(kind, file) {
  if (kind === 'd1') {
    const { DatabaseSync } = await import('node:sqlite');
    const { D1Store, d1Local } = await import('../server/d1store.js');
    return new D1Store(d1Local(new DatabaseSync(':memory:'))).init();
  }
  if (kind === 'pg') {
    const { PGlite } = await import('@electric-sql/pglite');
    const { PgStore } = await import('../server/pgstore.js');
    const db = new PGlite();
    return new PgStore(async (text, params) => (await db.query(text, params)).rows).init();
  }
  return new JsonStore(file).init();
}
async function setup(kind) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'kk-pad-'));
  const cfg = loadConfig({ SESSION_SECRET: 's', GATE_MODE: 'soft', ADMIN_TOKEN: 'adm', DATA_FILE: path.join(tmp, 'db.json'), FREE_PASS_UNTIL: String(Date.now() + 86400000), MIN_RUN_RATIO: '0' });
  const store = await makeStore(kind, cfg.dataFile);
  const h = createHandler(cfg, { store });
  const jars = {};
  const call = async (who, p, body) => {
    const jar = jars[who] || '';
    const r = await h(new Request('http://x' + p, body === undefined ? { headers: { Cookie: jar } } : { method: 'POST', headers: { 'Content-Type': 'application/json', Cookie: jar }, body: JSON.stringify(body) }), { ip: '6.6.6.' + Math.floor(Math.random() * 200) });
    for (const c of r.headers.getSetCookie()) {
      const [kv] = c.split(';');
      const [k] = kv.split('=');
      jars[who] = (jars[who] || '').split('; ').filter((x) => x && !x.startsWith(k + '=')).concat(kv.endsWith('=') ? [] : [kv]).join('; ');
    }
    return r;
  };
  return { call, store };
}

test('패드 기록 규칙: 시간 + 헛침 × 2초 · 서버 검사(다 채운 판·사람 손 빠르기·흐른 시간 안)', () => {
  assert.equal(PAD_MISS_SEC, 2);
  assert.equal(padRecMs(20_000, 1), 22_000);
  assert.equal(padRecOfScore(padScoreOf(22_000)), 22_000);
  assert.ok(padScoreOf(21_000) > padScoreOf(22_000), '짧은 기록이 점수가 큼');
  const st = padStage('p1');
  assert.equal(st.slot, 4001);
  assert.equal(padStage('p13'), null);
  assert.equal(padStage('t1'), null);
  const taps = padStageChart(st.level, 0).taps;
  assert.equal(checkPadRun(0, { timeMs: 20_000, miss: 0, taps, maxCombo: taps }, 30).ok, true);
  assert.equal(checkPadRun(0, { timeMs: 20_000, miss: 0, taps: taps - 1 }, 30).error, 'not_done');
  assert.equal(checkPadRun(0, { timeMs: taps * 30, miss: 0, taps }, 30).error, 'too_fast');
  assert.equal(checkPadRun(0, { timeMs: 50_000, miss: 0, taps }, 30).error, 'bad_time');
  assert.equal(checkPadRun(0, { timeMs: 20_000, miss: -1, taps }, 30).error, 'bad_miss');
  assert.equal(PAD_STAGES.length, 12);
});

for (const kind of KINDS)
  test(`[${kind}] 패드 랭킹: 판 토큰 → 기록 올리기 → 스테이지 랭킹(헛침까지 쳐서 짧은 순) · 패드 총합 · 같은 토큰 두 번 안 됨`, async () => {
    const { call } = await setup(kind);
    assert.equal((await call('a', '/api/verify/password', { name: '주사위왕', ig: 'dice_king' })).status, 200);
    assert.equal((await call('b', '/api/verify/password', { name: '빠른손', ig: 'fast_hand' })).status, 200);
    const run = await (await call('a', '/api/runs', { level: 'p1' })).json();
    assert.ok(run.runToken);
    assert.equal((await call('a', '/api/runs', { level: 'p99' })).status, 400);
    const taps = padStageChart(padStage('p1').level, 0).taps;
    // 판 토큰 바로 뒤 → 20초를 칠 수 없음
    assert.equal((await call('a', '/api/scores', { level: 'p1', runToken: run.runToken, timeMs: 20_000, miss: 0, taps })).status, 400);
    const old = (n) => sign({ l: 'p1', t: Date.now() - 60_000, n }, 's');
    // 주사위왕: 20초 · 헛침 2번 = 24초 / 빠른손: 22초 · 헛침 0 = 22초 → 빠른손이 1등
    const a = await (await call('a', '/api/scores', { level: 'p1', runToken: old('n-a1'), timeMs: 20_000, miss: 2, taps, maxCombo: 30 })).json();
    assert.equal(a.improved, true);
    assert.equal(a.rec, 24_000);
    assert.equal(a.rank, 1);
    assert.equal((await call('a', '/api/scores', { level: 'p1', runToken: old('n-a1'), timeMs: 19_000, miss: 0, taps, maxCombo: taps })).status, 409);
    const b = await (await call('b', '/api/scores', { level: 'p1', runToken: old('n-b1'), timeMs: 22_000, miss: 0, taps, maxCombo: taps })).json();
    assert.equal(b.rank, 1);
    const lb = await (await call('a', '/api/leaderboard?level=p1')).json();
    assert.deepEqual(lb.entries.map((e) => [e.username, e.rec, e.miss]), [['빠른손', 22_000, 0], ['주사위왕', 24_000, 2]]);
    assert.equal(lb.me.rank, 2);
    // 더 느린 기록은 안 바뀜
    const slow = await (await call('a', '/api/scores', { level: 'p1', runToken: old('n-a2'), timeMs: 30_000, miss: 0, taps, maxCombo: taps })).json();
    assert.equal(slow.improved, false);
    assert.equal(slow.rec, 24_000);
    // 🎟 다음 판 토큰(같은 스테이지·다음 스테이지)이 같이 옴 → 바로 다시 칠 때 /api/runs 안 부름 (11-30 공개)
    assert.ok(slow.next && slow.next.p1 && slow.next.p2);
    // 패드 총합: 스테이지 둘 깬 주사위왕이 위 (깬 수 먼저)
    const taps2 = padStageChart(padStage('p2').level, 1).taps;
    const a2 = await (await call('a', '/api/scores', { level: 'p2', runToken: sign({ l: 'p2', t: Date.now() - 60_000, n: 'n-a3' }, 's'), timeMs: 25_000, miss: 1, taps: taps2, maxCombo: 20 })).json();
    assert.equal(a2.improved, true);
    const hall = await (await call('b', '/api/hall?board=pad')).json();
    assert.equal(hall.board, 'pad');
    assert.deepEqual(hall.entries.map((e) => [e.username, e.n]), [['주사위왕', 2], ['빠른손', 1]]);
    assert.equal(hall.me.n, 1);
    // 타일 총합엔 안 섞임
    const tiles = await (await call('a', '/api/hall?board=tiles')).json();
    assert.equal(tiles.me, null);
  });
