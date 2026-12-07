// Neon(Postgres) ⇄ Cloudflare D1 데이터 옮기기·맞춰 보기 (2026-11-21). GitHub Actions 'D1 옮기기' 가 돌림
//
//   node scripts/d1-sync.mjs prepare        D1 'okaystra' 만들기(없으면) · id 출력 · Neon 표마다 줄 수
//   node scripts/d1-sync.mjs copy           D1 에 표 만들고 Neon 전부 복사 → 맞춰 보기(빠진 줄은 따라잡기로 채움) → 안 맞으면 실패
//   node scripts/d1-sync.mjs catchup        (D1 로 바꾼 뒤) 복사 시작 뒤 Neon 에 생긴/바뀐 줄을 D1 에 합침 → 최종 맞춰 보기
//   node scripts/d1-sync.mjs verify         Neon 과 D1 비교 보고만 (아무것도 안 바꿈)
//   node scripts/d1-sync.mjs back           (Neon 으로 되돌린 뒤) D1 로 바꾼 뒤 D1 에 생긴/바뀐 줄을 Neon 에 합침
//   node scripts/d1-sync.mjs backfill       예전 통계(plays·sessions, 15만 줄+)를 그날 남은 D1 쓰기 한도 안에서 조금씩 (매일 Actions 가 돌림)
//
//   ⚠ D1 무료 쓰기 = 하루 10만 줄(색인 포함, UTC 0시 = 한국 9시 초기화) → 통계 두 표는 copy·catchup 에서 빼고 backfill 로 며칠에 나눠 옮김
//
//   환경: CLOUDFLARE_API_TOKEN · CLOUDFLARE_ACCOUNT_ID · NEON_DATABASE_URL (GitHub 비밀값) · D1_NAME(기본 okaystra)
//   시험: D1_LOCAL=파일.sqlite 면 D1 대신 node:sqlite 파일, NEON_LOCAL=pglite 폴더면 Neon 대신 PGlite
//
//   표마다: cols(열·형 i 정수 r 실수 t 글자 j JSON) · pk · ts(바뀐 시각 SQL, 따라잡기 기준) · merge(따라잡기 때 이미 있으면)
//   전체 복사는 Neon 값이 이김(D1 은 아직 아무도 안 씀), 따라잡기는 '더 높은 점수·더 늦은 시각·빈 칸만 채움' 처럼 둘 다 살림

import { D1_SCHEMA, D1_ALTERS } from '../server/d1store.js';

/** 통계 표 (backfill 로 따로 옮김) */
const MAIN = (list) => list.filter((t) => !t.backfill);

export const TABLES = [
  {
    name: 'settings', cols: { key: 't', value: 't' }, pk: ['key'], ts: null,
    merge: 'NOTHING',
    // d1:* · d1schema:* 는 옮기기 상태 표시(D1 에만 있어야 함) → 두 DB 사이에 주고받지 않음
    //   (11-22 되돌릴 때 d1:switched_at 이 Neon 으로 갔다가 다음 복사 때 D1 로 돌아와 '이미 쓰는 중' 으로 멈췄음)
    only: "key NOT LIKE 'd1:%' AND key NOT LIKE 'd1schema:%' AND key NOT LIKE 'set:cache:%'",
  },
  {
    name: 'players', cols: { igsid: 't', username: 't', follow_verified_at: 'i', ig: 't', created_at: 'i', checked_at: 'i', hidden_at: 'i', kakao: 't', google: 't', av: 't', intro: 't' }, pk: ['igsid'],
    ts: 'COALESCE(created_at, 0) >= $S OR ABS(COALESCE(checked_at, 0)) >= $S OR COALESCE(hidden_at, 0) >= $S',
    merge: `username = COALESCE(players.username, excluded.username), ig = COALESCE(players.ig, excluded.ig),
      created_at = COALESCE(players.created_at, excluded.created_at), checked_at = COALESCE(players.checked_at, excluded.checked_at)`,
  },
  {
    name: 'scores', cols: { igsid: 't', level: 'i', score: 'i', grade: 't', max_combo: 'i', at: 'i', chk: 't' }, pk: ['igsid', 'level'], ts: 'at >= $S',
    merge: 'score = excluded.score, grade = excluded.grade, max_combo = excluded.max_combo, at = excluded.at, chk = excluded.chk WHERE excluded.score > scores.score',
  },
  {
    name: 'level_tries', cols: { igsid: 't', level: 'i', starts: 'i', clears: 'i', last_at: 'i' }, pk: ['igsid', 'level'], ts: 'last_at >= $S',
    merge: 'starts = MAX(level_tries.starts, excluded.starts), clears = MAX(level_tries.clears, excluded.clears), last_at = excluded.last_at',
  },
  {
    name: 'season_scores', cols: { season: 'i', igsid: 't', level: 'i', score: 'i', at: 'i' }, pk: ['season', 'igsid', 'level'], ts: 'at >= $S',
    merge: 'score = excluded.score, at = excluded.at WHERE excluded.score > season_scores.score',
  },
  {
    name: 'hall', cols: { season: 'i', board: 't', rank: 'i', igsid: 't', username: 't', score: 'i', n: 'i', rounds: 'i', at: 'i', image: 't', msg: 't' }, pk: ['season', 'board', 'rank'], ts: null,
    merge: 'image = COALESCE(hall.image, excluded.image), msg = COALESCE(hall.msg, excluded.msg)', page: 50,
  },
  {
    name: 'maps', cols: { id: 't', igsid: 't', nick: 't', name: 't', bpm: 'r', bars: 'i', diff: 'i', data: 'j', at: 'i', plays: 'i', likes: 'i', reports: 'i', hidden_at: 'i' }, pk: ['id'], ts: null,
    merge: `plays = CASE WHEN excluded.plays > maps.plays THEN excluded.plays ELSE maps.plays END,
      likes = CASE WHEN excluded.likes > maps.likes THEN excluded.likes ELSE maps.likes END,
      reports = CASE WHEN excluded.reports > maps.reports THEN excluded.reports ELSE maps.reports END,
      hidden_at = COALESCE(maps.hidden_at, excluded.hidden_at)`,
    page: 100,
  },
  { name: 'map_votes', cols: { map_id: 't', who: 't', kind: 't' }, pk: ['map_id', 'who', 'kind'], ts: null, merge: 'NOTHING' },
  {
    name: 'map_scores', cols: { map_id: 't', mode: 't', igsid: 't', nick: 't', score: 'i', at: 'i' }, pk: ['map_id', 'mode', 'igsid'], ts: 'at >= $S',
    merge: 'score = excluded.score, nick = excluded.nick, at = excluded.at WHERE excluded.score > map_scores.score',
  },
  {
    // id 는 자동 번호 → 따라잡기 땐 id 빼고 (같은 시각·내용이 없을 때만) 넣음
    name: 'suggestions', cols: { id: 'i', at: 'i', kind: 't', body: 't', nick: 't', vid: 't', done_at: 'i', contact: 't' }, pk: ['id'],
    ts: 'at >= $S OR COALESCE(done_at, 0) >= $S', serial: ['at', 'body'],
  },
  {
    name: 'recover_requests', cols: { id: 'i', token: 't', at: 'i', nick: 't', old_ig: 't', now_ig: 't', memo: 't', status: 't', igsid: 't', done_at: 'i', from_igsid: 't' }, pk: ['id'],
    ts: 'at >= $S OR COALESCE(done_at, 0) >= $S', serial: ['token'],
    serialMerge: `status = excluded.status, igsid = excluded.igsid, done_at = excluded.done_at
      WHERE recover_requests.done_at IS NULL AND excluded.done_at IS NOT NULL`,
  },
  {
    name: 'sessions', cols: { sid: 't', vid: 't', started_at: 'i', last_at: 'i', active_sec: 'i', ref: 't', device: 't' }, pk: ['sid'], ts: 'last_at >= $S',
    merge: `started_at = CASE WHEN excluded.started_at < sessions.started_at THEN excluded.started_at ELSE sessions.started_at END,
      last_at = CASE WHEN excluded.last_at > sessions.last_at THEN excluded.last_at ELSE sessions.last_at END,
      active_sec = CASE WHEN excluded.active_sec > sessions.active_sec THEN excluded.active_sec ELSE sessions.active_sec END`,
    page: 5000, light: true, backfill: 'started_at',
  },
  {
    name: 'plays', cols: { id: 't', sid: 't', vid: 't', level: 't', mode: 't', started_at: 'i', ended_at: 'i', result: 't', score: 'i', stars: 'i', sec: 'i' }, pk: ['id'],
    ts: 'started_at >= $S OR COALESCE(ended_at, 0) >= $S',
    merge: `ended_at = COALESCE(plays.ended_at, excluded.ended_at), result = COALESCE(plays.result, excluded.result), score = COALESCE(plays.score, excluded.score),
      stars = COALESCE(plays.stars, excluded.stars), sec = COALESCE(plays.sec, excluded.sec)`,
    page: 5000, light: true, backfill: 'started_at',
  },
  {
    name: 'ranked', cols: { season: 't', igsid: 't', rating: 'i', games: 'i', at: 'i', data: 'j' }, pk: ['season', 'igsid'], ts: 'at >= $S',
    merge: 'rating = excluded.rating, games = excluded.games, at = excluded.at, data = excluded.data WHERE excluded.at > ranked.at',
  },
  {
    name: 'ranked_runs', cols: { igsid: 't', level: 'i', rating: 'i', at: 'i', data: 'j' }, pk: ['igsid', 'level'], ts: 'at >= $S',
    merge: 'rating = excluded.rating, at = excluded.at, data = excluded.data WHERE excluded.at > ranked_runs.at',
  },
];

