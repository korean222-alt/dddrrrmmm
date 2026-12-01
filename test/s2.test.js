// 🎹 시즌 2 (2026-11-26): 피아노 타일 채보·랭킹 · 출석·퀘스트 · 카카오 로그인
import { test } from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs';
import { createHandler } from '../server/handler.js';
import { loadConfig } from '../server/config.js';
import { JsonStore } from '../server/store.js';
import { TILE_SONGS, tileLap, tileCourse, buildCourse, MIN_TAP_SEC, tileTimes, tilesWithin, checkTileRun, tileSong, tileSlot, lapSpeed, lapStars, MAX_LAPS, gradeLaps, lapGrade, mapTileLap, mapTileMax } from '../public/js/tiles.js';
import { cleanMap, autoDrums, melodyToBars } from '../public/js/usermap.js';
import { todayQuests, applyS2, kstDay, prevDay, attReward, QUEST_POOL } from '../public/js/quests.js';
import { kakaoHash } from '../server/kakao.js';
import { getLevel } from '../public/js/charts.js';
import { roomLevel, pickTileLevel } from '../server/rooms.js';

test('타일 채보: 줄 단위 · 같은 줄 연속·겹침 없음 · 바퀴마다 같은 타일 · 코인 파티 · 제일 빠른 바퀴도 이웃 타일 0.2초 이상(아이폰)', () => {
  for (const s of TILE_SONGS) {
    const lap = tileLap(s.id);
    assert.ok(lap && lap.tiles.length >= 30, `${s.id} 타일 수`);
    assert.ok(lap.u >= 2 && lap.u <= 8, `${s.id} 한 줄 칸`);
    const c = tileCourse(s.id);
    const song = c.tiles.filter((t) => !t.coin);
    const coins = c.tiles.filter((t) => t.coin);
    assert.equal(c.laps, MAX_LAPS);
    let prev = -1;
    const end = [-1, -1, -1, -1];
    song.forEach((t, i) => {
      assert.ok(t.lane >= 0 && t.lane <= 3);
      assert.notEqual(t.lane, prev, `${s.id} 타일 ${i}: 같은 줄 연속`);
      prev = t.lane;
      assert.ok(t.abs >= end[t.lane] - 1e-9, `${s.id} 줄 겹침`);
      end[t.lane] = t.abs + t.rows * c.u;
      assert.ok(t.rows >= 1 && t.hold === t.rows >= 2);
      if (i > 0) {
        const p = song[i - 1];
        // 🔔 두 칸 같이(1·3 / 2·4, 라 캄파넬라만): 같은 줄 시각, 다른 줄
        if (t.abs === p.abs) {
          assert.ok(s.minTap && Math.abs(t.lane - p.lane) === 2, `${s.id} 두 칸은 1·3 / 2·4 만`);
          return;
        }
        // 📱 아이폰: 이웃 타일은 늘 0.2초 이상(minTap 곡은 그 값) · 긴 타일은 끝난 뒤 0.2초 이상 비움 (제일 빠른 바퀴까지)
        const gap = s.minTap || MIN_TAP_SEC;
        assert.ok(t.t - p.t >= gap - 1e-6, `${s.id} 타일 ${i} 간격 ${(t.t - p.t).toFixed(3)}`);
        if (p.hold) assert.ok(t.t - (c.tempo.stepTime(p.abs + p.rows * c.u) - c.t0) >= gap - 1e-6, `${s.id} 긴 타일 뒤 간격`);
      }
    });
    // 바퀴마다 같은 타일 · 같은 줄 (2026-11-27 '띄엄띄엄 이상해')
    const lapsOf = [0, 1, 2, 3].map((k) => song.filter((t) => t.k === k));
    for (const L of lapsOf.slice(1)) assert.deepEqual(L.map((t) => t.lane + ':' + t.rows), lapsOf[0].map((t) => t.lane + ':' + t.rows), `${s.id} 바퀴마다 같음`);
    // 🪙 곡 판은 코인 파티 (2026-11-28 사용자 '코인 파티 없애는 건 유저 맵만'): 첫 바퀴 뒤 6마디, 코인은 가운데 4마디에만
    assert.ok(coins.length > 0, `${s.id} 코인 파티`);
    const pg = c.segs.find((g) => g.kind === 'party');
    assert.equal(pg.bars, 6, `${s.id} 파티 마디`);
    for (const t of coins) assert.ok(t.abs >= (pg.bar0 + 1) * 16 && t.abs < (pg.bar0 + 5) * 16, `${s.id} 코인은 앞뒤 1마디 비우고`);
    // 유저 맵(coins:false)은 코인 없이 2마디 쉼
    const rest = buildCourse(lap, { laps: 2, coins: false });
    assert.equal(rest.tiles.filter((t) => t.coin).length, 0);
    assert.ok(rest.segs.some((g) => g.kind === 'party' && g.bars === 2), `${s.id} 유저 맵 쉬는 마디`);
    // 바퀴마다 빨라짐 (바퀴 안에선 고정)
    const dur = lapsOf.map((L) => L.at(-1).t - L[0].t);
    for (let k = 1; k < 4; k++) assert.ok(dur[k] < dur[k - 1], `${s.id} 빨라짐`);
    assert.ok((lap.steps * 15) / lap.bpm >= 25, `${s.id} 바퀴 길이`);
    const { t: times } = tileTimes(s.id);
    assert.equal(times.length, song.length);
    assert.equal(times[0], 0);
    // 두 칸 같이(🔔 minTap 곡)는 같은 시각
    for (let i = 1; i < times.length; i++) assert.ok(s.minTap ? times[i] >= times[i - 1] : times[i] > times[i - 1]);
  }
  // 조각뿐이던 곡은 곡 전체 (징글벨 = 절 + 후렴)
  assert.equal(tileLap(3).bars, 32);
  assert.equal(lapSpeed(0), 1);
  assert.ok(lapSpeed(1) > 1 && lapSpeed(3) > lapSpeed(2) && lapSpeed(9) === lapSpeed(3));
  // 첫 바퀴 동안 별이 차오르고(1/3·2/3·끝), 둘째 바퀴에 다이아 3개가 똑같이
  assert.deepEqual(lapStars(0, 0.2), { stars: 0, gems: 0 });
  assert.deepEqual(lapStars(0, 0.34), { stars: 1, gems: 0 });
  assert.deepEqual(lapStars(0, 0.99), { stars: 2, gems: 0 });
  // 다이아는 빨라진 곡을 끝낼 때마다 하나 (2026-11-27)
  assert.deepEqual(lapStars(1), { stars: 3, gems: 0 });
  assert.deepEqual(lapStars(2), { stars: 3, gems: 1 });
  assert.deepEqual(lapStars(3), { stars: 3, gems: 2 });
  assert.deepEqual(lapStars(4), { stars: 3, gems: 3 });
  assert.equal(gradeLaps(lapGrade(3)), 3);
  assert.equal(tileSong('t99'), null);
  assert.equal(tileSong('t1').order, 1);
  assert.equal(tileSlot(12), 3012);
});

