// 🩹 서버에 못 올라간 타일 기록 한 번 올리기 (2026-12-02 건의 '랭킹 기록과 내 최고 기록이 달라요')
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs';
import { loadConfig } from '../server/config.js';
import { createApp } from '../server/app.js';
import { validateTileLost, tileCourse, TLOST_FROM, TLOST_TO } from '../public/js/tiles.js';

const at = TLOST_FROM + 24 * 3600_000;
test('validateTileLost: 코스 안 점수·시즌 2 기간만, 라 캄파넬라(24) 안 받음', () => {
  const c4 = tileCourse(4);
  assert.equal(validateTileLost({ song: 4, tiles: c4.points, laps: 4, at }).ok, true);
  assert.equal(validateTileLost({ song: 4, tiles: c4.points + 1, laps: 4, at }).ok, false);
  assert.equal(validateTileLost({ song: 4, tiles: c4.lapPts[0] + 1, laps: 0, at }).ok, false); // 첫 바퀴도 못 돌았는데 그보다 많이
  assert.equal(validateTileLost({ song: 4, tiles: 1000, laps: 4, at }).ok, false); // 4바퀴 돌았는데 너무 적음
  assert.equal(validateTileLost({ song: 4, tiles: 50000, laps: 0, at: TLOST_TO }).ok, false);
  assert.equal(validateTileLost({ song: 4, tiles: 50000, laps: 0, at: TLOST_FROM - 1 }).ok, false);
  assert.equal(validateTileLost({ song: 24, tiles: 50000, laps: 0, at }).ok, false);
  assert.equal(validateTileLost({ song: 999, tiles: 50000, laps: 0, at }).ok, false);
});

let server, base, tmp;
before(async () => {
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'kk-tlost-'));
  const cfg = loadConfig({ SESSION_SECRET: 'test-secret', DATA_FILE: path.join(tmp, 'db.json'), GATE_MODE: 'open', ADMIN_TOKEN: 'adm' });
  ({ server } = createApp(cfg, {}));
  await new Promise((r) => server.listen(0, r));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => {
  server.close();
  fs.rmSync(tmp, { recursive: true, force: true });
});
function client() {
  const jar = {};
  return async (method, p, body, headers = {}) => {
    const res = await fetch(base + p, {
      method,
      headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), Cookie: Object.entries(jar).map(([k, v]) => `${k}=${v}`).join('; '), ...headers },
      body: body ? JSON.stringify(body) : undefined,
    });
    for (const ck of res.headers.getSetCookie()) {
      const [kv] = ck.split(';');
      const i = kv.indexOf('=');
      jar[kv.slice(0, i)] = kv.slice(i + 1);
    }
    return { status: res.status, json: await res.json().catch(() => null) };
  };
}

test('🩹 /api/runs 에 tlost 얹으면 타일 랭킹에 (더 높을 때만, 잘못된 건 done 으로 버림)', async () => {
  const c = client();
  assert.equal((await c('POST', '/api/admin/s2', { open: true }, { 'X-Admin-Token': 'adm' })).status, 200);
  assert.equal((await c('POST', '/api/guest', { name: '타일되살림', ig: 'tile.lost' })).status, 200);
  const c4 = tileCourse(4);
  const r = (await c('POST', '/api/runs', { level: 't4', tlost: [{ song: 4, tiles: c4.points, laps: 4, at }, { song: 24, tiles: 5000, laps: 0, at }] })).json;
  assert.ok(r.runToken);
  assert.deepEqual(r.tlost.done.sort(), ['24', '4']);
  assert.equal(r.tlost.best['4'], c4.points);
  const lb = (await c('GET', '/api/leaderboard?level=t4')).json;
  assert.equal(lb.entries[0].score, c4.points);
  assert.equal(lb.entries[0].username, '타일되살림');
  // 낮은 값은 기록을 안 내림
  const r2 = (await c('POST', '/api/runs', { level: 't4', tlost: [{ song: 4, tiles: 1000, laps: 0, at }] })).json;
  assert.equal(r2.tlost.best['4'], c4.points);
});

test('🗄 시즌 2 가 끝나면 타일 곡별 랭킹은 새로 · 예전 기록은 my-bests 의 tilesOld 로만 (2026-12-07)', async () => {
  const { SEASONS } = await import('../public/js/season.js');
  const c = client();
  assert.equal((await c('POST', '/api/guest', { name: '시즌넘김', ig: 'season.next' })).status, 200);
  const c4 = tileCourse(4);
  await c('POST', '/api/runs', { level: 't4', tlost: [{ song: 4, tiles: c4.points - 5, laps: 4, at }] });
  assert.ok((await c('GET', '/api/leaderboard?level=t4')).json.entries.length >= 1);
  const real = Date.now;
  Date.now = () => SEASONS[1].end + 60_000;
  try {
    assert.equal((await c('GET', '/api/hall')).status, 200);
    assert.equal((await c('GET', '/api/leaderboard?level=t4')).json.entries.length, 0);
    const mb = (await c('GET', '/api/my-bests')).json;
    assert.deepEqual(mb.tiles, {});
    assert.equal(mb.tilesOld['4'].tiles, c4.points - 5);
  } finally {
    Date.now = real;
  }
});