// ---------------------------------------------------------------- 값 → SQL 글자
export function lit(v, type) {
  if (v === null || v === undefined) return 'NULL';
  if (type === 'i' || type === 'r') {
    const s = typeof v === 'bigint' ? v.toString() : String(v).trim();
    if (!/^-?\d+(\.\d+)?(e[+-]?\d+)?$/i.test(s)) throw new Error(`숫자가 아님: ${s}`);
    if (type === 'i' && !/^-?\d+$/.test(s)) return String(Math.round(Number(s)));
    return s;
  }
  const s = type === 'j' && typeof v !== 'string' ? JSON.stringify(v) : String(v);
  if (s.includes('\u0000')) throw new Error('글자에 NUL');
  return "'" + s.replace(/'/g, "''") + "'";
}

/** 비교용으로 값 하나를 글자로 (Neon 은 BIGINT 를 글자로, jsonb 는 객체로 줌) */
export function norm(v, type) {
  if (v === null || v === undefined) return '∅';
  if (type === 'i' || type === 'r') return String(Number(v));
  if (type === 'j') return typeof v === 'string' ? JSON.stringify(JSON.parse(v)) : JSON.stringify(v);
  return String(v);
}

// ---------------------------------------------------------------- DB 연결
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Cloudflare D1 REST (Worker 밖에서 D1 읽고 쓰기) */
export function d1Rest({ token, account, name }) {
  const base = `https://api.cloudflare.com/client/v4/accounts/${account}/d1/database`;
  let id = null;
  // 🧯 이 스크립트가 읽고 쓴 줄 수 (D1 이 알려 주는 meta) → 끝날 때 usage_day 에 더함 (사이트 한도 브레이크가 알게, 2026-11-22)
  const used = { r: 0, w: 0 };
  async function call(url, init = {}) {
    for (let i = 0; ; i++) {
      let res, body;
      try {
        res = await fetch(url, { ...init, headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', ...(init.headers || {}) } });
        body = await res.json().catch(() => null);
      } catch (e) {
        if (i < 4) { await sleep(1000 * 2 ** i); continue; }
        throw e;
      }
      if (res.ok && body && body.success) return body.result;
      const msg = JSON.stringify(body && body.errors ? body.errors : body).slice(0, 500);
      if ((res.status === 429 || res.status >= 500) && i < 4) { await sleep(1000 * 2 ** i); continue; }
      throw new Error(`D1 API ${res.status}: ${msg}`);
    }
  }
  return {
    kind: 'd1',
    async find() {
      const list = await call(`${base}?name=${encodeURIComponent(name)}`);
      const db = (list || []).find((d) => d.name === name);
      if (db) id = db.uuid;
      return db || null;
    },
    async create() {
      const db = await call(base, { method: 'POST', body: JSON.stringify({ name, primary_location_hint: 'apac' }) });
      id = db.uuid;
      return db;
    },
    async q(sql, params) {
      if (!id && !(await this.find())) throw new Error(`D1 '${name}' 없음 — prepare 먼저`);
      const r = await call(`${base}/${id}/query`, { method: 'POST', body: JSON.stringify(params ? { sql, params } : { sql }) });
      for (const x of r || []) {
        used.r += Number((x.meta && x.meta.rows_read) || 0);
        used.w += Number((x.meta && x.meta.rows_written) || 0);
      }
      return (r && r[0] && r[0].results) || [];
    },
    used,
    /** 지금까지 쓴 양을 오늘 usage_day 에 더함 (사이트 브레이크가 스크립트 몫까지 알게). 실패해도 그냥 넘어감 */
    async reportUsage(log = console.log) {
      const add = { r: used.r, w: used.w };
      if (!add.r && !add.w) return;
      used.r -= add.r;
      used.w -= add.w;
      const day = new Date().toISOString().slice(0, 10);
      try {
        await this.q(`INSERT INTO usage_day (day, r, w, q) VALUES ('${day}', ${Math.floor(add.r)}, ${Math.floor(add.w)}, 0) ON CONFLICT (day) DO UPDATE SET r = usage_day.r + excluded.r, w = usage_day.w + excluded.w`);
        log(`🧯 이 작업이 D1 에서 읽은 줄 ${add.r.toLocaleString()} · 쓴 줄 ${add.w.toLocaleString()} → 사이트 한도 브레이크에 더함`);
      } catch (e) {
        log('usage_day 더하기 못 함', e.message);
      }
    },
  };
}

/** 오늘(UTC) 이 계정 D1 에서 읽은·쓴 줄 (Cloudflare GraphQL). 못 읽으면 null */
export async function d1UsageToday({ token, account }) {
  try {
    const date = new Date().toISOString().slice(0, 10);
    const res = await fetch('https://api.cloudflare.com/client/v4/graphql', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        query: `query($a: String!, $d: Date!) { viewer { accounts(filter: { accountTag: $a }) { d1AnalyticsAdaptiveGroups(limit: 100, filter: { date: $d }) { sum { rowsRead rowsWritten } } } } }`,
        variables: { a: account, d: date },
      }),
    });
    const j = await res.json();
    const groups = j && j.data && j.data.viewer.accounts[0] && j.data.viewer.accounts[0].d1AnalyticsAdaptiveGroups;
    if (!groups) return null;
    return groups.reduce((o, g) => ({ r: o.r + Number(g.sum.rowsRead || 0), w: o.w + Number(g.sum.rowsWritten || 0) }), { r: 0, w: 0 });
  } catch {
    return null;
  }
}

/**
 * 🧯 무거운 작업(표 전체 읽기) 전에: 오늘 D1 사용량이 이미 많으면 멈춤 (2026-11-22 옮기기 작업이 읽기 한도의 절반을 써서 사이트가 멈춘 일)
 *   읽기 30%·쓰기 30% 넘으면 멈춤. 급할 땐 FORCE=1
 */
export async function guardHeavy(what, { token, account, env = process.env, log = console.log } = {}) {
  if (env.D1_LOCAL || env.FORCE === '1') return;
  const u = await d1UsageToday({ token, account });
  if (!u) return void log(`⚠ 오늘 D1 사용량을 못 읽음 — ${what} 그대로 진행`);
  log(`오늘(UTC) D1 읽은 줄 ${u.r.toLocaleString()} / 5,000,000 · 쓴 줄 ${u.w.toLocaleString()} / 100,000`);
  if (u.r > 1_500_000 || u.w > 30_000)
    throw new Error(`오늘 D1 사용량이 이미 많아서 ${what} 안 함 (읽기 30%·쓰기 30% 넘음). 한국 오전 9시(UTC 0시) 지나서 다시, 급하면 FORCE=1`);
}

/** Neon (Postgres) */
export async function neonDb(url) {
  const { neon } = await import('@neondatabase/serverless');
  const sql = neon(url, { fullResults: false });
  return { kind: 'pg', q: (text) => sql.query(text, []) };
}

/** 시험용: node:sqlite 파일을 D1 처럼 */
export async function localSqlite(file) {
  const { DatabaseSync } = await import('node:sqlite');
  const db = new DatabaseSync(file);
  return {
    kind: 'd1',
    async find() { return { uuid: 'local', name: file }; },
    async create() { return { uuid: 'local', name: file }; },
    async q(sql) {
      const st = db.prepare(sql);
      return st.columns().length ? st.all() : (st.run(), []);
    },
  };
}

/** 시험용: PGlite 를 Neon 처럼 */
export async function localPg(pglite) {
  return { kind: 'pg', q: async (text) => (await pglite.query(text)).rows };
}

// ---------------------------------------------------------------- 읽기 · 쓰기
/** since 뒤에 바뀐 줄만 (ts 가 없는 작은 표는 늘 전부) */
const sinceSql = (t, since) => {
  const conds = [];
  if (t.only) conds.push(`(${t.only})`);
  if (since && t.ts) conds.push(`(${t.ts.replaceAll('$S', String(Math.floor(since)))})`);
  return conds.length ? `WHERE ${conds.join(' AND ')}` : '';
};

/** 표 전부(또는 since 뒤에 바뀐 줄) 읽기 — pk 순서로 나눠서 */
export async function readTable(db, t, { since = 0, cols = Object.keys(t.cols) } = {}) {
  const out = [];
  const page = t.page || 2000;
  const where = sinceSql(t, since);
  const order = t.pk.join(', ');
  // OFFSET 대신 '마지막 줄 다음부터' (2026-11-22: OFFSET 은 앞 줄을 매번 다시 읽어 D1 읽기 160만 줄을 씀)
  const sel = [...new Set([...cols, ...t.pk])];
  let last = null;
  for (;;) {
    const after = last ? `(${t.pk.join(', ')}) > (${t.pk.map((k) => lit(last[k], t.cols[k])).join(', ')})` : '';
    const w = after ? (where ? `${where} AND ${after}` : `WHERE ${after}`) : where;
    const rows = await db.q(`SELECT ${sel.join(', ')} FROM ${t.name} ${w} ORDER BY ${order} LIMIT ${page}`);
    for (const r of rows) {
      const o = {};
      for (const c of cols) o[c] = r[c];
      out.push(o);
    }
    if (rows.length < page) return out;
    last = rows[rows.length - 1];
  }
}