test('유저 맵 타일: 멜로디로 한 바퀴 · 최대 점수 2바퀴 · cleanMap 이 kind 를 남김', () => {
  const melody = ['C5 D5 E5 F5', 'G5 A5 G5:8', 'E5 D5 C5 D5', 'E5:8 C5:8'];
  const raw = { name: '타일 시험', bpm: 120, bars: autoDrums(melodyToBars(melody), 'easy'), melody, prog: ['C', 'F C', 'C G', 'C'], kind: 'tiles' };
  const map = cleanMap(raw);
  assert.equal(map.kind, 'tiles');
  const lap = mapTileLap(map);
  assert.ok(lap && lap.tiles.length === 13);
  assert.equal(mapTileMax(map), buildCourse(lap, { laps: 2 }).points);
  assert.ok(mapTileMax(map) > lap.points);
  assert.equal(cleanMap({ ...raw, melody: ['C5:16', '_:16', '_:16', 'C5:16'] }), null);
  assert.equal(cleanMap({ ...raw, kind: undefined }).kind, undefined);
});

test('타일 점수 검사 (드럼처럼 판정 점수): 시간 안에 칠 수 있는 점수만 · 바퀴 수와 맞아야', () => {
  const c = tileCourse(1);
  const per = c.lapEnd[0];
  const sec = tileTimes(1).t[per - 1] + 1;
  assert.ok(checkTileRun(1, { tiles: c.lapPts[0], laps: 1, maxCombo: per }, sec).ok);
  assert.ok(checkTileRun(1, { tiles: per * 400, laps: 1, maxCombo: per }, sec).ok);
  assert.equal(checkTileRun(1, { tiles: c.lapPts[0], laps: 1 }, 5).error, 'too_fast');
  assert.equal(checkTileRun(1, { tiles: 5, laps: 3 }, 999).error, 'bad_score');
  assert.equal(checkTileRun(1, { tiles: c.lapPts[1] + 1, laps: 1 }, 9999).error, 'bad_score');
  assert.equal(checkTileRun(1, { tiles: -1, laps: 0 }, 10).error, 'bad_score');
  assert.ok(tilesWithin(1, 0) < tilesWithin(1, 30));
  // 만점 = PERFECT × 콤보 배수 (첫 타일 1010점)
  assert.equal(c.tiles[0].pts, 1010);
});

test('퀘스트: 날마다 3개(쉬운 것 1개), 같은 종류 안 겹침 · 출석은 하루 한 번, 이어지면 연속', () => {
  for (let d = 0; d < 40; d++) {
    const day = kstDay(Date.UTC(2026, 10, 1) + d * 86400000);
    const q = todayQuests(day);
    assert.equal(q.length, 3);
    assert.ok(q[0].easy);
    assert.equal(new Set(q.map((x) => x.kind)).size, 3);
    assert.ok(q.every((x) => QUEST_POOL.includes(x)));
  }
  const now = Date.UTC(2026, 10, 27, 3);
  const today = kstDay(now);
  let w = { coins: 100 };
  let r = applyS2(w, { att: today }, [], now);
  assert.equal(r.out.att.streak, 1);
  assert.equal(r.wallet.coins, 100 + attReward(1));
  r = applyS2(r.wallet, { att: today }, [], now);
  assert.equal(r.changed, false, '같은 날 두 번은 안 줌');
  // 다음 날 → 연속 2일
  const now2 = now + 86400000;
  r = applyS2(r.wallet, { att: kstDay(now2) }, [], now2);
  assert.equal(r.out.att.streak, 2);
  // 하루 건너뜀 → 다시 1일
  const now4 = now2 + 2 * 86400000;
  r = applyS2(r.wallet, { att: kstDay(now4) }, [], now4);
  assert.equal(r.out.att.streak, 1);
  // 미래 날짜·엉뚱한 날짜는 안 받음
  assert.equal(applyS2({ coins: 0 }, { att: '2030-01-01' }, [], now).changed, false);
  assert.equal(prevDay('2026-12-01'), '2026-11-30');
  // 퀘스트: 오늘 것만, 한 번씩만, 모두 완료는 3개 다 받은 뒤
  const qs = todayQuests(today).map((x) => x.id);
  r = applyS2({ coins: 0 }, { q: [qs[0], 'all', 'nope'], qd: today }, [], now);
  assert.deepEqual(r.out.q, [qs[0]]);
  r = applyS2(r.wallet, { q: [qs[0], qs[1], qs[2], 'all'], qd: today }, [], now);
  assert.deepEqual(r.out.q, [qs[1], qs[2], 'all']);
  const total = todayQuests(today).reduce((a, x) => a + x.reward, 0) + 100;
  assert.equal(r.wallet.coins, total);
  // 커뮤니티: 달성한 것만, 한 번만
  const comm = [{ id: 'f2000', done: true, reward: 1000 }, { id: 'x', done: false, reward: 9 }];
  r = applyS2({ coins: 0 }, { cq: ['f2000', 'x'] }, comm, now);
  assert.equal(r.wallet.coins, 1000);
  assert.equal(applyS2(r.wallet, { cq: ['f2000'] }, comm, now).changed, false);
});