async function countOf(db, t) {
  return Number((await db.q(`SELECT COUNT(*) AS n FROM ${t.name}`))[0].n);
}

/**
 * 줄들을 넣기. mode 'replace' = 있으면 덮어씀(전체 복사) / 'merge' = 표의 merge 규칙(따라잡기)
 *   한 문장 90KB 넘지 않게 여러 줄씩 묶음
 */
export async function writeRows(db, t, rows, mode) {
  if (!rows.length) return 0;
  const serial = mode === 'merge' && t.serial;
  const cols = Object.keys(t.cols).filter((c) => !(serial && c === 'id'));
  const nonPk = cols.filter((c) => !t.pk.includes(c));
  if (serial) {
    // 자동 번호 표: 같은 줄(serial 열이 같은)이 없을 때만 (id 는 받는 쪽이 새로)
    let n = 0;
    for (const r of rows) {
      const vals = cols.map((c) => lit(r[c], t.cols[c]));
      const same = t.serial.map((c) => `${c} = ${lit(r[c], t.cols[c])}`).join(' AND ');
      const conflict = t.serialMerge ? ` ON CONFLICT (${t.serial.join(', ')}) DO UPDATE SET ${t.serialMerge}` : '';
      if (t.serialMerge) await db.q(`INSERT INTO ${t.name} (${cols.join(', ')}) VALUES (${vals.join(', ')})${conflict}`);
      else await db.q(`INSERT INTO ${t.name} (${cols.join(', ')}) SELECT ${vals.join(', ')} WHERE NOT EXISTS (SELECT 1 FROM ${t.name} WHERE ${same})`);
      n++;
    }
    return n;
  }
  const conflict =
    mode === 'replace'
      ? nonPk.length ? `DO UPDATE SET ${nonPk.map((c) => `${c} = excluded.${c}`).join(', ')}` : 'DO NOTHING'
      : t.merge === 'NOTHING' || !t.merge ? 'DO NOTHING' : `DO UPDATE SET ${t.merge}`;
  const head = `INSERT INTO ${t.name} (${cols.join(', ')}) VALUES `;
  const tail = ` ON CONFLICT (${t.pk.join(', ')}) ${conflict}`;
  let chunk = [];
  let size = 0;
  let n = 0;
  const flush = async () => {
    if (!chunk.length) return;
    await db.q(head + chunk.join(', ') + tail);
    n += chunk.length;
    chunk = [];
    size = 0;
  };
  for (const r of rows) {
    const v = '(' + cols.map((c) => lit(r[c], t.cols[c])).join(', ') + ')';
    if (chunk.length && (size + v.length > 90_000 || chunk.length >= 500)) await flush();
    chunk.push(v);
    size += v.length;
  }
  await flush();
  return n;
}

/** pk 로 줄 지우기 (200줄씩) */
export async function deleteRows(db, t, rows) {
  let n = 0;
  for (let i = 0; i < rows.length; i += 200) {
    const part = rows.slice(i, i + 200);
    // OR 로 이으면 D1 의 '식 깊이 100' 에 걸림 → (주 키) IN (VALUES …)
    const vals = part.map((r) => '(' + t.pk.map((c) => lit(r[c], t.cols[c])).join(', ') + ')').join(', ');
    await db.q(`DELETE FROM ${t.name} WHERE (${t.pk.join(', ')}) IN (VALUES ${vals})`);
    n += part.length;
  }
  return n;
}

// ---------------------------------------------------------------- 맞춰 보기
const keyOf = (t, r) => t.pk.map((c) => norm(r[c], t.cols[c])).join('\u0001');
const rowOf = (t, r) => Object.keys(t.cols).map((c) => norm(r[c], t.cols[c])).join('\u0001');
const tsOf = (r) => Math.max(0, ...['at', 'created_at', 'checked_at', 'hidden_at', 'last_at', 'started_at', 'ended_at', 'done_at'].map((c) => Math.abs(Number(r[c]) || 0)));

/**
 * src 의 줄이 dst 에 다 있고 같은지. { table, src, dst, missing, diff, extra, lateOnly }
 *   lateOnly = 빠지거나 다른 줄이 전부 `late` 이후에 바뀐 것 (복사 중에 새로 생긴 기록 → 따라잡기로 채워질 것)
 */
export async function compare(src, dst, { late = Infinity, tables = MAIN(TABLES) } = {}) {
  const report = [];
  for (const t of tables) {
    const cols = t.light ? [...t.pk, ...Object.keys(t.cols).filter((c) => /_at$/.test(c))] : Object.keys(t.cols);
    const [a, b] = await Promise.all([readTable(src, t, { cols }), readTable(dst, t, { cols })]);
    const bm = new Map(b.map((r) => [keyOf(t, r), r]));
    const sub = (r) => (t.light ? t.pk.map((c) => norm(r[c], t.cols[c])).join('\u0001') : rowOf(t, r));
    let missing = 0, diff = 0, notLate = 0, missingLate = 0;
    const samples = [];
    const fix = []; // src 에서 다르거나 빠진 줄 (light 표 빼고) → 고쳐 넣기용
    for (const r of a) {
      const k = keyOf(t, r);
      const o = bm.get(k);
      if (!o || sub(o) !== sub(r)) {
        if (!o) missing++;
        else diff++;
        if (!t.light && fix.length < 20000) fix.push(r);
        if (tsOf(r) < late) {
          notLate++;
          if (samples.length < 3) samples.push(t.pk.map((c) => r[c]).join('/'));
        } else if (!o) missingLate++;
      }
      bm.delete(k);
    }
    // dst 에만 있는 줄 (src 에서 지워진 것). settings 의 d1:* 표시는 옮기기용이라 뺌
    const extraRows = [...bm.values()].filter((r) => !(t.name === 'settings' && /^d1(:|schema:)/.test(r.key)));
    report.push({ table: t.name, src: a.length, dst: b.length, missing, diff, extra: bm.size, extraRows, notLate, missingLate, samples, fix });
  }
  return report;
}

export function printReport(title, report) {
  console.log(`\n=== ${title} ===`);
  console.log('표'.padEnd(18) + 'Neon'.padStart(9) + 'D1'.padStart(9) + '  빠짐  다름  D1에만');
  for (const r of report)
    console.log(r.table.padEnd(18) + String(r.src).padStart(9) + String(r.dst).padStart(9) + String(r.missing).padStart(6) + String(r.diff).padStart(6) + String(r.extra).padStart(8) + (r.notLate ? `  ⚠ ${r.notLate} (예: ${r.samples.join(', ')})` : ''));
}

/** secret:session(로그인 쿠키 서명 키)이 같은지 — 값은 안 찍음 */
export async function sameSessionSecret(a, b) {
  const get = async (db) => ((await db.q(`SELECT value FROM settings WHERE key = 'secret:session'`))[0] || {}).value || null;
  const [x, y] = await Promise.all([get(a), get(b)]);
  return { neon: !!x, d1: !!y, same: !!x && x === y };
}

// ---------------------------------------------------------------- 명령
/** WITHOUT ROWID 로 바꾼 표가 예전(보통 표) 모양으로 비어 있으면 지우고 다시 만듦 (11-21 미리 복사 때 만든 빈 표) */
const ROWLESS = ['used_runs', 'sessions', 'plays', 'rooms', 'transfers', 'season_scores', 'hall'];

export async function createSchema(d1) {
  for (const t of ROWLESS) {
    const row = (await d1.q(`SELECT sql FROM sqlite_master WHERE type = 'table' AND name = ${lit(t, 't')}`))[0];
    if (!row || /WITHOUT ROWID/i.test(row.sql)) continue;
    const n = Number((await d1.q(`SELECT COUNT(*) AS n FROM ${t}`))[0].n);
    if (n === 0) await d1.q(`DROP TABLE ${t}`);
    else console.log(`  ⚠ ${t}: 보통 표인데 ${n}줄 있어서 그대로 둠`);
  }
  for (const s of D1_SCHEMA) await d1.q(s);
  // 나중에 더한 열 (이미 미리 복사해 둔 표엔 없음). 이미 있으면 오류 → 넘어감
  for (const a of D1_ALTERS) await d1.q(a).catch(() => {});
}

export async function copyAll(neonDb, d1, { since = 0, mode = 'replace', log = console.log, tables = MAIN(TABLES) } = {}) {
  for (const t of tables) {
    const rows = await readTable(neonDb, t, { since });
    const n = await writeRows(d1, t, rows, mode);
    log(`  ${t.name}: ${n}줄 ${mode === 'replace' ? '복사' : '합침'}`);
  }
}

const setFlag = (db, key, value) => db.q(`INSERT INTO settings (key, value) VALUES (${lit(key, 't')}, ${lit(String(value), 't')}) ON CONFLICT (key) DO UPDATE SET value = excluded.value`);
const getFlag = async (db, key) => ((await db.q(`SELECT value FROM settings WHERE key = ${lit(key, 't')}`))[0] || {}).value || null;

/**
 * copy: (처음) 전체 복사 / (미리 복사해 둔 게 있으면) 그 뒤 바뀐 줄만 → 맞춰 보기(다르거나 빠진 줄은 그 줄만 다시 넣음) → 안 맞으면 throw
 *   사이트는 아직 Neon 이라 Neon 값이 이김. 끝나면 d1:copied_at = 이번 시작 시각 (catchup 이 그 뒤부터 따라잡음)
 */