// 저장소 셋 다 (JSON · D1(SQLite) · Postgres) 에서 같은 흐름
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
async function setup(extra = {}, kind = 'json') {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'kk-s2-'));
  const cfg = loadConfig({ SESSION_SECRET: 's', GATE_MODE: 'soft', ADMIN_TOKEN: 'adm', DATA_FILE: path.join(tmp, 'db.json'), FREE_PASS_UNTIL: String(Date.now() + 86400000), MIN_RUN_RATIO: '0', ...extra });
  const store = await makeStore(kind, cfg.dataFile);
  const h = createHandler(cfg, { store });
  let jar = '';
  const call = async (p, body, headers = {}) => {
    const r = await h(new Request('http://x' + p, body === undefined ? { headers: { Cookie: jar, ...headers } } : { method: 'POST', headers: { 'Content-Type': 'application/json', Cookie: jar, ...headers }, body: JSON.stringify(body) }), { ip: '5.5.5.' + Math.floor(Math.random() * 200) });
    for (const c of r.headers.getSetCookie()) {
      const [kv] = c.split(';');
      const [k] = kv.split('=');
      jar = jar.split('; ').filter((x) => x && !x.startsWith(k + '=')).concat(kv.endsWith('=') ? [] : [kv]).join('; ');
    }
    return r;
  };
  return { cfg, store, call, jar: () => jar, setJar: (j) => (jar = j) };
}

for (const kind of KINDS) test(`[${kind}] 시즌 2 타일 랭킹: 열기 전엔 미리보기(안 올림) → admin 이 열면 올라가고 곡 랭킹·타일 총합에 보임 · 출석은 코인과 같이`, async () => {
  const { call, store } = await setup({}, kind);
  assert.equal((await call('/api/verify/password', { name: '타일왕', ig: 'tile_king' })).status, 200);
  const cfgRes = await (await call('/api/config')).json();
  assert.equal(cfgRes.s2Open, false);
  assert.equal(cfgRes.s2Community[0].id, 'f2000');
  // 판 토큰 + 출석(코인 얹기)
  const run = await (await call('/api/runs', { level: 't1', coins: { s2: { att: kstDay() } } })).json();
  assert.ok(run.runToken);
  assert.equal(run.s2.att.streak, 1);
  assert.equal(run.coins, attReward(1));
  const per = tileLap(1).tiles.length;
  const play = { level: 't1', runToken: run.runToken, tiles: 40000, laps: 0, maxCombo: 40 };
  // 너무 빨리 올림 → 거절 (판 시작 바로 뒤라 40개를 칠 수 없음)
  assert.equal((await call('/api/scores', play)).status, 400);
  // 시간을 당겨서 (판 토큰을 1분 전 것으로) — 열기 전엔 미리보기
  const { sign } = await import('../server/session.js');
  const old = sign({ l: 't1', t: Date.now() - 60_000, n: 'nonce-1' }, 's');
  const pre = await (await call('/api/scores', { ...play, runToken: old, tiles: (per + 5) * 1000, laps: 1 })).json();
  assert.equal(pre.preview, true);
  assert.equal((await store.leaderboard(3001, 50)).rows.length, 0);
  // admin 이 시즌 2 를 열고 팔로워 수를 적음
  assert.equal((await call('/api/admin/s2', { open: true }, {})).status, 401);
  const ad = await (await call('/api/admin/s2', { open: true, community: [{ id: 'f2000', icon: '📸', title: '팔로워 2,000명', goal: 2000, now: 2010, reward: 1000, done: true }] }, { 'X-Admin-Token': 'adm' })).json();
  assert.equal(ad.open, true);
  assert.equal(ad.community[0].done, true);
  const out = await (await call('/api/scores', { ...play, runToken: old, tiles: (per + 5) * 1000, laps: 1 })).json();
  assert.equal(out.improved, true);
  assert.equal(out.rank, 1);
  assert.ok(out.next && out.next.t1, '다음 판 토큰');
  // 같은 판 토큰 다시 → 409
  assert.equal((await call('/api/scores', { ...play, runToken: old, tiles: (per + 6) * 1000, laps: 1 })).status, 409);
  const lb = await (await call('/api/leaderboard?level=t1')).json();
  assert.equal(lb.entries[0].username, '타일왕');
  assert.equal(lb.entries[0].score, (per + 5) * 1000);
  assert.equal(lb.entries[0].laps, 1);
  const hall = await (await call('/api/hall?board=tiles')).json();
  assert.equal(hall.board, 'tiles');
  assert.equal(hall.me.score, (per + 5) * 1000);
  // 드럼 단계 총합엔 안 섞임
  const stage = await (await call('/api/hall?board=stage')).json();
  assert.equal(stage.me, null);
  // 커뮤니티 퀘스트 받기 (한 번만)
  const r1 = await (await call('/api/runs', { level: 't1', coins: { s2: { cq: ['f2000'] } } })).json();
  assert.deepEqual(r1.s2.cq, ['f2000']);
  const r2 = await (await call('/api/runs', { level: 't1', coins: { s2: { cq: ['f2000'] } } })).json();
  assert.deepEqual(r2.s2.cq, []);
  assert.equal(r2.coins, r1.coins);
  // 내 정보에 출석
  const me = await (await call('/api/me')).json();
  assert.equal(me.att.streak, 1);
});

test('타일 곡: 암호를 없앤 뒤(11-26) 4번째 곡부터도 누구나 판 토큰', async () => {
  const { call } = await setup({ FREE_PASS_UNTIL: '0' });
  assert.equal((await call('/api/runs', { level: 't1' })).status, 200);
  const r = await call('/api/runs', { level: `t${TILE_SONGS[5].id}` });
  assert.equal(r.status, 200);
  assert.equal((await call('/api/runs', { level: 't999' })).status, 400);
});

for (const kind of KINDS) test(`[${kind}] 카카오 로그인: 키 없으면 꺼짐 · 연결 → 다른 브라우저에서 카카오로 같은 계정 · 다른 계정엔 못 붙임 · 다른 브라우저 시작은 거절`, async () => {
  const off = await setup({}, kind);
  assert.equal((await off.call('/api/auth/kakao/start', { mode: 'login' })).status, 404);
  assert.equal((await (await off.call('/api/config')).json()).kakao, false);
  const { call, jar, setJar } = await setup({ KAKAO_REST_KEY: 'rk', KAKAO_SECRET: 'cs' }, kind);
  assert.equal((await (await call('/api/config')).json()).kakao, true);
  assert.equal((await call('/api/verify/password', { name: '카톡이', ig: 'kakao_one' })).status, 200);
  const realFetch = globalThis.fetch;
  let kakaoId = '777';
  globalThis.fetch = async (u) => {
    if (String(u).includes('/oauth/token')) return new Response(JSON.stringify({ access_token: 'at' }), { status: 200 });
    if (String(u).includes('/v2/user/me')) return new Response(JSON.stringify({ id: Number(kakaoId) }), { status: 200 });
    throw new Error('unexpected ' + u);
  };
  try {
    const go = async (mode) => {
      const st = await (await call('/api/auth/kakao/start', { mode })).json();
      assert.match(st.url, /^https:\/\/kauth\.kakao\.com\/oauth\/authorize\?/);
      const state = new URL(st.url).searchParams.get('state');
      assert.equal(new URL(st.url).searchParams.get('redirect_uri'), 'http://x/api/auth/kakao/callback');
      const r = await call(`/api/auth/kakao/callback?code=c&state=${encodeURIComponent(state)}`);
      assert.equal(r.status, 302);
      return r.headers.get('location');
    };
    assert.equal(await go('link'), '/?kakao=linked');
    assert.equal((await (await call('/api/me')).json()).kakao, true);
    const mine = jar();
    // 다른 브라우저(쿠키 없음)에서 카카오로 → 같은 계정
    setJar('');
    assert.equal(await go('login'), '/?kakao=login');
    assert.equal((await (await call('/api/me')).json()).player.username, '카톡이');
    // 연결 안 된 카카오로 로그인 → 이 폰 계정(카카오 없음)에 연결
    setJar('');
    assert.equal((await call('/api/verify/password', { name: '셋째', ig: 'third_one' })).status, 200);
    kakaoId = '888';
    assert.equal(await go('login'), '/?kakao=linked');
    kakaoId = '777';
    // 다른 계정(카카오 없음)이 이미 붙은 카카오로 로그인 → 같은 사람 → 먼저 만든 계정(카톡이)으로 합침 (11-27)
    setJar('');
    await new Promise((r) => setTimeout(r, 5));
    assert.equal((await call('/api/verify/password', { name: '딴사람', ig: 'other_one' })).status, 200);
    assert.equal(await go('link'), '/?kakao=merged');
    const mm = await (await call('/api/me')).json();
    assert.equal(mm.player.username, '카톡이');
    assert.equal(mm.kakao, true);
    // 다른 브라우저에서 시작한 state 를 가져와도 (쿠키가 다르면) 거절
    setJar(mine);
    const st = await (await call('/api/auth/kakao/start', { mode: 'login' })).json();
    setJar('');
    const r = await call(`/api/auth/kakao/callback?code=c&state=${encodeURIComponent(new URL(st.url).searchParams.get('state'))}`);
    assert.equal(r.headers.get('location'), '/?kakao=expired');
    // 취소
    assert.equal((await call('/api/auth/kakao/callback?error=access_denied')).headers.get('location'), '/?kakao=cancel');
  } finally {
    globalThis.fetch = realFetch;
  }
  assert.notEqual(kakaoHash('1', 'a'), kakaoHash('1', 'b'));
});