export async function runCopy(neonDb, d1, { log = console.log } = {}) {
  await createSchema(d1);
  // 되돌린 적이 있으면(그 뒤로 D1 을 안 씀) 남은 switched_at 은 옛 표시 → 지움
  const sw = Number(await getFlag(d1, 'd1:switched_at'));
  if (sw && Number(await getFlag(d1, 'd1:rolled_back_at')) > sw) await d1.q(`DELETE FROM settings WHERE key = 'd1:switched_at'`);
  // 예전에 Neon 으로 잘못 넘어간 옮기기 표시 지우기
  await neonDb.q(`DELETE FROM settings WHERE key LIKE 'd1:%' OR key LIKE 'd1schema:%'`);
  if (await getFlag(d1, 'd1:switched_at')) throw new Error('D1 이 이미 쓰이는 중(d1:switched_at 있음) — 전체 복사로 덮으면 D1 기록이 사라짐. catchup 을 쓰세요');
  const start = Date.now() - 60_000;
  const prev = Number(await getFlag(d1, 'd1:copied_at'));
  if (prev) {
    log(`미리 복사해 둔 것 있음 → ${new Date(prev).toISOString()} 뒤 바뀐 줄만`);
    await copyAll(neonDb, d1, { since: prev - 10 * 60_000, log });
  } else {
    log(`전체 복사 시작 (기준 시각 ${new Date(start).toISOString()})`);
    await copyAll(neonDb, d1, { log });
  }
  let report;
  for (let round = 1; round <= 4; round++) {
    const late = Date.now();
    report = await compare(neonDb, d1, { late });
    printReport(`맞춰 보기 ${round}`, report);
    const bad = report.filter((r) => r.missing || r.diff || r.extraRows.length);
    if (!bad.length) break;
    for (const r of bad) {
      const t = TABLES.find((x) => x.name === r.table);
      // 다르거나 빠진 줄만 다시 (복사 중에 바뀐 것, 시각이 안 바뀌는 고침(아이디 변경 등))
      if (r.fix.length) log(`  ${r.table}: ${await writeRows(d1, t, r.fix, 'replace')}줄 다시 넣음`);
      // 미리 복사한 뒤 Neon 에서 지워진 줄(계정 합치기·운영자 삭제 등)은 D1 에서도 지움 — 아직 사이트는 Neon 이라 Neon 이 기준
      if (r.extraRows.length) log(`  ${r.table}: Neon 에서 지워진 ${await deleteRows(d1, t, r.extraRows)}줄 지움`);
    }
  }
  const secret = await sameSessionSecret(neonDb, d1);
  log(`secret:session (로그인 쿠키 키): Neon ${secret.neon ? '있음' : '없음'} · D1 ${secret.d1 ? '있음' : '없음'} · ${secret.same ? '같음 ✅' : '다름 ❌'}`);
  const stuck = report.filter((r) => r.notLate || r.extraRows.length);
  if (!secret.same) throw new Error('secret:session 이 안 맞음 — 바꾸면 모두 로그아웃됨');
  if (stuck.length) throw new Error(`안 맞는 표: ${stuck.map((r) => r.table).join(', ')}`);
  await setFlag(d1, 'd1:copied_at', start);
  log('✅ 복사·맞춰 보기 통과');
  return start;
}

/** catchup: D1 로 바꾼 뒤, 복사 시작 뒤 Neon 에서 생긴/바뀐 줄을 합침 + 최종 보고 */
export async function runCatchup(neonDb, d1, { log = console.log } = {}) {
  const t0 = Number(await getFlag(d1, 'd1:copied_at'));
  if (!t0) throw new Error('d1:copied_at 없음 — copy 먼저');
  if (!(await getFlag(d1, 'd1:switched_at'))) await setFlag(d1, 'd1:switched_at', Date.now());
  log(`따라잡기: ${new Date(t0).toISOString()} 뒤 Neon 기록 → D1`);
  await copyAll(neonDb, d1, { since: t0, mode: 'merge', log });
  const report = await compare(neonDb, d1, { late: t0 });
  printReport('최종 (Neon 의 모든 줄이 D1 에 있어야 함 · 다름 = D1 에서 그 뒤 더 바뀐 것)', report);
  // 복사 시작 뒤 Neon 에 생긴 줄이 D1 에 없으면 따라잡기 실패. 그 전 줄이 없으면 D1 에서 정리(오래 숨긴 참여자 삭제 등)된 것일 수 있어 경고만
  const lost = report.filter((r) => r.missingLate);
  if (lost.length) throw new Error(`D1 에 빠진 새 줄: ${lost.map((r) => `${r.table} ${r.missingLate}`).join(', ')}`);
  const old = report.filter((r) => r.missing - r.missingLate > 0);
  if (old.length) log(`⚠ 복사 전부터 있던 줄 중 D1 에 없는 것: ${old.map((r) => `${r.table} ${r.missing - r.missingLate} (예: ${r.samples.join(', ')})`).join(' / ')} — D1 로 바꾼 뒤 지워진 것인지 확인`);
  const secret = await sameSessionSecret(neonDb, d1);
  log(`secret:session: ${secret.same ? '같음 ✅' : '다름 ❌'}`);
  if (!secret.same) throw new Error('secret:session 다름');
  log('✅ 따라잡기 통과');
}

/** back: Neon 으로 되돌린 뒤, D1 로 바꾼 뒤 D1 에 생긴/바뀐 줄을 Neon 에 합침 */
export async function runBack(neonDb, d1, { log = console.log } = {}) {
  const since = Number(await getFlag(d1, 'd1:switched_at')) || Number(await getFlag(d1, 'd1:copied_at'));
  if (!since) throw new Error('D1 로 바꾼 적 없음');
  log(`되돌리기: ${new Date(since - 120_000).toISOString()} 뒤 D1 기록 → Neon`);
  await copyAll(d1, neonDb, { since: since - 120_000, mode: 'merge', log, tables: TABLES });
  await setFlag(d1, 'd1:rolled_back_at', Date.now());
  // 다시 D1 로 갈 땐 catchup 이 그 뒤 Neon 기록을 가져오게
  await setFlag(d1, 'd1:copied_at', Date.now() - 60_000);
  await d1.q(`DELETE FROM settings WHERE key = 'd1:switched_at'`);
  const report = await compare(d1, neonDb, { tables: TABLES });
  printReport('되돌린 뒤 (D1 의 줄이 Neon 에 있어야 함, 여기선 왼쪽이 D1)', report);
  log('✅ 되돌리기 합치기 끝');
}

/** 오늘(UTC) 이 계정 D1 에 쓴 줄 수 (Cloudflare GraphQL). 못 읽으면 null */
export async function d1WrittenToday({ token, account }) {
  try {
    const date = new Date().toISOString().slice(0, 10);
    const res = await fetch('https://api.cloudflare.com/client/v4/graphql', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        query: `query($a: String!, $d: Date!) { viewer { accounts(filter: { accountTag: $a }) { d1AnalyticsAdaptiveGroups(limit: 100, filter: { date: $d }) { sum { rowsWritten } } } } }`,
        variables: { a: account, d: date },
      }),
    });
    const j = await res.json();
    const groups = j && j.data && j.data.viewer.accounts[0] && j.data.viewer.accounts[0].d1AnalyticsAdaptiveGroups;
    if (!groups) return null;
    return groups.reduce((n, g) => n + Number(g.sum.rowsWritten || 0), 0);
  } catch {
    return null;
  }
}

/**
 * backfill: 예전 통계를 오래된 것부터 budget 줄까지 D1 에 (어디까지 했는지는 D1 settings 'd1:backfill:<표>')
 *   D1 에 같은 줄이 이미 있으면(바꾼 뒤 이어진 접속 등) 합침. 돌려주는 값 = 이번에 넣은 줄 수 · 다 끝났나
 */
export async function runBackfill(neonDb, d1, { budget, log = console.log } = {}) {
  if (!(await getFlag(d1, 'd1:switched_at'))) throw new Error('아직 D1 로 안 바꿈 — migrate 먼저');
  let left = budget;
  let done = true;
  let newlyDone = false;
  for (const t of TABLES.filter((x) => x.backfill)) {
    const key = 'd1:backfill:' + t.name;
    const pos = JSON.parse((await getFlag(d1, key)) || 'null');
    // 다 옮긴 뒤에도 Neon 에 새로 쌓인 통계(STATS_DB=neon 동안)가 있으면 이어서 가져감
    const wasDone = !!(pos && pos.done);
    let ts = pos ? pos.ts : -1;
    let id = pos ? pos.id : '';
    let n = 0;
    const pk = t.pk[0];
    while (left > 0) {
      const lim = Math.min(t.page || 2000, left, neonDb.pageCap || Infinity);
      const rows = await neonDb.q(
        `SELECT ${Object.keys(t.cols).join(', ')} FROM ${t.name}
         WHERE ${t.backfill} > ${Math.floor(ts)} OR (${t.backfill} = ${Math.floor(ts)} AND ${pk} > ${lit(id, 't')})
         ORDER BY ${t.backfill}, ${pk} LIMIT ${lim}`
      );
      if (!rows.length) {
        if (!wasDone || n) {
          await setFlag(d1, key, JSON.stringify({ ts, id, done: true }));
          log(`  ${t.name}: 다 옮김 ✅`);
          newlyDone = true;
        }
        break;
      }
      await writeRows(d1, t, rows, 'merge');
      const last = rows[rows.length - 1];
      ts = Number(last[t.backfill]);
      id = String(last[pk]);
      n += rows.length;
      left -= rows.length;
      await setFlag(d1, key, JSON.stringify({ ts, id, done: false }));
    }
    const all = await countOf(neonDb, t);
    const before = await neonDb.q(`SELECT COUNT(*) AS n FROM ${t.name} WHERE ${t.backfill} < ${Math.floor(ts)} OR (${t.backfill} = ${Math.floor(ts)} AND ${pk} <= ${lit(id, 't')})`);
    log(`  ${t.name}: 이번에 ${n}줄 · Neon ${all}줄 중 ${Number(before[0].n)}줄까지 옮김 (${new Date(Math.max(0, ts)).toISOString().slice(0, 16)} 까지)`);
    const p = JSON.parse((await getFlag(d1, key)) || 'null');
    if (!p || !p.done) done = false;
  }
  // 다 따라잡은 그 판에만 맞춰 보기 (통계 표 전부 읽어서 무거움)
  if (done && newlyDone) {
    const rep = await compare(neonDb, d1, { tables: TABLES.filter((x) => x.backfill) });
    printReport('통계 옮기기 끝 — Neon 의 모든 통계 줄이 D1 에 있어야 함', rep);
    const miss = rep.filter((r) => r.missing);
    if (miss.length) throw new Error(`D1 에 빠진 통계 줄: ${miss.map((r) => `${r.table} ${r.missing}`).join(', ')}`);
  }
  return { written: budget - left, done };
}