test('⚔️ 타일 대결: 랜덤(tiles) 두 사람이 붙으면 바로 타일 곡 · 친구 방 곡을 타일로 바꿀 수 있음', async () => {
  assert.equal(roomLevel('t3'), 't3');
  assert.equal(roomLevel(5), 5);
  assert.equal(roomLevel('t999'), null);
  for (let i = 0; i < 20; i++) assert.ok(['t1', 't2', 't3'].includes(pickTileLevel(false)));
  const a = await setup();
  const b = await setup();
  // 같은 서버(저장소)에서 두 사람: b 의 call 을 a 의 handler 로 쓰려면 같은 setup 이어야 함 → a 하나로 쿠키만 바꿔 씀
  const room = async (body) => (await a.call('/api/rooms', body)).json();
  const w = await room({ action: 'quick', name: '하나', bracket: 'tiles' });
  assert.equal(w.waiting, true);
  const j = await room({ action: 'quick', name: '둘', bracket: 'tiles' });
  assert.equal(j.room.status, 'playing');
  assert.match(String(j.room.level), /^t\d+$/);
  const cnt = await room({ action: 'count' });
  assert.equal(typeof cnt.waiting.tiles, 'number');
  // 친구 방: 타일 곡으로 만들고 바꾸기
  const c = await room({ action: 'create', name: '방장', mode: 'versus', level: 't2' });
  assert.equal(c.room.level, 't2');
  const ch = await room({ action: 'sync', code: c.code, slot: c.slot, key: c.key, level: 't1' });
  assert.equal(ch.room.level, 't1');
  void b;
});