let mainD1 = null;
async function main() {
  const cmd = process.argv[2];
  const env = process.env;
  const d1 = (mainD1 = env.D1_LOCAL
    ? await localSqlite(env.D1_LOCAL)
    : d1Rest({ token: env.CLOUDFLARE_API_TOKEN, account: env.CLOUDFLARE_ACCOUNT_ID, name: env.D1_NAME || 'okaystra' }));
  const needNeon = cmd !== 'prepare' || env.NEON_DATABASE_URL;
  if (needNeon && !env.NEON_DATABASE_URL) {
    console.error('❌ NEON_DATABASE_URL 이 없음: GitHub 저장소 Settings → Secrets and variables → Actions → New repository secret 에 NEON_DATABASE_URL (Neon 접속 주소) 를 넣어 주세요');
    process.exit(2);
  }
  const neonDbConn = env.NEON_DATABASE_URL ? await neonDb(env.NEON_DATABASE_URL) : null;
  // 11-21 scores.chk(핵 의심 확인용) 추가 — Neon 을 오래 안 깨웠으면 열이 없을 수 있음
  if (neonDbConn) await neonDbConn.q('ALTER TABLE scores ADD COLUMN IF NOT EXISTS chk TEXT');

  if (cmd === 'prepare') {
    let db = await d1.find();
    if (!db) {
      db = await d1.create();
      console.log(`D1 새로 만듦: ${db.name}`);
    }
    console.log(`D1 이름 ${db.name} · database_id ${db.uuid}`);
    if (env.GITHUB_STEP_SUMMARY) (await import('node:fs')).appendFileSync(env.GITHUB_STEP_SUMMARY, `D1 database_id: \`${db.uuid}\`\n`);
    if (neonDbConn) {
      let total = 0;
      console.log('\nNeon 줄 수:');
      for (const t of TABLES) {
        const n = await countOf(neonDbConn, t);
        total += n;
        console.log(`  ${t.name.padEnd(18)} ${n}`);
      }
      console.log(`  합계 ${total} (D1 무료 쓰기 = 하루 10만 줄, 색인도 셈)`);
      // 하루에 새로 생기는 양 (D1 무료 쓰기 한도와 비교)
      const day = Date.now() - 86400000;
      const one = async (sql) => Number((await neonDbConn.q(sql))[0].n);
      console.log('\n지난 24시간:');
      console.log(`  plays 새로 ${await one(`SELECT COUNT(*) AS n FROM plays WHERE started_at >= ${day}`)} · 끝남 ${await one(`SELECT COUNT(*) AS n FROM plays WHERE ended_at >= ${day}`)}`);
      console.log(`  sessions 새로 ${await one(`SELECT COUNT(*) AS n FROM sessions WHERE started_at >= ${day}`)} · 갱신 ${await one(`SELECT COUNT(*) AS n FROM sessions WHERE last_at >= ${day}`)}`);
      console.log(`  scores 바뀜 ${await one(`SELECT COUNT(*) AS n FROM scores WHERE at >= ${day}`)} · players 새로 ${await one(`SELECT COUNT(*) AS n FROM players WHERE created_at >= ${day}`)}`);
      console.log(`  used_runs 지금 ${await one(`SELECT COUNT(*) AS n FROM used_runs`)} · 살아 있는 것 ${await one(`SELECT COUNT(*) AS n FROM used_runs WHERE expires_at >= ${Date.now()}`)}`);
      console.log(`  plays 첫 기록 ${new Date(await one(`SELECT MIN(started_at) AS n FROM plays`)).toISOString()}`);
    }
    return;
  }
  const usage = async (when) => {
    if (env.D1_LOCAL) return null;
    const w = await d1WrittenToday({ token: env.CLOUDFLARE_API_TOKEN, account: env.CLOUDFLARE_ACCOUNT_ID });
    console.log(`D1 오늘(UTC) 쓴 줄 ${when}: ${w == null ? '못 읽음' : w.toLocaleString()} / 100,000`);
    return w;
  };
  if (cmd === 'mapfind') {
    // 🎹 사라진 유저 맵 찾기 (2026-12-01, 읽기만): ARG = 이름·닉네임 일부(없으면 BPM 165~180) — D1(숨김·신고 포함) + Neon 예전 것
    const a = String(env.ARG || '').replace(/'/g, '');
    const where = a ? `(name LIKE '%${a}%' OR nick LIKE '%${a}%')` : 'bpm BETWEEN 165 AND 180';
    const show = (r) => [r.id, r.nick, r.name, r.bpm, r.bars, r.diff, '❤' + r.likes, '신고' + r.reports, r.hidden_at ? '숨김 ' + new Date(Number(r.hidden_at)).toISOString() : '보임', new Date(Number(r.at)).toISOString()].join(' | ');
    const cols = 'id, nick, name, bpm, bars, diff, likes, reports, hidden_at, at';
    const dRows = await d1.q(`SELECT ${cols} FROM maps WHERE ${where} ORDER BY likes DESC LIMIT 40`);
    console.log(`D1 (${dRows.length})`); for (const r of dRows) console.log('  ' + show(r));
    console.log('D1 하트 많은 순 15'); for (const r of await d1.q(`SELECT ${cols} FROM maps ORDER BY likes DESC LIMIT 15`)) console.log('  ' + show(r));
    console.log('D1 숨긴 맵'); for (const r of await d1.q(`SELECT ${cols} FROM maps WHERE hidden_at IS NOT NULL ORDER BY likes DESC LIMIT 20`)) console.log('  ' + show(r));
    console.log(`D1 맵 전체 ${(await d1.q('SELECT COUNT(*) n FROM maps'))[0].n}개`);
    if (neonDbConn) {
      const have = new Set((await d1.q('SELECT id FROM maps')).map((r) => r.id));
      const nRows = await neonDbConn.q(`SELECT ${cols} FROM maps WHERE ${where} ORDER BY likes DESC LIMIT 40`);
      console.log(`Neon 예전 (${nRows.length}) — D1 에 없는 것 ★`); for (const r of nRows) console.log('  ' + (have.has(r.id) ? '  ' : '★ ') + show(r));
    }
    return;
  }
  if (cmd === 'insight') {
    // 📊 사람들이 뭘 하나 (2026-12-03 사용자 '뭘 더 추가할까', 읽기만): 최근 7일 판·곡·재방문·채팅·맵
    const DAY = 86400000, now = Date.now(), from = now - 7 * DAY;
    const kst = (t) => new Date(Number(t) + 9 * 3600000).toISOString().slice(0, 10);
    const out = (t, rows) => { console.log(`\n== ${t}`); for (const r of rows) console.log('  ' + Object.values(r).join(' | ')); };
    out('날짜별 방문(어림, w 무게) | 새 방문 | 판', await d1.q(`SELECT date((started_at + 32400000)/1000, 'unixepoch') d, SUM(w) visits, SUM(fresh * w) fresh, COUNT(DISTINCT vid) vids FROM sessions_t WHERE started_at >= ? GROUP BY d ORDER BY d`, [from]));
    out('날짜별 판 수(무게)', await d1.q(`SELECT date((started_at + 32400000)/1000, 'unixepoch') d, SUM(w) plays, COUNT(DISTINCT vid) players FROM plays_t WHERE started_at >= ? GROUP BY d ORDER BY d`, [from]));
    const pl = await d1.q(`SELECT level, mode, SUM(w) n, COUNT(DISTINCT vid) v, SUM(CASE WHEN result IN ('clear','win','done') THEN w ELSE 0 END) ok, AVG(sec) sec FROM plays_t WHERE started_at >= ? GROUP BY level, mode ORDER BY n DESC LIMIT 60`, [from]);
    out('곡·모드별 판 (level | mode | 판 | 사람 | 끝냄 | 평균초)', pl.map((r) => ({ ...r, sec: Math.round(r.sec || 0) })));
    const kinds = {};
    for (const r of pl) { const k = /^t/.test(r.level) || r.mode === 'tile' ? '타일' : /^p/.test(r.level) || r.mode === 'pad' ? '패드' : /^m|map/.test(r.level + (r.mode || '')) ? '유저맵' : r.mode || '드럼'; kinds[k] = (kinds[k] || 0) + Number(r.n); }
    console.log('\n== 종류 어림', JSON.stringify(kinds));
    out('결과 종류', await d1.q(`SELECT result, SUM(w) n FROM plays_t WHERE started_at >= ? GROUP BY result ORDER BY n DESC`, [from]));
    const vd = await d1.q(`SELECT vid, COUNT(DISTINCT date((started_at + 32400000)/1000, 'unixepoch')) days, SUM(active_sec) sec FROM sessions_t WHERE started_at >= ? GROUP BY vid`, [from]);
    const dist = {}; let secs = [];
    for (const r of vd) { dist[r.days] = (dist[r.days] || 0) + 1; secs.push(Number(r.sec) || 0); }
    secs.sort((a, b) => a - b);
    console.log(`\n== 7일 방문자 ${vd.length}명, 며칠 왔나 ${JSON.stringify(dist)}, 머문 시간 가운데 ${secs[secs.length >> 1] || 0}초 · 위 10% ${secs[Math.floor(secs.length * 0.9)] || 0}초`);
    out('기기', await d1.q(`SELECT device, SUM(w) n FROM sessions_t WHERE started_at >= ? GROUP BY device ORDER BY n DESC LIMIT 8`, [from]));
    out('어디서 왔나(ref)', await d1.q(`SELECT ref, SUM(w) n FROM sessions_t WHERE started_at >= ? GROUP BY ref ORDER BY n DESC LIMIT 10`, [from]));
    out('랭킹 기록 올린 곡(scores, 7일) level | 사람', await d1.q(`SELECT level, COUNT(*) n FROM scores WHERE at >= ? GROUP BY level ORDER BY n DESC LIMIT 30`, [from]));
    out('시즌 2 기록 곡별 사람(전체)', await d1.q(`SELECT level, COUNT(*) n, MAX(score) top FROM season_scores WHERE season = 2 GROUP BY level ORDER BY n DESC LIMIT 30`));
    out('시즌 2 참가자', await d1.q(`SELECT COUNT(DISTINCT igsid) n FROM season_scores WHERE season = 2`));
    out('새 계정(날짜별)', await d1.q(`SELECT date((created_at + 32400000)/1000, 'unixepoch') d, COUNT(*) n, SUM(kakao IS NOT NULL) k, SUM(google IS NOT NULL) g FROM players WHERE created_at >= ? GROUP BY d ORDER BY d`, [from]));
    try { out('채팅(날짜별 글 | 사람)', await d1.q(`SELECT date((at + 32400000)/1000, 'unixepoch') d, COUNT(*) n, COUNT(DISTINCT igsid) p FROM chat WHERE at >= ? GROUP BY d ORDER BY d`, [from])); } catch (e) { console.log('채팅 표 없음'); }
    out('유저 맵 새로(7일) | 맵 기록', [{ maps: (await d1.q(`SELECT COUNT(*) n FROM maps WHERE at >= ?`, [from]).catch(() => [{ n: '?' }]))[0].n, scores: (await d1.q(`SELECT COUNT(*) n FROM map_scores WHERE at >= ?`, [from]))[0].n }]);
    try { out('친구 요청·친구 줄 수', await d1.q(`SELECT substr(key, 1, instr(key, ':')) p, COUNT(*) n FROM settings WHERE key LIKE 'fr:%' OR key LIKE 'frq:%' GROUP BY p`)); } catch (e) { console.log('settings 친구 못 읽음', e.message); }
    out('지갑 다이아·코인 가운데', [{ wallets: (await d1.q(`SELECT COUNT(*) n FROM wallet`))[0].n }]);
    console.log('\n오늘', kst(now));
    return;
  }
  if (cmd === 'suggest') {
    // 💬 최근 건의 읽기 (2026-12-07, 읽기만): 저장소가 공개라 로그에 그대로 찍으면 남이 봄 → ARG = RSA 공개키(PEM 을 base64 로)
    //   로 감싸서 한 줄만 찍음 (AES-256-GCM 키를 RSA-OAEP 로). Claude 가 가진 비밀키로만 풀림. ARG 없으면 수만 찍음.
    const { publicEncrypt, randomBytes, createCipheriv, constants } = await import('node:crypto');
    const days = 14, from = Date.now() - days * 86400000;
    const rows = await d1.q(`SELECT id, at, kind, body, nick, contact, done_at FROM suggestions WHERE at >= ? ORDER BY at DESC LIMIT 400`, [from]);
    console.log(`최근 ${days}일 건의 ${rows.length}개`);
    const pem = String(env.ARG || '').trim();
    if (!pem) return;
    const key = randomBytes(32), iv = randomBytes(12);
    const c = createCipheriv('aes-256-gcm', key, iv);
    const body = Buffer.concat([c.update(JSON.stringify(rows), 'utf8'), c.final()]);
    const ek = publicEncrypt({ key: Buffer.from(pem, 'base64').toString(), padding: constants.RSA_PKCS1_OAEP_PADDING, oaepHash: 'sha256' }, key);
    console.log('ENC ' + [ek, iv, c.getAuthTag(), body].map((b) => b.toString('base64')).join('.'));
    return;
  }
  if (cmd === 'playerfind') {
    // 🔎 한 사람 기록 보기 (2026-12-02 건의 '랭킹 기록과 내 최고 기록이 달라요', 읽기만): ARG = 닉네임 일부 또는 igsid
    const a = String(env.ARG || '').replace(/'/g, '').trim();
    if (!a) return void console.log('ARG 에 닉네임 넣어 주세요');
    const ps = await d1.q(`SELECT igsid, username, ig, created_at, hidden_at, kakao IS NOT NULL k, google IS NOT NULL g FROM players WHERE igsid = ? OR username LIKE ? ORDER BY created_at DESC LIMIT 10`, [a, `%${a}%`]);
    for (const p of ps) {
      console.log(`\n== ${p.username} | ${p.igsid} | ig ${p.ig} | 만든 ${new Date(Number(p.created_at)).toISOString()} | 카카오 ${p.k} 구글 ${p.g}${p.hidden_at ? ' | 숨김' : ''}`);
      for (const r of await d1.q('SELECT level, score, grade, max_combo, at, chk FROM scores WHERE igsid = ? ORDER BY level', [p.igsid])) console.log(`  scores ${r.level} ${r.score} ${r.grade} 콤보${r.max_combo} ${new Date(Number(r.at)).toISOString()} ${r.chk || ''}`);
      for (const r of await d1.q('SELECT season, level, score, at FROM season_scores WHERE igsid = ? ORDER BY season, level', [p.igsid])) console.log(`  season${r.season} ${r.level} ${r.score} ${new Date(Number(r.at)).toISOString()}`);
      const w = await d1.q('SELECT coins, t, s2 FROM wallet WHERE igsid = ?', [p.igsid]);
      if (w[0]) console.log(`  지갑 ${w[0].coins} t ${new Date(Number(w[0].t)).toISOString()} s2 ${w[0].s2 || ''}`);
    }
    for (const r of await d1.q(`SELECT id, at, kind, body, nick, contact FROM suggestions WHERE nick LIKE ? ORDER BY at DESC LIMIT 10`, [`%${a}%`])) console.log(`건의 ${new Date(Number(r.at)).toISOString()} ${r.kind} ${r.nick} ${r.contact} ${r.body}`);
    return;
  }
  if (cmd === 'mapunhide') {
    // 🎹 신고로 숨겨진 맵 되살리기 (2026-12-01 사용자): ARG = 맵 id — 숨김 풀고 신고 기록 지움
    const id = String(env.ARG || '').replace(/[^\w-]/g, '');
    if (!id) return void console.log('ARG 에 맵 id 를 넣어 주세요');
    console.log('전', JSON.stringify(await d1.q('SELECT id, nick, name, likes, reports, hidden_at FROM maps WHERE id = ?', [id])));
    await d1.q(`DELETE FROM map_votes WHERE map_id = ? AND kind = 'report'`, [id]);
    await d1.q('UPDATE maps SET hidden_at = NULL, reports = 0 WHERE id = ?', [id]);
    console.log('후', JSON.stringify(await d1.q('SELECT id, nick, name, likes, reports, hidden_at FROM maps WHERE id = ?', [id])));
    return;
  }
  if (cmd === 'mapclean') {
    // 🎹 좋아요(❤) 1개 이하 유저 맵 지우기 (2026-11-27 사용자 요청) — 맵 + 좋아요·신고 + 맵 기록
    const ids = (await d1.q(`SELECT id FROM maps WHERE likes <= 1`)).map((r) => r.id);
    console.log(`맵 ${(await d1.q(`SELECT COUNT(*) n FROM maps`))[0].n}개 중 지울 맵 ${ids.length}개`);
    for (let i = 0; i < ids.length; i += 50) {
      const part = ids.slice(i, i + 50);
      const ph = part.map((x) => `'${String(x).replace(/[^\w-]/g, '')}'`).join(',');
      for (const t of ['map_votes', 'map_scores']) await d1.q(`DELETE FROM ${t} WHERE map_id IN (${ph})`);
      await d1.q(`DELETE FROM maps WHERE id IN (${ph})`);
    }
    console.log(`남은 맵 ${(await d1.q(`SELECT COUNT(*) n FROM maps`))[0].n}개`);
    return;
  }
  if (cmd === 'lvreset') {
    // 🔔 곡 채보를 바꿔서 그 곡 예전 기록 지우기 (2026-12-01 라 캄파넬라 24·타일 3024): ARG = "24,3024" 는 보기만, "24,3024|go" 면 지움
    const [ls, go] = String(env.ARG || '').split('|');
    const levels = ls.split(',').map(Number).filter((n) => Number.isInteger(n) && n !== 0);
    if (!levels.length) return void console.log('ARG 에 칸 번호 없음');
    const ph = levels.map(() => '?').join(',');
    const rows = await d1.q(`SELECT s.level, s.score, s.at, p.username FROM scores s LEFT JOIN players p ON p.igsid = s.igsid WHERE s.level IN (${ph}) ORDER BY s.level, s.score DESC`, levels);
    for (const r of rows) console.log('기록', r.level, r.score, new Date(r.at).toISOString(), r.username);
    const ss = await d1.q(`SELECT COUNT(*) n FROM season_scores WHERE level IN (${ph})`, levels);
    console.log(`scores ${rows.length}줄 · season_scores ${ss[0].n}줄`);
    if (go !== 'go') return void console.log('보기만 함 (지우려면 ARG 끝에 |go)');
    await d1.q(`DELETE FROM scores WHERE level IN (${ph})`, levels);
    await d1.q(`DELETE FROM season_scores WHERE level IN (${ph})`, levels);
    const { seasonAt } = await import('../public/js/season.js');
    const sn = seasonAt().n;
    for (const b of ['tiles', 'stage']) await d1.q(`INSERT INTO settings (key, value) VALUES (?, '{}') ON CONFLICT (key) DO UPDATE SET value = '{}'`, [`cache:hall2:${sn}:${b}`]);
    console.log('지움 + 시즌 총합 기억 비움');
    return;
  }
  if (cmd === 'padset') {
    // 🎲 패드 기록 그대로 되돌리기 (2026-12-01): ARG = JSON {igsid, level, score, grade, max_combo, at, chk} — 점수가 낮아져도 덮어씀
    const r = JSON.parse(env.ARG || '{}');
    const { seasonAt } = await import('../public/js/season.js');
    console.log('전', JSON.stringify(await d1.q(`SELECT * FROM scores WHERE igsid = ? AND level = ?`, [r.igsid, r.level])));
    await d1.q(`UPDATE scores SET score = ?, grade = ?, max_combo = ?, at = ?, chk = ? WHERE igsid = ? AND level = ?`, [r.score, r.grade, r.max_combo, r.at, r.chk, r.igsid, r.level]);
    const sn = seasonAt().n;
    console.log('시즌 전', JSON.stringify(await d1.q(`SELECT * FROM season_scores WHERE season = ? AND igsid = ? AND level = ?`, [sn, r.igsid, r.level])));
    await d1.q(`UPDATE season_scores SET score = ?, at = ? WHERE season = ? AND igsid = ? AND level = ?`, [r.score, r.at, sn, r.igsid, r.level]);
    await d1.q(`INSERT INTO settings (key, value) VALUES (?, '{}') ON CONFLICT (key) DO UPDATE SET value = '{}'`, [`cache:hall2:${sn}:pad`]);
    console.log('후', JSON.stringify(await d1.q(`SELECT * FROM scores WHERE igsid = ? AND level = ?`, [r.igsid, r.level])));
    const top = await d1.q(`SELECT s.score, s.at, s.chk, p.username FROM scores s LEFT JOIN players p ON p.igsid = s.igsid WHERE s.level = ? ORDER BY s.score DESC, s.at LIMIT 15`, [r.level]);
    for (const t of top) console.log('순위', 10000000 - t.score, t.username, t.chk);
    return;
  }
  if (cmd === 'padfix') {
    // 🎲 패드 기록 직접 넣기 (2026-12-01, too_fast 로 막힌 진짜 기록 — 캡처 보고): ARG = "닉네임|스테이지(1부터)|시간ms|헛침|최대콤보"
    const [nick, stg, tms, mi, combo] = String(env.ARG || '').split('|');
    const n = Number(stg) - 1;
    const { padRecMs, padScoreOf, padSlot } = await import('../public/js/padgame.js');
    const { seasonAt } = await import('../public/js/season.js');
    const pls = await d1.q(`SELECT igsid, username, ig, kakao IS NOT NULL k, google IS NOT NULL g, created_at FROM players WHERE (username = ? OR igsid = ?) AND hidden_at IS NULL`, [nick, nick]);
    console.log('찾은 계정', JSON.stringify(pls));
    if (pls.length !== 1) return void console.log('계정이 하나가 아니라 안 넣음');
    const igsid = pls[0].igsid;
    const slot = padSlot(n);
    const rec = padRecMs(Number(tms), Number(mi));
    const score = padScoreOf(rec);
    const now = Date.now();
    const chk = JSON.stringify({ pad: 1, t: Number(tms), mi: Number(mi), manual: 'too_fast 60ms 로 막힌 기록, 캡처 보고 넣음 12-01' });
    console.log('전', JSON.stringify(await d1.q(`SELECT * FROM scores WHERE igsid = ? AND level = ?`, [igsid, slot])));
    await d1.q(`INSERT INTO scores (igsid, level, score, grade, max_combo, at, chk) VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT (igsid, level) DO UPDATE SET score = excluded.score, grade = excluded.grade, max_combo = excluded.max_combo, at = excluded.at, chk = excluded.chk WHERE excluded.score > scores.score`, [igsid, slot, score, String(Number(mi)), Number(combo), now, chk]);
    const sn = seasonAt().n;
    if (sn > 1) await d1.q(`INSERT INTO season_scores (season, igsid, level, score, at) VALUES (?, ?, ?, ?, ?) ON CONFLICT (season, igsid, level) DO UPDATE SET score = excluded.score, at = excluded.at WHERE excluded.score > season_scores.score`, [sn, igsid, slot, score, now]);
    await d1.q(`INSERT INTO settings (key, value) VALUES (?, '{}') ON CONFLICT (key) DO UPDATE SET value = '{}'`, [`cache:hall2:${sn}:pad`]);
    console.log('후', JSON.stringify(await d1.q(`SELECT * FROM scores WHERE igsid = ? AND level = ?`, [igsid, slot])));
    const rk = await d1.q(`SELECT COUNT(*) n FROM scores WHERE level = ? AND score > ?`, [slot, score]);
    console.log(`스테이지 ${n + 1} 등수 ${rk[0].n + 1}위 · 시즌 ${sn}`);
    return;
  }
  if (cmd === 'shop') {
    // 🛒 상점 이용 보고 (2026-11-24, 읽기만): 지갑 owned 를 물건별로 셈 · 코인 분포
    const rows = await d1.q(`SELECT owned, coins FROM wallet`);
    const by = {};
    let buyers = 0;
    const coins = rows.map((r) => Number(r.coins) || 0).sort((a, b) => a - b);
    for (const r of rows) {
      let o = [];
      try { o = JSON.parse(r.owned || '[]'); } catch {}
      if (o.length) buyers++;
      for (const x of o) by[x] = (by[x] || 0) + 1;
    }
    const { priceOf } = await import('../public/js/shop.js');
    console.log(`지갑 ${rows.length}개 · 하나라도 산 계정 ${buyers}`);
    let spent = 0;
    for (const [id, n] of Object.entries(by).sort((a, b) => b[1] - a[1])) {
      spent += (priceOf(id) || 0) * n;
      console.log(`  ${String(n).padStart(4)}개  ${id} (${priceOf(id)})`);
    }
    const q = (f) => coins[Math.min(coins.length - 1, Math.floor(coins.length * f))] || 0;
    console.log(`쓴 코인 어림(지금 값) ${spent.toLocaleString()}`);
    console.log(`코인 잔액: 가운데 ${q(0.5)} · 위 10% ${q(0.9)} · 최고 ${coins[coins.length - 1] || 0} · 5천↑ ${coins.filter((c) => c >= 5000).length}명 · 1만↑ ${coins.filter((c) => c >= 10000).length}명 · 2.5만↑ ${coins.filter((c) => c >= 25000).length}명`);
    return;
  }
  if (cmd === 'reads') {
    // 오늘(UTC) D1 읽은 줄 합계 + 많이 읽은 쿼리 (Cloudflare GraphQL d1QueriesAdaptiveGroups)
    const token = env.CLOUDFLARE_API_TOKEN;
    const account = env.CLOUDFLARE_ACCOUNT_ID;
    const date = new Date().toISOString().slice(0, 10);
    const gql = async (query) => {
      const res = await fetch('https://api.cloudflare.com/client/v4/graphql', { method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ query, variables: { a: account, d: date } }) });
      return res.json();
    };
    const tot = await gql(`query($a: String!, $d: Date!) { viewer { accounts(filter: { accountTag: $a }) { d1AnalyticsAdaptiveGroups(limit: 100, filter: { date: $d }) { sum { rowsRead rowsWritten readQueries writeQueries } } } } }`);
    console.log('합계', JSON.stringify(tot.data ? tot.data.viewer.accounts[0].d1AnalyticsAdaptiveGroups : tot.errors));
    const q = await gql(`query($a: String!, $d: Date!) { viewer { accounts(filter: { accountTag: $a }) { d1QueriesAdaptiveGroups(limit: 40, filter: { date_geq: $d }, orderBy: [sum_rowsRead_DESC]) { count sum { rowsRead rowsWritten } dimensions { query } } } } }`);
    if (!q.data) return void console.log('쿼리별 못 읽음', JSON.stringify(q.errors));
    for (const g of q.data.viewer.accounts[0].d1QueriesAdaptiveGroups) {
      console.log(`읽음 ${Number(g.sum.rowsRead).toLocaleString().padStart(12)} · 씀 ${Number(g.sum.rowsWritten).toLocaleString().padStart(8)} · ${String(g.count).padStart(6)}번 · 한 번에 ${Math.round(g.sum.rowsRead / g.count).toLocaleString()}줄\n    ${String(g.dimensions.query).replace(/\s+/g, ' ').slice(0, 300)}`);
    }
    return;
  }
  if (cmd === 'usage') {
    // 오늘(UTC 0시 = 한국 9시부터) D1 쓴 줄 + 시간당 속도로 하루 끝 어림
    const w = await usage('지금');
    if (w != null) {
      const now = new Date();
      const hours = (now - Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())) / 3600000;
      console.log(`UTC 0시부터 ${hours.toFixed(1)}시간 · 시간당 약 ${Math.round(w / hours).toLocaleString()}줄 · 이 속도면 하루 약 ${Math.round((w / hours) * 24).toLocaleString()}줄`);
    }
    // Worker 요청 수 (무료 하루 10만 건): 오늘 합계 + 어제 + 많이 불린 주소(최근 1시간, 표본)
    try {
      const gql = async (query, variables) =>
        (await fetch('https://api.cloudflare.com/client/v4/graphql', { method: 'POST', headers: { Authorization: `Bearer ${env.CLOUDFLARE_API_TOKEN}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ query, variables }) })).json();
      const day = (d) => new Date(Date.now() - d * 86400000).toISOString().slice(0, 10);
      for (const [label, d] of [['오늘', 0], ['어제', 1]]) {
        const j = await gql(`query($a: String!, $d: Date!) { viewer { accounts(filter: { accountTag: $a }) { workersInvocationsAdaptive(limit: 100, filter: { date: $d }) { sum { requests errors } dimensions { scriptName } } } } }`, { a: env.CLOUDFLARE_ACCOUNT_ID, d: day(d) });
        const g = j.data ? j.data.viewer.accounts[0].workersInvocationsAdaptive : null;
        console.log(`Worker 요청 ${label}(UTC ${day(d)}):`, g ? g.map((x) => `${x.dimensions.scriptName} ${Number(x.sum.requests).toLocaleString()}건 (오류 ${x.sum.errors})`).join(' · ') : JSON.stringify(j.errors).slice(0, 300));
      }
      // 많이 불린 /api 주소: 최근 1시간 + 어제 같은 때 6시간 (서버가 쉬는 날이면 어제 것이 평소 모습)
      for (const [label, from, to] of [['최근 1시간', 3600000, 0], ['어제 이맘때 6시간', 30 * 3600000, 24 * 3600000]]) {
        const j = await gql(
          `query($a: String!, $s: Time!, $e: Time!) { viewer { accounts(filter: { accountTag: $a }) { httpRequestsAdaptiveGroups(limit: 40, filter: { datetime_geq: $s, datetime_lt: $e, requestSource: "eyeball", clientRequestPath_like: "/api/%" }, orderBy: [count_DESC]) { count dimensions { clientRequestPath } } } } }`,
          { a: env.CLOUDFLARE_ACCOUNT_ID, s: new Date(Date.now() - from).toISOString(), e: new Date(Date.now() - to).toISOString() }
        );
        const g = j.data ? j.data.viewer.accounts[0].httpRequestsAdaptiveGroups : null;
        if (!g) {
          console.log(`${label} 주소별 못 읽음`, JSON.stringify(j.errors).slice(0, 300));
          continue;
        }
        console.log(`${label} 많이 불린 /api 주소 (합계 ${g.reduce((a, x) => a + x.count, 0).toLocaleString()}):`);
        for (const x of g) console.log(`  ${String(x.count).padStart(6)}  ${x.dimensions.clientRequestPath}`);
      }
    } catch (e) {
      console.log('요청 수 못 읽음', e.message);
    }
    return;
  }
  if (cmd === 'backfill') {
    if (!(await d1.find()) || !(await getFlag(d1, 'd1:switched_at').catch(() => null))) return void console.log('아직 D1 로 안 바꿈 — 할 일 없음');
    const w = await usage('지금');
    // 하루 한도 10만 중 6만까지만(11-22 보수적으로), 남은 시간 실사용 몫은 남겨 둠. 사용량을 못 읽으면 조심해서 1만 5천
    // 남은 시간(UTC 0시까지) 동안 사이트가 쓸 몫(시간당 2,500줄)은 남김 — 11-22 GitHub 예약이 4시간 늦게(한국 11:39) 돌아 낮에 4만 줄 써서 그날 한도가 빠듯했음
    const cap = Number(env.BACKFILL_MAX || 40000);
    const now = new Date();
    const hoursLeft = (Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1) - now) / 3600000;
    // 🧯 2026-11-22 '한도 차는 일 없게, 보수적으로': 하루 쓰기 합계 6만(60%)까지만 (예전 9만)
    const budget = w == null ? 10000 : Math.max(0, Math.min(cap, Math.floor(60000 - w - hoursLeft * 2500)));
    console.log(`UTC 하루 끝까지 ${hoursLeft.toFixed(1)}시간 → 사이트 몫 ${Math.round(hoursLeft * 2500).toLocaleString()}줄 남김`);
    console.log(`이번 통계 옮기기 한도: ${budget}줄`);
    if (!budget) return;
    const r = await runBackfill(neonDbConn, d1, { budget });
    // 사이트의 한도 브레이크가 알게 오늘 쓴 양(usage_day)에 더하는 건 끝날 때 reportUsage 가 함 (D1 이 알려 준 실제 줄 수)
    console.log(r.done ? '✅ 예전 통계 전부 D1 에 옮김' : `이번에 ${r.written}줄. 남은 건 내일 이어서`);
    if (r.done && env.GITHUB_OUTPUT) (await import('node:fs')).appendFileSync(env.GITHUB_OUTPUT, 'done=true\n');
    await usage('끝난 뒤');
    return;
  }
  if (cmd === 'copy' || cmd === 'verify') await guardHeavy(cmd === 'copy' ? '전체 복사' : '맞춰 보기', { token: env.CLOUDFLARE_API_TOKEN, account: env.CLOUDFLARE_ACCOUNT_ID });
  if (cmd === 'copy' || cmd === 'catchup') await usage('시작 전');
  if (cmd === 'copy') return void (await runCopy(neonDbConn, d1));
  if (cmd === 'catchup') return void (await runCatchup(neonDbConn, d1));
  if (cmd === 'back') return void (await runBack(neonDbConn, d1));
  if (cmd === 'verify') {
    printReport('Neon → D1 비교', await compare(neonDbConn, d1));
    // 같은 랭킹 쿼리를 두 DB 에 돌려 다른 줄 찍기 (11-22 줄은 같은데 D1 랭킹만 달랐던 것 찾기)
    const lbSql = (lv) => `SELECT s.igsid, p.username, s.score, s.at, p.checked_at, p.hidden_at FROM scores s JOIN players p ON p.igsid = s.igsid
      WHERE s.level = ${lv} AND p.username IS NOT NULL AND p.hidden_at IS NULL AND p.checked_at IS NOT NULL ORDER BY s.score DESC, s.at ASC LIMIT 50`;
    for (const lv of [9, 12, 16, 18]) {
      const [a, b] = await Promise.all([neonDbConn.q(lbSql(lv)), d1.q(lbSql(lv))]);
      const key = (r) => `${r.igsid}|${Number(r.score)}`;
      const ka = new Set(a.map(key)), kb = new Set(b.map(key));
      const onlyA = a.filter((r) => !kb.has(key(r))), onlyB = b.filter((r) => !ka.has(key(r)));
      console.log(`\n${lv}단계 랭킹: Neon ${a.length}줄 · D1 ${b.length}줄 · Neon에만 ${onlyA.length} · D1에만 ${onlyB.length}`);
      const show = (r) => `${String(r.igsid).slice(0, 8)}… ${r.username} ${r.score} at=${r.at} chk=${r.checked_at} hid=${r.hidden_at} [types ${typeof r.score}/${typeof r.at}]`;
      for (const r of onlyA.slice(0, 5)) console.log('  Neon에만', show(r));
      for (const r of onlyB.slice(0, 5)) console.log('  D1에만  ', show(r));
      if (onlyB.length) {
        // D1 에만 있는 사람이 Neon 에선 어떤 모습인지
        for (const r of onlyB.slice(0, 3)) {
          const n = (await neonDbConn.q(`SELECT s.score, s.at, p.username, p.checked_at, p.hidden_at FROM scores s JOIN players p ON p.igsid = s.igsid WHERE s.level = ${lv} AND s.igsid = ${lit(r.igsid, 't')}`))[0];
          console.log('    → Neon 쪽:', JSON.stringify(n));
        }
      }
    }
    const s = await sameSessionSecret(neonDbConn, d1);
    console.log(`secret:session: ${s.same ? '같음 ✅' : '다름 ❌'}`);
    return;
  }
  console.error('명령: prepare | copy | catchup | verify | back | backfill');
  process.exit(2);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  // 스크립트가 쓴 D1 양을 사이트 한도 브레이크에 알림 (성공·실패 모두)
  const report = () => (mainD1 && mainD1.reportUsage ? mainD1.reportUsage() : null);
  main()
    .then(report, async (e) => {
      await report();
      console.error('❌', e.message);
      process.exit(1);
    });
}