for (const kind of KINDS) test(`[${kind}] 구글 로그인: 키 없으면 꺼짐 · 연결 → 다른 브라우저에서 구글로 같은 계정 · 카카오 시작 쿠키로는 못 씀`, async () => {
  const off = await setup({}, kind);
  assert.equal((await off.call('/api/auth/google/start', { mode: 'login' })).status, 404);
  assert.equal((await (await off.call('/api/config')).json()).google, false);
  const { call, setJar } = await setup({ GOOGLE_CLIENT_ID: 'gk', GOOGLE_SECRET: 'gs', KAKAO_REST_KEY: 'rk', KAKAO_SECRET: 'cs' }, kind);
  assert.equal((await (await call('/api/config')).json()).google, true);
  assert.equal((await call('/api/verify/password', { name: '구글이', ig: 'google_one' })).status, 200);
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (u) => {
    if (String(u).includes('oauth2.googleapis.com/token')) return new Response(JSON.stringify({ access_token: 'at' }), { status: 200 });
    if (String(u).includes('/v1/userinfo')) return new Response(JSON.stringify({ sub: '1234567890' }), { status: 200 });
    throw new Error('unexpected ' + u);
  };
  try {
    const go = async (mode) => {
      const st = await (await call('/api/auth/google/start', { mode })).json();
      assert.match(st.url, /^https:\/\/accounts\.google\.com\/o\/oauth2\/v2\/auth\?/);
      assert.equal(new URL(st.url).searchParams.get('redirect_uri'), 'http://x/api/auth/google/callback');
      const r = await call(`/api/auth/google/callback?code=c&state=${encodeURIComponent(new URL(st.url).searchParams.get('state'))}`);
      return r.headers.get('location');
    };
    assert.equal(await go('link'), '/?google=linked');
    const me = await (await call('/api/me')).json();
    assert.equal(me.google, true);
    assert.equal(me.kakao, false);
    setJar('');
    assert.equal(await go('login'), '/?google=login');
    assert.equal((await (await call('/api/me')).json()).player.username, '구글이');
    // 카카오로 시작한 쿠키를 구글 callback 에 쓰면 거절
    const st = await (await call('/api/auth/kakao/start', { mode: 'login' })).json();
    const r = await call(`/api/auth/google/callback?code=c&state=${encodeURIComponent(new URL(st.url).searchParams.get('state'))}`);
    assert.equal(r.headers.get('location'), '/?google=expired');
  } finally {
    globalThis.fetch = realFetch;
  }
});

for (const kind of KINDS) test(`[${kind}] 🔑 카카오 로그인 켠 뒤(11-27): 처음 온 사람은 카카오 → 닉네임으로 새 계정 · 게스트는 새 계정 못 만듦 · 랭킹은 카카오 계정만`, async () => {
  const { call, setJar } = await setup({ KAKAO_REST_KEY: 'rk', KAKAO_SECRET: 'cs' }, kind);
  // 예전 계정(카카오 없음): 점수는 login_required, 코인은 받음
  assert.equal((await call('/api/verify/password', { name: '옛사람', ig: 'old_one' })).status, 200);
  let me = await (await call('/api/me')).json();
  assert.equal(me.rank, false);
  const s0 = await call('/api/scores', { level: 1, score: 1 });
  assert.equal(s0.status, 403);
  assert.equal((await s0.json()).error, 'login_required');
  // 게스트(쿠키 없음)는 이용 등록으로 새 계정 못 만듦
  setJar('');
  const g = await call('/api/guest', { name: '게스트', ig: 'guest_one' });
  assert.equal(g.status, 403);
  assert.equal((await g.json()).error, 'login_required');
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (u) => {
    if (String(u).includes('/oauth/token')) return new Response(JSON.stringify({ access_token: 'at' }), { status: 200 });
    if (String(u).includes('/v2/user/me')) return new Response(JSON.stringify({ id: 4242 }), { status: 200 });
    throw new Error('unexpected ' + u);
  };
  try {
    const st = await (await call('/api/auth/kakao/start', { mode: 'login' })).json();
    const r = await call(`/api/auth/kakao/callback?code=c&state=${encodeURIComponent(new URL(st.url).searchParams.get('state'))}`);
    assert.equal(r.headers.get('location'), '/?kakao=new');
    // 닉네임만 (인스타 아이디 없이) → 카카오 붙은 새 계정
    const n = await call('/api/guest', { name: '카카오새싹' });
    assert.equal(n.status, 200);
    me = await (await call('/api/me')).json();
    assert.equal(me.player.username, '카카오새싹');
    assert.equal(me.kakao, true);
    assert.equal(me.rank, true);
    assert.equal(me.needsIg, false);
    // 다른 브라우저에서 같은 카카오로 → 같은 계정
    setJar('');
    const st2 = await (await call('/api/auth/kakao/start', { mode: 'login' })).json();
    const r2 = await call(`/api/auth/kakao/callback?code=c&state=${encodeURIComponent(new URL(st2.url).searchParams.get('state'))}`);
    assert.equal(r2.headers.get('location'), '/?kakao=login');
    assert.equal((await (await call('/api/me')).json()).player.username, '카카오새싹');
    // 카카오 계정은 점수 요청이 로그인 검사를 지나감 (판 토큰이 없어 다른 오류)
    const s1 = await call('/api/scores', { level: 1, score: 1 });
    assert.notEqual((await s1.json()).error, 'login_required');
  } finally {
    globalThis.fetch = realFetch;
  }
});

for (const kind of KINDS) test(`[${kind}] 🗄 시즌 2 를 연 뒤 드럼·무제한 점수는 안 올라감 (시즌 1 보관)`, async () => {
  const { call } = await setup({}, kind);
  assert.equal((await call('/api/verify/password', { name: '드럼러', ig: 'drum_er' })).status, 200);
  const run = await (await call('/api/runs', { level: 1 })).json();
  await call('/api/admin/s2', { open: true }, { 'X-Admin-Token': 'adm' });
  const r = await (await call('/api/scores', { level: 1, runToken: run.runToken, score: 1000, maxCombo: 5, counts: { perfect: 5, great: 0, good: 0, miss: 0 } })).json();
  assert.equal(r.closed, true);
  const lb = await (await call('/api/leaderboard?level=1')).json();
  assert.equal((lb.entries || []).length, 0);
});

test('유저 맵 타일: 직접 놓은 타일(tl) · 고른 난이도(tdiff)', () => {
  const bars = 4;
  const tl = Array.from({ length: bars }, (_, i) => '0...1...2...3...'.replace(/\d/g, (d) => String((Number(d) + i) % 4)));
  const raw = { kind: 'tiles', name: '직접', bpm: 100, bars: autoDrums([[], [], [], []], 'easy'), melody: ['_:16', '_:16', '_:16', '_:16'], prog: ['C', 'C', 'C', 'C'], tl, tdiff: 3 };
  const m = cleanMap(raw);
  assert.ok(m, 'cleanMap 통과');
  assert.deepEqual(m.tl, tl);
  assert.equal(m.tdiff, 3);
  const lap = mapTileLap(m);
  assert.ok(lap && lap.pattern.length >= 8);
  // 줄은 놓은 그대로
  for (const t of lap.pattern) assert.equal(String(t.lane), tl[Math.floor(t.at / 16)][t.at % 16]);
  assert.ok(mapTileMax(m) > 0);
  // 이상한 tl·적은 타일은 받지 않음
  assert.equal(cleanMap({ ...raw, tl: tl.map(() => '0...............') }), null);
  assert.ok(!cleanMap({ ...raw, tl: ['x'], melody: ['C4:4 D4:4 E4:4 F4:4', 'G4:4 A4:4 B4:4 C5:4', 'C4:16', 'C4:16'] }).tl);
});

test('✨ PERFECT+ 곡(사계 봄): 타일 전용 곡 · 만점은 전부 PERFECT+ · 서버 검사', async () => {
  const T = await import('../public/js/tiles.js');
  const song = T.tileSong('t101');
  assert.ok(song && song.level.name.includes('봄'));
  assert.equal(T.hasPplus(101), true);
  assert.equal(T.hasPplus(8), false);
  assert.equal(T.tilePoints('pplus', 1), Math.round(1200 * 1.01));
  const c = T.tileCourse(101);
  // 첫 타일 만점 = PERFECT+ 점수
  const first = c.tiles.find((t) => !t.coin);
  assert.equal(first.pts, T.tilePoints('pplus', 1) + (first.rows - 1) * T.HOLD_PTS);
  assert.ok(T.checkTileRun(101, { tiles: c.points, laps: T.MAX_LAPS, maxCombo: 9999 }, 9999).ok);
  assert.equal(T.checkTileRun(101, { tiles: c.points + 1, laps: T.MAX_LAPS }, 9999).ok, false);
  // 드럼 단계 목록에는 안 들어감
  const { getLevel } = await import('../public/js/charts.js');
  assert.equal(getLevel(101), null);
});
