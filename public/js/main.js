// 오케이스트라 — 화면 전환, 잠금(팔로우 인증), 랭킹, 설정을 묶는 앱 본체

import {
  LEVELS, getLevel, levelLanes, DIFFICULTY_WORDS, STAR_RULES,
  ENDLESS_ID, LAST_LEVEL_ID, MAIN_LEVELS, levelLabel, makeEndless, isUnlocked, unlockHint, nextChallenge, DIAMOND_RULES, roundInfo,
  ENDLESS_FROM, LEVEL_ENDLESS_STEP, makeLevelEndless, levelEndlessBase, levelEndlessId, needsVerify, FREE_UPTO, isClosed, prevOpenId, nextOpenId,
  STUDIO_LEVELS, getStudioLevel, levelSurvivalId, levelSurvivalBase, COUNT_IN_BARS, ROUND_BARS,
  BEAT_ID, makeBeatReel, beatOpts, beatSeconds, BEAT_MAX_ROUNDS, BEAT_STYLES, BEAT_DIFFS, beatStyleName,
  QUIZ_BARS, quizId, isQuizId, makeQuizLevel, quizSeconds, STEPS_PER_BAR, CHAR_LANES, KICK, SNARE, HAT, CRASH, parseChord, noteCount,
} from './charts.js';
import { todayMission, missionDone, streakView, markDone } from './daily.js';
import { PianoPreview, P2_SONGS } from './piano2.js';
import { PadGame, PAD_SONGS, PAD_DIFFS, PAD_STAGES, PADS, padChart, padStageChart, padBetter, padKey, padRecMs, padRecText, padRecOfScore, PAD_MISS_SEC, PAD_SCORE_BASE } from './padgame.js';
import { DECO_THEMES, NOTE_FREE, SHOP_ITEMS, RARITY, RARITY_NAME, priceOf, gemPriceOf, legacyRefund, LIMITED, onSale } from './shop.js';
import { startShopPreview, startTileShopPreview, stopShopPreview, drawKitCloseup } from './shoppreview.js';
import { separateVocals, resample } from './vocalsep.js';
import { transcribeSong } from './songmap.js';
import { instrumentNotes } from './instnotes.js';
import { readScoreFile, scoreInfo, scoreToMap, recommendStart } from './scorefile.js';
import { videoToAac } from './mp4audio.js';
import { MAP_LIMITS, midiName, SOLFA, barToMelody, drumCell, toggleDrum, harmonize, autoDrums, cleanMap, mapLevel, MAP_DECO } from './usermap.js';
import { AudioEngine, SongPlayer, playMetronome } from './audio.js';
import { Renderer, NOTE_PALETTES, LANE, applyNoteColors } from './render.js';
import { coinsInit, setCoinAccount, coinTotal, gemTotal, addRunCoins, addServerCoins } from './coins.js';
import { queueOffline, backupOffline, fixStaleSrv } from './offrec.js';
import { Game, MAX_LIVES, LIFE_REGEN_COMBO, REVIVE_LIVES } from './game.js';
import { initAds, showRewarded } from './ads.js';
import { createApi, serverResting } from './api.js';
import { initTracker, trackPlayStart, trackPlayEnd, hasOpenPlay } from './track.js';
import { CONFIG } from './config.js';
import { buddyUrl, loadBuddies } from './buddies.js';
import { groupStarting, THEMES, SHOP_KITS } from './themes.js';
import { newsFor } from './news.js';
import { RoomClient, roomOutcome, survivalOutcome } from './room.js';
import { makeReelCover, makeTileCover, makePadCover } from './cover.js';
import { barEnergy, detectBeat, monoOf, songChart, songTiles } from './beatsync.js';
import { seasonLeftText, BOARD_LABEL, seasonAt } from './season.js';
import { AVATARS, avatarHtml, cleanAvatar, cleanIntro, INTRO_MAX, PROF_BGS, profBg, profBgStyle } from './avatars.js';
import { chatWindow, chatHoursText, CHAT_MAX } from './chat.js';
import { TILE_SONGS, TILE_DIFF, TILE_RPS, DIFF_SPEEDS, buildLap, tileSong, tileId, tileClosed, lapStars, tileLap, mapTileLap, MAP_TILE_LAPS, hasPplus, tileLevel, songTileLap, practiceLap, TILE_PRACTICE_RATES } from './tiles.js';
import { TileGame } from './tilegame.js';
import { noteTilePlay, noteDrum, questView, claimQuest, claimCommunity, communityClaimed, attView, noteAttendance } from './s2claims.js';
import { loadSettings, saveSettings, loadBests, saveBest, load, save, remove, migrateLevelOrder, resetOldLevel18, photoSave, photoLoad, photoDelete } from './storage.js';

resetOldLevel18(); // 18번 = 엘리제를 위하여 (그 전 찬송가 기록 지움)
migrateLevelOrder(); // 8단계에 새 곡이 끼면서 밀린 번호를 이 브라우저 기록에도 반영 (아래 state 보다 먼저)
import { makeShareCard, gradeColor } from './sharecard.js';
import { icon, watchEmoji } from './icons.js';
import { todayLevel, encodeChallenge, decodeChallenge, encodeTileChallenge, decodeTileChallenge, opponentScoreAt, versusOutcome, cleanName } from './versus.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const params = new URLSearchParams(location.search);

const STAR_PATH = 'M12 2.6l2.85 5.95 6.55.85-4.8 4.55 1.22 6.5L12 17.3l-5.82 3.15 1.22-6.5-4.8-4.55 6.55-.85z';
const GEM_PATH = 'M7 3.5h10l4.5 5.6L12 21 2.5 9.1z M2.5 9.1h19 M7 3.5l2.4 5.6L12 21l2.6-11.9L17 3.5';
/** 다이아몬드 3개 (무제한 모드). 별과 같은 연출 클래스를 씀 */
const gemsHTML = (n, cls = '') =>
  `<span class="stars gems ${cls}" aria-label="다이아몬드 ${n}개">${[0, 1, 2]
    .map((i) => `<svg viewBox="0 0 24 24" class="${i < n ? 'on' : ''}" style="--i:${i}"><path d="${GEM_PATH}"/></svg>`)
    .join('')}</span>`;
/** 별 3개 (n개 채움) */
const starsHTML = (n, cls = '') =>
  `<span class="stars ${cls}" aria-label="별 ${n}개">${[0, 1, 2]
    .map((i) => `<svg viewBox="0 0 24 24" class="${i < n ? 'on' : ''}" style="--i:${i}"><path d="${STAR_PATH}"/></svg>`)
    .join('')}</span>`;
const diffHTML = (d) =>
  `<span class="diff" aria-label="난이도 ${d}/5"><span class="pips">${[1, 2, 3, 4, 5].map((i) => `<i class="${i <= d ? 'on' : ''}"></i>`).join('')}</span>${DIFFICULTY_WORDS[d] || ''}</span>`;

const audio = new AudioEngine();
const renderer = new Renderer($('#game-canvas'));
// 자동 화질: 이 기기에서 버벅여서 내려갔던 단계를 기억해 다음 판부터 그대로
renderer.quality = Math.max(0, Math.min(2, Number(load('gfxQ', 2)) || 0));
renderer.noLights = !!load('noLights', false);
renderer.onQualityDrop = (q) => {
  save('gfxQ', q);
  if (q === 0) state.suggestLite = true;
};

const state = {
  api: null,
  cfg: { ...CONFIG },
  me: { verified: false },
  settings: loadSettings(),
  auto: false,
  studio: { level: 'ch4', mode: 'auto', top: '엄지로 드럼 쳐보세요', bottom: 'Lv.4까지 오면 드러머 재능 있음', file: false, active: false },
  levelId: 1,
  game: null,
  lastResult: null,
  runToken: null,
  rankLevel: 1,
  vs: null, // 받은 도전장 { name, levelId, score, stars, grade, accuracy, timeline }
};

// ---------------- 유틸 ----------------
function show(screenId) {
  // 🎹 시즌 2 를 켠 폰은 첫 화면이 새 화면
  if (screenId === 'screen-title' && s2On()) {
    screenId = 'screen-home2';
    try {
      refreshHome2();
    } catch {}
  }
  // 곡 도중 다른 화면으로 나가면 '중간에 나감'으로 기록
  if (screenId !== 'screen-game' && hasOpenPlay()) trackPlayEnd({ result: 'quit' });
  $$('.screen').forEach((s) => s.classList.toggle('active', s.id === screenId));
  // 🎹 시즌 2 아래 탭은 홈·뮤직·이벤트·상점·명예의 전당에서 계속 보임 (2026-11-27)
  const tabs = $('#s2-tabs');
  if (tabs) {
    const on = s2On() && TAB_SCREENS.includes(screenId);
    tabs.hidden = !on;
    document.documentElement.classList.toggle('has-tabs', on);
    if (on) $$('#s2-tabs [data-tab]').forEach((b) => b.classList.toggle('on', b.dataset.tab === (screenId === 'screen-hall' ? 'screen-events' : screenId === 'screen-me' ? 'screen-home2' : screenId)));
  }
}
const TAB_SCREENS = ['screen-home2', 'screen-tiles', 'screen-events', 'screen-shop', 'screen-hall', 'screen-me'];
function openModal(id) {
  $('#' + id).hidden = false;
}
function closeModal(id) {
  $('#' + id).hidden = true;
}
let toastTimer;
function toast(msg, ms = 2400) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), ms);
}
async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      return ok;
    } catch {
      return false;
    }
  }
}
const fmt = (n) => Number(n || 0).toLocaleString('ko-KR');
const handle = () => state.cfg.instagramHandle || '';
const atHandle = () => (handle() ? '@' + handle() : '우리 인스타 계정');
/** "@아이디 인스타" 또는 그냥 "인스타" */
const igWho = () => (handle() ? `@${handle()} 인스타` : '인스타');
const isInApp = () => /Instagram|FBAN|FBAV|KAKAOTALK|NAVER/i.test(navigator.userAgent);

const isLocalDev = () => /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);

/**
 * 서버 없는 모드로 시작한 화면(첫 접속 때 서버가 늦게 깨서 기다리다 포기함)을 서버에 다시 붙임. 붙으면 true.
 *   그대로 두면 새로고침 전까지 인증·기록 옮기기·랭킹이 계속 '서버 연결 안 됨'이라서.
 *   부르는 곳: 시작 몇 초 뒤 한 번, 앱으로 돌아올 때(30초에 한 번), 인증·기록 옮기기 누를 때
 */
let reconnecting = null;
let reconnectTriedAt = 0;
let reconnectFails = 0;
/** 🧯 서버 DB 가 막힘 → 서버 없는 모드로 (인증했던 폰은 그대로 열림, 기록·코인은 폰에). reconnectServer 가 나중에 다시 붙임 */
let dbDownShown = false;
async function goOffline() {
  if (!state.api || state.api.mode !== 'server') return;
  state.api = await createApi({ ...CONFIG, apiMode: 'mock' });
  if (state.roomClient) state.roomClient.api = state.api;
  reconnectTriedAt = Date.now();
  reconnectFails = Math.max(reconnectFails, 2); // 2분 뒤부터 다시 붙어 봄
  if (!dbDownShown) {
    dbDownShown = true;
    toast('서버가 잠깐 쉬어요 · 게임은 그대로, 기록·코인은 저장돼요', 3500);
  }
  refreshTitle();
  renderLevels();
}
window.addEventListener('okaystra:db-down', () => goOffline().catch(() => {}));
window.addEventListener('okaystra:offline-sent', (ev) => {
  const d = ev.detail || {};
  if (d.improved > 0) toast(`서버 없을 때 친 기록 ${d.improved}개가 랭킹에 올라갔어요 🏆`, 3200);
});
function reconnectServer({ force = false } = {}) {
  if (state.api && state.api.mode === 'server') return Promise.resolve(true);
  if (CONFIG.apiMode === 'mock') return Promise.resolve(false);
  // 계속 안 되면 30초 → 1분 → 2분 … 10분 간격으로만 다시 해 봄 (하루 한도를 넘겨 서버가 막혔을 때 헛요청 줄이기)
  const gap = Math.min(600, 30 * 2 ** reconnectFails) * 1000;
  if (!force && Date.now() - reconnectTriedAt < gap) return Promise.resolve(false);
  reconnectTriedAt = Date.now();
  reconnecting ??= (async () => {
    try {
      const api = await createApi({ ...CONFIG, apiMode: 'auto', force });
      if (api.mode !== 'server') {
        reconnectFails = Math.min(reconnectFails + 1, 5);
        return false;
      }
      reconnectFails = 0;
      state.api = api;
      if (state.roomClient) state.roomClient.api = api;
      initTracker({ enabled: true });
      try {
        state.me = await api.me();
      } catch {}
      refreshTitle();
      renderLevels();
      fixStaleSrv();
      syncServerBests();
      return true;
    } catch {
      return false;
    } finally {
      reconnecting = null;
    }
  })();
  return reconnecting;
}
/** 테스트용 주소 옵션(?gate= ?level= …)은 내 컴퓨터(localhost)에서만. 실제 사이트에선 무시 */
const devParam = (k) => (isLocalDev() ? params.get(k) : null);
/** 서버 없이 배포된 상태(정적 호스팅): 랭킹은 아직 안 열림 */
const demoOnly = () => state.api && state.api.mode === 'mock' && !isLocalDev();
const SOON = () => `랭킹은 곧 열려요! ${atHandle()} 팔로우하고 기다려 주세요`;

// ---------------- 팔로워 인증 (12단계 · 무제한 모드) ----------------
// 1~FREE_UPTO 단계는 누구나. 그 뒤 단계·무제한·랭킹은 팔로워 암호(키티챗 DM)로 인증 완료한 사람만
/** 팔로워 인증 신청 완료 (서버 없는 모드에선 확인할 방법이 없어서 열어 둠) */
function isVerified() {
  if (!state.api || state.api.mode !== 'server') return true;
  return !!(state.me && state.me.guest && state.me.checked);
}
const verifyLocked = (id) => state.cfg.gateMode !== 'open' && needsVerify(id) && !isVerified();
const VERIFY_WHAT = () => `${FREE_UPTO + 1}단계부터·💎 무제한·⚔️ 멀티·💬 건의하기`;
/** 운영자가 팔로우를 확인함 = 인증 완료 (서버 없는 모드에선 확인할 방법이 없어서 잠가 둠) */
function isConfirmed() {
  if (state.api && state.api.mode === 'server') {
    const ok = !!(isVerified() && state.me.confirmed);
    // 서버가 알려 준 내 인증 상태를 폰에 기억 (서버가 잠깐 안 될 때 쓰려고). 내 정보를 받기 전(빈 me)엔 안 바꿈
    const known = state.me && (state.me.guest || state.me.verified === false);
    if (known && ok !== !!load('confirmedAt', 0)) ok ? save('confirmedAt', Date.now()) : remove('confirmedAt');
    return ok;
  }
  // 서버가 잠깐 안 될 때(하루 한도 초과 등 — 2026-11-22 D1 읽기 한도): 7일 안에 인증 완료였던 폰은 그대로 열어 둠
  //   (기록·코인은 폰에 모아 뒀다가 서버가 돌아오면 올라감)
  //   이 기억이 없는 폰(새 코드가 서버와 한 번도 못 만남)은 4단계 이상 기록이 있으면 인증했던 폰으로 봄 (인증해야만 칠 수 있어서)
  if (!state.api || CONFIG_STATIC()) return false;
  // 2026-11-22 사용자 요청: 서버가 쉬는 동안엔 누구나 전부 열림 (인증 창 때문에 릴스에 「쿵」 댓글·DM 이 쏟아져서)
  return true;
}
// 🔑 카카오 로그인 (2026-11-27 사용자): 랭킹은 카카오(·구글) 로그인한 계정만, 게스트는 코인·기록이 서버에 안 남음
/** 서버가 카카오 로그인을 켰나 (켜져 있으면 랭킹은 로그인한 사람만) */
const loginOn = () => !!state.cfg.kakao;
/** 이 폰이 카카오·구글 로그인한 계정인가 (서버가 쉬는 동안엔 마지막으로 본 값) */
function loggedIn() {
  if (state.api && state.api.mode === 'server') {
    const me = state.me || {};
    const ok = !!(me.guest && (me.kakao || me.google));
    if (me.guest || me.verified === false) save('loggedIn', ok);
    return ok;
  }
  return !!load('loggedIn', false);
}
/** 랭킹에 못 올림 (로그인 안 함) */
const rankLocked = () => loginOn() && !loggedIn();
/** 계정은 있는데(예전 이용 등록) 카카오는 아직 */
const hasAccount = () => !!(state.me && state.me.guest && state.me.player && state.me.player.username);

/** 처음부터 서버 없이 배포된 사이트(정적 호스팅)인가 */
const CONFIG_STATIC = () => CONFIG.apiMode === 'mock';
const CONFIRM_WHAT = VERIFY_WHAT;
/** 인증 완료 전엔 잠긴 것 (4단계부터, 무제한 전부). 개발용 ?gate=open 에선 풀림 */
const closedLocked = (id) => state.cfg.gateMode !== 'open' && isClosed(id) && !isConfirmed() && !freePass();
/** 인스타 댓글에 쓸 키워드 (키티챗 자동 DM 키워드와 같아야 함) */
const VERIFY_KEYWORD = '쿵';
/** 🔓 팔로워 암호 없앰 (2026-11-26 사용자 '암호 들어간 건 다 없애자 — 팔로우 받고 DM 으로 사이트 링크만 줌')
 *   링크로 들어온 사람은 전부 이용 (4단계부터·무제한·멀티·건의하기·타일 곡). 랭킹은 닉네임·인스타 아이디 '이용 등록'만 */
const freePass = () => true;

function openVerify(id, { label = '', then = null, restore = false } = {}) {
  // 예전 계정 되찾기는 암호 대신 '되찾기 요청'(운영자가 확인)으로 (11-26 암호 없앰)
  if (restore) return openReq();
  // 🔑 카카오 로그인을 켠 뒤(11-27): 새 계정은 카카오로만 → 이용 등록 창 대신 로그인 창
  if (loginOn() && !hasAccount() && state.api && state.api.mode === 'server') return openLogin({ why: label || '' });
  state.verifyRestore = false;
  state.verifyFresh = false;
  $('#verify-fresh').hidden = true;
  state.verifyFor = id ?? state.verifyFor ?? null;
  // 등록하면 이어서 할 일 (멀티 창 열기·건의하기 등)
  state.verifyThen = then;
  const lv = label ? { label } : id == null ? null : id === ENDLESS_ID ? { label: '💎 무제한 모드 · 그리그' } : levelEndlessBase(id) ? { label: `💎 ${levelEndlessBase(id).id}단계 무제한 · ${levelEndlessBase(id).name}` } : getLevel(id) ? { label: `${levelLabel(id)} · ${getLevel(id).composer} ${getLevel(id).name}` } : null;
  $('#verify-level').hidden = !lv;
  if (lv) $('#verify-level').textContent = lv.label;
  const done = isConfirmed();
  $('#verify-mascots').innerHTML = buddiesHTML('cheer', done ? 'cheer' : 'idle');
  $('#verify-title').textContent = done ? '이용 등록 완료!' : '이용 등록';
  $('#verify-desc').innerHTML = done
    ? `등록됐어요 🎉 기록이 랭킹에 올라가요.`
    : `<b>닉네임·인스타 아이디</b>만 적으면 끝! 기록이 랭킹에 올라가요.<br>새 곡·이벤트 소식은 ${atHandle()} 에서 알려 드려요.`;
  const step = (n, text) => `<li class="${done ? 'done' : ''}"><b>${done ? '✓' : n}</b><span>${text}</span></li>`;
  $('#verify-steps').innerHTML = [step(1, '아래에 닉네임·인스타 아이디 적기'), step(2, '<b>시작하기</b> → 랭킹에 바로 올라가요')].join('');
  $('#verify-submit').textContent = '시작하기';
  const url = handle() ? `https://www.instagram.com/${handle()}/` : 'https://www.instagram.com/';
  $('#verify-acts').innerHTML = done ? '' : `<a class="btn btn-insta" href="${url}" target="_blank" rel="noopener">${icon('insta')} 팔로우하러 가기</a>`;
  const me = state.me || {};
  const hasName = !!(me.guest && me.player && me.player.username);
  const hasIg = !!(hasName && me.player.ig && !me.hidden);
  $('#verify-form').hidden = done;
  $('#verify-name-row').hidden = hasName;
  $('#verify-ig-row').hidden = hasIg;
  $('#verify-name-hint').textContent = '2~12자 · 랭킹에 보여요';
  $('#verify-name').value = hasName ? me.player.username : load('lastNick', '');
  $('#verify-ig').value = (me.player && me.player.ig) || load('lastIg', '');
  $('#verify-err').hidden = true;
  $('#verify-req').hidden = true;
  $('#a2hs-inapp').hidden = !isInApp();
  openModal('modal-verify');
}

async function submitVerify() {
  const err = (t) => {
    $('#verify-err').textContent = t;
    $('#verify-err').hidden = false;
  };
  $('#verify-err').hidden = true;
  $('#verify-req').hidden = true;
  const body = {};
  if (!$('#verify-name-row').hidden) {
    const name = $('#verify-name').value.trim();
    if ([...name].length < 2) return err('닉네임을 2자 이상으로 써 주세요.');
    if (!/^[\p{L}\p{N}_. ]+$/u.test(name)) return err('닉네임은 한글·영문·숫자·_ . 만 쓸 수 있어요.');
    body.name = name;
  }
  if (!$('#verify-ig-row').hidden) {
    let ig = $('#verify-ig').value.trim().toLowerCase();
    const um = ig.match(/instagram\.com\/([^/?#\s]+)/);
    if (um) ig = um[1];
    ig = ig.replace(/^@+/, '');
    if (!/^[a-z0-9._]{1,30}$/.test(ig)) return err('인스타 아이디를 정확히 써 주세요. (영문·숫자·_ . 만)');
    body.ig = ig;
  }
  if (state.verifyFresh) body.fresh = true;
  if (!(await reconnectServer({ force: true }))) return err('지금은 서버에 연결이 안 돼서 등록할 수 없어요. 잠시 후 다시 해 주세요.');
  const btn = $('#verify-submit');
  btn.disabled = true;
  try {
    const { restored, bests, ...me } = await state.api.verifyPassword(body);
    state.me = me;
    if (bests && Object.keys(bests).length) save('bests', mergeBests(loadBests(), bests));
    if (body.name) save('lastNick', body.name);
    if (body.ig) save('lastIg', body.ig);
    closeModal('modal-verify');
    refreshTitle();
    refreshFollowChip();
    renderLevels();
    if (restored) toast(`📦 예전 기록을 되찾았어요! 「${restored.username}」 계정${restored.levels ? ` · ${restored.levels}개 단계` : ''} 그대로예요`, 4200);
    else toast(`🎉 이용 등록 완료! 이제 기록이 랭킹에 올라가요`, 3200);
    state.verifyRestore = false;
    submitRank();
    state.verifyFor = null;
    const then = state.verifyThen;
    state.verifyThen = null;
    if (then) setTimeout(then, 400);
  } catch (e) {
    const c = e.data && e.data.error;
    if (c === 'old_account') return showOldAccount(e.data.username);
    if (c === 'need_request' || c === 'no_old') $('#verify-req').hidden = false;
    err(
      c === 'need_request' || c === 'no_old' ? '예전 기록은 아래 「되찾기 요청」으로 보내 주세요 — 운영자가 찾아 드려요.'
        : c === 'rate_limited' || e.status === 429 ? '너무 여러 번 했어요. 10분 뒤에 다시 해 주세요.'
        : c === 'bad_ig' ? '인스타 아이디를 정확히 써 주세요.'
        : c === 'bad_name' ? '닉네임을 2~12자로 써 주세요.'
        : '등록하지 못했어요. 다시 시도해 주세요.'
    );
  } finally {
    btn.disabled = false;
  }
}

// 🔑 같은 아이디·닉네임의 예전 계정이 있음 (2026-11-25, 서버 OLD_ASK 꺼져 있음): 되찾기 요청 / 새로 시작 (11-26 암호 없앰)
function showOldAccount(username) {
  state.verifyFresh = false;
  $('#verify-name-row').hidden = false;
  $('#verify-ig-row').hidden = false;
  $('#verify-fresh').hidden = false;
  $('#verify-req').hidden = false;
  $('#verify-err').textContent = `「${username}」 예전 계정이 있어요! 이어가려면 「되찾기 요청」을 보내 주세요.`;
  $('#verify-err').hidden = false;
}

/** 단계 id → 칠 판 (숫자 = 일반 단계, 'endless' = 무제한 모드, 'e13' = 13단계 무제한, 'ch4' = 영상용 레벨업 챌린지 4단계까지) */
function playable(id) {
  if (id === ENDLESS_ID) return makeEndless();
  const sb = levelSurvivalBase(id);
  if (sb) return makeLevelEndless(sb, { intro: true });
  const eb = levelEndlessBase(id);
  if (eb) return makeLevelEndless(eb);
  if (typeof id === 'string' && /^ch\d+$/.test(id)) return makeEndless({ rounds: Number(id.slice(2)) });
  if (id === BEAT_ID) {
    const o = load('beatReel', null) || {};
    return withSync(makeBeatReel({ ...o, bars: songBars(beatOpts(o)), energy: beatEnergy(beatOpts(o)) }));
  }
  if (isQuizId(id)) return makeQuizLevel(id);
  if (id === MY_ID) return my.level;
  if (id === UM_ID) return um.level;
  return getStudioLevel(id) || getLevel(id);
}
const isChallengeId = (id) => id === ENDLESS_ID || (typeof id === 'string' && /^(ch|e)\d+$/.test(id));
/** 앞 단계를 안 깨서 잠김 (팔로우 잠금과 별개) */
const progressLocked = (id) => !isUnlocked(id, loadBests());
function progressLockText(id) {
  if (id === ENDLESS_ID) return `${ENDLESS_FROM}단계 ${getLevel(ENDLESS_FROM).name}을 깨면 무제한 모드가 열려요 💎`;
  const eb = levelEndlessBase(id);
  if (eb) return `${eb.id}단계 ${eb.name}을 별 1개 이상으로 깨면 무제한이 열려요 💎`;
  const h = unlockHint(id, loadBests());
  return h && h.tier
    ? `${h.word} 단계를 아무거나 하나 별 1개 이상으로 깨면 ${h.word} 단계가 전부 열려요`
    : `${h && h.prev ? h.prev : prevOpenId(id)}단계를 별 1개 이상으로 깨면 ${id}단계가 열려요`;
}
const LOCK_FROM_PREV = (id) => (id === ENDLESS_ID ? `${ENDLESS_FROM}단계 깨면 열림` : (unlockHint(id, loadBests()) || { short: `${prevOpenId(id)}단계 깨면 열림` }).short);
const CLOSED_META = () => `<span class="lockline">${icon('lock')} 이용 등록</span>`;

// ---------------- 타이틀 ----------------
function buildTitle() {
  const timers = {};
  $$('#title-scene .buddy, #title-scene2 .buddy').forEach((el) => {
    const who = el.classList.contains('buddy-kong') ? 'kong' : 'jjak';
    el.querySelector('.b-drum').src = buddyUrl('drum_' + who);
    const ch = el.querySelector('.b-char');
    ch.src = buddyUrl(who + '_idle');
    const bub = el.querySelector('.b-bubble');
    el.addEventListener('pointerdown', async (e) => {
      e.preventDefault();
      await audio.unlock();
      if (who === 'kong') audio.kick();
      else audio.snare();
      bub.textContent = who === 'kong' ? '쿵!' : '짝!';
      for (const x of [el, bub]) x.classList.remove(x === el ? 'hit' : 'show');
      void el.offsetWidth;
      el.classList.add('hit');
      bub.classList.add('show');
      ch.src = buddyUrl(who + '_hit');
      clearTimeout(timers[who]);
      timers[who] = setTimeout(() => {
        ch.src = buddyUrl(who + '_idle');
        el.classList.remove('hit');
      }, 260);
    });
  });
  // 미리 받아 둠 (눌렀을 때 바로 바뀌게)
  loadBuddies();
  refreshQuick();
}

/** 결과·인증 화면용 쿵콩이·짝콩이 그림 */
function buddiesHTML(face, face2 = face) {
  return `<img alt="" src="${buddyUrl('kong_' + face)}" /><img alt="" src="${buddyUrl('jjak_' + face2)}" />`;
}

/** '바로 시작': 릴스 링크(?level=N)로 온 곡이 열려 있으면 그 곡, 아니면 아직 안 깬 첫 단계 */
function refreshQuick() {
  const q = getLevel(params.get('level'));
  const id = q && !progressLocked(q.id) && !closedLocked(q.id) ? q.id : nextChallenge(loadBests());
  state.quickId = id;
  $('[data-action="quickstart"]').innerHTML =
    id === ENDLESS_ID ? `${icon('play')} 바로 시작 <small>무제한 모드</small>` : `${icon('play')} 바로 시작 <small>${levelLabel(id)}</small>`;
}

/** 🔥 오늘의 챌린지: 오늘의 노래(이 폰에서 열 수 있는 곡 중) + 미션 + 연속 성공 */
const todayPick = () => todayLevel(new Date(), (id) => !closedLocked(id));
const todayMissionNow = () => { const lv = todayPick(); return { lv, mission: todayMission(noteCount(lv)) }; };

function refreshToday() {
  const { lv, mission } = todayMissionNow();
  const st = streakView(load('daily', null));
  $('#today-name').textContent = `${lv.name} · ${lv.composer}`;
  $('#today-sub').textContent = st.doneToday ? `✅ 오늘 성공! · ${levelLabel(lv)}` : `🎯 ${mission.text} · ${levelLabel(lv)}`;
  $('#today-streak').textContent = st.streak ? `🔥 ${st.streak}일 연속` : '';
  const chip = $('#daily-chip');
  if (chip) {
    chip.classList.toggle('done', st.doneToday);
    chip.innerHTML = `<b>🔥 오늘의 챌린지</b><span>${st.doneToday ? '✅ 성공' : escapeHtml(mission.text)}${st.streak ? ` · ${st.streak}일 연속` : ''}</span><i>›</i>`;
  }
}

/** 결과 화면: 오늘의 노래를 쳤으면 미션 성공/남은 미션 표시 */
function showDailyResult(res) {
  const box = $('#res-daily');
  box.hidden = true;
  if (state.auto || res.practice || res.room) return;
  const { lv, mission } = todayMissionNow();
  if (String(res.levelId) !== String(lv.id)) return;
  const rec = load('daily', null);
  if (missionDone(mission, res)) {
    if (s2On()) noteDrum({ challenge: true });
    const { rec: next, isNew } = markDone(rec);
    if (isNew) save('daily', next);
    box.innerHTML = `🔥 오늘의 챌린지 성공!${next.streak > 1 ? ` <b>${next.streak}일 연속</b>` : ''}<small>내일 또 새 미션이 나와요</small>`;
    box.className = 'res-daily ok';
  } else if (!streakView(rec).doneToday) {
    box.innerHTML = `🎯 오늘의 챌린지: ${escapeHtml(mission.text)}<small>다시 해 보세요!</small>`;
    box.className = 'res-daily';
  } else return;
  box.hidden = false;
}

/** 시작 화면·단계 고르기의 작은 '팔로우·랭킹 참여' 버튼 */
function refreshFollowChip() {
  const me = state.me || {};
  const on = state.api && state.api.mode === 'server';
  refreshLoginCta();
  for (const el of $$('.follow-chip')) {
    // 🔑 카카오 로그인 전이면 대신 '카카오 로그인' 버튼(.login-cta)
    el.hidden = !on || rankLocked();
    el.classList.toggle('warn', !!me.hidden);
    el.classList.toggle('todo', !me.hidden && !me.confirmed);
    el.classList.toggle('ok', !me.hidden && !!me.confirmed);
    el.textContent = me.hidden
      ? '⚠️ 팔로우 확인 안 됨'
      : !me.guest || me.needsIg || !me.confirmed
        ? `📝 이용 등록 · 랭킹 참여`
        : `✅ ${me.player?.username || ''} · 랭킹 참여 중`;
  }
}

function refreshTitle() {
  refreshFollowChip();
  syncCoinAccount();
  refreshCoins();
  // 멀티·건의하기는 팔로워 인증한 사람만 → 안 했으면 🔒
  const lockMark = followGated() ? '🔒 ' : '';
  $('.mode-multi b').innerHTML = `${icon('swords', true)} ${lockMark}멀티`;
  $('[data-action="suggest-open"] span:not([data-icon])').textContent = `${lockMark}건의하기`;
  refreshToday();
  refreshQuick();
  const foot = $('#title-foot');
  if (state.me.guest) {
    foot.innerHTML = `<b>${escapeHtml(state.me.player?.username || '')}</b> 님, 오늘도 쿵짝!`;
  } else {
    foot.innerHTML = handle() ? `만든 곳 <a href="https://instagram.com/${handle()}" target="_blank" rel="noopener">${atHandle()}</a> · 새 곡 소식은 인스타에서!` : '모두 아는 명곡에 맞춰 드럼을 쳐 보세요!';
  }
  applyS2Mode();
  refreshHome2();
  refreshKakao();
}

// ---------------- 레벨 목록 ----------------
/** 단계 목록 보기: 'normal' = 일반 단계 / 'endless' = 단계별 무제한 */
function levelMode() {
  const m = load('levelMode', 'normal');
  return m === 'endless' || m === 'long' ? m : 'normal';
}

// ---------------- 🎭 장거리: 곡 하나를 처음부터 끝까지 (왼손 쿵 + 오른손 피아노 멜로디) ----------------
function renderLongLevels() {
  const bests = loadBests();
  $('#level-list').innerHTML = LEVELS.filter((l) => l.long)
    .map((lv) => {
      const vLock = closedLocked(lv.id) || verifyLocked(lv.id);
      const b = bests[lv.id];
      const meta = vLock
        ? `<span class="lockline">${icon('lock')} 팔로워 인증</span>`
        : b
        ? `${starsHTML(b.stars || 0, 'sm')}<span>${fmt(b.score)}</span>`
        : `${starsHTML(0, 'sm')}<span>NEW</span>`;
      return `<button class="level-card long-card ${vLock ? 'locked' : ''}" data-level="${lv.id}">
      <div class="lv"><span class="ev">${icon('hall', true)}<small>장거리</small></span></div>
      <div class="info"><h4>${lv.name} <small>${lv.composer}</small></h4><p>${lv.sub ? `${lv.sub} · ` : ''}${lv.tagline}</p>${diffHTML(lv.difficulty)}</div>
      <div class="meta">${meta}</div>
    </button>`;
    })
    .join('');
  refreshToday();
  $('#levels-foot').innerHTML = '🎭 장거리는 곡 하나를 <b>처음부터 끝까지</b> 쳐요.<br>왼쪽 엄지는 <b>쿵</b>, 오른쪽 엄지는 <b>멜로디</b> — 누를 때마다 그 음이 <b>피아노</b>로 나요. 놓치면 그 음은 안 들려요!';
}

/** 그리그 무제한 모드 카드 (12단계를 깨고 팔로워 인증을 받으면 열림) */
function grieggCardHTML(bests) {
  const eVLock = verifyLocked(ENDLESS_ID);
  const eLock = eVLock || !isUnlocked(ENDLESS_ID, bests);
  const eb = bests[ENDLESS_ID];
  return `<button class="level-card endless-card ${eLock ? 'locked' : ''}" data-level="${ENDLESS_ID}">
      <div class="lv"><span>∞</span></div>
      <div class="info"><h4>무제한 모드 <small>그리그</small></h4><p>깰수록 BPM +10 · 속도 한도 없음</p><p class="gem-rule">💎 Lv.4 · 💎💎 Lv.7 · 💎💎💎 Lv.10 클리어</p></div>
      <div class="meta">${eLock ? `<span class="lockline">${icon('lock')} ${eVLock ? '팔로워 인증' : LOCK_FROM_PREV(ENDLESS_ID)}</span>` : `${gemsHTML(eb ? eb.diamonds || 0 : 0, 'sm')}<span>${eb ? `최고 Lv.${eb.roundsCleared || 0} 클리어` : 'NEW'}</span>`}</div>
    </button>`;
}

/** 무제한 보기: 맨 위에 그리그 무제한(랭킹) + 단계별 무제한 (지금은 전부 준비 중) */
/** 단계 묶음 제목 (묶음마다 맵 분위기가 다름) */
function groupHeadHTML(id) {
  const g = groupStarting(id);
  if (!g) return '';
  return `<div class="level-group theme-${g.key}" role="presentation">${icon(g.theme.icon, true)}<b>${g.key === 'xmas' ? '크리스마스 이벤트' : g.theme.name}</b><small>${g.key === 'xmas' ? '기간 한정 특별 곡' : `${g.from}~${g.to}단계 맵`}</small></div>`;
}

function renderEndlessLevels(bests) {
  const list = [grieggCardHTML(bests)];
  for (const lv of MAIN_LEVELS) {
    const id = levelEndlessId(lv.id);
    const closed = closedLocked(id);
    const prevLock = !isUnlocked(id, bests);
    const vLock = verifyLocked(id);
    const locked = closed || prevLock || vLock;
    const b = bests[id];
    const meta = closed
      ? CLOSED_META()
      : vLock
      ? `<span class="lockline">${icon('lock')} 팔로워 인증</span>`
      : prevLock
      ? `<span class="lockline">${icon('lock')} ${lv.id}단계 깨면 열림</span>`
      : `${gemsHTML(b ? b.diamonds || 0 : 0, 'sm')}<span>${b ? `최고 Lv.${b.roundsCleared || 0}` : 'NEW'}</span>`;
    list.push(groupHeadHTML(lv.id));
    list.push(`<button class="level-card endless-card lv-endless ${locked ? 'locked' : ''}" data-level="${id}">
      <div class="lv"><span>${lv.id}<small>∞</small></span></div>
      <div class="info"><h4>${lv.name} <small>${lv.composer}</small></h4><p>${lv.bpm} BPM부터 · 4마디마다 +${LEVEL_ENDLESS_STEP}</p></div>
      <div class="meta">${meta}</div>
    </button>`);
  }
  $('#level-list').innerHTML = list.join('');
  refreshToday();
  $('#levels-foot').innerHTML = `${isConfirmed() || freePass() ? '' : `🔒 💎 무제한 모드는 <b>${igWho()} 팔로워 인증</b>을 받으면 열려요. <button class="link" data-action="verify-open">팔로워 인증</button><br>`}12단계를 깨면 그리그 무제한이 열려요. 목숨이 다 떨어질 때까지 계속!<br>단계별 무제한은 그 단계를 깨면 열려요.<br>💎 Lv.4 · 💎💎 Lv.7 · 💎💎💎 Lv.10 클리어`;
}

function renderLevels() {
  const bests = loadBests();
  const mode = levelMode();
  $$('#level-mode button').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.mode === mode)));
  if (mode === 'endless') {
    renderEndlessLevels(bests);
    return;
  }
  if (mode === 'long') {
    renderLongLevels();
    return;
  }
  // 🔔 신곡(새로 나온 것 먼저) → 🎄 크리스마스 이벤트 곡 → 본편
  const list = [...LEVELS.filter((l) => l.extra).reverse(), ...LEVELS.filter((l) => l.xmas), ...MAIN_LEVELS].map((lv) => {
    const prevLock = !isUnlocked(lv.id, bests);
    const closed = closedLocked(lv.id);
    const vLock = verifyLocked(lv.id);
    const locked = closed || prevLock || vLock;
    const b = bests[lv.id];
    const meta = closed
      ? CLOSED_META()
      : vLock
      ? `<span class="lockline">${icon('lock')} 팔로워 인증</span>`
      : prevLock
      ? `<span class="lockline">${icon('lock')} ${LOCK_FROM_PREV(lv.id)}</span>`
      : b
        ? `${starsHTML(b.stars || 0, 'sm')}<span>${fmt(b.score)}</span>`
        : `${starsHTML(0, 'sm')}<span>NEW</span>`;
    const fresh = lv.newUntil && Date.now() < Date.parse(`${lv.newUntil}T23:59:59+09:00`);
    return `${lv.extra ? '' : groupHeadHTML(lv.id)}<button class="level-card ${locked ? 'locked' : ''} ${lv.boss ? 'boss' : ''} ${lv.xmas ? 'xmas' : ''} ${lv.extra ? 'extra' : ''} ${lv.extreme ? 'extreme' : ''}" data-level="${lv.id}">
      ${fresh ? '<span class="newtag">NEW</span>' : ''}
      <div class="lv">${lv.extra ? '<span class="ev">🔔<small>신곡</small></span>' : lv.xmas ? `<span class="ev">${icon('tree', true)}<small>이벤트</small></span>` : `<span>${lv.id}<small>단계</small></span>`}</div>
      <div class="info"><h4>${lv.name} <small>${lv.composer}</small></h4><p>${lv.tagline}</p>${diffHTML(lv.difficulty)}${lv.extreme ? '<span class="extreme-chip">☠ 게임에서 제일 어려움</span>' : ''}</div>
      <div class="meta">${meta}</div>
    </button>`;
  });
  // 맨 아래: 그리그 무제한 모드 (12단계 깨면 열림)
  list.push(grieggCardHTML(bests));
  $('#level-list').innerHTML = list.join('');
  refreshToday();
  $('#levels-foot').innerHTML = `${isConfirmed() || freePass() ? '' : `🔒 1~${FREE_UPTO}단계는 맛보기! ${FREE_UPTO + 1}단계부터와 💎 무제한은 <b>팔로워 인증</b>을 받으면 열려요. <button class="link" data-action="verify-open">팔로워 인증</button><br>`}앞 단계를 별 1개 이상으로 깨면 다음 단계가 열려요.<br><b>같은 난이도를 하나 깨면 그 난이도는 전부 열려요</b> (예: 지옥 하나 깨면 지옥 전부)<br>별 3개: ${STAR_RULES[0].text}`;
}

// ---------------- 게임 ----------------
/** free: 오늘의 노래·친구 도전장은 앞 단계를 안 깼어도 칠 수 있음 */
async function tryStart(id, { free = false } = {}) {
  // 4단계부터와 무제한은 팔로워 인증(인증 완료)해야 열림
  if (closedLocked(id)) {
    openVerify(id);
    return;
  }
  // 팔로워 인증 단계는 앞 단계를 안 깼어도 신청은 미리 할 수 있게 먼저 안내
  if (verifyLocked(id)) {
    openVerify(id);
    return;
  }
  if (!free && progressLocked(id)) {
    toast(progressLockText(id), 2800);
    if ($('#screen-title').classList.contains('active')) {
      renderLevels();
      show('screen-levels');
    }
    return;
  }
  startLevel(id);
}

// 구글 글꼴(Jua)은 한글을 글자 묶음별로 나눠 받아서, 캔버스에만 쓰는 글자는 따로 받아 둬야 깨지지 않음
const CANVAS_TEXT = '도레미파솔라시#멜로디쿵짝챙츠둥왼쪽오른엄지킥스네어하이햇크래시탐연타황금콩다가온선에닿을때그줄을톡여기눌러도OK키클릭NEW노을피크닉네온시티콘서트홀블랙스테이지용암보스전오로라설원우주무대크리스마스마을GROOVECOMBO점';
async function fontsReady(extra = '') {
  try {
    await Promise.race([
      Promise.all([document.fonts.load('40px "Jua"'), document.fonts.load('40px "Jua"', CANVAS_TEXT + extra)]),
      new Promise((r) => setTimeout(r, 2500)),
    ]);
  } catch {}
}

// 곡 시작은 비동기(악기 소리 불러오기 등)라서, 같은 단계를 빠르게 두 번 누르면 게임이 둘 생겨
// 먼저 만든 쪽이 카운트인 중에 이미 진행되던 버그가 있었음 → 마지막 호출만 살리고 앞선 호출은 중단
let startSeq = 0;
/** 🐢 느리게 연습: 같은 채보를 rate 배 빠르기로 (목숨·기록·랭킹 없음) */
/** 🎲 랜덤 대결 N곡째 빠르기: 1곡째 그대로, 한 곡마다 +7%, 최대 1.5배 */
function rushSpeed(round) {
  return Math.min(1.5, 1 + 0.07 * Math.max(0, (round | 0) - 1));
}
function practiceLevel(lv, rate) {
  return { ...lv, bpm: Math.round(lv.bpm * rate * 10) / 10, practice: rate };
}
/** 연습으로 칠 수 있는 판인가 (일반 단계만. 무제한·멀티·영상 찍기 X) */
const canPractice = (lv) => !!lv && !lv.challenge && !lv.studioOnly && !lv.custom && !state.studio.active && !document.body.classList.contains('room-game') && !state.auto;

async function startLevel(id, opts = {}) {
  const base = playable(id);
  if (!base) return;
  const practice = !opts.room && opts.practice && canPractice(base) ? opts.practice : 0;
  state.practice = practice;
  // 🎲 랜덤 대결: 곡이 넘어갈수록 빨라짐 (두 사람 다 round 로 같은 빠르기)
  const rushRate = opts.room && opts.room.rush ? rushSpeed(opts.room.round) : 1;
  let lv = practice ? practiceLevel(base, practice) : rushRate > 1 ? { ...base, bpm: Math.round(base.bpm * rushRate * 10) / 10 } : base;
  if (state.studio.active && isFailFormat() && typeof lv.id === 'number' && !lv.challenge) lv = failLevel(lv);
  // 친구 대결 방 판: { startAt(내 시계 ms), mode } — 같은 시각에 시작, 랭킹엔 안 올림
  // 🏆 랭킹전 판: 실시간 { startAt(내 시계 ms), mode, round } / 고스트 { ghost, gid } — 랭킹엔 안 올림
  const room = opts.room || null;
  const live = !!room && !room.ghost;
  document.body.classList.toggle('room-game', !!room);
  // 처음 한 번은 박자 보정을 꼭 하고 시작 (영상 찍기·자동 연주는 제외. 대결 방은 '준비' 전에 미리 함)
  if (!room && needsCalibration()) {
    openCalibration({ required: true, after: () => startLevel(id, opts) });
    return;
  }
  const seq = ++startSeq;
  const stale = () => seq !== startSeq;
  state.levelId = id;
  await audio.unlock();
  if (stale()) return;
  audio.setVolumes({ music: state.settings.music, sfx: state.settings.sfx });
  audio.orchOn = state.settings.band !== 'piano';
  if (state.game) state.game.stop();
  closeModal('modal-pause');
  show('screen-game');
  $('#hud-lv').textContent = practice ? `🐢 연습 ${Math.round(practice * 100)}%` : lv.userMap ? '🎹 유저 맵' : lv.custom ? '🎵 내 노래' : lv.survival ? '⚔️ 서바이벌' : lv.challenge ? (lv.endless ? '무제한' : '챌린지') : lv.studioOnly ? '🎬 릴스용' : levelLabel(lv);
  $('#hud-name').textContent = lv.challenge ? `${lv.songName} · ${lv.composer}` : `${lv.name} · ${lv.composer}`;
  if (room && room.rush) $('#hud-lv').textContent = `🎲 ${room.round}곡째${rushRate > 1 ? ` · ⚡${rushRate.toFixed(2).replace(/0$/, '')}배` : ''}`;
  const sum = room && room.sum ? room.sum : null; // 🎵 3곡 합산 (하트 없음, 점수는 지난 곡까지 더해서)
  if (sum) $('#hud-lv').textContent = `🎵 ${sum.idx + 1}/${sum.n}곡`;
  $('#hud-score').textContent = '0';
  $('#hud-progress').style.width = '0%';
  closeModal('modal-continue');
  const st = state.studio;
  renderLives(st.active || state.auto || practice || lv.custom || sum ? null : MAX_LIVES);
  const vs = room && room.ghost ? room.ghost : !room && !st.active && !practice && !lv.challenge && state.vs && state.vs.levelId === id ? state.vs : null;
  $('#hud-vs').hidden = !vs && !room;
  if (vs || room) {
    $('#vs-name').textContent = vs ? vs.name : (state.roomClient.realtime ? '⚡' : '') + roomOtherName();
    $('#vs-me').textContent = fmt(sum ? sum.prevMe : 0);
    $('#vs-op').textContent = fmt(sum ? sum.prevOp : 0);
    $('#vs-fill').style.width = '50%';
  }
  // 악기 샘플이 아직이면 잠깐 기다림 (최대 3초. 피아노가 안 되면 합성음, 오케스트라는 받는 대로 중간부터 합류)
  const orchLoad = audio.orchOn ? audio.loadOrch() : Promise.resolve();
  await Promise.race([Promise.all([audio.loadPiano(), orchLoad]), new Promise((r) => setTimeout(r, 3000))]);
  if (stale()) return;
  // 🎤 녹음된 곡(노래 파일)은 다 받아야 시작 (못 받으면 단계 고르기로)
  if (lv.song && lv.song.audio && !audio.trackBuffer(lv.song.audio.src)) {
    toast('🎤 노래 받는 중…', 2500);
    const buf = await audio.loadTrack(lv.song.audio.src);
    if (stale()) return;
    if (!buf) {
      show('screen-levels');
      toast('노래를 받지 못했어요. 인터넷 연결을 확인하고 다시 해 보세요', 3000);
      return;
    }
  }
  $('#screen-game').classList.toggle('studio-mode', st.active);
  renderer.studio = st.active ? studioOverlay(lv) : null;
  renderer.studioSkin = st.active && st.skin !== false;
  setKit(lv);
  await fontsReady(renderer.studio ? `${renderer.studio.top || ''}${renderer.studio.bottom || ''}${renderer.studio.label || ''}` : '');
  await new Promise((r) => requestAnimationFrame(r));
  const cw = $('#game-canvas').clientWidth || window.innerWidth;
  await renderer.resize(st.active ? Math.min(3, Math.max(2, 1080 / cw)) : 2);
  if (stale()) return;
  awardRunCoins(state.game); // 판 도중에 다시 시작하면 그때까지 맞힌 만큼 (새 판 토큰을 받기 전에)
  if (state.game) state.game.stop();
  state.runToken = null;
  // 영상 찍기는 팔로우 잠금 없이 (계정 주인이 촬영용으로 씀) → 서버 판 토큰도 안 받음
  // 인증 안 한 사람이 1~3단계를 칠 땐 랭킹에 못 올리니 판 토큰도 안 받음 (서버 요청 아끼기, 통계는 5분마다 따로 감)
  // 서버 없는 모드면 가끔 다시 붙어 봄 (간격은 reconnectServer 가 정함, 기다리지 않음)
  if (state.api && state.api.mode !== 'server') reconnectServer();
  const canRank = isConfirmed() || state.cfg.gateMode === 'open' || isClosed(id);
  syncCoinAccount();
  if ((!lv.challenge || lv.endless) && !st.active && !room && !practice && !lv.custom && canRank) state.api
    .startRun(id)
    .then((r) => {
      state.runToken = r.runToken;
      if (state.game && state.game.level.id === id && !state.game._coined) state.game._runToken = r.runToken;
    })
    .catch((e) => {
      if (e.status === 403 && state.game && state.game.level.id === id) {
        state.game.stop();
        show('screen-levels');
        if (e.data && e.data.error === 'verify_required') {
          state.me = { ...state.me, checked: false };
          renderLevels();
          openVerify(id);
          return;
        }
        if (e.data && /^confirm_/.test(e.data.error)) {
          state.me = { ...state.me, confirmed: false };
          renderLevels();
          openVerify(id);
          return;
        }
        toast('판을 시작하지 못했어요. 다시 해 보세요', 2600);
      }
    });
  const last = { score: -1, p: -1, op: -1, lives: MAX_LIVES, stars: -1, shown: -1 };
  let vsWon = null; // ⚔️ 상대가 먼저 쓰러져(나가서) 끝난 판 → 「승리!」 3초 뒤 결과
  // 실시간 대결: 상대 점수는 몇 초 늦게 옴 → 내 점수도 '상대가 보낸 진행 위치' 때의 점수로 보여 줘야 같은 지점끼리 비교됨
  const myHist = []; // [진행, 점수] (진행 순)
  const myScoreAt = (p) => {
    let lo = 0, hi = myHist.length - 1, ans = 0;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      if (myHist[mid][0] <= p) { ans = myHist[mid][1]; lo = mid + 1; } else hi = mid - 1;
    }
    return ans;
  };
  $('#hud-coin').textContent = '0';
  $('#hud-coin-box').hidden = !!(state.auto || st.active);
  renderer.coinFx = !(state.auto || st.active || (lv.userMap && um.from === 'list' && um.mode === 'free'));
  renderer.coinPerfectOnly = !!lv.userMap; // 🎹 유저 맵: PERFECT 때만 코인 하나
  const starBox = $('#hud-stars');
  starBox.hidden = !!lv.endless;
  starBox.innerHTML = starsHTML(0);
  state.game = new Game({
    // 🖐 쌍 하나만 쳐도 하트 그대로(2026-11-24)는 혼자 하는 판만 — 멀티는 살아남기가 승부라 예전 그대로 (무제한·챌린지는 game 이 알아서 뺌)
    pairHeart: room ? false : undefined,
    audio,
    renderer,
    level: lv,
    settings: state.settings,
    auto: state.auto,
    onHud: (h) => {
      if (h.score !== last.score) $('#hud-score').textContent = fmt(h.score);
      const cn = runCoins(state.game);
      if (cn !== last.coins) {
        const el = $('#hud-coin');
        el.textContent = fmt(cn);
        // 통통 튐: 튀는 중이면 그냥 둠 (예전엔 맞힐 때마다 offsetWidth 로 화면 배치를 강제로 다시 계산 → 빽빽한 곳에서 프레임마다)
        const box = el.parentNode;
        if (cn > (last.coins || 0) && !box.classList.contains('bump')) {
          box.classList.add('bump');
          setTimeout(() => box.classList.remove('bump'), 360);
        }
        last.coins = cn;
      }
      const p = Math.round(h.progress * 200);
      if (p !== last.p) $('#hud-progress').style.width = p / 2 + '%';
      if (live) {
        // 내 점수는 다음 주고받기 때 같이 감 (2초마다), 상대 점수는 받은 값
        state.roomClient.send({ live: { score: h.score, combo: state.game ? state.game.combo : 0, progress: h.progress, lives: h.lives } });
        const o = state.roomClient.other;
        const op = o && o.final ? o.final.score : o && o.live ? o.live.score : 0;
        // ⚔️ 개인전: 상대가 목숨을 다 써서 끝났거나 방을 나갔으면 이 판도 바로 끝 → 내가 이김
        //   (무제한 서바이벌은 곡 끝이 없으니 상대 판이 끝났다는 건 쓰러졌다는 것)
        const opDown = !o || (o.left && !o.final) || (o.final && (lv.survival || o.final.died));
        if (room.mode === 'versus' && opDown && state.game && state.game.state === 'playing') {
          vsWon = !o || (o.left && !o.final) ? 'left' : 'died';
          state.game.endNow();
          return;
        }
        const rtNow = state.roomClient.realtime;
        if (rtNow !== last.rt) {
          $('#vs-name').textContent = (rtNow ? '⚡' : '') + roomOtherName();
          last.rt = rtNow;
        }
        const seq = !lv.endless && !lv.roundProgress;
        if (seq && (!myHist.length || h.progress > myHist[myHist.length - 1][0])) myHist.push([h.progress, h.score]);
        else if (seq && myHist.length) myHist[myHist.length - 1][1] = h.score;
        // 상대가 끝냈으면(final) 지금 내 점수, 아니면 상대가 보낸 진행 위치 때의 내 점수
        const me = seq && o && !o.final && o.live && o.live.progress < h.progress ? myScoreAt(o.live.progress) : h.score;
        if (op !== last.op || me !== last.shown) {
          // 🎵 3곡 합산: 지난 곡 점수까지 더한 합계로
          const meT = me + (sum ? sum.prevMe : 0);
          const opT = op + (sum ? sum.prevOp : 0);
          $('#vs-me').textContent = fmt(meT);
          const ol = !sum && o && o.live && o.live.lives != null ? ` ♥${o.live.lives}` : '';
          $('#vs-op').textContent = room.mode === 'team' ? `${fmt(op)} · 팀 ${fmt(h.score + op)}` : fmt(opT) + ol;
          const tot = meT + opT;
          $('#vs-fill').style.width = (tot ? (meT / tot) * 100 : 50).toFixed(1) + '%';
          last.shown = me;
        }
        last.op = op;
      } else if (vs) {
        const op = opponentScoreAt(vs.timeline, h.barPos);
        if (op !== last.op || h.score !== last.score) {
          $('#vs-me').textContent = fmt(h.score);
          $('#vs-op').textContent = fmt(op);
          const tot = h.score + op;
          $('#vs-fill').style.width = (tot ? (h.score / tot) * 100 : 50).toFixed(1) + '%';
        }
        last.op = op;
      }
      if (h.round && h.round !== last.round) {
        $('#hud-name').textContent = `Lv.${h.round.round} · ${h.round.name} · ${h.round.bpm} BPM`;
        last.round = h.round;
      }
      if (h.lives != null && h.lives !== last.lives) {
        renderLives(h.lives, last.lives);
        last.lives = h.lives;
      }
      if (h.stars != null && h.stars !== last.stars) {
        starBox.innerHTML = starsHTML(h.stars);
        // 새로 생긴 별만 톡 튀어나오게
        if (last.stars >= 0) starBox.querySelectorAll('svg').forEach((el, i) => i >= last.stars && i < h.stars && el.classList.add('pop'));
        last.stars = h.stars;
      }
      last.score = h.score;
      last.p = p;
    },
    onEnd: (res) => {
      res.coins = awardRunCoins(state.game);
      if (lv.custom) return lv.userMap ? umFinish(res) : myFinish(res);
      if (room) rk.game = null;
      if (!state.studio.active && !res.auto && !res.practice) trackPlayEnd({ result: res.failed || res.died ? 'fail' : 'clear', score: res.score, stars: res.stars });
      if (room && room.ghost) res.room = { mode: 'versus', ghost: room.ghost, gid: room.gid };
      if (live && state.roomClient.active) {
        res.room = { mode: room.mode, round: room.round, ranked: !!room.ranked, rush: !!room.rush, sum };
        if (sum && roomUi.sum && roomUi.sum.setFrom === sum.setFrom) roomUi.sum.mine[sum.idx] = res.score;
        state.roomClient.send(
          { final: { score: res.score, stars: res.stars, grade: res.grade, failed: !!res.failed, maxCombo: res.maxCombo, accuracy: res.accuracy, died: !!(res.died || res.failed), survived: res.survived || 0, lv: res.roundReached || 0 } },
          true
        );
      }
      if (vsWon && live && !state.studio.active && !res.died && !res.failed) return vsWinThen(vsWon, () => showResult(res));
      return state.studio.active ? studioFinish(res) : showResult(res);
    },
    // 영상 찍기 땐 목숨 없음 (녹화 중에 멈추면 안 되니까). 멀티는 광고 이어하기 없이 그 자리에서 끝
    // 🐢 연습은 목숨 없이 끝까지 · 🛡 유저 맵 무적도 목숨 없음 (11-27 에 onRoomDeath 로 묶여 무적인데 죽던 것 11-28 고침)
    onDeath: st.active ? (lv.failReel ? studioFailDeath : null) : practice ? null : lv.userMap && um.from === 'list' && um.mode === 'hearts' ? umDeath : lv.custom || sum ? null : room ? onRoomDeath : onDeath,
  });
  if (live) {
    // 상대와 같은 시각에 시작: 남은 시간 카운트다운 (Game.start 가 0.35초 뒤에 첫 박을 놓음)
    const box = $('#studio-count');
    box.hidden = false;
    $('#studio-count-msg').textContent = sum ? `🎵 ${sum.idx + 1}/${sum.n}곡! ${roomOtherName()} 님과 합산 대결 · 하트 없이 끝까지` : room.rush ? `🎲 ${room.round}곡째${rushSpeed(room.round) > 1 ? ` (⚡${Math.round(rushSpeed(room.round) * 100)}% 빠르기)` : ''}! ${roomOtherName()} 님과 대결` : room.ranked ? `🏆 ${roomOtherName()} 님과 랭킹전!` : room.mode === 'team' ? '🤝 팀전! 둘이 같이 깨 봐요' : `⚔️ ${roomOtherName()} 님과 대결!`;
    const g = state.game;
    // 기다리는 동안 무대(맵)를 그려 둠
    renderer.draw({ now: -1, notes: g.notes, approach: g.approach, beatDur: g.beat, combo: 0, score: 0, playing: false }, performance.now() / 1000);
    await new Promise((resolve) => {
      const tick = () => {
        if (stale() || state.game !== g) return resolve();
        const left = room.startAt - 350 - Date.now();
        $('#studio-count-num').textContent = String(Math.max(1, Math.ceil(left / 1000)));
        if (left <= 0) return resolve();
        setTimeout(tick, Math.min(100, left));
      };
      tick();
    });
    box.hidden = true;
    if (stale() || state.game !== g) return;
  }
  let stallToastAt = 0;
  const sg = state.game;
  sg.onStall = () => {
    // 소리 시계가 멈춰도 게임은 화면 시계로 계속 감 (game._virt) → 안내만 가끔
    if (Date.now() - stallToastAt < 10000) return;
    stallToastAt = Date.now();
    toast('🔇 폰이 소리를 잠깐 멈췄어요. 화면을 톡 누르면 소리가 다시 나요', 3000);
  };
  // 🎵 내 노래: 녹화 버튼을 켰으면 시작과 같이 녹화
  if (lv.custom && !lv.userMap && my.rec) {
    await stopRecorder(); // 다시 치기: 앞 판 녹화가 남아 있으면 버림
    startRecorder();
  }
  if (state.runToken && !state.game._runToken) state.game._runToken = state.runToken;
  state.game.start();
  if (lv.synced && st.active) scheduleSyncRec(state.game);
  // 영상 찍기·자동 연주·내 노래는 통계에 안 셈
  if (!st.active && !state.auto && !practice && !lv.custom) trackPlayStart(lv.survival ? lv.baseId : id, vs || room ? 'vs' : 'normal');
}

/** 단계에 맞게 화면 레인(악기) 세팅 */
function setKit(lv) {
  canvasRect = null;
  renderer.laneOrder = levelLanes(lv);
  renderer.newLane = lv.newInstrument ?? -1;
  applyDeco();
  // 🎨 유저 맵: 만든 사람이 고른 드럼·콩 색 — 치는 사람이 상점에서 장착한 게(세트 포함) 있으면 그게 먼저. 무대는 lv.theme 으로
  const md = lv.userMap && lv.deco;
  if (md && !renderer.uiStyle && !renderer.studio) {
    if (md.kit && !renderer.kitPick) renderer.kitPick = md.kit;
    if (md.notes && decoPick('notes') === DECO_FREE.notes) applyNoteColors(md.notes);
  }
  renderer.setTheme(lv); // 단계 묶음마다 맵 분위기가 다름 (themes.js)
  renderer.touchShow = !!load('touchShow', false);
  if (renderer.touchShow && !renderer.touchEnv) renderer.touchEnv = deviceLabel();
  renderer.touchMarks = [];
  renderer.touchCount = 0;
  renderer.touchHeld = [];
  if (renderer.touchDiag) Object.assign(renderer.touchDiag, { win: 0, can: 0, ptr: 0, end: 0, only: 0 });
  // 마우스·키보드 쓰는 컴퓨터면 줄마다 키 글자를 보여줌 (폰·태블릿은 안 보임)
  renderer.keyLabels = null;
  if (window.matchMedia && matchMedia('(hover: hover) and (pointer: fine)').matches) {
    const letters = KEY_LABELS[renderer.laneOrder.length] || KEY_LABELS[2];
    renderer.keyLabels = {};
    renderer.laneOrder.forEach((lane, i) => (renderer.keyLabels[lane] = letters[i]));
  }
}

/**
 * 🖐 터치 표시용 기기 정보 (2026-11-24): 폰 종류·OS·브라우저를 터치 진단 숫자 밑에 한 줄로.
 *   아이폰은 한 엄지가 떨어지는 순간 다른 엄지가 닿으면 터치를 빠뜨림(CLAUDE.md 🍎) → iOS 버전 차이인지 영상으로 확인하려고.
 *   사파리 26 부터는 주소창 정보(UA)의 iOS 숫자가 18.6 으로 고정이라 사파리 버전도 같이 보여 줌. 인스타 안 브라우저는 기종 번호(iPhone15,2 등)도 나옴
 */
function deviceLabel() {
  const ua = navigator.userAgent || '';
  const out = [];
  const ios = ua.match(/(?:iPhone|CPU) OS (\d+)[_.](\d+)(?:[_.](\d+))?/);
  const ipad = /iPad/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const android = ua.match(/Android (\d+(?:\.\d+)?)/);
  // 사파리 26 부터 주소창 정보(UA)의 iOS 숫자는 18.x 로 고정 → 진짜 버전은 사파리 버전(= iOS 버전). 인스타는 자기 칸에 진짜 iOS 를 적음
  const safariV = ua.match(/Version\/(\d+)(?:\.(\d+))?/);
  const igV = ua.match(/; iOS (\d+)[_.](\d+)(?:[_.](\d+))?;/);
  let iosV = ios ? `${ios[1]}.${ios[2]}${ios[3] ? '.' + ios[3] : ''}` : '';
  if (igV) iosV = `${igV[1]}.${igV[2]}${igV[3] ? '.' + igV[3] : ''}`;
  else if (safariV && +safariV[1] >= 26) iosV = `${safariV[1]}.${safariV[2] || 0}`;
  else if (ios && +ios[1] === 18 && +ios[2] >= 6 && !safariV) iosV += '↑'; // 크롬 등: 고정된 숫자라 '이 버전 이상'
  if (ios) out.push(`${ipad ? 'iPad' : 'iPhone'} iOS ${iosV}`);
  else if (ipad) out.push('iPad');
  else if (android) out.push(`Android ${android[1]}`);
  const model = ua.match(/\((iPhone\d+,\d+|iPad\d+,\d+);/) || ua.match(/Android [\d.]+; ([^;)]+?)(?: Build|;|\))/);
  if (model && model[1] !== 'K') out.push(model[1].trim());
  const safari = ua.match(/Version\/(\d+(?:\.\d+)?)/);
  if (/Instagram/i.test(ua)) out.push('인스타');
  else if (/KAKAOTALK/i.test(ua)) out.push('카톡');
  else if (/CriOS\/(\d+)/.test(ua)) out.push(`크롬 ${ua.match(/CriOS\/(\d+)/)[1]}`);
  else if (safari && (ios || ipad)) out.push(`사파리 ${safari[1]}`);
  else if (/Chrome\/(\d+)/.test(ua)) out.push(`크롬 ${ua.match(/Chrome\/(\d+)/)[1]}`);
  const standalone = navigator.standalone === true || (window.matchMedia && matchMedia('(display-mode: standalone)').matches);
  if (standalone) out.push('홈 화면');
  return out.join(' · ') || ua.slice(0, 40);
}

/** 누른 줄의 악기 (원근으로 비스듬한 줄 모양 그대로. 악기 그림을 정확히 안 눌러도 됨) */
//   캔버스 자리는 손가락을 새로 댈 때마다 다시 잼 (2026-11-24: 판 시작 때 한 번 잰 값을 계속 쓰면
//   아이폰에서 판 도중 화면이 밀릴 때(인스타 브라우저 툴바·스크롤) 줄 판정·터치 표시가 엉뚱한 데로 감)
let canvasRect = null;
function measureCanvas() {
  const r = $('#game-canvas').getBoundingClientRect();
  if (r.width > 0) {
    canvasRect = r;
    // 캔버스 크기가 그려 둔 크기와 다르면(resize 이벤트를 놓침) 다시 맞춤
    const L = renderer.L;
    if (L && !renderer.studio && (Math.abs(r.width - L.W) > 2 || Math.abs(r.height - L.H) > 2) && !measureCanvas.busy) {
      measureCanvas.busy = true;
      Promise.resolve(renderer.resize()).finally(() => (measureCanvas.busy = false));
    }
  }
  return canvasRect;
}
/** 화면 좌표 → 캔버스(그림) 좌표. 캔버스가 그린 크기와 잠깐 달라도 비율로 맞춤 */
function toCanvas(x, y) {
  const r = canvasRect || measureCanvas();
  if (!r) return { x, y };
  const L = renderer.L;
  const kx = L && r.width > 0 ? L.W / r.width : 1;
  const ky = L && r.height > 0 ? L.H / r.height : 1;
  return { x: (x - r.left) * kx, y: (y - r.top) * ky };
}
function laneFromPoint(x, y) {
  const p = toCanvas(x, y);
  return renderer.laneHit(p.x, p.y);
}

/** 화면 터치 → 게임 입력 (옆 줄 정보까지 넘겨서 경계 근처 터치를 봐줌) */
function tapAt(x, y, perfMs) {
  const { lane, near } = laneFromPoint(x, y);
  const r = state.game.input(lane, perfMs, near);
  // 🖐 터치 표시 (/?touch=show 기기만): 닿은 자리에 어느 줄·어떤 판정이었는지
  if (renderer.touchShow) {
    const p = toCanvas(x, y);
    renderer.markTouch(p.x, p.y, r, performance.now() / 1000);
  }
}

// 키보드: 레인 수에 따라 왼쪽부터 키 배정
const KEYMAP = {
  2: [['KeyF', 'KeyD', 'KeyA', 'ArrowLeft'], ['KeyJ', 'KeyK', 'KeyL', 'ArrowRight']],
  3: [['KeyF', 'KeyD', 'ArrowLeft'], ['KeyJ', 'ArrowDown'], ['KeyK', 'KeyL', 'ArrowRight']],
  4: [['KeyD', 'KeyS'], ['KeyF', 'ArrowLeft'], ['KeyJ', 'ArrowRight'], ['KeyK', 'KeyL']],
  5: [['KeyS', 'KeyA'], ['KeyD'], ['KeyF', 'ArrowLeft'], ['KeyJ', 'ArrowRight'], ['KeyK', 'KeyL']],
};

// 화면에 보여줄 키 글자 (KEYMAP 의 첫 번째와 같게)
const KEY_LABELS = { 2: ['F', 'J'], 3: ['F', 'J', 'K'], 4: ['D', 'F', 'J', 'K'], 5: ['S', 'D', 'F', 'J', 'K'] };

function bindGameInput() {
  const canvas = $('#game-canvas');
  // 폰·태블릿: 손가락마다 touchstart 의 changedTouches 로 바로 받음 (두 엄지가 거의 동시에 닿아도 하나씩 다 들어옴).
  //   2026-11-24: 터치의 pointerdown 도 같이 받음 — 일부 아이폰에서 같은 자리를 빨리 다시 누르면 터치가 안 들어온다는 신고.
  //   폰이 둘 중 하나만 보내도 치게 하고, 둘 다 오면(보통) 같은 자리·같은 시각 것은 한 번만 침 (seen)
  const diag = (renderer.touchDiag = { win: 0, can: 0, ptr: 0, end: 0, only: 0 });
  const seen = [];
  /** 이 터치를 쳐도 되나 (다른 쪽 이벤트로 이미 쳤으면 false). 짝이 안 온 채 지난 것 = 한쪽 이벤트로만 온 터치 → 세어 둠 */
  const fresh = (src, x, y, ts) => {
    while (seen.length && ts - seen[0].ts > 250) if (!seen.shift().both) diag.only++;
    const i = seen.findIndex((k) => k.src !== src && !k.both && Math.abs(k.x - x) < 3 && Math.abs(k.y - y) < 3 && Math.abs(k.ts - ts) < 80);
    if (i >= 0) {
      seen[i].both = true;
      return false;
    }
    seen.push({ src, x, y, ts, both: false });
    return true;
  };
  // ⚠ '시작을 본 적 없는 손가락이 touchmove·touchend 에 보이면 한 번 침'(orphans)은 넣었다가 뺌 (2026-11-24 밤):
  //   아이폰은 새 손가락의 touchstart 를 보내기 전에, 다른 손가락의 touchend·touchmove 의 touches 목록에 그 손가락을 먼저 넣어 보냄
  //   → 같은 터치를 두 번 쳐서 헛침 (운영자 폰 영상에서 20초에 3번). 다시 넣지 말 것
  /** 🖐 터치 표시: 지금 폰이 '누르고 있다'고 보는 손가락들 (뗐는데도 남아 있으면 폰이 뗀 걸 못 본 것) */
  const held = (e) => {
    if (!renderer.touchShow) return;
    renderer.touchHeld = Array.from(e.touches, (t) => toCanvas(t.clientX, t.clientY));
  };
  window.addEventListener('touchstart', (e) => (diag.win += e.changedTouches.length), { capture: true, passive: true });
  canvas.addEventListener(
    'pointerdown',
    (e) => {
      e.preventDefault();
      if (!state.game) return;
      measureCanvas();
      if (e.pointerType === 'touch') {
        diag.ptr++;
        if (!fresh('p', e.clientX, e.clientY, e.timeStamp)) return;
      }
      if (!e.isTrusted) state.game.fakeTaps++;
      try {
        tapAt(e.clientX, e.clientY, e.timeStamp);
      } catch {}
    },
    { passive: false }
  );
  canvas.addEventListener(
    'touchstart',
    (e) => {
      e.preventDefault();
      if (!state.game) return;
      diag.can += e.changedTouches.length;
      measureCanvas();
      // 한 터치에서 오류가 나도 같이 온 다른 엄지 터치는 꼭 침 (두 엄지가 동시에 닿으면 한 이벤트에 같이 옴)
      for (const t of e.changedTouches) {
        if (!fresh('t', t.clientX, t.clientY, e.timeStamp)) continue;
        if (!e.isTrusted) state.game.fakeTaps++;
        try {
          tapAt(t.clientX, t.clientY, e.timeStamp);
        } catch {}
      }
      held(e);
    },
    { passive: false }
  );
  // 손가락 움직임(touchmove)은 터치로 안 셈 — 손가락을 새로 댄 것만 침 (2026-11-24).
  //   예전엔 '두 엄지를 폰이 한 손가락으로 합쳐 보낸다'고 보고 다른 줄로 넘어간 움직임을 새 터치로 셌는데(11-22·11-23),
  //   엄지를 떼며 굴리기만 해도 가짜 터치가 생겨 헛침·다음 콩 MISS 가 났음. 폰 자판도 두 엄지 빠른 입력을 따로 받으므로 합쳐짐은 드묾
  canvas.addEventListener(
    'touchmove',
    (e) => {
      e.preventDefault();
      held(e);
    },
    { passive: false }
  );
  // 뗄 때도 기본 동작을 막음 (아이폰이 빠른 두 번 터치를 '두 번 탭' 몸짓으로 보고 기다리지 않게)
  for (const ev of ['touchend', 'touchcancel'])
    canvas.addEventListener(
      ev,
      (e) => {
        if (e.cancelable) e.preventDefault();
        diag.end += e.changedTouches.length;
        held(e);
      },
      { passive: false }
    );
  ['gesturestart', 'dblclick', 'contextmenu'].forEach((ev) =>
    canvas.addEventListener(ev, (e) => e.preventDefault(), { passive: false })
  );
  window.addEventListener('keydown', (e) => {
    if (!$('#screen-game').classList.contains('active') || !state.game) return;
    // 방금 누른 버튼에 포커스가 남아 있으면 스페이스·엔터가 그 버튼을 또 눌러 버림
    if (document.activeElement && document.activeElement !== document.body && !$('#modal-pause').offsetParent) document.activeElement.blur();
    if (e.code === 'Escape' || e.code === 'KeyP') {
      togglePause();
      return;
    }
    if (e.repeat) return;
    if (!e.isTrusted) state.game.fakeTaps++;
    const order = state.game.laneOrder;
    const idx = (KEYMAP[order.length] || KEYMAP[2]).findIndex((keys) => keys.includes(e.code));
    if (idx >= 0) state.game.input(order[idx], e.timeStamp);
    else if (e.code === 'Space') {
      state.game.input(0, e.timeStamp);
      state.game.input(1, e.timeStamp);
    } else return;
    e.preventDefault();
  });
}

function togglePause() {
  const g = state.game;
  if (!g) return;
  if (g.state === 'playing') {
    g.pause();
    $('#pause-stuck').hidden = true;
    $('#pause-title').textContent = '잠깐 쉬어요';
    openModal('modal-pause');
  } else if (g.state === 'paused') resumeGame();
}

async function resumeGame() {
  closeModal('modal-pause');
  const g = state.game;
  if (!g || g.state !== 'paused') return;
  await countdownResume(g);
}

/** 3초 카운트다운 후 재개 (손가락 올릴 시간) */
async function countdownResume(g) {
  for (const n of ['3', '2', '1']) {
    toast(n, 450);
    await new Promise((r) => setTimeout(r, 450));
  }
  if (state.game !== g || g.state !== 'paused') return;
  await audio.unlock();
  g.resume();
}

// ---------------- 목숨 · 이어하기 ----------------
/** HUD 하트 n개 (null 이면 숨김). prev 보다 줄면 깨지는 연출, 늘면 통통 */
function renderLives(n, prev) {
  const box = $('#hud-lives');
  if (n == null) {
    box.hidden = true;
    return;
  }
  box.hidden = false;
  box.innerHTML = Array.from({ length: MAX_LIVES }, (_, i) => {
    const cls = i < n ? 'on' : 'off';
    const fx = prev != null && i >= n && i < prev ? ' lost' : prev != null && i < n && i >= prev ? ' gain' : '';
    return `<i class="${cls}${fx}">${icon('heart')}</i>`;
  }).join('');
  box.classList.toggle('low', n === 1);
}

/** 이어하기 창이 뜬 뒤 이 시간(ms) 동안은 창 안 버튼이 눌리지 않음 (터치 중이던 손가락 오입력 방지) */
const CONT_GUARD_MS = 500;
let contOpenedAt = -Infinity;

/** 목숨 0개: 게임이 멈춘 상태로 이어하기 창 */
function onDeath(info) {
  const g = state.game;
  const lv = g.level;
  state.death = info;
  contOpenedAt = performance.now();
  $('#cont-score').textContent = `${fmt(info.score)}점`;
  if (lv.challenge) {
    const r = g.roundInfo || roundInfo(1);
    $('#cont-level').textContent = `${lv.baseId ? lv.name : '무제한 모드'} · Lv.${r.round} ${r.name}`;
    $('#cont-progress').style.width = `${Math.min(100, (r.round / 10) * 100)}%`;
    $('#cont-progress-text').textContent = `Lv.${r.round} · ${r.bpm} BPM 까지 왔어요`;
  } else {
    $('#cont-level').textContent = `${levelLabel(lv)} · ${lv.name}`;
    $('#cont-progress').style.width = `${Math.round(info.progress * 100)}%`;
    $('#cont-progress-text').textContent = `곡 ${Math.round(info.progress * 100)}% 까지 왔어요`;
  }
  $('#btn-continue').hidden = !info.canContinue;
  $('#cont-note').textContent = info.canContinue
    ? `광고를 끝까지 보면 목숨 ${REVIVE_LIVES}개로 바로 그 자리부터 이어서 쳐요 (한 판에 한 번)`
    : '이어하기는 한 판에 한 번이에요. 다시 도전해 보세요!';
  openModal('modal-continue');
}

/** ⚔️ 멀티: 목숨을 다 쓰면 이어하기(광고) 없이 바로 끝 → 결과 (상대 판도 이걸 받고 끝남) */
/**
 * ⚔️ 멀티: 상대가 먼저 쓰러져(또는 나가서) 내 판이 끝났을 때 — 바로 결과로 팍 넘어가지 않고
 *   멈춘 게임 화면 위에 「승리!」 3초 → 결과 (2026-11-27 사용자 '갑자기 팍 꺼지면 좀 그래, 승리! 뜨고 3초 뒤')
 */
function vsWinThen(why, done) {
  const box = $('#vs-win');
  $('#vs-win-msg').textContent = why === 'left' ? '상대가 나갔어요' : `${roomOtherName()} 님이 먼저 쓰러졌어요`;
  box.hidden = false;
  try {
    audio.fanfare();
  } catch {}
  setTimeout(() => {
    box.hidden = true;
    if ($('#screen-game').classList.contains('active')) done();
  }, 3000);
}

function onRoomDeath() {
  const g = state.game;
  if (g && g.state === 'dead') g.giveUp();
}

async function continueWithAd() {
  const g = state.game;
  if (!g || g.state !== 'dead') return;
  const btn = $('#btn-continue');
  btn.disabled = true;
  closeModal('modal-continue');
  const r = await showRewarded(state.cfg, {
    surface: 'drum',
    beforeAd: () => audio.setVolumes({ music: 0, sfx: 0 }),
    afterAd: () => audio.setVolumes({ music: state.settings.music, sfx: state.settings.sfx }),
  });
  btn.disabled = false;
  audio.setVolumes({ music: state.settings.music, sfx: state.settings.sfx });
  if (state.game !== g || g.state !== 'dead') return;
  if (r === 'rewarded' && g.revive()) {
    renderLives(REVIVE_LIVES, 0);
    await countdownResume(g);
  } else {
    toast('광고를 끝까지 봐야 이어할 수 있어요');
    onDeath(state.death);
  }
}

function giveUp() {
  closeModal('modal-continue');
  const g = state.game;
  if (g && g.state === 'dead') g.giveUp();
}

// ---------------- 결과 ----------------
function showResCoins(res) {
  const el = $('#res-coins');
  el.hidden = !(res.coins > 0);
  if (res.coins > 0) el.innerHTML = `<i class="coin-ico"></i> +${fmt(res.coins)} <small>모은 코인 ${fmt(getCoins())}</small>`;
}

function showResult(res) {
  if (state.suggestLite && !state.settings.lite) {
    state.suggestLite = false;
    setTimeout(() => toast('폰이 버거워해서 무대 효과를 줄였어요. 그래도 버벅이면 ⚙ 설정 → 저사양 모드', 4200), 2600);
  }
  res.runToken = state.runToken;
  state.lastResult = res;
  $('#res-offline').hidden = true;
  $('#res-daily').hidden = true;
  $('#screen-result').classList.toggle('in-room', !!res.room);
  $('#res-room').hidden = !res.room;
  if (res.room) setTimeout(renderRoomResult, 0);
  if (res.challenge) {
    showChallengeResult(res);
    return;
  }
  const lv = getLevel(res.levelId);
  const nextId = nextOpenId(res.levelId);
  const wasOpen = { next: nextId == null || !progressLocked(nextId), endless: !progressLocked(ENDLESS_ID), levels: LEVELS.filter((l) => !progressLocked(l.id)).map((l) => l.id) };
  // 목숨 다 써서 끝난 판은 최고 기록에 안 들어감
  // 멀티에서 상대가 먼저 쓰러져 중간에 끝난 판(stopped)도 기록엔 안 남김
  const quiet = state.auto || !!res.practice; // 자동 연주·연습은 기록 안 남김
  const best = quiet || res.failed || res.stopped ? { isNew: false } : saveBest(res);
  // 이번 판으로 새로 열린 단계 알림
  if (!quiet && !res.failed && !res.stopped) {
    if (res.levelId === ENDLESS_FROM && !wasOpen.endless && !progressLocked(ENDLESS_ID)) setTimeout(() => toast('💎 무제한 모드가 열렸어요! 깰수록 빨라져요', 3200), 2600);
    else {
      // 같은 난이도를 하나 깨면 그 난이도가 전부 열림 → 여러 단계가 한 번에 열렸으면 그렇게 알림
      const opened = LEVELS.filter((l) => !wasOpen.levels.includes(l.id) && !progressLocked(l.id)).map((l) => l.id);
      if (opened.length > 1) setTimeout(() => toast(`🔓 ${opened[0]}~${opened[opened.length - 1]}단계가 한꺼번에 열렸어요!`, 3000), 2600);
      else if (opened.length === 1) setTimeout(() => toast(`🔓 ${opened[0]}단계가 열렸어요!`, 2600), 2600);
    }
  }
  $('#res-level').textContent = `${res.practice ? `🐢 연습 ${Math.round(res.practice * 100)}% · ` : ''}${levelLabel(lv)} · ${lv.composer} ${lv.name}`;
  $('#screen-result').classList.toggle('failed', !!res.failed);
  const g = $('#res-grade');
  g.textContent = res.grade;
  g.style.color = gradeColor(res.grade);
  const nextRule = STAR_RULES.slice().reverse().find((r) => r.stars > res.stars);
  $('#res-star-hint').innerHTML = res.failed
    ? `목숨을 다 썼어요! 곡 ${Math.round((res.progress || 0) * 100)}% 까지 · 콤보 ${LIFE_REGEN_COMBO}개마다 목숨 +1`
    : res.stars === 3
      ? '완벽해요! 별 3개 달성 🎉'
      : res.stars === 0
        ? `아쉬워요! 별 1개: ${STAR_RULES[2].text}`
        : `별 ${nextRule.stars}개: ${nextRule.text}`;
  $('#res-new').hidden = !best.isNew;
  showResCoins(res);
  showDailyResult(res);
  // 🎁 시즌 2: 드럼 한 곡 끝까지(퀘스트) · 오늘 첫 판이면 출석
  if (s2On() && !quiet && !res.room) {
    noteDrum({ cleared: !res.failed && !res.stopped });
    const att = noteAttendance(isConfirmed());
    if (att) setTimeout(() => toast(`📅 출석 ${att.streak}일째! 🪙 +${att.reward}`, 3000), 1200);
  }
  const badge = $('#res-badge');
  badge.hidden = !res.fullCombo;
  badge.textContent = res.counts.perfect === res.total && !res.counts.wrong ? 'ALL PERFECT' : 'FULL COMBO';
  for (const k of ['perfect', 'great', 'good', 'miss', 'wrong']) $('#res-' + k).textContent = res.counts[k] || 0;
  const face = res.stars === 0 ? 'miss' : res.stars === 1 ? 'idle' : 'cheer';
  $('#res-mascots').innerHTML = buddiesHTML(face);
  const timing =
    Math.abs(res.avgOffsetMs) < 15 ? '타이밍 딱 좋아요' : res.avgOffsetMs < 0 ? `평균 ${-res.avgOffsetMs}ms 빨라요` : `평균 ${res.avgOffsetMs}ms 늦어요`;
  const extras = [res.goldTotal ? `✨ 황금 콩 ${res.goldHits}/${res.goldTotal}` : '', res.rollHits ? `💥 연타 ${res.rollHits}번` : ''].filter(Boolean).join(' · ');
  $('#res-meta').innerHTML = `정확도 ${(res.accuracy * 100).toFixed(1)}% · 최대 콤보 ${res.maxCombo} · ${timing}${extras ? '<br>' + extras : ''}${state.auto ? '<br>(자동 연주 — 기록 저장 안 됨)' : res.practice ? '<br>(🐢 연습 — 기록·랭킹엔 안 남아요)' : ''}`;
  const next = getLevel(nextOpenId(lv.id));
  const nb = $('#btn-next');
  nb.hidden = false;
  if (next) nb.innerHTML = `다음 ${next.id}단계 ${progressLocked(next.id) ? icon('lock') : ''}`;
  else nb.innerHTML = `💎 무제한 모드 ${progressLocked(ENDLESS_ID) ? icon('lock') : ''}`;
  $('#btn-rank').hidden = quiet || res.failed;
  // 끝까지 친 판은 알아서 랭킹에 올림 (점수 올라가는 연출이 끝날 즈음)
  if (!quiet && !res.failed && !res.room) setTimeout(() => submitRank(res), 1800);
  $('#btn-vs').hidden = quiet || res.failed;
  $('#btn-practice').hidden = !!res.room || state.auto;
  $('#btn-practice').textContent = res.practice ? '🐢 연습 빠르기 바꾸기' : '🐢 느리게 연습';
  // 박자가 계속 한쪽으로 밀리면 (블루투스 이어폰 등) 한 번에 맞추기
  const hits = (res.counts.perfect || 0) + (res.counts.great || 0) + (res.counts.good || 0);
  if (!state.auto && hits >= 8 && Math.abs(res.avgOffsetMs) >= 40) {
    const nextOffset = clampOffset(state.settings.offsetMs + res.avgOffsetMs);
    if (nextOffset !== state.settings.offsetMs)
      $('#res-meta').innerHTML += `<br><button class="btn btn-sm btn-ghost res-tune" data-action="tune-sync" data-offset="${nextOffset}">박자가 안 맞나요? 내 손에 맞게 자동 보정</button>`;
  }
  // 1:1 대결 결과
  const vs = !quiet && state.vs && state.vs.levelId === res.levelId ? state.vs : null;
  const box = $('#res-vs');
  let outcome = null;
  if (vs) {
    outcome = versusOutcome(res.score, vs.score);
    const word = { win: '승리! 🎉', lose: '아쉽게 패배…', draw: '무승부!' }[outcome];
    box.innerHTML = `<div class="vs-result ${outcome}">${word}</div>
      <div class="vs-row"><span>나<b>${fmt(res.score)}</b></span><span class="vs-x">VS</span><span>${escapeHtml(vs.name)}<b>${fmt(vs.score)}</b></span></div>`;
    $('#btn-vs').innerHTML = `${icon('swords')} ${outcome === 'win' ? '이겼다고 도전장 보내기' : '다시 도전장 보내기'}`;
  } else $('#btn-vs').innerHTML = `${icon('swords')} 친구에게 1:1 도전장`;
  show('screen-result');
  renderLevels();
  animateResult(res, outcome);
}

/** 무제한 모드 결과: 등급 자리에 "Lv.N", 별 대신 다이아몬드 */
function showChallengeResult(res) {
  const sv = levelSurvivalBase(res.levelId); // ⚔️ 멀티 서바이벌: 기록·랭킹·다이아 안 남김
  const base = levelEndlessBase(res.levelId) || sv;
  const lv = base || getLevel(8);
  $('#btn-practice').hidden = true;
  const best = state.auto || sv ? { isNew: false } : saveBest(res);
  $('#res-level').textContent = sv ? `⚔️ 서바이벌 · ${sv.composer} ${sv.name}` : base ? `${base.id}단계 무제한 · ${base.composer} ${base.name}` : `무제한 모드 · ${lv.composer} ${lv.name}`;
  $('#screen-result').classList.remove('failed');
  const g = $('#res-grade');
  g.textContent = `Lv.${res.roundReached}`;
  g.style.color = '#FFD84A';
  const next = DIAMOND_RULES.slice().reverse().find((r) => r.diamonds > res.diamonds);
  $('#res-star-hint').innerHTML = sv
    ? `Lv.${res.roundReached} · ${res.bpmReached} BPM 까지 버텼어요`
    : res.diamonds === 3
      ? `다이아 3개! 진짜 드러머예요 💎💎💎`
      : `${res.roundsCleared ? `Lv.${res.roundsCleared}까지 클리어` : 'Lv.1부터 다시 도전!'} · 다음 💎: ${next.text}`;
  $('#res-new').hidden = !best.isNew;
  showResCoins(res);
  $('#res-badge').hidden = true;
  for (const k of ['perfect', 'great', 'good', 'miss', 'wrong']) $('#res-' + k).textContent = res.counts[k] || 0;
  const face = res.diamonds === 0 ? 'miss' : res.diamonds === 1 ? 'idle' : 'cheer';
  $('#res-mascots').innerHTML = buddiesHTML(face);
  const prev = best.prev && !best.isNew ? ` · 내 최고 Lv.${best.prev.roundsCleared || 0} 클리어` : '';
  $('#res-meta').innerHTML = `최고 속도 ${res.bpmReached} BPM · 최대 콤보 ${res.maxCombo} · 정확도 ${(res.accuracy * 100).toFixed(1)}%${prev}${state.auto ? '<br>(자동 연주 — 기록 저장 안 됨)' : ''}`;
  $('#btn-next').hidden = true;
  // 무제한 모드는 랭킹이 따로 있어서 끝나면 알아서 올려요 (Lv.1 이상 깼을 때)
  $('#btn-rank').hidden = state.auto || !res.endless || !!sv;
  $('#btn-vs').hidden = true;
  show('screen-result');
  renderLevels();
  animateResult({ ...res, stars: sv ? 0 : res.diamonds }, null, true);
  if (!state.auto && res.endless && !sv) setTimeout(() => submitRank(res), 1800);
}

const clampOffset = (ms) => Math.max(-200, Math.min(200, Math.round(ms / 5) * 5));

/**
 * 결과 연출: 점수가 0부터 '따라라라' 올라감 → '딴!' → 별이 하나씩 '띵! 띵! 띵!' → 등급 도장 (+ 1:1 승패)
 * 화면을 누르면 바로 끝까지 건너뜀.
 */
const resultAnim = { id: 0, finish: null };
function animateResult(res, outcome, gems = false) {
  const id = ++resultAnim.id;
  const alive = () => resultAnim.id === id;
  const scoreEl = $('#res-score');
  const grade = $('#res-grade');
  const vsBox = $('#res-vs');
  const hint = $('#res-star-hint');
  $('#res-stars').innerHTML = gems ? gemsHTML(0, 'big seq') : starsHTML(0, 'big seq');
  const starEls = $$('#res-stars svg');
  grade.classList.add('pending');
  hint.classList.add('pending');
  vsBox.hidden = true;
  scoreEl.classList.remove('land');
  scoreEl.textContent = '0';
  const timers = [];
  const later = (ms, fn) => timers.push(setTimeout(() => alive() && fn(), ms));

  const ratio = Math.min(1, res.score / (res.maxScore || res.score || 1));
  const startMs = 350;
  const countMs = res.score > 0 ? Math.round(700 + 1100 * ratio) : 0;
  const landMs = startMs + countMs;
  const starGap = 420;
  const gradeMs = landMs + 380 + Math.max(0, res.stars - 1) * starGap + 420;

  // 1) 점수 올라가는 소리: AudioContext 시계로 미리 예약해서 고르게 '따라라라'
  if (audio.running && countMs) {
    const t0 = audio.ctx.currentTime + startMs / 1000;
    const n = Math.floor(countMs / 55);
    for (let k = 0; k < n; k++) audio.tick(t0 + k * 0.055, k / n);
  }
  let raf;
  const t0 = performance.now() + startMs;
  const step = () => {
    if (!alive()) return;
    const p = Math.min(1, Math.max(0, (performance.now() - t0) / (countMs || 1)));
    scoreEl.textContent = fmt(Math.round(res.score * (1 - Math.pow(1 - p, 2))));
    if (p < 1) raf = requestAnimationFrame(step);
  };
  raf = requestAnimationFrame(step);

  // 2) 다 오르면 '딴!'
  const land = (sound) => {
    scoreEl.textContent = fmt(res.score);
    scoreEl.classList.add('land');
    if (sound && audio.running) audio.land();
  };
  later(landMs, () => land(true));
  // 3) 별 하나씩 '띵!'
  const starOn = (i, sound) => {
    starEls[i].classList.add('on');
    if (sound && audio.running) audio.starChime(audio.ctx.currentTime, i);
  };
  for (let i = 0; i < res.stars; i++) later(landMs + 380 + i * starGap, () => starOn(i, true));
  // 4) 등급 도장 + 승패
  const reveal = (sound) => {
    grade.classList.remove('pending');
    hint.classList.remove('pending');
    grade.style.animation = 'none';
    void grade.offsetWidth;
    grade.style.animation = '';
    vsBox.hidden = !outcome;
    if (!sound || !audio.running) return;
    const t = audio.ctx.currentTime + 0.05;
    if (res.stars === 3 || outcome === 'win') audio.fanfare(t);
    if (res.fullCombo && !res.failed) audio.sfxFile(audio.uiSet === 'live' ? 'live2_clear' : 'cheer', 0.8); // 🔔 풀콤보 환호 (세트면 세트 소리)
    else if (res.stars === 0 || outcome === 'lose') audio.aww(t);
  };
  later(gradeMs, () => reveal(true));
  resultAnim.finish = () => {
    if (!alive()) return;
    resultAnim.id++;
    cancelAnimationFrame(raf);
    timers.forEach(clearTimeout);
    if (audio.running) audio.silenceTicks();
    land(false);
    starEls.forEach((el, i) => i < res.stars && el.classList.add('on'));
    reveal(false);
  };
}

// ---------------- 1:1 대결 (도전장 링크) ----------------
function siteUrl() {
  return state.cfg.siteUrl || location.origin + location.pathname.replace(/index\.html$/, '');
}

function sendChallenge() {
  const r = state.lastResult;
  if (!r || r.auto || r.practice) return;
  const nick = load('nick', '');
  if (!nick) {
    $('#nick-input').value = '';
    openModal('modal-nick');
    setTimeout(() => $('#nick-input').focus(), 50);
    return;
  }
  shareChallenge(nick);
}

async function shareChallenge(nick) {
  const r = state.lastResult;
  const lv = getLevel(r.levelId);
  const code = encodeChallenge({ name: nick, levelId: r.levelId, score: r.score, stars: r.stars, grade: r.grade, accuracy: r.accuracy, timeline: r.timeline });
  const url = `${siteUrl()}?vs=${code}`;
  const text = `${nick}의 1:1 도전장! ${CONFIG.appName} ${lv.name}(${lv.composer}) ${fmt(r.score)}점. 이길 수 있어?`;
  try {
    if (navigator.share) {
      await navigator.share({ title: `${CONFIG.appName} 1:1 도전장`, text, url });
      return;
    }
  } catch (e) {
    if (e && e.name === 'AbortError') return;
  }
  const ok = await copyText(`${text} ${url}`);
  toast(ok ? '도전장 링크를 복사했어요! 카톡·DM에 붙여넣어 보내세요' : '링크를 복사하지 못했어요', 3200);
}

function openIncomingVs(ch) {
  const lv = getLevel(ch.levelId);
  state.vsIncoming = ch;
  state.tvsIncoming = null;
  $('#vs-in-hint').textContent = '같은 곡을 치는 동안 화면 위에 상대 점수가 실시간으로 같이 올라가요. 이겨 보세요!';
  $('#vs-in-name').textContent = ch.name;
  $('#vs-in-level').textContent = `${levelLabel(lv)} · ${lv.composer} ${lv.name}`;
  $('#vs-in-score').textContent = `${fmt(ch.score)}점`;
  $('#vs-in-stars').innerHTML = starsHTML(ch.stars);
  openModal('modal-vs');
}

/** 랭킹에 내 점수 올리기. 끝까지 친 판은 결과가 뜨면 알아서 올라가요 (닉네임이 있을 때) */
async function submitRank(r = state.lastResult) {
  // 🎹 시즌 2: 드럼은 랭킹 없이 (2026-11-26 사용자) — 기록은 폰에, 코인은 다음 요청에 얹혀 감
  if (s2On()) return;
  // 무제한 모드는 목숨이 다해 끝나도 올림 (최소 Lv.1 은 깨야). 영상용 챌린지(ch4 등)는 안 올림
  // 무제한(그리그·단계별)은 곡마다 따로 랭킹
  const endless = !!r && (r.levelId === ENDLESS_ID || !!levelEndlessBase(r.levelId));
  if (!r || r.auto || r.practice || (r.challenge && !endless) || (r.failed && !endless) || r.submitted || r.submitting) return;
  if (endless && !(r.roundsCleared >= 1)) return;
  // 서버 없이 올린 사이트(apiMode mock)만 안 올림. 진짜 사이트가 서버 없는 모드(api.mode mock)일 땐 아래 keepOffline 으로 폰·서버 보관함에
  //   (2026-11-23: 예전엔 demoOnly() 만 봐서 서버가 쉬는 동안 친 기록이 저장도 안 되고 버려졌음)
  if (demoOnly() && CONFIG.apiMode === 'mock') return;
  // 📴 서버 없는 모드(DB 한도 초과 등)·판 토큰을 못 받은 판: 인증한 폰이면 최고 기록을 폰에 모았다가 서버가 돌아오면 올림
  const realTok = r.runToken && !String(r.runToken).startsWith('mock.');
  const keepOffline = () => {
    if (CONFIG.apiMode === 'mock' || !isConfirmed() || !queueOffline(r, endless)) return;
    r.submitted = true;
    // 폰에 저장 + 서버 보관함(Neon, D1 이 막혀도 받음)에도 맡김 → 결과 화면에 어디에 저장됐는지 보여 줌
    const box = $('#res-offline');
    const here = () => state.lastResult === r;
    const say = (html) => {
      if (!here()) return;
      box.innerHTML = html;
      box.hidden = false;
    };
    say('📴 서버가 쉬는 중 · 기록을 <b>이 폰</b>에 저장했어요<small>서버 보관함에도 맡기는 중…</small>');
    backupOffline(r.levelId).then((ok) =>
      say(
        ok
          ? '✅ 기록을 <b>이 폰</b>과 <b>서버 보관함</b>에 저장했어요<small>오전 9시부터 랭킹에 자동으로 올라가요</small>'
          : '📴 기록을 <b>이 폰</b>에 저장했어요<small>오전 9시 뒤에 이 폰에서 게임을 한 번 열어 주세요 · 방문 기록·사이트 데이터는 지우지 마세요</small>'
      )
    );
  };
  // 🔑 랭킹은 카카오 로그인한 사람만 (게스트·예전 이용 등록 계정은 기록이 폰에만)
  if (rankLocked()) return askLogin();
  if (state.api.mode !== 'server') return keepOffline();
  // 랭킹은 팔로워 인증(암호)을 받은 사람만 → 안 받았으면 인증 창을 한 번 띄움
  if (!isConfirmed()) {
    askNickname();
    return;
  }
  if (!realTok) return keepOffline(); // 판 시작 요청이 실패했던 판
  r.submitting = true;
  try {
    const out = await state.api.submitScore(
      endless
        ? { runToken: r.runToken, level: r.levelId, rounds: r.roundsCleared, score: r.score }
        : { runToken: r.runToken, level: r.levelId, score: r.score, maxCombo: r.maxCombo, counts: r.counts, check: r.check }
    );
    r.submitted = true;
    // kept: 기록이 안 올라서 서버가 등수를 안 셈 (D1 읽기 아끼기)
    if (out.kept && out.rank == null) toast(endless ? `내 최고 기록(Lv.${out.rounds} 클리어)이 그대로 유지돼요` : `내 최고 기록(${fmt(out.best)})이 그대로 유지돼요`, 3000);
    else if (out.busy) toast(endless ? `무제한 랭킹에 올라갔어요! Lv.${out.rounds} 클리어` : '랭킹에 올라갔어요! 🏆', 3000);
    else if (out.over) toast(endless ? `무제한 랭킹에 올라갔어요! Lv.${out.rounds} 클리어 · 200위 밖` : '랭킹에 올라갔어요! 200위 밖', 3000);
    else if (out.rank == null) toast('팔로우 확인이 안 돼서 지금은 랭킹에 안 보여요. 위 ⚠️ 버튼을 눌러 주세요', 3200);
    else if (endless) toast(out.improved ? `무제한 랭킹에 올라갔어요! Lv.${out.rounds} 클리어 · ${out.rank}위 🏆` : `내 최고 기록(Lv.${out.rounds} 클리어)이 그대로 유지돼요 · ${out.rank}위`, 3200);
    else toast(out.improved ? `랭킹에 올라갔어요! 현재 ${out.rank}위 🏆` : `내 최고 기록(${fmt(out.best)})이 그대로 유지돼요 · ${out.rank}위`, 3000);
  } catch (e) {
    if (e.status === 503 || !e.status) keepOffline(); // 서버가 막혔거나 연결이 끊김
    else if (e.status === 403 && e.data && e.data.error === 'login_required') {
      state.me = { ...state.me, kakao: false, google: false };
      askLogin();
    } else if (e.status === 401 || (e.status === 403 && e.data && e.data.error === 'verify_required')) {
      if (e.status === 401) state.me = { verified: false };
      else state.me = { ...state.me, confirmed: false };
      askNickname();
    }
    // 그 밖의 실패(이미 올린 판, 검증 실패 등)는 조용히 넘어감
  } finally {
    r.submitting = false;
  }
}

/** 닉네임이 아직 없으면 한 번 물어봄 (이번 접속에서 닫으면 다시 안 물음) */
function askNickname(force = false) {
  if (!force && state.nickAsked) return;
  state.nickAsked = true;
  // 인증 완료한 사람은 닉네임 바꾸기, 아니면 팔로워 인증 창
  if (isConfirmed()) openJoin();
  else openVerify(null);
}

// 랭킹 닉네임 정하기
function openJoin() {
  $('#join-err').hidden = true;
  $('#join-name').value = state.me.player?.username || load('lastNick', '');
  $('#join-ig').value = state.me.player?.ig || load('lastIg', '');
  const h = state.me.hidden;
  $('#join-warn').hidden = !h;
  if (h) {
    const d = new Date(h.deleteAt);
    $('#join-warn').innerHTML = `⚠️ <b>팔로우 확인이 안 됐어요.</b> 그래서 지금은 랭킹에서 내려가 있어요.<br>${atHandle()} 팔로우하고 인스타 아이디를 다시 적으면 랭킹에 돌아와요. <b>${d.getMonth() + 1}월 ${d.getDate()}일</b>까지 안 하면 기록이 지워져요.`;
  }
  $('#join-rule-handle').textContent = atHandle();
  $('#join-insta').href = handle() ? `https://www.instagram.com/${handle()}/` : 'https://www.instagram.com/';
  openModal('modal-join');
  setTimeout(() => $('#join-name').focus(), 50);
}
async function submitJoin() {
  const name = $('#join-name').value.trim();
  const err = (t) => {
    $('#join-err').textContent = t;
    $('#join-err').hidden = false;
  };
  if ([...name].length < 2) return err('2자 이상으로 써 주세요.');
  if (!/^[\p{L}\p{N}_. ]+$/u.test(name)) return err('한글·영문·숫자·_ . 만 쓸 수 있어요.');
  // @ 나 인스타 주소로 써도 아이디만 뽑음 (서버도 같은 규칙으로 한 번 더 확인)
  let ig = $('#join-ig').value.trim().toLowerCase();
  const um = ig.match(/instagram\.com\/([^/?#\s]+)/);
  if (um) ig = um[1];
  ig = ig.replace(/^@+/, '');
  if (!/^[a-z0-9._]{1,30}$/.test(ig)) return err('인스타 아이디를 정확히 써 주세요. (영문·숫자·_ . 만)');
  try {
    state.me = await state.api.guest(name, ig);
    save('lastNick', name);
    save('lastIg', ig);
    closeModal('modal-join');
    refreshTitle();
    refreshFollowChip();
    renderLevels();
    if (state.me.checked) toast(`🎉 ${name} 님, 팔로워 인증 완료! ${VERIFY_WHAT()}가 열렸어요`, 3600);
    else toast(`${name} 님, 반가워요!`, 3000);
    submitRank();
  } catch (e) {
    if (e.data && e.data.error === 'old_account') {
      save('lastNick', name);
      save('lastIg', ig);
      closeModal('modal-join');
      openVerify(null);
      return showOldAccount(e.data.username);
    }
    err(e.status === 429 ? '잠시 후 다시 시도해 주세요.' : e.data && e.data.error === 'bad_ig' ? '인스타 아이디를 정확히 써 주세요.' : '등록하지 못했어요. 다시 시도해 주세요.');
  }
}

async function shareResult() {
  const r = state.lastResult;
  if (!r) return;
  toast('결과 카드 만드는 중…', 1200);
  const url = siteUrl();
  const canvas = await makeShareCard(r, { siteUrl: url, handle: handle() });
  const text = r.challenge
    ? `${CONFIG.appName} 무제한 모드 Lv.${r.roundsCleared} 클리어 (${r.bpmReached} BPM) ${fmt(r.score)}점! 너도 엄지로 쳐 봐 ${url}`
    : `${CONFIG.appName} ${levelLabel(r.levelId)} ${r.grade} ${fmt(r.score)}점! 너도 엄지로 쳐 봐 ${url}`;
  try {
    const blob = await new Promise((res) => canvas.toBlob(res, 'image/png'));
    const file = new File([blob], `okaystra-${r.challenge ? 'endless' : 'lv' + r.levelId}.png`, { type: 'image/png' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({ files: [file], text });
      return;
    }
  } catch (e) {
    if (e && e.name === 'AbortError') return;
  }
  try {
    $('#share-title').textContent = '결과 카드';
    $('#share-hint').textContent = '이미지를 길게 눌러 저장하고 스토리에 올려보세요!';
    $('#share-img').src = canvas.toDataURL('image/png');
    openModal('modal-share');
    copyText(text);
  } catch {
    toast('이 브라우저에선 이미지 저장이 안 돼요. 스크린샷으로 남겨주세요!');
  }
}

// ---------------- 랭킹 ----------------
/** 이 랭킹 칸이 무제한 랭킹인지 ('endless' 또는 'e5' 같은 단계별 무제한) */
const isEndlessRank = (id) => id === ENDLESS_ID || !!levelEndlessBase(id);
/** 🏛 명예의 전당 칸 ('hall-stage' 단계 총합 / 'hall-endless' 무제한 총합) */
const isHallRank = (id) => typeof id === 'string' && id.startsWith('hall-');
const rankModeOf = (id) => (isHallRank(id) ? 'hall' : isEndlessRank(id) ? 'endless' : 'normal');

async function openRank(levelId) {
  state.rankLevel = levelId === 'total' ? 'hall-stage' : levelId || state.rankLevel || 'hall-stage';
  renderRankTabs();
  openModal('modal-rank');
  await loadRank();
}

/** 위: 🏛 명예의 전당 / 🎵 단계 / 💎 무제한. 아래: 그 안의 탭 (전당 = 단계 총합·무제한 총합, 단계 = 단계별, 무제한 = 그리그 + 단계별 무제한) */
function renderRankTabs() {
  // 🗄 시즌 2 (11-27 사용자): 시즌 1 단계·무제한 랭킹은 내리고 명예의 전당만
  if (s2On() && !isHallRank(state.rankLevel)) state.rankLevel = 'hall-stage';
  $$('#rank-mode button').forEach((b) => (b.hidden = s2On() && b.dataset.rankMode !== 'hall'));
  const cur = state.rankLevel;
  const mode = rankModeOf(cur);
  $('#rank-season').textContent = seasonLeftText();
  $$('#rank-mode button').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.rankMode === mode)));
  const tab = (id, label) => `<button role="tab" data-rank="${id}" aria-selected="${id === cur}">${label}</button>`;
  $('#rank-tabs').innerHTML =
    mode === 'hall'
      ? tab('hall-stage', BOARD_LABEL.stage) + tab('hall-endless', BOARD_LABEL.endless)
      : mode === 'endless'
        ? tab(ENDLESS_ID, '♾️ 그리그') + MAIN_LEVELS.filter((l) => !closedLocked(levelEndlessId(l.id))).map((l) => tab(levelEndlessId(l.id), `${l.id}단계 ∞`)).join('')
        : LEVELS.map((l) => tab(l.id, l.xmas ? '🎄 이벤트' : l.long ? '🎭 장거리' : l.extra ? `${l.tag || '🔔'} 신곡` : `${l.id}단계`)).join('');
  const sel = $('#rank-tabs [aria-selected="true"]');
  if (sel) sel.scrollIntoView({ block: 'nearest', inline: 'center' });
}

/** 📴 서버가 쉬는 동안 랭킹 창 맨 위 안내 (예전 랭킹을 보여 줄 때 / 못 받았을 때) */
function snapNotice(data) {
  const next = new Date();
  next.setUTCHours(24, 0, 0, 0); // 다음 UTC 0시 = 한국 오전 9시
  const when = `${new Date(next.getTime() + 9 * 3600000).getUTCDate()}일 오전 9시`;
  if (data && data.snap) {
    const t = new Date(data.snap.at + 9 * 3600000);
    const h = t.getUTCHours();
    const at = `${t.getUTCMonth() + 1}월 ${t.getUTCDate()}일 ${h < 12 ? '오전' : '오후'} ${h % 12 || 12}시 ${t.getUTCMinutes()}분`;
    return `<div class="rank-snap">📴 서버가 쉬는 중이라 <b>${at}</b> 기준 랭킹이에요<br><b>${when}부터</b> 실시간으로 업데이트돼요</div>`;
  }
  return `<div class="rank-snap">📴 서버가 쉬는 중이에요 · 랭킹은 <b>${when}부터</b> 다시 보여요</div>`;
}

async function loadRank() {
  const list = $('#rank-list');
  // 서버가 쉬는 동안(진짜 사이트)엔 예전 랭킹을 보여 줌 → '곧 열려요'는 서버 없이 올린 사이트(apiMode mock)에서만
  if (demoOnly() && CONFIG.apiMode === 'mock') {
    list.innerHTML = `<div class="rank-empty">${SOON()}<br><br>점수를 미리 올려두세요 🥁</div>`;
    $('#rank-foot').textContent = '';
    return;
  }
  list.innerHTML = '<div class="rank-empty"><span class="spinner" style="display:inline-block"></span></div>';
  const want = state.rankLevel;
  try {
    if (isHallRank(want)) {
      const board = want === 'hall-endless' ? 'endless' : 'stage';
      const data = await state.api.hall(board);
      if (state.rankLevel !== want) return;
      list.innerHTML = (data.snap || (data.sample && !isLocalDev()) ? snapNotice(data) : '') + hallHtml(data, board);
      const foot = [];
      foot.push(board === 'endless' ? '무제한 판(그리그·단계별 무제한) 점수를 모두 더한 점수예요.' : '단계별 최고점을 모두 더한 점수예요. 더 많은 단계를 높은 점수로 칠수록 올라가요!');
      if (data.season.n > 1) foot.push(`시즌 ${data.season.n}에 친 기록만 세요.`);
      if (data.me) foot.push(data.me.rank ? `내 순위: ${data.me.rank}위.` : `내 순위: ${data.me.cap || 200}위 밖.`);
      rankFootJoin(foot);
      return;
    }
    const data = await state.api.leaderboard(want);
    if (state.rankLevel !== want) return;
    const endless = isEndlessRank(want);
    if (data.snapFail) list.innerHTML = snapNotice(null);
    else if (!data.entries.length) list.innerHTML = '<div class="rank-empty">아직 기록 없음</div>';
    else if (endless) list.innerHTML = endlessRankHtml(data);
    else
      list.innerHTML = data.entries
        .slice(0, 50)
        .map(
          (e) => `<div class="rank-row ${e.rank <= 3 ? 'top' + e.rank : ''} ${e.me ? 'me' : ''}">
          <span class="r">${e.rank}</span><span class="u">${escapeHtml(e.username)}</span>
          <span class="s">${fmt(e.score)}</span><span class="g" style="color:${gradeColor(e.grade)}">${e.grade || ''}</span></div>`
        )
        .join('');
    if (data.snap) list.innerHTML = snapNotice(data) + list.innerHTML;
    const foot = [];
    if (data.sample && isLocalDev()) foot.push('(개발 모드: 서버 없이 내 기록만 보여요)');
    if (endless) {
      const eb = levelEndlessBase(want);
      foot.push(`${eb ? `${eb.id}단계 ${escapeHtml(eb.name)} 무제한` : '그리그 무제한 모드'} 랭킹이에요. 더 높은 단계(Lv.)까지 깬 사람이 위, 같으면 점수가 높은 사람이 위예요.`);
    }
    if (data.me) foot.push(data.me.rank ? `내 순위: ${data.me.rank}위.` : `내 순위: ${data.me.cap || 200}위 밖.`);
    rankFootJoin(foot);
  } catch {
    list.innerHTML = '<div class="rank-empty">랭킹을 불러오지 못했어요.</div>';
  }
}
function rankFootJoin(foot) {
  if (state.me.guest) foot.push(`<b>${escapeHtml(state.me.player?.username)}</b> 님으로 참여 중 · 끝까지 치면 점수가 알아서 올라가요.`);
  else foot.push('닉네임을 정하면 끝까지 친 점수가 알아서 랭킹에 올라가요. <button class="link" data-action="rank-join">닉네임 정하기</button>');
  $('#rank-foot').innerHTML = foot.join(' ');
}

/** 🏛 명예의 전당: 끝난 시즌 1·2·3등(사진) + 이번 시즌 총합 순위(시상대 + 목록) */
var lastHallData = null;
function hallHtml(data, board) {
  lastHallData = data;
  const sub = (e) => (board === 'endless' ? `Lv.${fmt(e.rounds)} · ${e.n}판` : `${e.n}/${data.levels}단계`);
  const past = {};
  for (const h of data.hall || []) if (h.board === board) (past[h.season] ||= []).push(h);
  const seasons = Object.keys(past).map(Number).sort((a, b) => b - a);
  const avatar = (h) => (h.image ? `<img class="hall-img" src="${escapeHtml(h.image)}" alt="">` : `<span class="hall-img none medal m${h.rank}">${icon('medal')}</span>`);
  const btn = (n, h, action, label, cls) => `<button class="${cls}" data-action="${action}" data-season="${n}" data-board="${board}" data-rank="${h.rank}">${label}</button>`;
  const pastHtml = seasons
    .map((n) => {
      const cards = [2, 1, 3]
        .map((rk) => past[n].find((h) => h.rank === rk))
        .filter(Boolean)
        .map((h) => {
          const mine = h.me
            ? btn(n, h, 'hall-photo', `📷 ${h.image ? '사진 바꾸기' : '사진 올리기'}`, 'btn btn-sm btn-ghost') +
              (h.image ? btn(n, h, 'hall-photo-del', '지우기', 'link small') : '') +
              btn(n, h, 'hall-msg', `💬 ${h.msg ? '한마디 고치기' : '한마디 쓰기'}`, 'btn btn-sm btn-ghost')
            : '';
          const msg = h.msg ? `<span class="hall-msg">“${escapeHtml(h.msg)}”</span>` : '';
          return `<div class="hall-card r${h.rank} ${h.me ? 'me' : ''}">${avatar(h)}<span class="hall-rk">${['🥇', '🥈', '🥉'][h.rank - 1]} ${h.rank}등</span>
            <b class="hall-nm">${escapeHtml(h.username)}</b><span class="hall-sc">${fmt(h.score)}</span><span class="pl">${sub(h)}</span>${msg}${mine}</div>`;
        })
        .join('');
      return `<div class="hall-sec"><h4>🏛 시즌 ${n} 명예의 전당</h4><div class="hall-row">${cards}</div></div>`;
    })
    .join('');
  const note = `<div class="hall-note">🏛 시즌이 끝나면 <b>1·2·3등은 명예의 전당에 영원히 기록돼요</b> (사진·한마디)<br>🪙 100등까지 코인 보상 · 1등 10만 · 2등 7만 · 3등 5만</div>`;
  const cur = data.entries || [];
  let now = `<h4 class="hall-cur">🏆 시즌 ${data.season.n} 지금 순위</h4>`;
  if (!cur.length) now += '<div class="rank-empty">아직 아무도 없어요. 첫 1위의 주인공이 되어보세요!</div>';
  else {
    const top = cur.slice(0, 3);
    const podium = [1, 0, 2]
      .filter((i) => top[i])
      .map((i) => {
        const e = top[i];
        return `<div class="pod pod${i + 1} ${e.me ? 'me' : ''}"><span class="medal m${i + 1}">${icon('medal')}</span>
          <span class="pn">${escapeHtml(e.username)}</span><span class="ps">${fmt(e.score)}</span>
          <span class="pl">${sub(e)}</span><span class="step">${i + 1}등</span></div>`;
      })
      .join('');
    const rest = cur
      .slice(3, 50)
      .map(
        (e) => `<div class="rank-row ${e.me ? 'me' : ''}"><span class="r">${e.rank}</span><span class="u">${escapeHtml(e.username)}</span>
          <span class="s">${fmt(e.score)}</span><span class="g small">${board === 'endless' ? `Lv.${fmt(e.rounds)}` : `${e.n}/${data.levels}`}</span></div>`
      )
      .join('');
    now += `<div class="podium">${podium}</div>${rest}`;
  }
  return note + pastHtml + now;
}

/** 🏛 명예의 전당 사진: 고른 사진을 가운데 정사각형으로 잘라 160px JPEG 로 (서버엔 이 작은 사진만) */
let hallPick = null;
async function hallPhotoPicked(file) {
  const pick = hallPick;
  hallPick = null;
  if (!file || !pick) return;
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((ok, bad) => {
      const im = new Image();
      im.onload = () => ok(im);
      im.onerror = bad;
      im.src = url;
    });
    const S = 160;
    const c = document.createElement('canvas');
    c.width = c.height = S;
    const side = Math.min(img.naturalWidth, img.naturalHeight);
    c.getContext('2d').drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, S, S);
    let image = c.toDataURL('image/jpeg', 0.82);
    if (image.length > 58000) image = c.toDataURL('image/jpeg', 0.6);
    await state.api.hallPhoto({ ...pick, image });
    if (!$('#modal-gift').hidden) $('#gift-photo').style.backgroundImage = `url('${image}')`;
    toast('📷 프로필 사진을 올렸어요! (이상한 사진은 운영자가 지울 수 있어요)', 2800);
    loadRank();
  } catch {
    toast('사진을 올리지 못했어요. 다른 사진으로 해 보세요');
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** 무제한: 총 등수처럼 1·2·3등 시상대(깬 단계 Lv.) + 4등부터 목록 */
function endlessRankHtml(data) {
  const top = data.entries.slice(0, 3);
  const podium = [1, 0, 2]
    .filter((i) => top[i])
    .map((i) => {
      const e = top[i];
      return `<div class="pod pod${i + 1} ${e.me ? 'me' : ''}"><span class="medal m${i + 1}">${icon('medal')}</span>
        <span class="pn">${escapeHtml(e.username)}</span><span class="ps">${fmt(e.score)}</span>
        <span class="pl">Lv.${e.rounds}</span><span class="step">${i + 1}등</span></div>`;
    })
    .join('');
  const rest = data.entries
    .slice(3, 50)
    .map(
      (e) => `<div class="rank-row ${e.me ? 'me' : ''}"><span class="r">${e.rank}</span><span class="u">${escapeHtml(e.username)}</span>
        <span class="s">${fmt(e.score)}</span><span class="g endless">Lv.${e.rounds}</span></div>`
    )
    .join('');
  return `<div class="podium">${podium}</div>${rest}`;
}

function escapeHtml(s) {
  return String(s || '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

// ---------------- 설정 / 보정 ----------------
function openSettings() {
  const s = state.settings;
  $('#set-music').value = s.music;
  $('#set-sfx').value = s.sfx;
  $('#set-offset').value = s.offsetMs;
  $('#set-vibrate').checked = !!s.vibrate;
  $('#set-lite').checked = !!s.lite;
  $('#set-touchshow').checked = !!load('touchShow', false);
  $('#set-nolights').checked = !!load('noLights', false);
  $$('#set-band button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.band === (s.band || 'orch')));
  $$('#set-tview button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.tview === tileView())));
  refreshKakao();
  updateSettingLabels();
  renderDeco();
  $('#settings-account').innerHTML = state.me.guest
    ? `<button class="av-pick-btn" data-action="avatar-open" aria-label="프로필 이미지 바꾸기">${avatarHtml(state.me.player?.av, state.me.player?.username, 'av-md')}<i>✎</i></button><span>랭킹 닉네임: <b>${escapeHtml(state.me.player?.username)}</b></span>`
    : `랭킹은 팔로워 인증을 받은 사람만 올라가요 · <button class="link" data-action="rank-join">팔로워 인증 받기</button>`;
  $('#transfer-code').hidden = true;
  openModal('modal-settings');
}
// ---------------- 📱 다른 폰으로 옮기기 (계정 연동) ----------------
//   옛 폰: 기록을 서버에 올리고 6자리 코드(10분, 한 번만) → 새 폰: 코드를 넣으면 기록을 합치고 랭킹 계정(인증 포함)도 이어받음
//   버튼 누를 때만 요청 1번씩 (주기적 호출 없음)
/**
 * 📦 서버에 있는 내 기록을 이 브라우저로 (2026-11-27 DM '브라우저 바꾸니까 플레이했던 곡 결과가 안 떠요')
 *   곡 목록 결과(단계·무제한·🎹 타일)는 폰 저장소에만 있어서 새 브라우저에선 비어 보였음 → 로그인한 계정마다 브라우저당 한 번 받아 합침
 */
let bestSyncing = false;
async function syncServerBests({ force = false } = {}) {
  const me = state.me || {};
  if (bestSyncing || !state.api || state.api.mode !== 'server' || !state.api.myBests) return;
  if (!me.player || !me.player.username || me.verified === false) return;
  const key = `${me.player.username}|${me.player.ig || ''}|${me.kakao ? 'k' : ''}${me.google ? 'g' : ''}`;
  if (!force && load('bestSync', '') === key) return;
  bestSyncing = true;
  try {
    const r = await state.api.myBests();
    if (r && r.bests && Object.keys(r.bests).length) save('bests', mergeBests(loadBests(), r.bests));
    if (r && r.tiles && Object.keys(r.tiles).length) {
      const tb = load('tileBest', {}) || {};
      const srv = tileSrv();
      for (const [id, t] of Object.entries(r.tiles)) {
        const o = tb[id];
        tb[id] = o
          ? { tiles: Math.max(o.tiles || 0, t.tiles || 0), laps: Math.max(o.laps || 0, t.laps || 0), stars: Math.max(o.stars || 0, t.stars || 0), gems: Math.max(o.gems || 0, t.gems || 0), at: o.at || t.at || 0 }
          : t;
        srv[id] = Math.max(srv[id] || 0, t.tiles || 0);
      }
      save('tileBest', tb);
      save('tileSrvBest2', srv);
    }
    // 지난 시즌 기록은 '내 최고'(단계 잠금·별)만 — 서버 최고(tileSrvBest2)엔 안 넣음
    if (r && r.tilesOld) {
      const tb = load('tileBest', {}) || {};
      for (const [id, t] of Object.entries(r.tilesOld)) {
        const o = tb[id];
        tb[id] = o ? { ...o, tiles: Math.max(o.tiles || 0, t.tiles || 0), laps: Math.max(o.laps || 0, t.laps || 0), stars: Math.max(o.stars || 0, t.stars || 0), gems: Math.max(o.gems || 0, t.gems || 0) } : t;
      }
      save('tileBest', tb);
    }
    save('bestSync', key);
    renderLevels();
    try {
      if ($('#screen-tiles').classList.contains('active')) renderTiles();
      refreshHome2();
    } catch {}
  } catch {
  } finally {
    bestSyncing = false;
  }
}
/** 두 기록 합치기: 단계마다 점수 높은 쪽 + 별·다이아·깬 단계는 큰 값 */
function mergeBests(mine, theirs) {
  const out = { ...mine };
  for (const [k, t] of Object.entries(theirs || {})) {
    const m = out[k];
    if (!m) {
      out[k] = t;
      continue;
    }
    const best = (t.score || 0) > (m.score || 0) ? { ...t } : { ...m };
    for (const f of ['stars', 'diamonds', 'roundsCleared']) {
      const v = Math.max(m[f] || 0, t[f] || 0);
      if (v) best[f] = v;
    }
    out[k] = best;
  }
  return out;
}
async function transferMake() {
  if (!(await reconnectServer({ force: true }))) return toast('지금은 서버에 연결이 안 돼요. 잠시 후 다시 해 주세요');
  const { offsetMs, ...settings } = state.settings;
  const data = { bests: loadBests(), nick: load('nick', ''), lastNick: load('lastNick', ''), lastIg: load('lastIg', ''), settings, coins: load('coins', 0), decoOwned: load('decoOwned', []) };
  try {
    const r = await state.api.transfer({ op: 'make', data });
    $('#transfer-code-num').textContent = `${r.code.slice(0, 3)} ${r.code.slice(3)}`;
    $('#transfer-code').hidden = false;
  } catch (e) {
    toast(e.status === 429 ? '너무 자주 눌렀어요. 10분 뒤에 다시 해 주세요' : '코드를 못 만들었어요. 다시 해 주세요');
  }
}
/** 가져온 기록 적용: 기록 합치기 + 닉네임 칸 + 설정 (+ 같은 폰이면 싱크 보정) + 랭킹 계정 */
function applyTransfer(data, me) {
  save('bests', mergeBests(loadBests(), data.bests));
  for (const f of ['nick', 'lastNick', 'lastIg']) if (data[f] && !load(f, '')) save(f, data[f]);
  // 🪙 인증 전에 폰에 모은 코인은 많은 쪽(계정 코인은 서버에 있어서 그대로), 산 꾸미기는 합침
  if (Number.isFinite(data.coins) && data.coins > load('coins', 0)) save('coins', Math.floor(data.coins));
  if (Array.isArray(data.decoOwned)) save('decoOwned', [...new Set([...(load('decoOwned', []) || []), ...data.decoOwned])]);
  refreshCoins();
  if (data.settings || data.calib) {
    state.settings = { ...state.settings, ...(data.settings || {}) };
    if (data.calib) {
      state.settings.offsetMs = data.calib.offsetMs;
      if (data.calib.calibrated) save('calibrated', true);
    }
    saveSettings(state.settings);
    audio.setVolumes({ music: state.settings.music, sfx: state.settings.sfx });
    applyLite();
  }
  if (me) state.me = me;
}

/** 옛 주소(kongkong-drum.vercel.app)의 다리 페이지가 기록을 챙겨 ?t=코드 로 보내 줌 → 자동으로 가져옴 */
async function takeBridgeCode(code) {
  if (!(await reconnectServer({ force: true }))) return toast('예전 기록을 가져오려면 인터넷 연결을 확인하고 새로고침해 주세요', 3600);
  try {
    const { data, me } = await state.api.transfer({ op: 'take', code });
    applyTransfer(data, me);
    refreshTitle();
    renderLevels();
    toast('📦 주소가 바뀌었어요! 예전에 하던 기록을 그대로 가져왔어요', 3600);
  } catch (e) {
    if (e.status === 404) toast('예전 기록 코드가 지났어요. 예전 주소로 한 번 더 들어와 주세요', 3600);
  }
}

async function transferTake() {
  const code = $('#transfer-input').value.replace(/\D/g, '');
  if (code.length !== 6) return toast('옛 폰에서 받은 숫자 6자리를 넣어 주세요');
  if (!(await reconnectServer({ force: true }))) return toast('지금은 서버에 연결이 안 돼요. 잠시 후 다시 해 주세요');
  try {
    const { data, me } = await state.api.transfer({ op: 'take', code });
    applyTransfer(data, me);
    $('#transfer-input').value = '';
    closeModal('modal-settings');
    refreshTitle();
    renderLevels();
    toast(me && me.confirmed ? '🎉 기록과 팔로워 인증을 가져왔어요!' : me ? '🎉 기록과 랭킹 닉네임을 가져왔어요!' : '🎉 기록을 가져왔어요!', 3200);
  } catch (e) {
    toast(e.status === 429 ? '너무 여러 번 틀렸어요. 10분 뒤에 다시 해 주세요' : e.status === 404 ? '코드가 틀렸거나 10분이 지났어요. 옛 폰에서 다시 받아 주세요' : '가져오지 못했어요. 다시 해 주세요', 3200);
  }
}

// ---------------- 🚨 긴급 공지: 새 주소 이사 (2026-11-18) ----------------
//   첫 화면 맨 위 노란 버튼. '확인했어요' 누르면 이 기기에선 숨김. 12월이 끝나면 저절로 안 보임
const MOVE_NOTICE_UNTIL = Date.parse('2027-01-01T00:00:00+09:00');
function refreshMoveBtn() {
  // 첫 화면 긴급 공지 버튼은 11-26 사용자 요청으로 뺌
  const b = $('#btn-move');
  if (b) b.hidden = !!load('moveNoticeOk', false) || Date.now() > MOVE_NOTICE_UNTIL;
}
function openMove() {
  openModal('modal-move');
}

// ---------------- 📮 기록 되찾기 요청 (운영자가 admin 에서 계정을 골라 승인 → 이 폰이 다음에 들어올 때 자동으로) ----------------
//   보낸 요청 표시(token)는 이 폰에만 저장. 확인은 사이트에 들어올 때 · 앱으로 돌아올 때(2분에 한 번)만 1번 (주기적 호출 없음)
function openReq() {
  const pending = !!load('recoverReq', null);
  $('#req-form').hidden = pending;
  $('#req-wait').hidden = !pending;
  $('#req-err').hidden = true;
  if (!pending) {
    if (!$('#req-now').value) $('#req-now').value = load('lastIg', '');
    if (!$('#req-old').value) $('#req-old').value = load('lastIg', '');
    if (!$('#req-nick').value) $('#req-nick').value = load('lastNick', '') || load('nick', '');
  }
  openModal('modal-req');
}
async function sendReq() {
  const err = (t) => {
    $('#req-err').textContent = t;
    $('#req-err').hidden = false;
  };
  $('#req-err').hidden = true;
  const nick = $('#req-nick').value.trim();
  const oldIg = $('#req-old').value.trim();
  let nowIg = $('#req-now').value.trim().toLowerCase();
  const um = nowIg.match(/instagram\.com\/([^/?#\s]+)/);
  if (um) nowIg = um[1];
  nowIg = nowIg.replace(/^@+/, '');
  if (!nick && !oldIg) return err('예전 닉네임이나 예전 아이디 중 하나는 적어 주세요.');
  if (!/^[a-z0-9._]{1,30}$/.test(nowIg)) return err('지금 인스타 아이디를 정확히 적어 주세요. (영문·숫자·_ . 만)');
  if (!(await reconnectServer({ force: true }))) return err('지금은 서버에 연결이 안 돼요. 잠시 후 다시 해 주세요.');
  $('#req-send').disabled = true;
  try {
    const r = await state.api.recoverRequest({ nick, oldIg, nowIg, memo: $('#req-memo').value.trim() });
    save('recoverReq', { token: r.token, at: Date.now() });
    $('#req-memo').value = '';
    openReq();
  } catch (e) {
    const c = e.data && e.data.error;
    err(
      c === 'rate_limited' || e.status === 429 ? '너무 여러 번 보냈어요. 10분 뒤에 다시 해 주세요.'
        : c === 'bad_ig' ? '지금 인스타 아이디를 정확히 적어 주세요.'
        : '보내지 못했어요. 다시 해 주세요.'
    );
  } finally {
    $('#req-send').disabled = false;
  }
}
/** 보낸 요청이 승인됐나 확인 → 승인됐으면 계정·기록을 이 폰으로 */
async function checkReq({ manual = false } = {}) {
  const req = load('recoverReq', null);
  if (!req || !req.token || !state.api || state.api.mode !== 'server') return;
  try {
    const r = await state.api.recoverStatus(req.token);
    if (r.status === 'done') {
      remove('recoverReq');
      state.me = r.me;
      if (r.bests) save('bests', mergeBests(loadBests(), r.bests));
      closeModal('modal-req');
      refreshTitle();
      renderLevels();
      toast(`📦 운영자가 확인했어요! 「${r.me.player.username}」 계정${r.levels ? ` · ${r.levels}개 단계` : ''}를 되찾았어요`, 4500);
    } else if (r.status === 'rejected') {
      remove('recoverReq');
      closeModal('modal-req');
      toast('되찾기 요청을 확인했는데 맞는 계정을 못 찾았어요. 닉네임·아이디를 다시 적어 보내 주세요', 4500);
    } else if (manual) toast('아직 확인 중이에요. 조금 뒤에 다시 들어와 주세요', 2400);
  } catch (e) {
    if (e.status === 404) remove('recoverReq');
  }
}

// ---------------- 🪙 코인 (2026-11-22) ----------------
//   맞힌 콩(PERFECT·GREAT·GOOD) 1개 = 1코인, 연타 1번 = 1코인. 판이 끝나거나 그만둘 때 한 번 더함.
//   잔액은 서버 지갑(인증한 계정)에, 판 시작·점수 요청에 얹어 보냄 → 새 요청 없음 (coins.js). 자동 연주·영상 찍기는 0.
//   곧 상점에서 꾸미기(배경·드럼·콩 색·내 사진)를 사는 데 씀 → 산 것은 load('decoOwned') 목록
/** 인증 상태·서버 잔액을 coins.js 에 알림 (me 를 새로 받았을 때 그 잔액은 한 번만 씀) */
function syncCoinAccount() {
  const me = state.me || {};
  // 🛒 서버에 있는 산 것 → 이 폰 목록에 합침 (폰을 바꿔도 그대로)
  if (Array.isArray(me.owned) && me.owned.length) {
    const mine = load('decoOwned', []) || [];
    const all = [...new Set([...mine, ...me.owned])];
    if (all.length !== mine.length) save('decoOwned', all);
  }
  const fresh = Number.isFinite(me.coins) && !me._coinsUsed;
  if (fresh) me._coinsUsed = true;
  setCoinAccount(isConfirmed(), fresh ? me.coins : undefined, fresh ? me.gems : undefined);
  gemSync(me);
  if (me.gift && !giftShown) setTimeout(() => showGift(me.gift), 600);
}

// ---------------- 🎁 운영자 선물 · 💬 명예의 전당 한마디 (2026-11-22) ----------------
//   운영자가 admin 에서 코인을 주면(지갑에 바로 들어감) 그 사람이 다음에 들어올 때 /api/me·boot 에 gift 가 실려 옴 → 팝업.
//   hall 이 있으면 명예의 전당 한마디 칸도. '받기·남기기' = /api/gift/ack (알림 지움), '나중에' = 다음 접속 때 또 뜸. 새 폴링 없음
var giftShown = false; // var: 시작 때 syncCoinAccount 가 먼저 불려도 되게
var giftMode = null; // { gift } 또는 { edit: { season, board, rank, msg } }
function showGift(gift) {
  if (!gift || giftShown) return;
  giftShown = true;
  giftMode = { gift };
  $('#gift-top').hidden = false;
  $('#gift-coins-line').hidden = !(gift.coins > 0);
  $('#gift-coins').textContent = fmt(gift.coins || 0);
  $('#gift-note').textContent = gift.note || '';
  $('#gift-msg-box').hidden = !gift.hall;
  $('#gift-photo-box').hidden = !gift.hall;
  $('#gift-photo').style.backgroundImage = '';
  $('#gift-msg-title').textContent = gift.hall ? `🏛 시즌 ${gift.hall.season} 명예의 전당에 남길 한마디` : '';
  $('#gift-msg').value = '';
  $('#gift-ok').textContent = gift.hall ? '받고 명예의 전당에 남기기' : '받기';
  $('#gift-later').hidden = !gift.hall;
  openModal('modal-gift');
  refreshCoins();
}
function editHallMsg(season, board, rank, msg) {
  giftMode = { edit: { season, board, rank } };
  $('#gift-top').hidden = true;
  $('#gift-photo-box').hidden = true;
  $('#gift-msg-box').hidden = false;
  $('#gift-msg-title').textContent = `🏛 시즌 ${season} 명예의 전당 한마디`;
  $('#gift-msg').value = msg || '';
  $('#gift-ok').textContent = '저장';
  $('#gift-later').hidden = false;
  $('#gift-later').textContent = '닫기';
  openModal('modal-gift');
}
async function giftOk() {
  const mode = giftMode;
  if (!mode) return closeModal('modal-gift');
  if (mode.gift) audio.unlock().then(() => audio.sfxFile('gift', 0.9)).catch(() => {}); // 🔔 선물 받기
  const msg = $('#gift-msg').value.trim();
  const b = $('#gift-ok');
  b.disabled = true;
  try {
    if (mode.edit) {
      await state.api.hallMsg({ ...mode.edit, msg });
      toast(msg ? '💬 한마디를 남겼어요!' : '한마디를 지웠어요', 2200);
      loadRank();
    } else {
      if (mode.gift.hall && !msg) {
        b.disabled = false;
        $('#gift-msg').focus();
        return toast('한마디를 적어 주세요 · 나중에 써도 돼요', 2200);
      }
      const r = await state.api.giftAck(msg);
      if (state.me) state.me.gift = null;
      toast(r && r.saved ? '🎉 받았어요! 한마디도 명예의 전당에 남겼어요' : '🎉 받았어요!', 2600);
    }
    giftMode = null;
    closeModal('modal-gift');
  } catch (e) {
    toast(e && e.status === 503 ? '서버가 잠깐 쉬는 중이에요 · 조금 뒤 다시' : '저장하지 못했어요 · 잠시 뒤 다시 해 주세요', 2600);
  } finally {
    b.disabled = false;
  }
}
function giftLater() {
  const g = giftMode && giftMode.gift;
  giftMode = null;
  closeModal('modal-gift');
  $('#gift-later').textContent = '나중에 쓸게요';
  if (g) toast('코인은 이미 들어왔어요 · 다음에 들어오면 다시 물어볼게요', 2600);
}
const getCoins = () => coinTotal();
function refreshCoins() {
  const el = $('#coin-num');
  if (el) el.textContent = fmt(getCoins());
  $$('.coin-num2').forEach((x) => (x.textContent = fmt(getCoins())));
  $$('.gem-num').forEach((x) => (x.textContent = fmt(gemTotal())));
}
/** 이 판에서 번 코인: PERFECT 2 · GREAT·GOOD·연타 1 (자동 연주·영상 찍기는 0) · 🎹 유저 맵은 PERFECT 1 만 */
function runCoins(g) {
  if (!g || state.auto || g.auto || state.studio.active) return 0;
  const c = g.counts || {};
  if (g.level && g.level.userMap) {
    if (um.from === 'list' && um.mode === 'free') return 0; // 🛡 무적 = 코인 없음
    return Math.max(0, Math.min(40000, c.perfect || 0));
  }
  return Math.max(0, Math.min(40000, (c.perfect || 0) * 2 + (c.great || 0) + (c.good || 0) + (g.rollHits || 0)));
}
/**
 * 이 판에서 번 코인 중 아직 안 넣은 만큼 넣음. 판 도중(앱을 내림·그만둠)에도 부르고, 끝나면 final → 더는 안 넣음.
 * 돌려주는 값 = 이 판에서 번 코인 전부
 */
function awardRunCoins(g, final = true) {
  if (!g) return 0;
  const total = runCoins(g);
  if (g._coined) return total;
  if (final) g._coined = true;
  const delta = total - (g._coinPaid || 0);
  if (delta > 0) {
    g._coinPaid = total;
    syncCoinAccount();
    // 판 토큰은 이 판 것일 때만 (서버가 같은 판은 합쳐서 한 판 최대까지만 받음)
    const tok = g._runToken && !String(g._runToken).startsWith('mock.') ? g._runToken : null; // 서버 없을 때 받은 가짜 토큰은 안 씀
    addRunCoins(delta, tok);
  }
  return total;
}

// ---------------- 🎨 꾸미기 (배경·드럼 세트·콩 색) ----------------
//   11-22 사용자 결정: 원래 배경(단계별)·맵 드럼·기본 콩 색만 무료, 나머지(다른 배경·드럼·콩 색·📷 내 사진)는
//   🔒 잠금 → 곧 상점에서 코인으로 엶. 열린 건 load('decoOwned') = ['bg:city', 'kit:lava', 'notes:neon', 'bg:photo' …]
//   11-22 밤 상점 개편: 맵 배경·맵 드럼·색만 바꾸는 콩 색은 무료, 상점 전용(새 그림 배경·새 드럼·효과 콩 스킨·📷 내 사진)만 잠금
const DECO_FREE = { bg: 'auto', kit: 'auto', notes: 'basic', ui: 'basic' };
function decoOpen(type, key) {
  if (!key || key === DECO_FREE[type]) return true;
  if (load('shopTest', false)) return true; // 🛒 운영자 시험(/?shoptest=okay): 이 기기에서만 상점 물건 전부 써 보기 (서버·지갑은 그대로)
  if ((type === 'bg' || type === 'kit') && DECO_THEMES.includes(key)) return true;
  if (type === 'notes' && NOTE_FREE.includes(key)) return true;
  const owned = load('decoOwned', []);
  return Array.isArray(owned) && owned.includes(`${type}:${key}`);
}
const decoPick = (type) => {
  const k = state.settings[type] || DECO_FREE[type];
  return decoOpen(type, k) ? k : DECO_FREE[type];
};
//   이 폰에만 저장(설정). 서버 요청 없음. 영상 찍기는 원래 맵 그대로(render.js)
function applyDeco() {
  const s = state.settings;
  // 🎤 라이브 스테이지 세트는 화면 전체가 세트 것(세트 무대·기본 콩) — 장착한 배경·콩 스킨은 세트를 빼면 돌아옴 (2026-11-22 사용자)
  const ui = decoPick('ui');
  const live = ui === 'live';
  const s1 = ui === 's1'; // 🥇 시즌 1 세트 = 금빛 「1」 콩 + 시즌 1 무대 + 황금 드럼 (2026-11-23)
  const s2 = ui === 's2'; // 💎 시즌 2 세트 = 다이아 「2」 콩 + 시즌 2 무대 + 크리스탈 드럼 (2026-11-30)
  const bg = live || s1 || s2 ? 'auto' : decoPick('bg');
  const kit = live ? 'auto' : s1 ? 'goldkit' : s2 ? 'crystal' : decoPick('kit');
  renderer.bgPick = bg !== 'auto' ? bg : null;
  renderer.kitPick = kit !== 'auto' ? kit : null;
  renderer.photoDim = s.photoDim ?? 0.4;
  renderer.uiStyle = live ? 'live' : s1 ? 's1' : s2 ? 's2' : null;
  document.documentElement.classList.toggle('ui-live', live); // 게임 위 정보 칸·결과 화면도 세트 모양
  audio.uiSet = live ? 'live' : null; // 세트 버튼 소리
  applyNoteColors(renderer.plainStudio || live ? 'basic' : s1 ? 's1' : s2 ? 's2' : decoPick('notes'));
}
// 2026-11-22 사용자: 설정의 꾸미기 칸은 없애고 상점 한 곳에서 (장착 중 표시 + 「보유」 탭)
function renderDeco() {
  renderPhotoOpts();
  if ($('#screen-shop').classList.contains('active')) renderShop();
}

// 📷 내 사진 배경: 고른 사진을 긴 쪽 1600px JPEG 로 줄여 이 폰(IndexedDB)에만 저장. 서버로 안 보냄
const photo = { url: null };
function setPhotoImage(url) {
  if (photo.url && photo.url.startsWith('blob:') && photo.url !== url) URL.revokeObjectURL(photo.url);
  photo.url = url;
  if (!url) {
    renderer.bgPhoto = null;
    return Promise.resolve(false);
  }
  return new Promise((res) => {
    const img = new Image();
    img.onload = () => {
      renderer.bgPhoto = img;
      res(true);
    };
    img.onerror = () => {
      renderer.bgPhoto = null;
      res(false);
    };
    img.src = url;
  });
}
async function loadPhotoBg() {
  try {
    const url = await photoLoad();
    if (url) await setPhotoImage(url);
  } catch {}
}
async function shrinkPhoto(file) {
  const src = URL.createObjectURL(file);
  try {
    const img = await new Promise((res, rej) => {
      const i = new Image();
      i.onload = () => res(i);
      i.onerror = rej;
      i.src = src;
    });
    const k = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(img.naturalWidth * k));
    c.height = Math.max(1, Math.round(img.naturalHeight * k));
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return await new Promise((res) => c.toBlob(res, 'image/jpeg', 0.85));
  } finally {
    URL.revokeObjectURL(src);
  }
}
async function pickPhoto(file) {
  if (!file || !decoOpen('bg', 'photo')) return;
  let blob = null;
  try {
    blob = await shrinkPhoto(file);
  } catch {}
  if (!blob) return toast('이 사진은 못 읽었어요 · 다른 사진으로 해 보세요', 2800);
  if (!(await photoSave(blob))) return toast('사진을 저장하지 못했어요 (브라우저 저장 공간이 막혀 있어요)', 3200);
  await setPhotoImage(await photoLoad());
  state.settings.bg = 'photo';
  saveSettings(state.settings);
  applyDeco();
  renderDeco();
  toast('📷 배경으로 넣었어요! 다음 판부터 보여요', 2400);
}
const LANE_DEFAULT = LANE.slice(0, 4).map((l) => l.main);

// ---------------- 🛒 상점 (2026-11-22, 밤 개편) ----------------
//   가격표는 shop.js (서버와 같이 씀). 상점 전용 물건만 팜: ✨ 콩 스킨(질감·꼬리·반짝이) · 🌄 새 그림 배경 · 🥁 새 드럼 · 📷 내 사진
//   물건을 누르면 팝업(실제 게임 화면 미리보기 + 사기). 운영자가 admin 에서 열기 전엔 구경만(state.cfg.shopOpen)
//   인증한 계정 = 서버 지갑에서 차감(/api/shop/buy, 모아 둔 코인을 같이 보냄), 인증 전 = 이 폰 코인에서 차감
const SHOP_BGS = SHOP_ITEMS.map(([id]) => id.split(':')).filter(([t, k]) => t === 'bg' && THEMES[k] && THEMES[k].img).map(([, k]) => k);
// 2026-11-24 상점 오픈: 서버가 닫았다고 할 때만 닫힘 (서버 없는 모드에서도 이 폰 코인으로 삼)
const shopIsOpen = () => state.cfg.shopOpen !== false;
function shopSwatch(type, key) {
  if (key === DECO_FREE[type]) {
    if (type === 'notes') return `conic-gradient(${LANE_DEFAULT.join(',')})`;
    return type === 'kit' ? 'radial-gradient(circle at 35% 30%,#FFB27A,#E2562E 55%,#7A1E10)' : 'linear-gradient(#FF9A6B,#6A1B78)';
  }
  if (type === 'ui' && key === 's1') return 'radial-gradient(circle at 50% 40%,#FFF3B0,#FFD23F 30%,#2B3A8C 60%,#0C1036)';
  if (type === 'ui' && key === 's2') return 'radial-gradient(circle at 50% 38%,#FFFFFF,#BFEFFF 22%,#3A7BD5 52%,#0A1236 78%)';
  if (type === 'ui') return 'linear-gradient(160deg,#1A1450 0%,#3A2A8A 45%,#FF8AD8 70%,#7DF2FF 100%)';
  if (type === 'notes') {
    const p = NOTE_PALETTES[key];
    const c = (p && p.c ? p.c.slice(0, 4).map((x) => x[0]) : LANE_DEFAULT).join(',');
    if (key === 'gold') return 'radial-gradient(circle at 35% 30%,#FFFBE0,#FFD23F 45%,#B07A00)';
    if (key === 'galaxy') return 'radial-gradient(circle at 35% 30%,#FF9AE8,#7A3CFF 50%,#140A46)';
    return `conic-gradient(${c})`;
  }
  if (key === 'photo') return 'linear-gradient(135deg,#ffd6a5,#bde0fe)';
  if (type === 'kit' && SHOP_KITS[key]) {
    const k = SHOP_KITS[key].kit;
    if (k.finish === 'rainbow') return 'conic-gradient(#FF4D6D,#FF9F1C,#FFE14D,#3FD6A0,#3FA9FF,#9B6BFF,#FF4D6D)';
    return `radial-gradient(circle at 35% 30%,${k.shell[0]},${k.shell[1]} 55%,${k.shell[2]})`;
  }
  const t = THEMES[key];
  if (!t) return '#555';
  if (type === 'bg' && t.img) return `center/cover url('${t.img}')`;
  if (type === 'kit') {
    const sh = t.kit.shell;
    return `radial-gradient(circle at 35% 30%,${sh[0]},${sh[1]} 55%,${sh[2]})`;
  }
  return `linear-gradient(${t.sky.join(',')})`;
}
function shopName(type, key) {
  if (key === DECO_FREE[type]) return { ui: '기본 화면', notes: '기본 콩', bg: '기본 무대', kit: '기본 드럼' }[type];
  if (type === 'ui') return key === 's1' ? '🥇 시즌 1 세트' : key === 's2' ? '💎 시즌 2 세트' : '🎤 라이브 세트';
  if (type === 'notes') return (NOTE_PALETTES[key] || {}).name || key;
  if (key === 'photo') return '📷 내 사진 배경';
  if (type === 'kit' && SHOP_KITS[key]) return SHOP_KITS[key].name;
  return (THEMES[key] || {}).name || key;
}
const SHOP_DESC = {
  notes: '드럼 콩엔 질감 + 꼬리 + 반짝이 · 🎹 타일엔 타일 무늬가 붙어요',
  bg: '상점에서만 파는 무대예요 (🥁 드럼 화면)',
  kit: '상점에서만 파는 드럼 세트예요',
  photo: '내 사진을 무대 배경으로 깔아요',
  ui: '판정선·콩·판정 글자·콤보·무대·버튼 소리가 리듬게임 라이브 화면처럼 한 번에 바뀌어요',
  basic: '처음 화면 그대로예요 · 누르면 이 분야만 기본으로 돌아가요',
  free: '무료예요',
  s1: '11월 27일까지만 살 수 있어요 · 금빛 「1」 콩 + 시즌 1 무대 + 황금 드럼이 한 번에 · 그 뒤엔 다시는 안 팔아요',
  s2: '시즌 2가 끝나는 12월 17일까지만 살 수 있어요 · 다이아 「2」 콩 + 시즌 2 무대 + 크리스탈 드럼 + 🎹 다이아 타일이 한 번에 · 그 뒤엔 다시는 안 팔아요',
};
const isBasicId = (id) => {
  const [type, key] = String(id || '').split(':');
  return key != null && DECO_FREE[type] === key;
};
/** 무료 꾸미기 (맵 배경·맵 드럼·색만 바꾸는 콩) — 예전 설정 칸에 있던 것, 이제 상점에 「무료」로 */
const isFreeId = (id) => {
  const [type, key] = String(id || '').split(':');
  return ((type === 'bg' || type === 'kit') && DECO_THEMES.includes(key)) || (type === 'notes' && NOTE_FREE.includes(key));
};
const SHOP_TYPES = [['ui', '🎤 세트'], ['notes', '✨ 콩'], ['bg', '🌄 배경'], ['kit', '🥁 드럼']];
/** 한 분야의 상점 칸: [id, 값(무료 0), 등급('' = 무료)] — 기본 → 상점 물건 → 무료 */
function shopRow(type) {
  return [
    [`${type}:${DECO_FREE[type]}`, 0, ''],
    // 🥇 기간 한정(시즌 1 스킨)은 기간이 지나면 산 사람에게만 보임
    ...SHOP_ITEMS.filter(([id]) => id.startsWith(type + ':') && (onSale(id) || decoOpen(...id.split(':')))),
    ...(type === 'notes' ? NOTE_FREE : type === 'ui' ? [] : DECO_THEMES).map((k) => [`${type}:${k}`, 0, '']),
  ];
}
var shopTab = 'all';
var shopRare = 'all'; // 등급 필터 (2026-11-24): all free rare epic legend limited
function renderShop() {
  $('#shop-coins').textContent = fmt(getCoins());
  $('#shop-closed').hidden = shopIsOpen();
  const live = decoPick('ui') !== 'basic'; // 세트(라이브·시즌 1)를 끼면
  // 👕 지금 장착 중 (세트를 끼면 배경·드럼·콩은 세트 것)
  $('#shop-now').innerHTML =
    `<b>장착 중</b><div class="now-row">` +
    SHOP_TYPES.map(([type, label]) => {
      const key = decoPick(type);
      const off = live && type !== 'ui';
      return `<button class="now-item ${off ? 'off' : ''}" data-shop="${type}:${key}"><i style="background:${shopSwatch(type, key)}"></i><small>${label}</small><span>${escapeHtml(shopName(type, key))}</span></button>`;
    }).join('') +
    `</div>` +
    (live ? '<p class="muted small">세트를 끼면 배경·드럼·콩은 세트 것</p>' : '');
  $$('#shop-tabs [data-shop-tab]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.shopTab === shopTab)));
  $$('#shop-rare [data-shop-rare]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.shopRare === shopRare)));
  const item = ([id, price, rare]) => {
    const [type, key] = id.split(':');
    const own = decoOpen(type, key);
    const using = own && decoPick(type) === key;
    const tag = rare ? RARITY_NAME[rare] : '무료';
    const label = using ? '✓ 장착 중' : !rare ? '' : own ? '보유' : `<i class="coin-ico"></i>${fmt(price)}${gemPriceOf(id) ? `<em class="gem-cost">+ ${GEM_SVG}${gemPriceOf(id)}</em>` : ''}`;
    return `<button class="shop-item ${rare ? 'r-' + rare : 'r-free'} ${own ? 'owned' : ''} ${using ? 'using' : ''}" data-shop="${id}">
      <em class="rar">${tag}</em>
      <i style="background:${shopSwatch(type, key)}"></i><b>${escapeHtml(shopName(type, key))}</b>
      <span>${label}</span></button>`;
  };
  const mine = shopTab === 'mine';
  const sec = ([type, title]) => {
    const rows = shopRow(type).filter(([id, , r]) => (!mine || decoOpen(...id.split(':'))) && (shopRare === 'all' || (r || 'free') === shopRare));
    return rows.length ? `<h4>${title}</h4><div class="shop-grid">${rows.map(item).join('')}</div>` : '';
  };
  $('#shop-list').innerHTML = SHOP_TYPES.map(sec).join('');
  renderPhotoOpts();
}
function renderPhotoOpts() {
  $('#set-photo-opts').hidden = !(decoPick('bg') === 'photo' && photo.url);
  $('#set-photo-dim').value = state.settings.photoDim ?? 0.4;
}
function openShop(focus) {
  renderShop();
  closeModal('modal-settings');
  show('screen-shop');
  if (typeof focus === 'string' && (priceOf(focus) != null || isFreeId(focus))) previewShop(focus);
}
// 👀 미리보기 팝업: 실제 게임 화면. 고른 것만 바꾸고 나머지는 지금 꾸미기 그대로
var shopPrevId = null;
// 🎹 미리보기를 드럼 / 타일로 (2026-11-27 사용자 '스킨 살 때 미리보기 타일도, 둘이 선택할 수 있게') — 타일은 콩 스킨·세트만 바뀜
var shopView = 'drum';
function previewShop(id) {
  const [type, key] = id.split(':');
  const basic = isBasicId(id);
  const free = isFreeId(id);
  if (priceOf(id) == null && !basic && !free) return;
  shopPrevId = id;
  const own = decoOpen(type, key);
  const rare = basic || free ? '' : RARITY[id];
  $('#shopitem-rar').textContent = basic || free ? '무료' : RARITY_NAME[rare] || '';
  $('#shopitem-rar').className = 'rar r-' + (rare || 'free');
  $('#shopitem-name').textContent = shopName(type, key);
  $('#shopitem-desc').textContent = LIMITED[id] ? SHOP_DESC[key] || SHOP_DESC.s1 : basic ? SHOP_DESC.basic : free ? SHOP_DESC.free : key === 'photo' ? SHOP_DESC.photo : SHOP_DESC[type];
  const b = $('#shopitem-buy');
  const using = own && decoPick(type) === key;
  if (own) {
    // 기본으로 돌아가는 건 분야마다 맨 앞 「기본」 칸으로 (2026-11-22)
    b.innerHTML = using ? '✓ 장착 중' : '장착하기';
    b.disabled = using;
  } else if (!onSale(id)) {
    b.innerHTML = '판매가 끝나서 이제 못 사요';
    b.disabled = true;
  } else if (!shopIsOpen()) {
    b.innerHTML = `🔒 판매 준비 중 · <i class="coin-ico"></i> ${fmt(priceOf(id))}${gemPriceOf(id) ? ` + ${GEM_SVG}${gemPriceOf(id)}` : ''}`;
    b.disabled = true;
  } else {
    b.innerHTML = `<i class="coin-ico"></i> ${fmt(priceOf(id))}${gemPriceOf(id) ? ` + ${GEM_SVG}${gemPriceOf(id)}` : ''} 사기`;
    b.disabled = false;
  }
  openModal('modal-shopitem');
  const pick = { bg: decoPick('bg'), kit: decoPick('kit'), notes: decoPick('notes'), ui: decoPick('ui') };
  pick[type] = key;
  // 🎤 세트는 화면 전체가 바뀜: 세트 미리보기는 세트 무대·기본 콩으로 (장착한 배경·콩 스킨에 안 섞이게, 2026-11-22)
  if (type === 'ui' && key === 'live') Object.assign(pick, { bg: 'auto', kit: 'auto', notes: 'basic' });
  if (type === 'ui' && key === 's1') Object.assign(pick, { bg: 'auto', kit: 'goldkit', notes: 's1' });
  if (type === 'ui' && key === 's2') Object.assign(pick, { bg: 'auto', kit: 'crystal', notes: 's2' });
  // 세트를 낀 채 다른 걸 미리보면 세트 빼고 (세트가 화면을 다 덮어서)
  if (type !== 'ui') pick.ui = 'basic';
  // 콩 스킨은 어두운 무대에서 (화려한 맵 위에선 잘 안 보임)
  if (type === 'notes' && pick.bg === 'auto') pick.bg = 'void';
  const kc = $('#shopitem-kit');
  kc.hidden = type !== 'kit';
  if (type === 'kit') requestAnimationFrame(() => drawKitCloseup(kc, key));
  const canTile = type === 'notes' || type === 'ui';
  $('#shopitem-view').hidden = !canTile;
  const tileView = canTile && shopView === 'tile';
  $$('#shopitem-view [data-shopview]').forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.shopview === (tileView ? 'tile' : 'drum'))));
  if (tileView) {
    applyDeco();
    audio.ensure();
    startTileShopPreview($('#shopitem-cv'), { skin: tileSkin(pick), audio });
    return;
  }
  startShopPreview($('#shopitem-cv'), { ...pick, photo: pick.bg === 'photo' ? renderer.bgPhoto : null }).catch(() => {});
}
function closeShopPreview() {
  stopShopPreview();
  shopPrevId = null;
  closeModal('modal-shopitem');
  applyDeco(); // 미리보기로 바꾼 콩 스킨 되돌리기
}
function closeShop() {
  closeShopPreview();
  refreshTitle();
  show('screen-title');
}
/** 산 것을 바로 씀 (사진 배경이면 사진 고르기) */
function equipDeco(id) {
  const [type, key] = id.split(':');
  if (type === 'bg' && key === 'photo') {
    if (!photo.url) return $('#set-photo-file').click();
  }
  state.settings[type] = key;
  saveSettings(state.settings);
  applyDeco();
  renderDeco();
}
async function buyShop(id) {
  const price = priceOf(id);
  const [type, key] = id.split(':');
  if (price == null || decoOpen(type, key)) return;
  if (!shopIsOpen()) return toast('🔒 상점은 곧 열려요 · 지금은 구경만 돼요', 2400);
  if (!onSale(id)) return toast('판매가 끝나서 이제 못 사요', 2400);
  if (getCoins() < price) return toast(`🪙 코인이 ${fmt(price - getCoins())}개 모자라요 · 콩을 맞히면 쌓여요`, 2600);
  const gemNeed = gemPriceOf(id);
  if (gemTotal() < gemNeed) return toast(`💎 다이아가 ${gemNeed - gemTotal()}개 모자라요 · 🎹 타일 곡에서 다이아 바퀴를 끝내면 모여요`, 3000);
  const name = shopName(type, key);
  const account = isConfirmed() && state.api && state.api.mode === 'server';
  if (account) {
    if (load('coinSending', null)) return toast('코인 보내는 중이에요 · 잠시 뒤 다시 눌러 주세요', 2200);
    try {
      const r = await state.api.buy(id);
      save('decoOwned', [...new Set([...(load('decoOwned', []) || []), ...(r.owned || []), id])]);
    } catch (e) {
      if (e && e.status === 402) return renderShop(), toast('🪙 코인이 모자라요', 2200);
      if (e && e.data && e.data.error === 'not_enough_gems') return renderShop(), toast('💎 다이아가 모자라요 · 🎹 타일 곡에서 모여요', 2600);
      if (e && e.data && e.data.error === 'season_over') return renderShop(), toast('판매가 끝나서 이제 못 사요', 2400);
      if (e && e.data && e.data.error === 'shop_closed') {
        state.cfg.shopOpen = false;
        renderShop();
        return toast('🔒 상점은 곧 열려요 · 지금은 구경만 돼요', 2400);
      }
      return toast(e && e.status === 503 ? '서버가 잠깐 쉬는 중이라 지금은 못 사요 · 조금 뒤 다시' : '사지 못했어요 · 잠시 뒤 다시 해 주세요', 2800);
    }
  } else {
    const have = Number(load('coins', 0)) || 0;
    if (have < price) return toast('🪙 코인이 모자라요', 2200);
    const gHave = Number(load('gems', 0)) || 0;
    if (gHave < gemNeed) return toast('💎 다이아가 모자라요', 2200);
    save('coins', have - price);
    if (gemNeed) save('gems', gHave - gemNeed);
    save('decoOwned', [...new Set([...(load('decoOwned', []) || []), id])]);
  }
  refreshCoins();
  renderShop();
  equipDeco(id);
  audio.unlock().then(() => audio.sfxFile('buy', 0.9)).catch(() => {}); // 🔔 구매
  if (shopPrevId === id) previewShop(id);
  toast(`🎉 ${name} 샀어요! 바로 적용했어요`, 2400);
}
/**
 * 💎 곡마다 받은 다이아 수 맞추기 (2026-11-27): 계정 = 서버가 준 곡별 수(gemSongs)를 이 폰 gemGot 에 합침
 *   계정 없는 폰 = 다이아 재화 생기기 전 이 폰 타일 기록(tileBest)의 다이아를 한 번 넣음 (계정 생기면 ginit 으로 올라감)
 */
function gemSync(me) {
  const got = load('gemGot', {}) || {};
  let ch = false;
  const put = (id, n) => {
    if (n > (got[id] || 0)) {
      got[id] = Math.min(3, n);
      ch = true;
    }
  };
  if (isConfirmed() && me && me.gemSongs && typeof me.gemSongs === 'object') {
    for (const [k, n] of Object.entries(me.gemSongs)) if (/^t\d+$/.test(k)) put(Number(k.slice(1)), Number(n) || 0);
  } else if (!isConfirmed() && !load('gemBack', false)) {
    save('gemBack', true);
    let add = 0;
    for (const [id, b] of Object.entries(tileBests())) {
      const n = Math.min(3, (b && b.gems) || 0) - (got[id] || 0);
      if (n > 0) {
        add += n;
        put(id, (got[id] || 0) + n);
      }
    }
    if (add) save('gems', (Number(load('gems', 0)) || 0) + add);
  }
  if (ch) save('gemGot', got);
  refreshCoins();
}
/** 상점 개편 전에 이 폰 코인으로 산 것(이제 무료) 값 돌려주기 — 인증 전 폰만, 한 번 */
function refundLegacyLocal() {
  if (load('legacyRefund1', false)) return;
  save('legacyRefund1', true);
  if (isConfirmed() || load('confirmedAt', null)) return;
  const { refund } = legacyRefund(load('decoOwned', []) || []);
  if (refund > 0) {
    save('coins', (Number(load('coins', 0)) || 0) + refund);
    toast(`🛒 상점이 바뀌어서 예전에 산 꾸미기 값 ${fmt(refund)}코인을 돌려드렸어요`, 3200);
  }
}
function bindDeco() {
  loadPhotoBg();
  $('#set-photo-file').addEventListener('change', (e) => {
    const f = e.target.files && e.target.files[0];
    e.target.value = '';
    pickPhoto(f);
  });
  $('#set-photo-dim').addEventListener('input', (e) => {
    state.settings.photoDim = Number(e.target.value);
    saveSettings(state.settings);
    applyDeco();
  });
  $('#set-photo-opts').addEventListener('click', async (e) => {
    const a = e.target.closest('[data-photo-act]');
    if (!a) return;
    if (a.dataset.photoAct === 'change') return $('#set-photo-file').click();
    await photoDelete();
    await setPhotoImage(null);
    state.settings.bg = 'auto';
    saveSettings(state.settings);
    applyDeco();
    renderDeco();
    toast('사진을 지웠어요', 1800);
  });
  $('#shop-list').addEventListener('click', (e) => {
    const b = e.target.closest('[data-shop]');
    if (b) previewShop(b.dataset.shop);
  });
  $('#shopitem-buy').addEventListener('click', () => {
    const id = shopPrevId;
    if (!id) return;
    const [type, key] = id.split(':');
    if (!decoOpen(type, key)) return buyShop(id);
    if (decoPick(type) === key) return;
    equipDeco(id);
    renderShop();
    previewShop(id);
    toast(`${shopName(type, key)} 장착했어요`, 1800);
  });
  $('#shop-tabs').addEventListener('click', (e) => {
    const b = e.target.closest('[data-shop-tab]');
    if (!b) return;
    shopTab = b.dataset.shopTab;
    renderShop();
  });
  $('#shop-rare').addEventListener('click', (e) => {
    const b = e.target.closest('[data-shop-rare]');
    if (!b) return;
    shopRare = b.dataset.shopRare;
    renderShop();
  });
  $('#shop-now').addEventListener('click', (e) => {
    const b = e.target.closest('[data-shop]');
    if (b) previewShop(b.dataset.shop);
  });
}

function updateSettingLabels() {
  const s = state.settings;
  $('#set-offset-val').textContent = s.offsetMs === 0 ? '0ms' : `${s.offsetMs > 0 ? '+' : ''}${s.offsetMs}ms`;
}
/** 저사양 모드 적용: 게임 그림(해상도·효과) + 화면 꾸밈(애니메이션·그림자) */
function applyLite() {
  const on = !!state.settings.lite;
  // 저사양 모드를 직접 껐으면 자동 화질도 처음(최고)부터 다시
  if (!on && renderer.lite) {
    renderer.quality = 2;
    save('gfxQ', 2);
  }
  renderer.lite = on;
  document.documentElement.classList.toggle('lite', on);
  if ($('#screen-game').classList.contains('active')) renderer.resize();
}
function bindSettings() {
  bindDeco();
  const upd = () => {
    const s = state.settings;
    s.music = Number($('#set-music').value);
    s.sfx = Number($('#set-sfx').value);
    s.offsetMs = Number($('#set-offset').value);
    s.vibrate = $('#set-vibrate').checked;
    s.lite = $('#set-lite').checked;
    applyLite();
    audio.setVolumes({ music: s.music, sfx: s.sfx });
    saveSettings(s);
    updateSettingLabels();
  };
  ['#set-music', '#set-sfx', '#set-offset', '#set-vibrate', '#set-lite'].forEach((id) => $(id).addEventListener('input', upd));
  // 🖐 터치 표시 (2026-11-24 사용자): 누른 자리에 동그라미 + 줄·판정. /?touch=show 와 같은 값
  $('#set-touchshow').addEventListener('input', (e) => {
    save('touchShow', e.target.checked);
    renderer.touchShow = e.target.checked;
  });
  // 💡 조명 효과 끄기 (2026-11-26 건의)
  $('#set-nolights').addEventListener('input', (e) => {
    save('noLights', e.target.checked);
    renderer.noLights = e.target.checked;
  });
  $('#set-band').addEventListener('click', async (e) => {
    const b = e.target.closest('[data-band]');
    if (!b) return;
    state.settings.band = b.dataset.band;
    saveSettings(state.settings);
    audio.orchOn = b.dataset.band !== 'piano';
    $$('#set-band button').forEach((x) => x.setAttribute('aria-pressed', x === b));
    await audio.unlock();
    if (audio.orchOn) audio.loadOrch().then((ok) => ok && audio.fanfare());
    else audio.fanfare();
  });
  $('#set-sfx').addEventListener('change', async () => {
    await audio.unlock();
    audio.snare();
  });
}

const calib = { taps: [], pTaps: [], clicks: [], active: false, required: false, after: null, fails: 0, ctx0: 0, perf0: 0 };

/** 박자 보정을 한 번도 안 했고 직접 맞춘 값도 없으면 필수 (이번 접속에서 '나중에'를 눌렀으면 넘어감) */
function needsCalibration() {
  if (state.studio.active || state.auto || state.calibSkipped) return false;
  return !load('calibrated', false) && !state.settings.offsetMs;
}

/** 보정 창 열기. required 면 닫을 수 없고, 성공하면 after() 로 이어서 시작 */
function openCalibration({ required = false, after = null } = {}) {
  Object.assign(calib, { required, after, fails: 0, active: false });
  $('#calib-title').textContent = required ? '처음 한 번! 박자 맞추기' : '싱크 보정';
  $('#calib-desc').innerHTML = required
    ? '폰·이어폰마다 소리가 조금씩 늦게 들려요. <b>똑 소리(또는 반짝임)에 맞춰</b> 아래 드럼을 <b>8번</b> 탭하면 내 폰에 딱 맞게 보정돼요. 10초면 끝!'
    : '"똑" 소리에 맞춰 아래 드럼을 탭하세요. (8번)';
  $('#calib-count').textContent = '준비';
  $('#calib-result').textContent = '';
  $('#calib-close').hidden = required;
  $('#calib-skip').hidden = true;
  $('#calib-done').hidden = true;
  $('#calib-start').textContent = '시작';
  $('#calib-start').classList.add('btn-primary');
  $('#calib-start').classList.remove('btn-ghost');
  openModal('modal-calibrate');
}
async function startCalibration() {
  if (calib.active) return; // 측정 중에 또 누르면 무시
  await audio.unlock();
  $('#calib-done').hidden = true;
  $('#calib-skip').hidden = true;
  calib.taps = [];
  calib.pTaps = [];
  calib.active = true;
  const clicks = playMetronome(audio, 100, 12);
  calib.clicks = clicks;
  // 소리 시계가 멈춘 폰(아이폰에서 다른 앱·탭이 소리를 잡고 있을 때)을 위해 화면 시계 기준도 같이 잼
  calib.ctx0 = audio.ctx.currentTime;
  calib.perf0 = performance.now() / 1000;
  $('#calib-result').textContent = '';
  const pad = $('#calib-pad');
  clicks.forEach((t, i) => {
    const ms = (t - audio.ctx.currentTime) * 1000;
    setTimeout(() => {
      $('#calib-count').textContent = i < 4 ? `준비 ${4 - i}` : String(i - 3);
      pad.classList.add('beat');
      setTimeout(() => pad.classList.remove('beat'), 90);
    }, ms);
  });
  const endMs = (clicks[clicks.length - 1] - audio.ctx.currentTime) * 1000 + 600;
  setTimeout(finishCalibration, endMs);
}
function finishCalibration() {
  calib.active = false;
  // 소리 시계가 거의 안 흘렀으면(멈춤) 소리 대신 반짝임(화면 시계) 기준으로 잼 — 탭이 전부 같은 시각으로 찍혀 '너무 적어요'만 뜨던 것
  const flowed = audio.ctx.currentTime - calib.ctx0;
  const elapsed = performance.now() / 1000 - calib.perf0;
  const stalled = audio.ctx.state !== 'running' || flowed < elapsed * 0.5;
  const taps = stalled ? calib.pTaps : calib.taps;
  const clicks = stalled ? calib.clicks.map((c) => calib.perf0 + (c - calib.ctx0)) : calib.clicks;
  const diffs = [];
  for (const t of taps) {
    let best = null;
    for (const c of clicks.slice(4)) if (best === null || Math.abs(t - c) < Math.abs(t - best)) best = c;
    if (best !== null && Math.abs(t - best) < 0.3) diffs.push(t - best);
  }
  $('#calib-count').textContent = '끝!';
  if (diffs.length < 4) {
    $('#calib-result').textContent = '탭이 너무 적어요. 소리(또는 반짝임)에 맞춰 8번 눌러 주세요!';
    $('#calib-start').textContent = '다시 하기';
    // 계속 안 되는 폰(소리 꺼짐·터치 문제)이 갇히지 않게, 3번 실패하면 이번 접속만 건너뛸 수 있음
    if (++calib.fails >= 3 && calib.required) $('#calib-skip').hidden = false;
    // 이미 한 번 성공해서 저장된 값이 있으면 그 값으로 시작할 수도 있음
    if (calib.required && load('calibrated', false)) $('#calib-done').hidden = false;
    return;
  }
  diffs.sort((a, b) => a - b);
  const med = diffs[Math.floor(diffs.length / 2)];
  const ms = Math.max(-200, Math.min(200, Math.round((med * 1000) / 5) * 5));
  state.settings.offsetMs = ms;
  saveSettings(state.settings);
  save('calibrated', true);
  $('#set-offset').value = ms;
  updateSettingLabels();
  $('#calib-result').textContent = stalled
    ? `소리가 안 나서 반짝임으로 맞췄어요 (${ms > 0 ? '+' : ''}${ms}ms). 다른 앱·탭 소리를 끄고 새로고침하면 소리도 나요!`
    : `보정값 ${ms > 0 ? '+' : ''}${ms}ms 저장했어요. 잘못 쳤다면 다시 할 수 있어요!`;
  // 결과를 보고 다시 할 수 있게: '다시 하기'는 보조 버튼으로, 필수 보정이면 '이 값으로 시작하기'로 이어감
  $('#calib-start').textContent = '다시 하기';
  $('#calib-start').classList.remove('btn-primary');
  $('#calib-start').classList.add('btn-ghost');
  if (calib.required) $('#calib-done').hidden = false;
}

// ---------------- 🎵 내 노래로 치기 ----------------
//   폰에 있는 노래(mp3)·영상(mp4·화면 녹화)을 넣으면 BPM·박을 찾아(beatsync.js) 그 노래에 맞는 채보를 만들고
//   노래를 틀면서 직접 침 (자동 연주 없음). 파일은 이 폰 메모리에만 (서버로 안 감, API 요청도 없음)
//   기록·랭킹·통계엔 안 들어감. 🎬 녹화 버튼을 켜면 치는 화면 + 소리를 영상으로 저장
const MY_ID = 'my';
const my = { url: null, name: '', buf: null, mono: null, bpm: null, beat0: null, sound0: 0, diff: load('myDiff', 'easy'), from: 'start', rec: false, level: null, blob: null, blobUrl: null,
  // 🎹 타일로도 (2026-11-28 사용자) · stEl = 상태 글자 자리 (최신곡 화면 / 영상 찍기 타일 칸 — 노래 파일은 같이 씀)
  game: load('myGame', 'drum') === 'tile' ? 'tile' : 'drum', tmode: load('myTmode', 'free') === 'one' ? 'one' : 'free', sdiff: load('mySdiff', 'normal'), stEl: '#my-status' };
const myStat = () => $(my.stEl);
const myBusy = () => my.loading;
function openMysong() {
  if (followGated()) {
    openVerify(null, { label: '🎵 최신곡으로 치기는 팔로워만', then: openMysong });
    return;
  }
  if (state.game) state.game.stop();
  $$('#my-diff button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.diff === my.diff));
  $$('#my-from button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.from === my.from));
  $$('#my-game button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.mygame === my.game)));
  $$('#my-tmode button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.tmode === my.tmode)));
  $('#my-tmode-wrap').hidden = my.game !== 'tile';
  // 영상 찍기에서 넣은 노래도 그대로 씀
  if (my.buf && my.bpm && $('#my-opts').hidden) {
    $('#my-status').innerHTML = `<b>${escapeHtml(my.name)}</b> · <b>${my.bpm} BPM</b>`;
    $('#my-bpm').textContent = `${my.bpm} BPM`;
    $('#my-opts').hidden = false;
  }
  $('#my-start-wrap').hidden = my.from !== 'pick';
  const ok = canRecordFile();
  $('#my-rec').disabled = !ok;
  $('#my-rec').checked = ok && my.rec;
  $('#my-rec-hint').textContent = ok ? '켜면 치는 화면이 노래 소리까지 영상 파일로 저장돼요.' : '이 브라우저는 바로 녹화가 안 돼요. 폰 화면 녹화로 찍어 주세요.';
  show('screen-mysong');
}
async function myPick(file) {
  if (my.loading) return;
  if (my.url) URL.revokeObjectURL(my.url);
  my.url = URL.createObjectURL(file);
  my.name = file.name.replace(/\.[^.]+$/, '').slice(0, 30);
  my.buf = my.mono = null;
  my.bpm = my.beat0 = null;
  $('#my-opts').hidden = true;
  $('#my-result').hidden = true;
  my.loading = true;
  audio.unlock();
  const buf = await openTrackFile(my.url, file, (t, mb) => (myStat().textContent = `노래 여는 중… ${t}초 (파일 ${fmtMb(mb)}, 보통 몇 초면 돼요)`));
  my.loading = false;
  if (!buf) {
    // 아이폰은 화면 녹화(.mov) 같은 영상을 바로 못 풀어서 → 소리 없이 한 번 재생하며 읽음.
    //   아이폰은 버튼을 눌러야 영상 재생을 허락해서, 버튼을 누르게 함
    myStat().innerHTML =
      '이 영상은 한 번 재생하면서 소리를 읽어야 해요 (<b>영상 길이만큼</b> 걸려요, 소리는 안 나요).' +
      '<button class="btn btn-hot my-cap" type="button" data-action="mysong-capture">영상 소리 읽기</button>';
    return;
  }
  myLoaded(buf);
}
/** 영상 소리 읽기 (버튼 안에서 바로 재생해야 아이폰이 허락함) */
async function myCapture() {
  if (!my.url || my.loading) return;
  my.loading = true;
  audio.unlock();
  myStat().textContent = '영상 소리 읽는 중… 화면을 끄지 마세요';
  const buf = await captureMediaAudio(my.url, (t, d) => (myStat().textContent = capText(t, d)), 360);
  my.loading = false;
  if (buf) {
    audio._trackBufs ??= new Map();
    audio._trackBufs.set(my.url, buf);
  }
  myLoaded(buf);
}
function myLoaded(buf) {
  if (!buf || buf.duration < 12) {
    myStat().textContent = buf ? '노래가 너무 짧아요 (12초 넘는 걸로 넣어 주세요)' : '소리를 못 읽었어요. 소리가 들어 있는 mp3·m4a·mp4 로 해 보세요';
    return;
  }
  my.buf = buf;
  my.mono = monoOf(buf);
  myDetect();
}
/** BPM·박 찾기 (노래 가운데쯤에서 재고, 앞뒤로 같은 박 간격을 이어 씀) */
function myDetect(hintBpm = null) {
  const buf = my.buf;
  const sr = buf.sampleRate;
  my.sound0 = soundStart(my.mono, sr);
  const winStart = Math.max(my.sound0 + 3, Math.min(buf.duration * 0.3, buf.duration - 26));
  const r = detectBeat(my.mono, sr, { start: Math.max(0, winStart), hintBpm });
  if (!r) {
    myStat().textContent = '박자를 못 찾았어요. 드럼 소리가 뚜렷한 노래로 해 보세요';
    return;
  }
  my.bpm = Math.round(r.bpm * 10) / 10;
  my.beat0 = r.firstBeat; // 노래 가운데쯤의 '쿵' 박
  const m = Math.floor(buf.duration / 60);
  myStat().innerHTML = `<b>${escapeHtml(my.name)}</b> · ${m}:${String(Math.floor(buf.duration % 60)).padStart(2, '0')} · <b>${my.bpm} BPM</b>${r.confidence < 0.3 ? ' · 박이 흐릿해서 조금 어긋날 수 있어요' : ''}${buf.partial ? `<br>⚠️ 영상 앞 ${Math.round(buf.duration)}초만 읽혔어요 (읽는 동안 화면을 켜 두세요)` : ''}`;
  if (my.stEl === '#studio-tstatus') {
    // 🎬 영상 찍기 타일 칸에서 넣은 노래 → 곡 칩 맨 앞 「🎵 내 노래」 고름
    state.studio.tileSong = 'my';
    renderStudioLevels();
    return;
  }
  $('#my-bpm').textContent = `${my.bpm} BPM`;
  $('#my-opts').hidden = false;
}
function myMul(m) {
  if (!my.buf || !my.bpm) return;
  const want = my.bpm * m;
  if (want < 50 || want > 220) return toast('더는 바꿀 수 없어요');
  myDetect(want);
  toast(`${my.bpm} BPM 으로 바꿨어요`, 1400);
}
/** 고른 옵션으로 채보 만들기 → 판 */
function myBuild() {
  const buf = my.buf;
  const beat = 60 / my.bpm;
  const bar = beat * 4;
  // 시작: 처음부터면 첫 소리, 아니면 적은 시각. '쿵' 박 줄(2박 간격)에 맞춰 그 뒤 첫 박
  const pick = my.from === 'pick' ? parseTime($('#my-start').value) : null;
  const from = Math.max(0, Math.min(buf.duration - 12, pick ?? my.sound0));
  const k = Math.ceil((from - my.beat0) / (beat * 2) - 1e-6);
  const first = my.beat0 + k * beat * 2;
  const len = Number($('#my-len').value) || 0;
  const end = len ? Math.min(buf.duration, first + len) : buf.duration;
  const bars = Math.floor((end - first) / bar);
  if (bars < 2) return null;
  const chart = songChart(my.mono, buf.sampleRate, { firstBeat: first, bpm: my.bpm, bars, diff: my.diff });
  if (!chart.bars.some((b) => /[^.]/.test(b))) return null;
  const countIn = bar * COUNT_IN_BARS;
  return {
    id: MY_ID,
    custom: true,
    name: my.name || '내 노래',
    composer: '내 노래',
    songName: my.name || '내 노래',
    tagline: '',
    theme: 'city',
    difficulty: my.diff === 'hard' ? 5 : my.diff === 'normal' ? 3 : 1,
    bpm: my.bpm,
    bars: chart.bars,
    // 노래 파일: 채보 첫 마디 = 노래의 first 초. 처음부터면 노래를 0초부터 틀고 채보는 그만큼 뒤에
    song: { ...LEVELS[0].song, audio: { src: my.url, offset: first, gain: 1 } },
    leadIn: pick == null ? Math.max(0, first - countIn) : 0,
  };
}
async function myStart() {
  if (!my.buf || !my.bpm) return toast('노래 파일을 먼저 골라 주세요');
  if (my.game === 'tile') return myTileStart();
  const lv = myBuild();
  if (!lv) return toast('채보를 못 만들었어요. 시작 위치나 길이를 바꿔 보세요');
  my.level = lv;
  my.rec = $('#my-rec').checked && !$('#my-rec').disabled;
  $('#my-result').hidden = true;
  await startLevel(MY_ID);
}
async function myFinish(res) {
  const blob = await stopRecorder();
  if (state.game) state.game.stop();
  if (my.blobUrl) URL.revokeObjectURL(my.blobUrl);
  my.blob = blob && blob.size ? blob : null;
  my.blobUrl = my.blob ? URL.createObjectURL(my.blob) : null;
  const acc = Math.round((res.accuracy || 0) * 100);
  myShowResult(
    `<b class="my-grade">${res.grade}</b> ${fmt(res.score)}점 · 정확도 ${acc}% · 최대 콤보 ${res.maxCombo}` +
      `<br><small>PERFECT ${res.counts.perfect} · GREAT ${res.counts.great} · GOOD ${res.counts.good} · MISS ${res.counts.miss}</small>`
  );
}
/** 결과 칸 (드럼·타일 같이): 글 + 녹화한 영상 */
function myShowResult(html) {
  $('#my-res-text').innerHTML = html;
  const v = $('#my-video');
  v.hidden = !my.blobUrl;
  $('#my-save').hidden = !my.blobUrl;
  if (my.blobUrl) {
    v.src = my.blobUrl;
    v.onloadedmetadata = () => {
      try {
        v.currentTime = 0.1;
      } catch {}
    };
  }
  $('#my-result').hidden = false;
  openMysong();
  requestAnimationFrame(() => $('#my-result').scrollIntoView({ block: 'start' }));
}
/**
 * 🎹 노래 파일 → 타일 한 바퀴 (최신곡으로 치기·영상 찍기 같이): diff 쉬움·보통·어려움, start = 노래 초(null 이면 첫 소리), len = 초(0 = 끝까지)
 *   → { lap, offset(바퀴 첫 칸의 노래 시각) } 또는 null
 */
function mySongTile({ diff = 'normal', start = null, len = 0 } = {}) {
  const buf = my.buf;
  if (!buf || !my.bpm) return null;
  const beat = 60 / my.bpm;
  const bar = beat * 4;
  const from = Math.max(0, Math.min(buf.duration - 12, start ?? my.sound0));
  const k = Math.ceil((from - my.beat0) / (beat * 2) - 1e-6);
  const first = my.beat0 + k * beat * 2;
  const end = len ? Math.min(buf.duration, first + len) : buf.duration;
  const bars = Math.min(200, Math.floor((end - first) / bar));
  if (bars < 2) return null;
  const st = songTiles(my.mono, buf.sampleRate, { firstBeat: first, bpm: my.bpm, bars, diff });
  const lap = songTileLap({ bpm: my.bpm, bars, u: st.u, tiles: st.tiles });
  return lap ? { lap, offset: first } : null;
}
/** 🎹 최신곡으로 치기 — 타일: 노래 파일이 흐르고 박자 자리에 타일. 기록·랭킹·코인 없음 */
async function myTileStart() {
  const pick = my.from === 'pick' ? parseTime($('#my-start').value) : null;
  const t = mySongTile({ diff: my.diff, start: pick, len: Number($('#my-len').value) || 0 });
  if (!t) return toast('타일을 못 만들었어요. 시작 위치나 길이를 바꿔 보세요');
  my.rec = $('#my-rec').checked && !$('#my-rec').disabled;
  $('#my-result').hidden = true;
  const gen = (tp.gen = (tp.gen || 0) + 1);
  stopTilePreview();
  stopTile();
  tp.map = null;
  tp.room = null;
  tp.my = true;
  tp.practice = 0;
  $('#screen-tplay').classList.remove('reel');
  show('screen-tplay');
  tpLayers(null);
  tpStage();
  audio.ensure();
  await audio.unlock();
  if (gen !== tp.gen) return;
  const g = new TileGame({
    audio,
    canvas: $('#tp-canvas'),
    lap: t.lap,
    songAudio: { buf: my.buf, offset: t.offset },
    skin: tileSkin(),
    hue: 200,
    maxLaps: 1,
    invincible: my.tmode !== 'one',
    onEnd: (r) => myTileFinish(r),
  });
  if (isLocalDev()) window.__tg = g;
  tp.game = g;
  g.start();
  if (my.rec) startRecorder($('#tp-canvas'));
}
async function myTileFinish(r) {
  tp.game = null;
  tp.my = false;
  // 끝 장면을 잠깐 더 담음
  if (state.studio.recorder) await new Promise((res) => setTimeout(res, 900));
  const blob = await stopRecorder();
  stopTile();
  if (my.blobUrl) URL.revokeObjectURL(my.blobUrl);
  my.blob = blob && blob.size ? blob : null;
  my.blobUrl = my.blob ? URL.createObjectURL(my.blob) : null;
  const pct = Math.round((Math.min(r.hits, r.per) / Math.max(1, r.per)) * 100);
  const head = r.died ? `${pct}%에서 탈락` : r.complete ? (r.missed || r.wrong ? '완주!' : '★★★ 올 클리어!') : '';
  myShowResult(
    `<b class="my-grade">${head}</b> ${fmt(r.tiles)}점 · 맞힘 ${pct}% · 최대 콤보 ${r.maxCombo}` +
      `<br><small>🎹 타일 ${r.hits}/${r.per} · PERFECT ${r.perfect} · 놓침 ${r.missed} · 헛침 ${r.wrong}</small>`
  );
}
async function mySave() {
  if (!my.blob) return;
  const ext = my.blob.type.includes('mp4') ? 'mp4' : 'webm';
  const file = new File([my.blob], `okaystra-내노래.${ext}`, { type: my.blob.type });
  try {
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({ files: [file] });
      return;
    }
  } catch (e) {
    if (e && e.name === 'AbortError') return;
  }
  const a = document.createElement('a');
  a.href = my.blobUrl;
  a.download = file.name;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

// ---------------- 🎹 유저 맵 ----------------
//   유저가 피아노로 멜로디를 찍고(또는 노래 파일에서 음을 따서) 드럼 노트를 붙여 올리는 맵. 운영자 개입 없음
//   올라가는 건 음표 데이터뿐 (몇 KB). 요청: 목록 볼 때(1분 캐시) · 맵 받을 때 · 올리기/좋아요/신고 누를 때만
const UM_ID = 'um';
const um = { level: null, from: 'list', sort: 'new', mapId: null, list: null, wasAuto: false, mode: load('mapMode', 'free') === 'hearts' ? 'hearts' : 'free', top: null };
const newDraft = () => ({ name: '', bpm: 100, mel: [[], [], [], []], drums: autoDrums([[], [], [], []], 'easy'), drumsAuto: 'easy', bar: 0, cur: 0, len: 2, oct: 4, way: 'play', step: false, tab: 'mel' });
let mk = load('mapDraft', null);
if (!mk || !Array.isArray(mk.mel) || !Array.isArray(mk.drums) || mk.mel.length !== mk.drums.length || mk.mel.length < 2) mk = newDraft();
if (!['drum', 'mel', 'tl', 'done'].includes(mk.tab)) mk.tab = 'mel';
if (!['play', 'file', 'score'].includes(mk.way)) mk.way = 'play';
const mkSave = () => save('mapDraft', mk);
/** ↩ 되돌리기: 녹음·자동 채우기 직전 모습 하나 (폰에 저장 안 함) */
let mkUndo = null;
const mkSnap = () => {
  mkUndo = JSON.stringify({ mel: mk.mel, drums: mk.drums, drumsAuto: mk.drumsAuto, bpm: mk.bpm, prog: mk.prog || null, songDrums: mk.songDrums || null, low: mk.low || null, hi: mk.hi || null });
  $('#mk-undo').disabled = false;
};
const umLikes = () => load('mapLikes', {});

function openMaps() {
  if (followGated()) {
    openVerify(null, { label: '🎹 유저 맵은 팔로워만', then: openMaps });
    return;
  }
  if (state.game) state.game.stop();
  $$('#maps-sort button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.sort === um.sort));
  // ⚠ 11-27 에 좋아요 1개 이하 맵을 지운다는 안내 (그날이 지나면 숨김, 11-26 사용자 '2개 → 1개')
  $$('#maps-kind button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.kind === (um.kind || 'all'))));
  show('screen-maps');
  loadMaps();
}
async function loadMaps(fresh = false) {
  const box = $('#maps-list');
  if (!state.api.maps) {
    box.innerHTML = '<p class="rank-empty">지금은 서버에 연결이 안 돼서 유저 맵을 못 불러와요</p>';
    return;
  }
  if (!um.list) box.innerHTML = '<p class="rank-empty">불러오는 중…</p>';
  try {
    const r = await state.api.maps(um.sort, fresh);
    um.list = r.maps || [];
    um.snap = r.snap || null;
    renderMaps();
  } catch (e) {
    box.innerHTML = e.status === 503 ? snapNotice(null).replace('랭킹은', '유저 맵은') : `<p class="rank-empty">${e.status === 429 ? '오늘 서버가 바빠요. 내일 오전 9시에 다시 열려요' : '못 불러왔어요. 잠시 뒤 다시 해 보세요'}</p>`;
  }
}
/** 📴 서버가 쉬는 동안 유저 맵 목록 위 안내 */
function mapsSnapNotice() {
  const n = snapNotice({ snap: um.snap });
  return n.replace('</b> 기준 랭킹이에요', '</b>까지 올라온 맵이에요 · 지금은 치기만 돼요').replace('실시간으로 업데이트돼요', '기록·좋아요·올리기가 다시 돼요');
}
function renderMaps() {
  const box = $('#maps-list');
  const likes = umLikes();
  // 🥁 드럼 / 🎹 타일 나눠 보기 (2026-11-27 사용자)
  const kind = um.kind || 'all';
  const list = kind === 'all' ? um.list : um.list.filter((m) => (m.kind === 'tiles' ? 'tiles' : 'drum') === kind);
  if (!list.length) {
    box.innerHTML = '<p class="rank-empty">아직 올라온 맵이 없어요</p>';
    return;
  }
  box.innerHTML = (um.snap ? mapsSnapNotice() : '') + list
    .map((m) => {
      const liked = !!likes[m.id];
      return `<div class="map-card ${m.kind === 'tiles' ? 'tiles' : ''}" data-id="${m.id}">
        <div class="map-info"><h4><em class="map-kind">${m.kind === 'tiles' ? '🎹 타일' : '🥁 드럼'}</em>${escapeHtml(m.name)}</h4>
          <p>${m.nick ? `<button type="button" class="map-by" data-pb="map:${escapeHtml(m.id)}" data-pu="${escapeHtml(m.nick)}">${escapeHtml(m.nick)}</button>` : '익명'} · ${Math.round(m.bpm)} BPM · ${m.bars}마디 · ${m.kind === 'tiles' ? TL_DIFF_WORDS[m.diff] || '' : DIFFICULTY_WORDS[m.diff] || ''}</p>
          <p class="map-meta">▶ ${fmt(m.plays)} · ❤ ${fmt(m.likes)}</p></div>
        <div class="map-btns">
          <button class="btn btn-primary map-play" type="button" data-map-act="play">▶ 치기</button>
          <div class="map-small">
            <button type="button" data-map-act="like" aria-pressed="${liked}">❤ 좋아요</button>
            ${m.mine ? '<button type="button" data-map-act="delete">지우기</button>' : '<button type="button" data-map-act="report">신고</button>'}
          </div>
        </div>
      </div>`;
    })
    .join('');
}
async function mapAct(id, act, btn) {
  const m = (um.list || []).find((x) => x.id === id);
  if (act === 'play') return playMap(id);
  try {
    if (act === 'like') {
      const likes = umLikes();
      const on = !likes[id];
      const r = await state.api.mapVote(id, 'like', on);
      if (on) likes[id] = 1;
      else delete likes[id];
      save('mapLikes', likes);
      if (m) m.likes = r.likes;
      renderMaps();
      return;
    }
    if (act === 'report') {
      if (!confirm('이 맵을 신고할까요?')) return;
      await state.api.mapVote(id, 'report', true);
      toast('신고했어요. 고마워요', 1800);
      if (btn) btn.disabled = true;
      return;
    }
    if (act === 'delete') {
      if (!confirm('내 맵을 지울까요? 되돌릴 수 없어요')) return;
      await state.api.mapDelete(id);
      um.list = um.list.filter((x) => x.id !== id);
      renderMaps();
      toast('지웠어요', 1400);
    }
  } catch (e) {
    toast(e.status === 403 ? '팔로워 인증을 하면 쓸 수 있어요' : e.status === 404 ? '이미 내려간 맵이에요' : e.status === 503 ? '서버가 쉬는 중이라 오전 9시부터 돼요' : '잠시 뒤 다시 해 보세요', 2200);
  }
}
async function playMap(id) {
  toast('맵 받는 중…', 1500);
  let r;
  try {
    r = await state.api.mapGet(id);
  } catch (e) {
    toast(e.status === 404 ? '이미 내려간 맵이에요' : '맵을 못 받았어요. 다시 해 보세요', 2200);
    if (e.status === 404) loadMaps(true);
    return;
  }
  const map = r.map && cleanMap(r.map.data);
  if (!map) return toast('맵이 이상해요', 2000);
  um.mapId = id;
  um.top = r.top || null;
  // 🎹 타일 맵: 🛡 무적 / ❤ 목숨 1개 고르기 (2026-11-27 사용자)
  if (map.kind === 'tiles') {
    um.tileMap = { id, name: map.name, by: r.map.nick || '', data: map, from: 'list' };
    return openMapMode(r.map.name, true);
  }
  um.tileMap = null;
  um.level = mapLevel(map, { id: UM_ID, by: r.map.nick || '', mapId: id });
  um.from = 'list';
  openMapMode(r.map.name);
}
/** 🛡 무적 / ❤ 하트 5개 고르기 + 모드별 1~3등 (맵 받을 때 같이 온 것) */
function mapTopHTML(list) {
  if (!list || !list.length) return '<li class="mm-empty">아직 기록 없음</li>';
  const medal = ['🥇', '🥈', '🥉'];
  return list.map((r, i) => `<li><span>${medal[i]}</span><em>${escapeHtml(r.nick || '익명')}</em><b>${fmt(r.score)}</b></li>`).join('');
}
function openMapMode(name, tiles = false) {
  $('#mm-name').textContent = name || '유저 맵';
  $('#mm-hearts-label').textContent = tiles ? '❤ 목숨 1개' : '❤ 하트 5개';
  for (const mode of ['free', 'hearts']) {
    $(`#mm-top-${mode}`).innerHTML = mapTopHTML(um.top && um.top[tiles ? (mode === 'free' ? 'tfree' : 'tiles') : mode]);
    $(`#modal-mapmode [data-mm="${mode}"]`).setAttribute('aria-pressed', String(um.mode === mode));
  }
  openModal('modal-mapmode');
}
async function startMapMode(mode) {
  um.mode = mode === 'hearts' ? 'hearts' : 'free';
  save('mapMode', um.mode);
  closeModal('modal-mapmode');
  if (um.tileMap) return tilePlay(0, { map: { ...um.tileMap, mode: um.mode === 'free' ? 'tfree' : 'tiles' } });
  await startLevel(UM_ID);
}
/** ❤ 하트 모드: 다 쓰면 이어하기 없이 바로 끝 (기록 안 남음) */
function umDeath() {
  const g = state.game;
  if (g && g.state === 'dead') g.giveUp();
}
/** 판 끝 (유저 맵) */
function umFinish(res) {
  if (state.game) state.game.stop();
  const auto = state.auto;
  if (um.wasAuto) {
    state.auto = false;
    um.wasAuto = false;
  }
  if (um.from === 'make') {
    openMapMake();
    if (!auto) toast(`${res.grade} · ${fmt(res.score)}점 · 정확도 ${Math.round((res.accuracy || 0) * 100)}%`, 3000);
    return;
  }
  show('screen-maps');
  const acc = Math.round((res.accuracy || 0) * 100);
  const liked = !!umLikes()[um.mapId];
  const box = $('#maps-list');
  const banner = document.createElement('div');
  banner.className = 'map-res';
  const mode = um.mode;
  const modeName = mode === 'hearts' ? '❤ 하트 5개' : '🛡 무적';
  // 🏆 기록 보내기: 무적은 끝까지 친 판, 하트는 살아남은 판만 (판마다 요청 1번)
  const canRank0 = !auto && !res.practice && !res.stopped && um.mapId && state.api.mapScore && !(mode === 'hearts' && res.failed);
  const canRank = canRank0 && !rankLocked();
  banner.innerHTML = `<b>${res.failed ? '💔' : res.grade}</b> ${fmt(res.score)}점 · 정확도 ${acc}% · 최대 콤보 ${res.maxCombo}
    <div class="map-rank"><small>${modeName} 랭킹</small><ol id="map-res-top">${res.failed && mode === 'hearts' ? '<li class="mm-empty">하트를 다 써서 이번 판은 기록이 안 남아요</li>' : canRank0 && !canRank ? '<li class="mm-empty">🔑 카카오 로그인하면 기록이 올라가요</li>' : canRank ? '<li class="mm-empty">기록 올리는 중…</li>' : mapTopHTML(um.top && um.top[mode])}</ol></div>
    <div class="map-res-btns"><button class="btn btn-ghost" type="button" data-map-again>다시 치기</button>${liked ? '' : '<button class="btn btn-hot" type="button" data-map-like>❤ 이 맵 좋아요</button>'}</div>`;
  if (canRank) {
    const id = um.mapId;
    state.api
      .mapScore(id, mode, res.score)
      .then((r) => {
        if (um.mapId !== id) return;
        um.top = r.top || um.top;
        const ol = banner.querySelector('#map-res-top');
        if (ol) ol.innerHTML = mapTopHTML(um.top && um.top[mode]);
        const rank = (um.top && um.top[mode] ? um.top[mode] : []).findIndex((x) => x.nick === (state.me && state.me.player && state.me.player.username) && x.score === res.score);
        if (rank >= 0) toast(`${['🥇 1등', '🥈 2등', '🥉 3등'][rank]}! ${modeName} 랭킹에 올랐어요`, 2600);
        else if (r.best) toast('내 최고 기록!', 1600);
      })
      .catch(() => {
        const ol = banner.querySelector('#map-res-top');
        if (ol) ol.innerHTML = '<li class="mm-empty">기록을 못 올렸어요 (서버가 바빠요)</li>';
      });
  }
  box.querySelector('.map-res')?.remove();
  box.prepend(banner);
  banner.querySelector('[data-map-again]').onclick = () => openMapMode(um.level && um.level.name);
  const lb = banner.querySelector('[data-map-like]');
  if (lb)
    lb.onclick = async () => {
      lb.disabled = true;
      await mapAct(um.mapId, 'like');
      $('#maps-list').prepend(banner);
      lb.remove();
    };
  $('#screen-maps').scrollTop = 0;
}
function umQuit() {
  if (um.wasAuto) {
    state.auto = false;
    um.wasAuto = false;
  }
  if (um.from === 'make') openMapMake();
  else openMaps();
}

// ----- 맵 만들기 -----
//   ① 멜로디: 노래 파일에서 자동으로 따거나, 똑딱 소리에 맞춰 건반을 쳐서 녹음 (자세히 고치기 = 한 칸씩)
//   ② 드럼: 멜로디에 맞춰 자동 (쉬움·보통·어려움), 원하면 한 칸씩
//   ③ 처음부터 듣기 → 직접 쳐 보기 → 올리기
const MAPMAKE_OFF = false;
function openMapMake() {
  if (followGated()) {
    openVerify(null, { label: '🎹 맵 만들기는 팔로워만', then: openMapMake });
    return;
  }
  if (state.game) state.game.stop();
  audio.loadPiano();
  show('screen-mapmake');
  // 처음 뜨는 탭은 늘 🎹 멜로디 (사용자 요청 11-21)
  mk.tab = 'mel';
  $('#mk-name').value = mk.name;
  $('#mk-step').checked = !!mk.step;
  mkRender();
}
function mkFixBars() {
  while (mk.drums.length < mk.mel.length) mk.drums.push('K...S...K...S...');
  mk.drums.length = mk.mel.length;
  // 🎵 노래 드럼: 노래에서 딴 그대로 (마디 수가 안 맞게 바뀌면 내가 친 드럼으로)
  if (mk.drumsAuto === 'song' && !(Array.isArray(mk.songDrums) && mk.songDrums.length === mk.mel.length)) mk.drumsAuto = null;
  if (mk.drumsAuto === 'song') mk.drums = [...mk.songDrums];
  else if (mk.drumsAuto) mk.drums = autoDrums(mk.mel, mk.drumsAuto);
  // 🎹 왼손(악보 아래 줄): 마디 수를 멜로디에 맞춤
  if (Array.isArray(mk.low)) {
    while (mk.low.length < mk.mel.length) mk.low.push([]);
    mk.low.length = mk.mel.length;
    if (!mk.low.some((b) => b.length)) mk.low = null;
  }
  // 🎻 높은 줄(노래 파일에서 딴 위쪽 악기)도 마디 수를 맞춤
  if (Array.isArray(mk.hi)) {
    while (mk.hi.length < mk.mel.length) mk.hi.push([]);
    mk.hi.length = mk.mel.length;
    if (!mk.hi.some((b) => b.length)) mk.hi = null;
  }
  if (Array.isArray(mk.tl)) {
    while (mk.tl.length < mk.mel.length) mk.tl.push(TL_EMPTY);
    mk.tl.length = mk.mel.length;
  }
  mk.bar = Math.max(0, Math.min(mk.mel.length - 1, mk.bar));
  mk.cur = Math.max(0, Math.min(STEPS_PER_BAR - 1, mk.cur));
  mkSave();
}
// ----- ✍ 타일 직접 놓기 (타일 맵, 2026-11-27 사용자 '타일도 자유롭게') — mk.tl = 마디마다 16칸 '.'/'0'~'3', 8분 칸에 놓음 -----
const TL_EMPTY = '................';
const TL_DIFF_WORDS = ['', '쉬움', '보통', '어려움', '지옥', '지옥+'];
const mkTlCount = () => (mk.tl || []).reduce((n, r) => n + r.replace(/\./g, '').length, 0);
/** 멜로디로 자동으로 만든 타일 그대로 채움 (거기서 고치기) */
function mkTlFromMelody() {
  let lap = null;
  try {
    lap = mapTileLap({ melody: mk.mel.map(barToMelody), prog: mkProg(), bpm: mk.bpm, tdiff: mk.tdiff || 2, tsync: mk.tsync !== false });
  } catch {}
  const rows = mk.mel.map(() => TL_EMPTY.split(''));
  if (lap) for (const t of lap.pattern) if (rows[Math.floor(t.at / 16)]) rows[Math.floor(t.at / 16)][t.at % 16] = String(t.lane);
  return rows.map((r) => r.join(''));
}
function mkTlGrid() {
  const row = mk.tl ? mk.tl[mk.bar] || TL_EMPTY : mkTlFromMelody()[mk.bar] || TL_EMPTY;
  let h = '';
  // 위 = 나중, 아래 = 먼저 (8분 칸 8개 × 줄 4개)
  for (let r = 7; r >= 0; r--) {
    const e = r * 2;
    h += `<div class="mk-tlrow${r % 2 ? '' : ' beat'}">`;
    for (let L = 0; L < 4; L++) {
      const on = row[e] === String(L) || row[e + 1] === String(L);
      h += `<button type="button" data-e="${e}" data-l="${L}" class="${on ? 'on' : ''}${mk.tl ? '' : ' auto'}" aria-label="${r + 1}번째 8분 ${L + 1}번 줄"></button>`;
    }
    h += '</div>';
  }
  $('#mk-tlgrid').innerHTML = h;
}
function mkTlTap(e, L) {
  if (!mk.tl) mk.tl = mkTlFromMelody();
  const r = mk.tl[mk.bar].split('');
  const on = r[e] === String(L) || r[e + 1] === String(L);
  r[e] = on ? '.' : String(L);
  r[e + 1] = '.';
  mk.tl[mk.bar] = r.join('');
  mkSave();
  mkRender();
}
/** 화음: 노래 파일에서 딴 코드가 있으면 그것(곡의 진짜 코드), 없으면 멜로디로 짐작 */
function mkProg() {
  if (Array.isArray(mk.prog) && mk.prog.length === mk.mel.length && mk.mel.some((b) => b.length)) return mk.prog;
  return harmonize(mk.mel);
}
/** 마디 번호 글자 (탭마다 하나씩 있음) */
function mkBarText() {
  $$('.mk-barno').forEach((el) => (el.textContent = `${mk.bar + 1} / ${mk.mel.length} 마디`));
  const pb = $('#mk-play-bar');
  if (pb && !mkp.bus) pb.textContent = `${mk.bar + 1}마디부터`;
}
const mkDrumNotes = () => mk.drums.reduce((a, d) => a + [...d].reduce((x, c) => x + (CHAR_LANES[c] || []).length, 0), 0);
const mkMelNotes = () => mk.mel.reduce((a, b) => a + b.length, 0);
/** 🎨 맵 꾸미기 (2026-11-23 사용자): 상점 무료 것(맵 무대·맵 드럼·색 콩) 중에서 만든 사람이 고름 → 맵에 같이 올라감 */
const MK_DECO_ROWS = [['bg', '🌄 무대'], ['kit', '🥁 드럼'], ['notes', '✨ 콩 색']];
function mkDecoRender() {
  const d = mk.deco || {};
  $('#mk-deco').innerHTML =
    '<h4>🎨 꾸미기</h4>' +
    MK_DECO_ROWS.map(([type, label]) => {
      const keys = [null, ...MAP_DECO[type]];
      return `<div class="mk-deco-row"><b>${label}</b><div class="chips">${keys
        .map((k) => {
          const name = k ? shopName(type, k) : type === 'notes' ? '기본 콩' : '자동';
          const sw = shopSwatch(type, k || DECO_FREE[type]);
          return `<button type="button" data-mkdeco="${type}:${k || ''}" aria-pressed="${(d[type] || null) === k}"><i style="background:${sw}"></i>${escapeHtml(name)}</button>`;
        })
        .join('')}</div></div>`;
    }).join('');
}
function mkRender() {
  $('#mk-bpm').textContent = String(mk.bpm);
  mkBarText();
  // 🥁 드럼 맵 / 🎹 타일 맵 (타일 맵은 드럼 탭이 없음)
  const tiles = mk.kind === 'tiles';
  $$('#mk-kind button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.mkkind === (tiles ? 'tiles' : 'drum'))));
  $('#mk-tabs [data-tab="drum"]').hidden = tiles;
  $('#mk-tabs [data-tab="tl"]').hidden = !tiles;
  if (tiles && mk.tab === 'drum') mk.tab = 'mel';
  if (!tiles && mk.tab === 'tl') mk.tab = 'mel';
  $('#mk-tab-tl').textContent = mk.tl ? `타일 ${mkTlCount()}개` : '자동';
  $('#mk-tdiff').hidden = !tiles;
  $$('#mk-tdiff button[data-tdiff]').forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.tdiff) === (mk.tdiff || 2))));
  $$('#mk-tdiff button[data-tsync]').forEach((b) => b.setAttribute('aria-pressed', String((b.dataset.tsync === '1') === (mk.tsync !== false))));
  if (tiles) {
    // 이 난이도로 1초에 타일 몇 개인지 (노래 빠르기 그대로면 난이도 = 타일 수)
    let lap = null;
    try {
      lap = mapTileLap({ melody: mk.mel.map(barToMelody), prog: mkProg(), bpm: mk.bpm, tdiff: mk.tdiff || 2, tsync: mk.tsync !== false, tl: mk.tl || undefined });
    } catch {}
    $('#mk-tdiff-hint').textContent = lap ? `${Math.round(lap.bpm)} BPM · 1초에 타일 ${(lap.pattern.length / ((lap.steps * 15) / lap.bpm)).toFixed(1)}개` + (mk.tsync !== false ? ' · 다이아 바퀴도 같은 빠르기' : ' · 바퀴마다 빨라짐') : '';
  }
  if (tiles && mk.tab === 'tl') mkTlGrid();
  // 탭
  $$('#mk-tabs button').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.tab === mk.tab)));
  for (const t of ['drum', 'mel', 'tl', 'done']) $(`#mk-pane-${t}`).hidden = mk.tab !== t;
  const dn = mkDrumNotes();
  const mn = mkMelNotes();
  $('#mk-tab-drum').textContent = `노트 ${dn}개`;
  $('#mk-tab-mel').textContent = mn ? `음 ${mn}개` : tiles ? '없음' : '없음 (드럼만)';
  $('#mk-tab-bars').textContent = `${mk.mel.length}마디`;
  $('#mk-sum').innerHTML = tiles
    ? `🎹 타일 맵 · 타일 <b>${mk.tl ? mkTlCount() : mn}</b>개 (${mk.tl ? '직접 놓은 타일' : '멜로디 음 하나 = 타일 하나'})<br>${mk.mel.length}마디 · ${mk.bpm} BPM · 별 3개 → 다이아 3개`
    : `🥁 드럼 노트 <b>${dn}</b>개 · 🎹 멜로디 ${mn ? `음 <b>${mn}</b>개` : '<b>없음</b> (드럼만 나오는 맵)'}<br>${mk.mel.length}마디 · ${mk.bpm} BPM · 약 ${Math.round((mk.mel.length * 4 * 60) / mk.bpm)}초`;
  mkDecoRender();
  $$('#mk-way button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.way === mk.way));
  $('#mk-way-file').hidden = mk.way !== 'file';
  $('#mk-way-play').hidden = mk.way !== 'play';
  $('#mk-way-score').hidden = mk.way !== 'score';
  $$('#mk-len button').forEach((b) => b.setAttribute('aria-pressed', Number(b.dataset.len) === mk.len));
  $$('#mk-auto button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.diff === mk.drumsAuto));
  $('#mk-auto-song').hidden = !(Array.isArray(mk.songDrums) && mk.songDrums.length === mk.mel.length);
  $('#mk-drum-state').textContent =
    mk.drumsAuto === 'song' ? '· 지금: 노래 드럼 그대로' : mk.drumsAuto ? `· 지금: 자동 ${{ easy: '쉬움', normal: '보통', hard: '어려움' }[mk.drumsAuto] || ''}` : '· 지금: 내가 친 드럼';
  $('#mk-octlabel').textContent = `${midiName(12 * (mk.oct + 1))} ~ ${midiName(12 * (mk.oct + 1) + 23)}`;
  mkKeys();
  mkRoll();
  mkDroll();
  mkGrid();
}
/** 지금 마디 드럼 그림 (4줄 × 16칸). head = 재생·녹음 중 위치 */
const DROLL_ROWS = [
  [CRASH, '크래시', '#e7b52c'],
  [HAT, '하이햇', '#25b865'],
  [SNARE, '짝', '#3d9bff'],
  [KICK, '쿵', '#ff7a3d'],
];
function mkDroll(head = null) {
  const cv = $('#mk-droll');
  if (!cv || !cv.clientWidth) return;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const w = cv.clientWidth;
  const h = 120;
  if (cv.width !== Math.round(w * dpr)) cv.width = Math.round(w * dpr);
  if (cv.height !== Math.round(h * dpr)) cv.height = Math.round(h * dpr);
  const g = cv.getContext('2d');
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.fillStyle = '#fffaf3';
  g.fillRect(0, 0, w, h);
  const lx = 44;
  const cw = (w - lx) / STEPS_PER_BAR;
  const rh = h / DROLL_ROWS.length;
  g.font = '11px sans-serif';
  g.textBaseline = 'middle';
  DROLL_ROWS.forEach(([, label], r) => {
    g.fillStyle = '#3b2a4a';
    g.fillText(label, 6, r * rh + rh / 2);
  });
  for (let st = 0; st <= STEPS_PER_BAR; st++) {
    g.fillStyle = st % 4 === 0 ? 'rgba(59,42,74,0.35)' : 'rgba(59,42,74,0.1)';
    g.fillRect(lx + Math.round(st * cw) - (st % 4 === 0 ? 1 : 0), 0, st % 4 === 0 ? 2 : 1, h);
  }
  // 고른 칸 (패드를 치면 여기에 들어감)
  if (mk.dsel != null && !drec.on) {
    g.fillStyle = 'rgba(255,47,125,0.16)';
    g.fillRect(lx + mk.dsel * cw, 0, cw, h);
    g.strokeStyle = '#ff2f7d';
    g.lineWidth = 2;
    g.strokeRect(lx + mk.dsel * cw + 1, 1, cw - 2, h - 2);
  }
  const bar = mk.drums[mk.bar] || '';
  [...bar].forEach((ch, st) => {
    const lanes = CHAR_LANES[ch] || [];
    DROLL_ROWS.forEach(([lane, , color], r) => {
      if (!lanes.includes(lane)) return;
      g.fillStyle = color;
      g.beginPath();
      g.arc(lx + (st + 0.5) * cw, r * rh + rh / 2, Math.min(cw, rh) * 0.38, 0, Math.PI * 2);
      g.fill();
    });
  });
  if (head != null && head >= 0) {
    g.fillStyle = '#ff2f7d';
    g.fillRect(lx + head * cw - 1, 0, 3, h);
  }
}
function mkKeys() {
  const box = $('#mk-keys');
  const base = 12 * (mk.oct + 1);
  if (box.dataset.base === String(base)) return;
  box.dataset.base = String(base);
  const whites = [];
  const blacks = [];
  let wi = 0;
  for (let m = base; m < base + 24; m++) {
    const pc = m % 12;
    if ([1, 3, 6, 8, 10].includes(pc)) blacks.push(`<button type="button" class="mk-key black" data-midi="${m}" style="left:calc(${(wi / 14) * 100}% - 3.2%)"></button>`);
    else {
      whites.push(`<button type="button" class="mk-key" data-midi="${m}"><small>${pc === 0 ? midiName(m) : SOLFA[pc]}</small></button>`);
      wi++;
    }
  }
  box.innerHTML = whites.join('') + blacks.join('');
}
/** 지금 마디 멜로디 그림 (가로 16칸, 세로 음높이). head = 재생·녹음 중 위치(칸, 소수) */
function mkRoll(head = null) {
  const cv = $('#mk-roll');
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const w = cv.clientWidth || 320;
  const h = 130;
  if (cv.width !== Math.round(w * dpr)) cv.width = Math.round(w * dpr);
  if (cv.height !== Math.round(h * dpr)) cv.height = Math.round(h * dpr);
  const g = cv.getContext('2d');
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.fillStyle = '#fffaf3';
  g.fillRect(0, 0, w, h);
  const notes = mk.mel[mk.bar] || [];
  // 세로: 이 마디 음들 둘레만 (없으면 건반 범위 가운데). 음이 크게 보이게
  let lo = Infinity;
  let hi = -Infinity;
  for (const n of notes) (lo = Math.min(lo, n.midi)), (hi = Math.max(hi, n.midi));
  if (lo === Infinity) (lo = 12 * (mk.oct + 1) + 5), (hi = lo + 12);
  lo -= 2;
  hi += 2;
  while (hi - lo < 12) (lo--, hi++);
  const rows = hi - lo + 1;
  const cw = w / STEPS_PER_BAR;
  const rh = h / rows;
  for (let m = lo; m <= hi; m++) {
    if ([1, 3, 6, 8, 10].includes(((m % 12) + 12) % 12)) {
      g.fillStyle = 'rgba(59,42,74,0.06)';
      g.fillRect(0, h - (m - lo + 1) * rh, w, rh);
    }
  }
  for (let s = 0; s <= STEPS_PER_BAR; s++) {
    g.fillStyle = s % 4 === 0 ? 'rgba(59,42,74,0.35)' : 'rgba(59,42,74,0.1)';
    g.fillRect(Math.round(s * cw) - (s % 4 === 0 ? 1 : 0), 0, s % 4 === 0 ? 2 : 1, h);
  }
  if (head == null && mk.step) {
    g.fillStyle = 'rgba(255,95,162,0.22)';
    g.fillRect(mk.cur * cw, 0, Math.min(mk.len, STEPS_PER_BAR - mk.cur) * cw, h);
    g.fillStyle = '#ff2f7d';
    g.fillRect(mk.cur * cw, 0, 3, h);
  }
  g.font = '12px sans-serif';
  g.textBaseline = 'middle';
  for (const n of notes) {
    const y = h - (n.midi - lo + 1) * rh;
    g.fillStyle = '#ff8a4c';
    g.strokeStyle = '#3b2a4a';
    g.lineWidth = 1.5;
    g.beginPath();
    if (g.roundRect) g.roundRect(n.step * cw + 1, y + 1, n.len * cw - 2, rh - 2, 4);
    else g.rect(n.step * cw + 1, y + 1, n.len * cw - 2, rh - 2);
    g.fill();
    g.stroke();
    if (n.len * cw > 22 && rh > 11) {
      g.fillStyle = '#3b2a4a';
      g.fillText(SOLFA[n.midi % 12], n.step * cw + 4, y + rh / 2);
    }
  }
  if (head != null) {
    g.fillStyle = '#2f8cff';
    g.fillRect(head * cw - 1, 0, 3, h);
  }
}
function mkGrid() {
  if (!$('#mk-drum-more').open) return;
  const rows = [
    ['C', '크래시'],
    ['K', '킥 (쿵)'],
    ['S', '스네어 (짝)'],
    ['H', '하이햇'],
  ];
  const bar = mk.drums[mk.bar];
  $('#mk-grid').innerHTML = rows
    .map(
      ([k, label]) =>
        `<div class="mk-grow"><span>${label}</span><div class="mk-cells">${[...bar]
          .map((ch, s) => `<button type="button" class="mk-cell${s % 4 === 0 ? ' beat' : ''}" data-step="${s}" data-inst="${k}" aria-pressed="${drumCell(ch)[k]}"></button>`)
          .join('')}</div></div>`
    )
    .join('');
}
const LANE_OF = { K: KICK, S: SNARE, H: HAT, C: CRASH };
function mkDrumTap(step, inst) {
  const bar = [...mk.drums[mk.bar]];
  bar[step] = toggleDrum(bar[step], inst);
  mk.drums[mk.bar] = bar.join('');
  mk.drumsAuto = null;
  if (drumCell(bar[step])[inst]) mkSound(() => audio.playLane(LANE_OF[inst], audio.ctx.currentTime + 0.01));
  mkSave();
  mkRender();
}
/** 소리 내기 (처음엔 소리 엔진을 깨움) */
function mkSound(fn) {
  audio.unlock();
  if (!audio.ctx) return;
  audio.setVolumes({ music: state.settings.music, sfx: state.settings.sfx });
  try {
    fn();
  } catch (e) {
    console.error(e);
  }
}
/** bar 마디의 from 칸부터 len 칸을 비움 (걸쳐 있던 음은 잘라냄) */
function mkClearRange(bar, from, len) {
  const to = from + len;
  const out = [];
  for (const n of mk.mel[bar]) {
    const end = n.step + n.len;
    if (end <= from || n.step >= to) out.push(n);
    else if (n.step < from) out.push({ ...n, len: from - n.step });
    else if (end > to) out.push({ ...n, step: to, len: end - to });
  }
  mk.mel[bar] = out.sort((a, b) => a.step - b.step);
}
/** 전체 칸 번호 at 에 음 넣기 (마디를 넘으면 그 마디 끝에서 자름, 모자란 마디는 만듦) */
function mkPut(at, midi, len) {
  const bar = Math.floor(at / STEPS_PER_BAR);
  if (bar >= MAP_LIMITS.maxBars) return false;
  while (mk.mel.length <= bar) mk.mel.push([]);
  const step = at % STEPS_PER_BAR;
  len = Math.max(1, Math.min(len, STEPS_PER_BAR - step));
  mkClearRange(bar, step, len);
  mk.mel[bar].push({ step, midi, len });
  mk.mel[bar].sort((a, b) => a.step - b.step);
  return true;
}
function mkAdvance(len) {
  mk.cur += len;
  if (mk.cur >= STEPS_PER_BAR) {
    mk.cur = 0;
    if (mk.bar + 1 >= mk.mel.length) {
      if (mk.mel.length >= MAP_LIMITS.maxBars) {
        mk.cur = STEPS_PER_BAR - 1;
        toast(`최대 ${MAP_LIMITS.maxBars}마디까지예요`, 1600);
        return;
      }
      mk.mel.push([]);
    }
    mk.bar++;
  }
}
/** 건반 누름: 녹음 중이면 녹음, 한 칸씩 넣기면 빨간 줄 자리에, 아니면 소리만 */
function mkKeyDown(midi, el) {
  mkSound(() => audio.lead(audio.ctx.currentTime + 0.005, midi, 0.6, audio.musicBus));
  if (rec.on) return recDown(midi, el);
  if (!mk.step) return;
  const len = Math.min(mk.len, STEPS_PER_BAR - mk.cur);
  mkPut(mk.bar * STEPS_PER_BAR + mk.cur, midi, len);
  mkAdvance(len);
  mkFixBars();
  mkRender();
}
function mkRest() {
  const len = Math.min(mk.len, STEPS_PER_BAR - mk.cur);
  mkClearRange(mk.bar, mk.cur, len);
  mkAdvance(len);
  mkFixBars();
  mkRender();
}
/** 한 칸 지우기: 지금 칸 바로 앞 음을 지우고 그 자리로 */
function mkBack() {
  for (let tries = 0; tries < 2; tries++) {
    const notes = mk.mel[mk.bar];
    const prev = notes.filter((n) => n.step < mk.cur || (mk.cur === 0 && n.step === 0)).pop();
    if (prev) {
      notes.splice(notes.indexOf(prev), 1);
      mk.cur = prev.step;
      break;
    }
    if (mk.cur > 0) {
      mk.cur = 0;
      break;
    }
    if (mk.bar === 0) break;
    mk.bar--;
    mk.cur = STEPS_PER_BAR;
  }
  mk.cur = Math.min(mk.cur, STEPS_PER_BAR - 1);
  mkFixBars();
  mkRender();
}
function mkBarOp(op) {
  const b = mk.bar;
  mkSnap();
  if (op === 'add' || op === 'copy') {
    if (mk.mel.length >= MAP_LIMITS.maxBars) return toast(`최대 ${MAP_LIMITS.maxBars}마디까지예요`, 1600);
    mk.mel.splice(b + 1, 0, op === 'copy' ? mk.mel[b].map((n) => ({ ...n })) : []);
    mk.drums.splice(b + 1, 0, op === 'copy' ? mk.drums[b] : 'K...S...K...S...');
    for (const k of ['prog', 'songDrums']) if (Array.isArray(mk[k]) && mk[k].length === mk.mel.length - 1) mk[k].splice(b + 1, 0, mk[k][b]);
    if (Array.isArray(mk.tl) && mk.tl.length === mk.mel.length - 1) mk.tl.splice(b + 1, 0, op === 'copy' ? mk.tl[b] : TL_EMPTY);
    mk.bar = b + 1;
    mk.cur = 0;
    if (op === 'copy') toast('마디를 복사해서 뒤에 넣었어요', 1400);
  } else if (op === 'clear') {
    mk.mel[b] = [];
    mk.cur = 0;
  } else if (op === 'del') {
    if (mk.mel.length <= MAP_LIMITS.minBars) return toast(`${MAP_LIMITS.minBars}마디는 있어야 해요`, 1400);
    mk.mel.splice(b, 1);
    mk.drums.splice(b, 1);
    for (const k of ['prog', 'songDrums', 'tl']) if (Array.isArray(mk[k]) && mk[k].length === mk.mel.length + 1) mk[k].splice(b, 1);
  }
  mkFixBars();
  mkRender();
}

// ----- ▶ 처음부터 듣기 (멜로디 + 화음 + 드럼, 조금씩 앞서 예약) -----
const mkp = { bus: null, raf: 0, t0: 0, sd: 0, next: 0, steps: 0, prog: null };
function mkStopPlay() {
  if (!mkp.bus) return;
  const b = mkp.bus;
  mkp.bus = null;
  mkp.sp = null;
  cancelAnimationFrame(mkp.raf);
  try {
    b.gain.setTargetAtTime(0, audio.ctx.currentTime, 0.03);
    setTimeout(() => b.disconnect(), 400);
  } catch {}
  $('#mk-play-label').textContent = '처음부터 듣기';
  $('#mk-play [data-icon]').innerHTML = icon('play');
  $('#mk-play').classList.remove('playing');
  mkBarText();
  mkRoll();
  mkDroll();
}
/** from = 시작 마디 (0 = 처음부터, 유저 건의 11-22 '해당 마디부터 재생') */
/**
 * 🎻 미리듣기도 게임과 똑같은 반주로 (2026-11-28 사용자 '받은 파일이랑 게임에서 만든 거랑 너무 달라, 없는 악기가 많아')
 *   지금 맵을 게임 레벨로 만들어 SongPlayer(오케스트라 편성·베이스·높은 줄·드럼)를 bus 에 연결. 맵이 아직 안 되면(음이 너무 적음) null → 예전 가벼운 미리듣기
 */
function mkPreviewPlayer(bus) {
  if (mkDrumOnly()) return null;
  const raw = { name: mk.name || '미리듣기', bpm: mk.bpm, bars: mk.drums, melody: mk.mel.map(barToMelody), prog: mkProg() };
  if (Array.isArray(mk.low) && mk.low.length === mk.mel.length) raw.low = mk.low.map(barToMelody);
  if (Array.isArray(mk.hi) && mk.hi.length === mk.mel.length) raw.hi = mk.hi.map(barToMelody);
  let sp = null;
  try {
    const map = cleanMap(raw);
    if (!map) return null;
    sp = new SongPlayer(audio, mapLevel(map), 0, { autoChart: true });
    for (const b of [sp.bus, sp.drumBus]) {
      b.disconnect();
      b.connect(bus);
    }
  } catch (e) {
    console.warn('mk preview', e);
    return null;
  }
  return sp;
}
function mkPlayToggle(from = 0) {
  if (mkp.bus) return mkStopPlay();
  from = Math.max(0, Math.min(mk.mel.length - 1, from | 0));
  if (rec.on) recStop();
  if (drec.on) drecStop();
  // 오케스트라 소리를 아직 안 받았으면 받고 나서 (게임과 같은 소리로 들리게)
  if (audio.orchOn && !audio.orch && !mkp.orchTried) {
    mkp.orchTried = true;
    audio.unlock();
    $('#mk-play-label').textContent = '악기 소리 받는 중…';
    audio
      .loadOrch()
      .catch(() => {})
      .then(() => {
        $('#mk-play-label').textContent = '처음부터 듣기';
        if (!mkp.bus) mkPlayToggle(from);
      });
    return;
  }
  mkSound(() => {
    const ctx = audio.ctx;
    const bus = ctx.createGain();
    bus.connect(audio.musicBus);
    mkp.bus = bus;
    mkp.sp = mkPreviewPlayer(bus);
    mkp.sd = 15 / mk.bpm;
    mkp.next = from * STEPS_PER_BAR;
    mkp.t0 = ctx.currentTime + 0.15 - mkp.next * mkp.sd;
    mkp.steps = mk.mel.length * STEPS_PER_BAR;
    mkp.prog = mkProg();
    $('#mk-play-label').textContent = '멈춤';
    $('#mk-play [data-icon]').innerHTML = icon('pause');
    $('#mk-play').classList.add('playing');
    $('#mk-play-bar').textContent = '■ 멈춤';
    const tick = () => {
      if (mkp.bus !== bus) return;
      const now = ctx.currentTime;
      // 0.3초 앞까지 예약
      while (mkp.next < mkp.steps && mkp.t0 + mkp.next * mkp.sd < now + 0.3) {
        if (mkp.sp) mkp.sp.scheduleStep(mkp.next + COUNT_IN_BARS * STEPS_PER_BAR, mkp.t0 + mkp.next * mkp.sd);
        else mkPlayStep(mkp.next, mkp.t0 + mkp.next * mkp.sd, bus, mkp.prog, mkp.sd, true);
        mkp.next++;
      }
      const pos = (now - mkp.t0) / mkp.sd;
      if (pos >= mkp.steps + 4) return mkStopPlay();
      const bar = Math.max(0, Math.min(mk.mel.length - 1, Math.floor(pos / STEPS_PER_BAR)));
      if (bar !== mk.bar) {
        mk.bar = bar;
        mkBarText();
        mkGrid();
      }
      const head = pos < 0 ? 0 : Math.min(STEPS_PER_BAR, pos - bar * STEPS_PER_BAR);
      mkRoll(head);
      mkDroll(head);
      mkp.raf = requestAnimationFrame(tick);
    };
    tick();
  });
}
function mkPlayStep(i, t, bus, prog, sd, drums) {
  const b = Math.floor(i / STEPS_PER_BAR);
  const s = i % STEPS_PER_BAR;
  for (const n of mk.mel[b] || []) if (n.step === s) audio.lead(t, n.midi, n.len * sd * 0.92, bus);
  if (mkDrumOnly()) {
    // 🥁 드럼만: 반주 없이 드럼만 (녹음 중엔 똑딱 소리만)
    if (drums) for (const l of CHAR_LANES[(mk.drums[b] || '')[s]] || []) audio.playLane(l, t, bus);
    return;
  }
  const parts = (prog[b] || 'C').split(' ');
  const partLen = STEPS_PER_BAR / parts.length;
  if (s % partLen === 0) {
    const ch = parseChord(parts[s / partLen]);
    if (!mk.low) audio.bass(t, ch.root - 24, partLen * sd * 0.9, bus);
    if (s % 8 === 0 || partLen === 8) audio.pluck(t, ch.notes, partLen * sd * 0.8, bus, 0.5);
  }
  // 🎹 왼손(악보 아래 줄)
  if (mk.low) for (const n of mk.low[b] || []) if (n.step === s) {
    if (audio.piano) audio.pianoNote(t, n.midi, Math.max(0.2, n.len * sd * 0.95), 0.8, bus);
    else audio.bass(t, n.midi, n.len * sd * 0.9, bus);
  }
  // 🎻 높은 줄
  if (mk.hi) for (const n of mk.hi[b] || []) if (n.step === s) audio.stringNote(t, n.midi, Math.max(0.15, n.len * sd * 0.95), bus);
  if (drums) for (const l of CHAR_LANES[(mk.drums[b] || '')[s]] || []) audio.playLane(l, t, bus);
}

// ----- 🥁 드럼 직접 쳐서 만들기 (멜로디를 틀어 주고 패드를 치면 그 자리에 노트) -----
//   치는 동안 마디가 늘어남 (최대 64). 「겹쳐 치기」면 지금 드럼을 두고 더함
const drec = { on: false, bus: null, t0: 0, sd: 0, startBar: 0, next: 0, raf: 0, prog: null, q: 2, bar: -1, grow: true, from: '0', over: false };
const mkDrumOnly = () => !mk.mel.some((b) => b.length);
/** 녹음 중 bar 마디가 있게 (grow 면 늘림). 못 넣으면 false */
function drecHasBar(bar) {
  if (bar < mk.mel.length) return true;
  if (!drec.grow || bar >= MAP_LIMITS.maxBars) return false;
  while (mk.mel.length <= bar) {
    mk.mel.push([]);
    mk.drums.push('................');
  }
  return true;
}
function drecToggle() {
  if (drec.on) return drecStop();
  mkStopPlay();
  recStop();
  mkSound(() => {
    const ctx = audio.ctx;
    drec.from = $('#mk-drec-from').value;
    drec.over = $('#mk-drec-over').checked;
    drec.grow = true;
    if (drec.from === 'end') {
      // 드럼이 마지막으로 들어 있는 마디 뒤부터 (자동 드럼이면 맨 끝 뒤)
      const last = mk.drums.reduce((m, d, i) => (/[^.]/.test(d) ? i : m), -1);
      drec.startBar = mk.drumsAuto ? mk.mel.length : last + 1;
      if (drec.startBar >= MAP_LIMITS.maxBars) return toast(`최대 ${MAP_LIMITS.maxBars}마디까지예요`, 1600);
    } else drec.startBar = drec.from === 'bar' ? mk.bar : 0;
    mkSnap();
    // 멜로디 없이 처음부터 새로 치면 마디 수도 친 만큼
    if (drec.from === '0' && !drec.over && mkDrumOnly()) {
      mk.mel = [[], []];
      mk.drums = ['................', '................'];
    }
    drec.q = Number($('#mk-drec-q').value) || 2;
    drec.bus = ctx.createGain();
    drec.bus.connect(audio.musicBus);
    drec.sd = 15 / mk.bpm;
    drec.prog = mkProg();
    // 똑딱 한 마디 뒤부터
    drec.t0 = ctx.currentTime + 0.2 + STEPS_PER_BAR * drec.sd;
    drec.next = -STEPS_PER_BAR;
    drec.bar = -1;
    drec.on = true;
    mk.dsel = null;
    mk.drumsAuto = null;
    mk.bar = drec.startBar;
    while (mk.mel.length <= mk.bar) mk.mel.push([]), mk.drums.push('................');
    mkRender();
    $('#mk-drec-btn').classList.add('on');
    $('#mk-drec-label').textContent = '멈춤';
    $('#mk-pads').scrollIntoView({ behavior: 'smooth', block: 'center' });
    const end = mk.mel.length * STEPS_PER_BAR;
    const tick = () => {
      if (!drec.on) return;
      const now = ctx.currentTime;
      while (drec.t0 + drec.next * drec.sd < now + 0.25) {
        const t = drec.t0 + drec.next * drec.sd;
        const at = drec.startBar * STEPS_PER_BAR + drec.next;
        if (drec.next % 4 === 0) audio.click(t, drec.next % STEPS_PER_BAR === 0, drec.bus);
        // 겹쳐 치기면 지금 드럼도 같이 (멜로디는 늘 같이)
        if (drec.next >= 0 && at < end) mkPlayStep(at, t, drec.bus, drec.prog, drec.sd, drec.over);
        drec.next++;
      }
      const pos = (now - drec.t0) / drec.sd;
      if (pos < 0) $('#mk-drec-msg').textContent = `준비… ${Math.ceil(-pos / 4)}`;
      else {
        const bar = drec.startBar + Math.floor(pos / STEPS_PER_BAR);
        if (!drecHasBar(bar)) return drecStop();
        if (bar > drec.bar) {
          // 지나가는 마디는 새로 침 (겹쳐 치기면 그대로 두고 더함)
          drec.bar = bar;
          if (!drec.over) mk.drums[bar] = '................';
        }
        if (bar !== mk.bar) {
          mk.bar = bar;
          mkBarText();
          mkGrid();
        }
        $('#mk-drec-msg').textContent = `● 드럼 녹음 중 · ${bar + 1}마디 (다 치면 「멈춤」)`;
        const head = pos - (bar - drec.startBar) * STEPS_PER_BAR;
        mkDroll(head);
      }
      drec.raf = requestAnimationFrame(tick);
    };
    tick();
  });
}
/** 패드 침: 소리는 바로, 녹음 중이면 가까운 칸에 노트 */
function padHit(inst) {
  mkSound(() => audio.playLane(LANE_OF[inst], audio.ctx.currentTime + 0.003));
  if (!drec.on) {
    // 아래 칸을 골라 뒀으면 그 칸에 노트
    if (mk.dsel == null || !mk.drums[mk.bar]) return;
    const cells = [...mk.drums[mk.bar]];
    if (drumCell(cells[mk.dsel])[inst]) return;
    cells[mk.dsel] = toggleDrum(cells[mk.dsel], inst);
    mk.drums[mk.bar] = cells.join('');
    mk.drumsAuto = null;
    mkSave();
    mkRender();
    return;
  }
  const pos = (audio.heardTime(performance.now()) - (state.settings.offsetMs || 0) / 1000 - drec.t0) / drec.sd;
  const q = Math.round(pos / drec.q) * drec.q;
  if (q < 0) return;
  const at = drec.startBar * STEPS_PER_BAR + q;
  const bar = Math.floor(at / STEPS_PER_BAR);
  if (!drecHasBar(bar)) return;
  // 다음 마디 첫 칸으로 반올림됐는데 그 마디가 아직 안 지워졌으면 지금 지움
  if (bar > drec.bar) {
    drec.bar = bar;
    if (!drec.over) mk.drums[bar] = '................';
  }
  const cells = [...mk.drums[bar]];
  const s = at % STEPS_PER_BAR;
  if (!drumCell(cells[s])[inst]) cells[s] = toggleDrum(cells[s], inst);
  mk.drums[bar] = cells.join('');
  if (bar === mk.bar) mkGrid();
  $('#mk-tab-drum').textContent = `노트 ${mkDrumNotes()}개`;
}
function drecStop() {
  if (!drec.on) return;
  drec.on = false;
  cancelAnimationFrame(drec.raf);
  try {
    const b = drec.bus;
    b.gain.setTargetAtTime(0, audio.ctx.currentTime, 0.02);
    setTimeout(() => b.disconnect(), 300);
  } catch {}
  $('#mk-drec-btn').classList.remove('on');
  $('#mk-drec-label').textContent = '드럼 녹음';
  if (drec.grow) {
    // 늘린 마디 중 끝에 빈 마디(드럼·멜로디 다 없음)는 뺌
    while (mk.mel.length > MAP_LIMITS.minBars && !mk.mel[mk.mel.length - 1].length && !/[^.]/.test(mk.drums[mk.drums.length - 1])) {
      mk.mel.pop();
      mk.drums.pop();
    }
    // 멜로디 없이 처음부터 쳤으면 앞쪽 빈 마디(치기 전에 기다린 것)도 뺌
    while (drec.from === '0' && !drec.over && mkDrumOnly() && mk.drums.length > MAP_LIMITS.minBars && !/[^.]/.test(mk.drums[0])) {
      mk.mel.shift();
      mk.drums.shift();
    }
    mk.bar = Math.min(mk.bar, mk.mel.length - 1);
  }
  let n = 0;
  for (const b of mk.drums) for (const c of b) n += (CHAR_LANES[c] || []).length;
  $('#mk-drec-msg').textContent = n >= MAP_LIMITS.minNotes ? `드럼 노트 ${n}개! 「처음부터 듣기」로 들어 보고, 🎹 멜로디 탭에서 피아노를 얹어 보세요` : '노트가 너무 적어요. 똑딱 소리에 맞춰 패드를 더 쳐 주세요';
  mkSave();
  mkRender();
}

// ----- ● 건반 쳐서 녹음 (똑딱 소리에 맞춰 치면 16분·8분음표에 맞춰 넣음) -----
// 11-22 유저 건의 '음을 자세하게 인식 안 해' → 8분 고정이던 걸 고를 수 있게 (기본 16분)
const rec = { q: 1, on: false, bus: null, t0: 0, sd: 0, startBar: 0, next: -STEPS_PER_BAR, raf: 0, down: new Map(), last: null, maxStep: 0 };
function recToggle() {
  if (rec.on) return recStop();
  mkStopPlay();
  drecStop();
  mkSound(() => {
    const ctx = audio.ctx;
    const from = $('#mk-rec-from').value;
    const lastBar = mk.mel.reduce((m, bar, i) => (bar.length ? i : m), -1);
    rec.startBar = from === 'bar' ? mk.bar : from === 'end' ? lastBar + 1 : 0;
    if (rec.startBar >= MAP_LIMITS.maxBars) return toast(`최대 ${MAP_LIMITS.maxBars}마디까지예요`, 1600);
    if (from === '0' && mk.mel.some((b) => b.length) && !confirm('처음부터 다시 녹음할까요? 지금 멜로디는 지워져요 (↩ 되돌리기 가능)')) return;
    mkSnap();
    if (from === '0') mk.mel = mk.mel.map(() => []);
    rec.drums = $('#mk-rec-drums').checked;
    rec.q = Number($('#mk-rec-q').value) || 1;
    rec.bus = ctx.createGain();
    rec.bus.connect(audio.musicBus);
    rec.sd = 15 / mk.bpm;
    // 똑딱 한 마디 뒤부터 녹음
    rec.t0 = ctx.currentTime + 0.2 + STEPS_PER_BAR * rec.sd;
    rec.next = -STEPS_PER_BAR;
    rec.down.clear();
    rec.last = null;
    rec.maxStep = 0;
    rec.on = true;
    mk.bar = rec.startBar;
    while (mk.mel.length <= mk.bar) mk.mel.push([]);
    mkFixBars();
    mkRender();
    $('#mk-rec').classList.add('on');
    $('#mk-rec-label').textContent = '멈춤';
    const tick = () => {
      if (!rec.on) return;
      const now = ctx.currentTime;
      while (rec.t0 + rec.next * rec.sd < now + 0.25) {
        const t = rec.t0 + rec.next * rec.sd;
        if (rec.next % 4 === 0) audio.click(t, rec.next % STEPS_PER_BAR === 0, rec.bus);
        // 🥁 만든 드럼 위에 피아노 얹기: 드럼 같이 틀기
        if (rec.drums && rec.next >= 0) {
          const at = rec.startBar * STEPS_PER_BAR + rec.next;
          const d = mk.drums[Math.floor(at / STEPS_PER_BAR)];
          if (d) for (const l of CHAR_LANES[d[at % STEPS_PER_BAR]] || []) audio.playLane(l, t, rec.bus);
        }
        rec.next++;
      }
      const pos = (now - rec.t0) / rec.sd;
      if (pos < 0) $('#mk-rec-msg').textContent = `준비… ${Math.ceil(-pos / 4)}`;
      else {
        const bar = rec.startBar + Math.floor(pos / STEPS_PER_BAR);
        if (bar >= MAP_LIMITS.maxBars) return recStop();
        $('#mk-rec-msg').textContent = `● 녹음 중 · ${bar + 1}마디 (다 치면 「멈춤」)`;
        if (bar !== mk.bar) {
          while (mk.mel.length <= bar) mk.mel.push([]);
          mk.bar = bar;
          // 녹음이 지나가는 마디의 예전 음은 비움 (덮어쓰기)
          if (from !== '0') mk.mel[bar] = [];
          mkBarText();
        }
        mkRoll(pos - (mk.bar - rec.startBar) * STEPS_PER_BAR);
      }
      rec.raf = requestAnimationFrame(tick);
    };
    if (from !== '0') mk.mel[rec.startBar] = [];
    tick();
  });
}
/** 녹음 기준 칸 위치 (소수). 박자 보정값만큼 당김 */
const recPos = () => (audio.heardTime(performance.now()) - (state.settings.offsetMs || 0) / 1000 - rec.t0) / rec.sd;
function recDown(midi, el) {
  const pos = recPos();
  if (pos < -rec.q) return;
  const q = Math.max(0, Math.round(pos / rec.q) * rec.q);
  const at = rec.startBar * STEPS_PER_BAR + q;
  // 앞 음이 아직 눌려 있으면 여기서 끊김 (한 번에 한 음)
  if (rec.last && rec.last.at < at && rec.last.open) rec.last.len = Math.max(rec.q, at - rec.last.at);
  const note = { at, midi, len: rec.q * 2, open: true };
  rec.last = note;
  rec.down.set(el || midi, { note, pos });
  mkPut(at, midi, note.len);
  rec.maxStep = Math.max(rec.maxStep, at + rec.q);
  mkRoll(pos - (mk.bar - rec.startBar) * STEPS_PER_BAR);
}
function recUp(key) {
  const d = rec.down.get(key);
  if (!d) return;
  rec.down.delete(key);
  const n = d.note;
  if (!n.open) return;
  n.open = false;
  const held = recPos() - d.pos;
  const len = Math.max(rec.q, Math.round(held / rec.q) * rec.q);
  if (rec.last === n || len < n.len) {
    n.len = len;
    // 다시 넣기 (길이만 바뀜)
    const bar = Math.floor(n.at / STEPS_PER_BAR);
    const step = n.at % STEPS_PER_BAR;
    const same = (mk.mel[bar] || []).find((x) => x.step === step && x.midi === n.midi);
    if (same) {
      mk.mel[bar].splice(mk.mel[bar].indexOf(same), 1);
      mkPut(n.at, n.midi, len);
    }
  }
}
function recStop() {
  if (!rec.on) return;
  rec.on = false;
  cancelAnimationFrame(rec.raf);
  try {
    const b = rec.bus;
    b.gain.setTargetAtTime(0, audio.ctx.currentTime, 0.02);
    setTimeout(() => b.disconnect(), 300);
  } catch {}
  $('#mk-rec').classList.remove('on');
  $('#mk-rec-label').textContent = '녹음';
  // 처음부터 녹음했으면 친 데까지만 남김
  const lastBar = mk.mel.reduce((m, bar, i) => (bar.length ? i : m), -1);
  // (내가 친 드럼이 더 길면 드럼 끝까지는 남김)
  const lastDrum = mk.drumsAuto ? -1 : mk.drums.reduce((m, d, i) => (/[^.]/.test(d) ? i : m), -1);
  if ($('#mk-rec-from').value === '0' && lastBar >= 0) mk.mel.length = Math.max(MAP_LIMITS.minBars, lastBar + 1, lastDrum + 1);
  const n = mk.mel.reduce((a, b) => a + b.length, 0);
  $('#mk-rec-msg').textContent = n ? `녹음했어요! 「처음부터 듣기」로 드럼이랑 같이 들어 보세요` : '음이 안 들어갔어요. 똑딱 소리에 맞춰 건반을 눌러 보세요';
  // 드럼을 아직 안 쳤으면(다 비었으면) 자동 드럼
  if (!mk.drumsAuto && !mkDrumNotes()) mk.drumsAuto = 'easy';
  mk.bar = Math.min(mk.bar, mk.mel.length - 1);
  mkFixBars();
  mkRender();
}

function mkMap(strict = true) {
  mk.name = $('#mk-name').value.trim();
  mkSave();
  const raw = { name: mk.name || (strict ? '' : '내 맵'), bpm: mk.bpm, bars: mk.drums, melody: mk.mel.map(barToMelody), prog: mkProg() };
  if (Array.isArray(mk.low) && mk.low.length === mk.mel.length) raw.low = mk.low.map(barToMelody);
  if (Array.isArray(mk.hi) && mk.hi.length === mk.mel.length) raw.hi = mk.hi.map(barToMelody);
  if (mk.deco) raw.deco = mk.deco;
  // 🎹 타일 맵: 드럼 칸은 자동으로 채워 둠(맵 모양을 같게), 치는 건 멜로디
  if (mk.kind === 'tiles') {
    raw.kind = 'tiles';
    raw.tdiff = mk.tdiff || 2;
    if (mk.tsync !== false) raw.tsync = true;
    if (mk.tl) raw.tl = mk.tl;
    if (mkDrumNotes() < MAP_LIMITS.minNotes) raw.bars = autoDrums(mk.mel, 'easy');
  }
  const map = cleanMap(raw);
  if (map) return map;
  if (!raw.name) toast('곡 이름을 적어 주세요', 1800);
  else if (mk.kind === 'tiles') toast(mk.tl ? '타일이 너무 적어요. ✍ 타일 놓기에서 8개 넘게 놓아 주세요' : '멜로디 음이 너무 적어요. 🎹 멜로디에서 8개 넘게 넣어 주세요', 2400);
  else toast('드럼 노트가 너무 적어요. ② 드럼에서 더 넣어 주세요', 2400);
  return null;
}
async function mkPlay(auto) {
  mkStopPlay();
  recStop();
  drecStop();
  const map = mkMap(false);
  if (!map) return;
  if (map.kind === 'tiles') {
    um.top = null;
    return tilePlay(0, { map: { id: null, name: map.name, by: state.me && state.me.player ? state.me.player.username : '', data: map, from: 'make' } });
  }
  um.level = mapLevel(map, { id: UM_ID, by: state.me && state.me.player ? state.me.player.username : '' });
  um.from = 'make';
  um.wasAuto = auto && !state.auto;
  if (auto) state.auto = true;
  await startLevel(UM_ID);
}
async function mkUpload() {
  mkStopPlay();
  recStop();
  drecStop();
  const map = mkMap(true);
  if (!map) {
    if (!mk.name) $('#mk-name').focus();
    return;
  }
  if (!state.api.mapUpload) return toast('지금은 서버에 연결이 안 돼서 못 올려요', 2200);
  if (!confirm(`「${map.name}」 맵을 올릴까요? 올리면 누구나 칠 수 있어요`)) return;
  try {
    await state.api.mapUpload(map);
    toast('올렸어요! 유저 맵 「새 맵」에 떠요', 2400);
    um.sort = 'new';
    um.list = null;
    openMaps();
    loadMaps(true);
  } catch (e) {
    const err = e.data && e.data.error;
    toast(
      err === 'too_many_maps' ? '맵은 하루 10개까지 올릴 수 있어요' : e.status === 403 ? '팔로워 인증을 하면 올릴 수 있어요' : err === 'bad_map' ? '맵에 이상한 데가 있어요. 다시 확인해 주세요' : '못 올렸어요. 잠시 뒤 다시 해 보세요',
      2600
    );
  }
}
function mkNew() {
  if (!confirm('지금 만들던 맵을 지우고 새로 시작할까요?')) return;
  mkStopPlay();
  recStop();
  drecStop();
  mkSnap();
  mk = newDraft();
  $('#mk-name').value = '';
  $('#mk-step').checked = false;
  mkSave();
  mkRender();
}

// ----- 🎵 노래 파일에서 음 따기 -----
const mkf = { url: null, buf: null, mono: null, name: '', busy: false };
async function mkPickFile(file) {
  if (mkf.busy) return;
  if (mkf.url) URL.revokeObjectURL(mkf.url);
  mkf.url = URL.createObjectURL(file);
  mkf.name = file.name.replace(/\.[^.]+$/, '').slice(0, 30);
  mkf.buf = mkf.mono = null;
  $('#mk-file-opts').hidden = true;
  mkf.busy = true;
  audio.unlock();
  const buf = await openTrackFile(mkf.url, file, (t, mb) => ($('#mk-file-status').textContent = `노래 여는 중… ${t}초 (파일 ${fmtMb(mb)})`));
  mkf.busy = false;
  if (!buf) {
    $('#mk-file-status').innerHTML =
      '이 영상은 한 번 재생하면서 소리를 읽어야 해요 (<b>영상 길이만큼</b> 걸려요, 소리는 안 나요).' +
      '<button class="btn btn-hot my-cap" type="button" data-action="mk-capture">영상 소리 읽기</button>';
    return;
  }
  mkFileLoaded(buf);
}
async function mkCapture() {
  if (!mkf.url || mkf.busy) return;
  mkf.busy = true;
  audio.unlock();
  const buf = await captureMediaAudio(mkf.url, (t, d) => ($('#mk-file-status').textContent = capText(t, d)), 180, true);
  mkf.busy = false;
  mkFileLoaded(buf);
}
const mmss = (x) => `${Math.floor(x / 60)}:${String(Math.floor(x % 60)).padStart(2, '0')}`;
function mkFileLoaded(buf) {
  if (!buf || buf.duration < 6) {
    $('#mk-file-status').textContent = buf ? '노래가 너무 짧아요' : '소리를 못 읽었어요. 소리가 들어 있는 mp3·m4a·mp4 로 해 보세요';
    return;
  }
  mkf.buf = buf;
  mkf.mono = monoOf(buf);
  $('#mk-file-status').innerHTML =
    `<b>${escapeHtml(mkf.name)}</b> · ${mmss(buf.duration)}` +
    (buf.partial ? `<br>⚠️ 영상 ${mmss(buf.partial)} 중 ${mmss(buf.duration)}까지만 읽혔어요. 끝까지 따려면 다시 골라서 읽는 동안 화면을 켜 두세요` : '');
  $('#mk-file-opts').hidden = false;
}
async function mkTranscribe() {
  const buf = mkf.buf;
  if (!buf || mkf.busy) return;
  const sr = buf.sampleRate;
  const st = $('#mk-file-status');
  const s0 = soundStart(mkf.mono, sr);
  const pick = parseTime($('#mk-file-start').value);
  const from = Math.max(0, Math.min(buf.duration - 4, pick ?? s0));
  const lenSel = $('#mk-file-len').value;
  const want = lenSel === 'all' ? MAP_LIMITS.maxBars : Number(lenSel) || 16;
  // 박: 고른 데부터 노래 끝까지(최대 2분)를 다 보고 찾음 → 긴 곡도 뒤에서 박이 안 밀림
  const bStart = Math.max(0, Math.min(from + 2, buf.duration - 12));
  const r = detectBeat(mkf.mono, sr, { start: bStart, dur: Math.max(24, Math.min(120, buf.duration - bStart)) });
  if (!r) {
    st.textContent = '박자를 못 찾았어요. 박이 뚜렷한 노래로 해 보세요';
    return;
  }
  let bpm = r.bpm;
  while (bpm > MAP_LIMITS.maxBpm) bpm /= 2;
  while (bpm < MAP_LIMITS.minBpm) bpm *= 2;
  const beat = 60 / bpm;
  // 고른 시각 바로 뒤의 박부터 (첫 소리가 박보다 살짝 늦게 잡혀도 그 박부터)
  const k = Math.ceil((from - r.firstBeat) / beat - 0.3);
  const first = r.firstBeat + k * beat;
  const avail = Math.floor((buf.duration - first) / (beat * 4));
  if (avail < MAP_LIMITS.minBars) {
    st.textContent = `시작 뒤로 노래가 ${Math.max(0, Math.floor(buf.duration - first))}초밖에 없어요. 시작을 앞으로 당겨 주세요`;
    return;
  }
  const bars = Math.min(want, MAP_LIMITS.maxBars, avail);
  // 🎤 먼저 목소리만 골라냄 (vocalsep.js, 폰 안에서). 고른 구간 앞뒤 1초만. 안 되면(옛 폰 등) 원래 소리로만
  const a0 = Math.max(0, Math.floor((first - 1) * sr));
  const a1 = Math.min(buf.length, Math.ceil((first + bars * 4 * beat + 1) * sr));
  const Lc = (buf.numberOfChannels > 1 ? buf.getChannelData(0) : mkf.mono).subarray(a0, a1);
  const Rc = (buf.numberOfChannels > 1 ? buf.getChannelData(1) : mkf.mono).subarray(a0, a1);
  const btn = $('#mk-transcribe');
  mkf.busy = true;
  btn.disabled = true;
  let t = null;
  try {
    let v = null;
    try {
      v = await separateVocals(Lc, Rc, sr, (stage, p) => {
        st.textContent = stage === 'model' ? `목소리 골라내는 준비… ${Math.round(p * 100)}% (처음 한 번만 받아요, 약 30MB)` : `목소리·반주 나누는 중… ${Math.round(p * 100)}%`;
      });
    } catch (e) {
      console.warn('vocalsep', e);
      toast('이 폰에선 목소리 골라내기가 안 돼서 그냥 따요', 2200);
    }
    // 🎹 반주 악기 음 (Basic Pitch, 228KB) — 목소리 없는 곳·연주곡의 멜로디
    let inst = null;
    try {
      // 노래가 있는 곡이면 목소리를 뺀 반주만 들음 → 목소리 배음을 악기로 착각 안 하고 높은 악기 줄(바이올린 등)이 또렷 (2026-11-28)
      const isr = v ? v.sr : sr;
      const L2 = v && v.sr !== sr ? resample(Lc, sr) : Lc;
      const R2 = v && v.sr !== sr ? resample(Rc, sr) : Rc;
      const mono = new Float32Array(L2.length);
      for (let i = 0; i < mono.length; i++) mono[i] = (L2[i] + R2[i]) * 0.5;
      if (v) {
        let ev = 0;
        let em = 0;
        for (let i = 0; i < mono.length; i += 4) {
          const x = ((v.L[i] || 0) + (v.R[i] || 0)) * 0.5;
          ev += x * x;
          em += mono[i] * mono[i];
        }
        if (Math.sqrt(ev / (em + 1e-12)) >= 0.12) for (let i = 0; i < mono.length; i++) mono[i] -= ((v.L[i] || 0) + (v.R[i] || 0)) * 0.5;
      }
      inst = await instrumentNotes(mono, isr, (stage, p) => (st.textContent = stage === 'model' ? '악기 음 듣는 준비…' : `악기 음 듣는 중… ${Math.round(p * 100)}%`));
    } catch (e) {
      console.warn('instnotes', e);
    }
    st.textContent = '멜로디·코드·드럼 따는 중…';
    await new Promise((res) => setTimeout(res, 40));
    // 목소리를 골랐으면 같은 빠르기(44.1kHz)로 맞춰서
    const mix = v && v.sr !== sr ? [resample(Lc, sr), resample(Rc, sr)] : [Lc, Rc];
    t = transcribeSong({
      mix,
      voc: v ? [v.L, v.R] : null,
      sr: v ? v.sr : sr,
      firstBeat: first - a0 / sr,
      bpm,
      bars,
      grid: $('#mk-file-clean').value === 'fine' ? 1 : 2,
      inst,
    });
  } catch (e) {
    console.warn('transcribe', e);
  } finally {
    mkf.busy = false;
    btn.disabled = false;
  }
  if (!t || t.found < 4) {
    st.textContent = '음을 거의 못 땄어요. 멜로디가 또렷한 구간으로 해 보세요';
    return;
  }
  // confirm() 은 앱 안 브라우저에서 안 뜰 수 있어서 묻지 않음 (↩ 되돌리기 가능)
  mkSnap();
  mk.mel = t.bars;
  mk.low = Array.isArray(t.low) && t.low.length === bars ? t.low : null; // 🎸 노래에서 딴 베이스 줄 (없으면 자동 베이스)
  mk.hi = Array.isArray(t.hi) && t.hi.length === bars ? t.hi : null; // 🎻 노래에서 딴 높은 악기 줄 (바이올린으로)
  mk.bpm = Math.round(bpm);
  // 코드·드럼도 노래에서 (곡의 진짜 코드 · 곡의 쿵짝 자리)
  mk.prog = Array.isArray(t.prog) && t.prog.length === bars ? t.prog : null;
  if (Array.isArray(t.drums) && t.drums.length === bars) {
    mk.songDrums = t.drums;
    mk.drumsAuto = 'song';
  } else {
    mk.songDrums = null;
    mk.drumsAuto = 'normal';
  }
  mk.bar = 0;
  mk.cur = 0;
  // 화면 녹화·사진첩 파일 이름(ScreenRecording_…, IMG_1234)은 곡 이름으로 안 씀
  if (!$('#mk-name').value.trim() && !/^(screen|rpreplay|img|vid|video|audio|record|녹음|화면|\d)/i.test(mkf.name) && !/\d{4}/.test(mkf.name)) $('#mk-name').value = mkf.name;
  mk.name = $('#mk-name').value.trim();
  mkFixBars();
  mkRender();
  const sec = Math.round((bars * 4 * 60) / bpm);
  st.innerHTML =
    `<b>${bars}마디</b>(약 ${mmss(sec)})에서 음 <b>${t.found}개</b>를 땄어요 · ${mk.bpm} BPM` +
    `<br>${t.vocalRatio < 0.12 ? '목소리가 거의 없는 곡이라 악기 멜로디를 땄어요' : t.leadShare > 0.05 ? '노래 부분은 목소리, 전주·간주는 악기 멜로디를 땄어요' : '목소리 멜로디를 땄어요'}` +
    ([mk.prog && '코드', mk.low && '베이스', mk.hi && '높은 악기', mk.drumsAuto === 'song' && '드럼'].filter(Boolean).join('·') ? `<br>${[mk.prog && '코드', mk.low && '베이스', mk.hi && '높은 악기', mk.drumsAuto === 'song' && '드럼'].filter(Boolean).join('·')}도 노래에서 땄어요` : '') +
    (lenSel !== 'all' && want > bars ? `<br>노래가 짧아서 ${bars}마디까지만 땄어요` : '') +
    '<br>「처음부터 듣기」로 들어 보고, 틀린 음은 손으로 고쳐 주세요';
}

// ----- 🎼 악보 파일(MIDI·MusicXML)로 만들기 (scorefile.js, 폰 안에서만 읽음 · 요청 없음) -----
const mks = { score: null, info: null, name: '' };
async function mkPickScore(file) {
  const st = $('#mk-score-status');
  $('#mk-score-opts').hidden = true;
  mks.score = mks.info = null;
  if (file.size > 8 * 1024 * 1024) {
    st.textContent = '파일이 너무 커요 (8MB 까지). 악보 파일(.mid·.musicxml·.mxl)이 맞는지 봐 주세요';
    return;
  }
  st.textContent = '악보 읽는 중…';
  let sc;
  try {
    sc = await readScoreFile(new Uint8Array(await file.arrayBuffer()), file.name);
  } catch (e) {
    console.warn('score', e);
    st.textContent = `악보를 못 읽었어요${e && /[가-힣]/.test(e.message) ? ` (${e.message})` : ''}. MIDI(.mid)·MusicXML(.musicxml·.mxl) 파일로 해 주세요`;
    return;
  }
  const info = scoreInfo(sc);
  if (!info.melodyTracks.length && !info.hasDrums) {
    st.textContent = '악보에 음이 없어요';
    return;
  }
  mks.score = sc;
  mks.info = info;
  mks.name = (sc.title || file.name.replace(/\.[^.]+$/, '')).slice(0, 30);
  const sel = $('#mk-score-mel');
  sel.innerHTML =
    info.melodyTracks
      .map((t) => {
        const label = `${t.name || `트랙 ${t.index + 1}`} · 음 ${t.count}개 · ${midiName(t.lo)}~${midiName(t.hi)}${t.index === info.guess ? ' (추천)' : ''}`;
        return `<option value="${t.index}"${t.index === info.guess ? ' selected' : ''}>${escapeHtml(label)}</option>`;
      })
      .join('') + '<option value="-1">멜로디 없이 (드럼만)</option>';
  if (info.guess < 0) sel.value = '-1';
  $('#mk-score-len').value = 'all';
  mks.startTouched = false;
  mkScoreStartOpts();
  $('#mk-score-opts').hidden = false;
  const sec = Math.round((info.totalBars * 4 * 60) / info.bpm);
  st.innerHTML =
    `<b>${escapeHtml(mks.name)}</b> · ${info.totalBars}마디 · ${Math.round(info.bpm)} BPM (약 ${mmss(sec)})` +
    `<br>${info.hasDrums ? '🥁 드럼 트랙도 있어요 — 그대로 넣어요' : '드럼 트랙이 없어서 드럼은 자동으로 만들어요'}` +
    (Math.round(info.bpm) !== Math.round(sc.bpm) ? `<br>원래 ${Math.round(sc.bpm)} BPM 이라 ${Math.round(info.bpm)} BPM 으로 맞췄어요 (박자는 그대로)` : '') +
    (sc.tempoChanges ? '<br>중간에 빠르기가 바뀌는 곡이라 처음 빠르기로 해요' : '') +
    (sc.timeSig && (sc.timeSig[0] !== 4 || sc.timeSig[1] !== 4) && !(sc.timeSig[0] === 2 && sc.timeSig[1] === 4) ? `<br>${sc.timeSig[0]}/${sc.timeSig[1]}박자 곡이라 4박씩 묶어요` : '') +
    '';
}
/** 시작 마디 목록 + 추천 (멜로디 트랙이 바뀌면 추천도 바뀜, 손으로 고른 뒤엔 그대로) */
function mkScoreStartOpts() {
  const info = mks.info;
  if (!info) return;
  const melIdx = Number($('#mk-score-mel').value);
  const rec = recommendStart(info, melIdx);
  const ss = $('#mk-score-start');
  const keep = mks.startTouched ? Number(ss.value) : rec;
  const opts = [];
  for (let b = 0; b < Math.max(1, info.totalBars - 1); b++) opts.push(`<option value="${b}"${b === keep ? ' selected' : ''}>${b + 1}마디${b === rec ? ' (추천 · 멜로디 시작)' : ''}</option>`);
  ss.innerHTML = opts.join('');
  mkScoreRec();
}
function mkScoreRec() {
  const info = mks.info;
  if (!info) return;
  const melIdx = Number($('#mk-score-mel').value);
  const t = info.melodyTracks.find((m) => m.index === melIdx);
  const start = Number($('#mk-score-start').value) || 0;
  const lenSel = $('#mk-score-len').value;
  const bars = Math.min(lenSel === 'all' ? MAP_LIMITS.maxBars : Number(lenSel) || 16, info.totalBars - start);
  const rec = recommendStart(info, melIdx);
  $('#mk-score-rec').innerHTML =
    `👉 이렇게 만들어요: 멜로디 <b>${t ? escapeHtml(t.name || `트랙 ${t.index + 1}`) : '없이 (드럼만)'}</b> · <b>${start + 1}마디부터 ${bars}마디</b>` +
    (start === rec && rec > 0 ? ` (앞 ${rec}마디 전주는 건너뛰어요)` : '') +
    (start + bars < info.totalBars ? `<br>곡이 길어서 ${start + bars}마디까지만 들어가요` : '') +
    '<br>모르면 그대로 「악보로 맵 만들기」만 누르세요';
}
function mkScoreMake() {
  const sc = mks.score;
  if (!sc) return;
  const st = $('#mk-score-status');
  const lenSel = $('#mk-score-len').value;
  let r;
  try {
    r = scoreToMap(sc, {
      melody: Number($('#mk-score-mel').value),
      start: Number($('#mk-score-start').value) || 0,
      bars: lenSel === 'all' ? MAP_LIMITS.maxBars : Number(lenSel) || 16,
    });
  } catch (e) {
    console.warn('scoreToMap', e);
    st.textContent = '맵으로 바꾸다 문제가 생겼어요. 「직접 고르기」에서 멜로디 트랙이나 시작 마디를 바꿔 보세요';
    toast('악보를 맵으로 못 바꿨어요');
    return;
  }
  // 맵은 2마디부터 (1마디짜리 곡은 한 마디 쉼을 붙임)
  while (r.mel.length < MAP_LIMITS.minBars) {
    r.mel.push([]);
    if (r.drums) r.drums.push('................');
    if (r.prog) r.prog.push(r.prog[r.prog.length - 1]);
  }
  if (!r.found && !r.drums) {
    st.textContent = '그 구간엔 음이 없어요. 「직접 고르기」에서 시작 마디나 멜로디 트랙을 바꿔 보세요';
    toast('그 구간엔 음이 없어요');
    return;
  }
  // confirm() 은 인스타 앱 안 브라우저 등에서 안 뜨고 '아니오'로 돌아와서 아무 일도 안 일어났음 → 묻지 않고 바꾸고 ↩ 되돌리기로
  const hadDraft = mk.mel.some((b) => b.length) || mk.drumsAuto !== 'easy';
  mkSnap();
  mk.mel = r.mel;
  mk.low = r.low || null;
  mk.hi = null;
  mk.bpm = Math.max(MAP_LIMITS.minBpm, Math.min(MAP_LIMITS.maxBpm, r.bpm));
  mk.prog = r.prog;
  if (r.drums) {
    mk.songDrums = r.drums;
    mk.drumsAuto = 'song';
  } else {
    mk.songDrums = null;
    mk.drumsAuto = 'normal';
  }
  mk.bar = 0;
  mk.cur = 0;
  if (!$('#mk-name').value.trim()) $('#mk-name').value = mks.name;
  mk.name = $('#mk-name').value.trim();
  mkFixBars();
  mkRender();
  st.innerHTML =
    `<b>${r.mel.length}마디</b>(${r.start + 1}마디부터)로 만들었어요 · 멜로디 음 <b>${r.found}개</b> · ${mk.bpm} BPM` +
    `<br>${[r.prog ? '코드는 반주 트랙에서' : '코드는 멜로디로 짐작', r.low ? '🎹 왼손(아래 줄)도 악보 그대로' : '', r.drums ? '드럼은 악보 드럼 그대로' : '드럼은 자동'].filter(Boolean).join(' · ')}` +
    '<br>위 「처음부터 듣기」로 들어 보고, 고칠 곳은 「자세히 고치기」에서 손봐요' +
    (hadDraft ? '<br>전에 만들던 건 위 「↩ 되돌리기」로 되돌릴 수 있어요' : '');
  toast('🎼 악보로 맵을 만들었어요');
  $('#mk-play').scrollIntoView({ block: 'center', behavior: 'smooth' });
}

// ---------------- 영상 찍기 ----------------
function pickMime() {
  if (typeof MediaRecorder === 'undefined') return null;
  for (const m of ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm']) {
    try {
      if (MediaRecorder.isTypeSupported(m)) return m;
    } catch {}
  }
  return null;
}
const canRecordFile = () => !!pickMime() && !!HTMLCanvasElement.prototype.captureStream;

// 레벨업 챌린지(릴스처럼 Lv.1 → Lv.N 점점 빨라짐)를 고르면 문구도 거기에 맞게
const STUDIO_TEXT = {
  level: { top: '엄지 두 개로 따라 쳐봐!', bottom: '프로필 링크에서 바로 해보기' },
  challenge: (n) => ({ top: '엄지로 드럼 쳐보세요', bottom: `Lv.${n}까지 오면 드러머 재능 있음` }),
  beat: { top: '엄지 드럼 챌린지', bottom: '어디까지 따라오나 보자' },
  beatSteady: { top: '이 노래 엄지로 쳐봐', bottom: '프로필 링크에서 직접 쳐보기' },
  quiz: { top: '이 노래 제목 맞혀봐!', bottom: '정답은 영상 끝에 · 댓글로 먼저!' },
  fail: { top: '이 정도는 쉽지 ㅋㅋ', bottom: '이거 깰 수 있는 사람?' },
  tile: { top: '이 속도 버틸 수 있음?', bottom: '프로필 링크에서 직접 쳐보기' },
  pad: { top: '중간에 딱! 나오는 거 보임?', bottom: '프로필 링크에서 직접 쳐보기' },
};
/** 🎹 타일 영상 끝 문구 기본값 (실패 영상처럼 끝에 크게, 2026-11-28 사용자) */
const TILE_END = { big: '너도 이거 깰 수 있음?', sub: '프로필 링크에서 도전' };
/** 🎹 영상 찍기를 피아노 타일로 (2026-11-27 사용자 '타일로 릴스 찍고 싶어') */
const isTileStudio = () => state.studio.game === 'tile';
/** 🎲 쿵짝 패드로 영상 찍기 (2026-11-29 사용자 '이것도 릴스 올리게, 영상 찍기·썸네일까지') — 운영자(/?pad=okay) 기기만 */
const isPadStudio = () => state.studio.game === 'pad' && padOn();
const PAD_LENS = [20, 30, 45, 0];
/** 🥁 영상 박자: s = 일정하게(한 박에 한 번, BPM) · m = 멜로디 리듬대로(곡 빠르기 ×) — 2026-11-29 사용자 '보는 사람들이 박자 맞춰 같이 누르게' */
const PAD_BEATS = ['s120', 's150', 's180', 's200', 'm1', 'm1.5', 'm2'];
/** 👆 영상 맨 처음 손가락 안내 문구 (비우면 안 나옴) */
const PAD_INTRO = '따라 눌러봐!';
/** 영상 찍기에서 고른 패드 판: 'st:N'(딱! 스테이지) / 'song:ID'(노래 · 보통) */
function studioPadPick() {
  const v = String(state.studio.padSel || 'st:0');
  const m = /^song:(\d+)$/.exec(v);
  if (m && PAD_SONGS.includes(Number(m[1]))) return padPick({ tab: 'song', song: Number(m[1]), diff: 'normal' });
  const n = Number(v.slice(3));
  return padPick({ tab: 'stage', stage: Number.isFinite(n) ? n : 0 });
}
const isQuizFormat = () => state.studio.format === 'quiz';
/** 💀 실패 영상: 잘 치다가 일부러 MISS 를 줄줄이 → 하트가 다 떨어져 끝 → 도발 문구 */
const isFailFormat = () => state.studio.format === 'fail';
const FAIL_SECS = [8, 12, 18, 25];
/** 🎬 /?reel=이름 으로 바로 여는 릴스 설정 */
const REEL_PRESETS = {
  campa: { format: 'fail', level: 24, failSec: 12, top: '라 캄파넬라 엄지로 치기', bottom: '이거 깰 수 있는 사람?' },
  xmas: { format: 'quiz', level: 21, bars: 12, top: '이 캐롤 제목 맞혀봐!', bottom: '정답은 영상 끝에 · 댓글로 먼저!' },
  tell: { format: 'fail', level: 15, failSec: 12, top: '윌리엄 텔 서곡 엄지로 치기', bottom: '이거 깰 수 있는 사람?' },
  bells: { format: 'fail', level: 25, failSec: 18, top: '캐롤 오브 더 벨즈 엄지로 치기', bottom: '친구한테 보내서 시켜 봐' },
};
/** 실패 영상 판: 탈락 시점(첫 콩부터 초)을 곡 길이 안으로 */
function failLevel(lv) {
  const total = (lv.bars.length * 4 * 60) / lv.bpm;
  return { ...lv, failReel: true, failAfter: Math.max(3, Math.min(state.studio.failSec || 12, total * 0.85)) };
}
/** 실제로 칠 판 id: 노래 맞히기면 'q2x8' 처럼 */
const studioPlayId = () => (isQuizFormat() && typeof state.studio.level === 'number' ? quizId(state.studio.level, state.studio.quizBars ?? 8) : state.studio.level);
const STUDIO_CHALLENGES = [4, 7];
function studioDefaults(id) {
  if (isPadStudio()) return STUDIO_TEXT.pad;
  if (isTileStudio()) return STUDIO_TEXT.tile;
  if (isQuizFormat()) return STUDIO_TEXT.quiz;
  if (isFailFormat()) return STUDIO_TEXT.fail;
  if (id === BEAT_ID) {
    const style = beatSaved().style;
    return style === 'steady' || style === 'song' ? STUDIO_TEXT.beatSteady : STUDIO_TEXT.beat;
  }
  return isChallengeId(id) ? STUDIO_TEXT.challenge(Number(String(id).slice(2))) : STUDIO_TEXT.level;
}
function pickStudioLevel(id) {
  const st = state.studio;
  const top = $('#studio-top');
  const bottom = $('#studio-bottom');
  // 기본 문구 그대로였으면 새 기본 문구로 바꿔 줌 (직접 쓴 문구는 그대로)
  const all = [STUDIO_TEXT.level, STUDIO_TEXT.tile, STUDIO_TEXT.pad, STUDIO_TEXT.beat, STUDIO_TEXT.beatSteady, { top: '드롭에서 엄지 터짐 주의', bottom: '빌드업 끝까지 따라와 봐' }, { top: '이 노래 엄지로 드럼 커버', bottom: '프로필 링크에서 직접 쳐보기' }, STUDIO_TEXT.quiz, STUDIO_TEXT.fail, ...STUDIO_CHALLENGES.map(STUDIO_TEXT.challenge)];
  const after = studioDefaults(id);
  if (!top.value.trim() || all.some((d) => d.top === top.value.trim())) top.value = after.top;
  if (!bottom.value.trim() || all.some((d) => d.bottom === bottom.value.trim())) bottom.value = after.bottom;
  // 썸네일 곡 배지: 자동으로 들어간 값이었으면 새 곡으로 (직접 고쳤으면 그대로)
  if (coverOn()) {
    const sub = $('#cover-sub');
    const prevAuto = coverSubOf(playable(st.level));
    if (!sub.value.trim() || sub.value.trim() === prevAuto) sub.value = coverSubOf(playable(id));
  }
  st.level = id;
  fillQuizBars();
  fillFailLen();
}

/** 실패 영상: 몇 초쯤에 탈락할지 + 문구 칸 이름 */
function fillFailLen() {
  const st = state.studio;
  const on = isFailFormat();
  $('#fail-len').hidden = !on;
  $('#studio-top-label').textContent = on ? '위 (치는 동안)' : '위 (훅)';
  $('#studio-bottom-label').textContent = on ? '끝 (도발 문구)' : '아래 (유도)';
  if (!on) return;
  if (!FAIL_SECS.includes(st.failSec)) st.failSec = 12;
  $('#fail-secs').innerHTML = FAIL_SECS.map((n) => `<option value="${n}">약 ${n}초에 탈락</option>`).join('');
  $('#fail-secs').value = String(st.failSec);
}

/** 노래 맞히기: 길이 고르기 (곡마다 초가 달라서 곡을 바꾸면 다시 채움) */
function fillQuizBars() {
  const st = state.studio;
  $('#quiz-len').hidden = !isQuizFormat();
  if (!isQuizFormat() || typeof st.level !== 'number') return;
  const lv = getLevel(st.level);
  const opts = QUIZ_BARS.filter((n) => n === 0 || n < lv.bars.length);
  if (!opts.includes(st.quizBars ?? 8)) st.quizBars = opts[0];
  $('#quiz-bars').innerHTML = opts
    .map((n) => `<option value="${n}">${n ? `앞 ${n}마디` : '끝까지'} · 약 ${quizSeconds(quizId(lv.id, n))}초</option>`)
    .join('');
  $('#quiz-bars').value = String(st.quizBars ?? 8);
}

/** 형식(그냥 치기 / 노래 맞히기)에 맞는 곡 버튼들 */
function renderStudioLevels() {
  const st = state.studio;
  const padS = isPadStudio();
  const tile = isTileStudio() && !padS;
  $('#sgame-pad').hidden = !padOn();
  $$('#studio-game button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.sgame === (padS ? 'pad' : tile ? 'tile' : 'drum'))));
  $('#screen-studio .studio').classList.toggle('tile-on', tile);
  $('#screen-studio .studio').classList.toggle('pad-on', padS);
  $('#tile-laps-wrap').hidden = !tile;
  $('#tile-end-wrap').hidden = !(tile || padS);
  $('#tile-song-wrap').hidden = !tile;
  $('#pad-len-wrap').hidden = !padS;
  $('#pad-speed-wrap').hidden = !padS;
  $('#pad-intro-wrap').hidden = !padS;
  if (padS) $('#pad-intro').value = st.padIntro ?? PAD_INTRO;
  if (padS) {
    const sel = String(st.padSel || 'st:0');
    if (!PAD_LENS.includes(st.padLen)) st.padLen = 30;
    $('#pad-len').value = String(st.padLen);
    if (!PAD_BEATS.includes(st.padBeat)) st.padBeat = 's150';
    $('#pad-speed').value = st.padBeat;
    $('#studio-levels').innerHTML =
      PAD_STAGES.map((sg, n) => `<button class="chip-hot" data-studio-pad="st:${n}" aria-pressed="${sel === 'st:' + n}">🎯 ${n + 1}. ${escapeHtml(getLevel(sg.song).name)} · ${escapeHtml(padStageSub(sg).split(' · ')[0])}</button>`).join('') +
      PAD_SONGS.map((id) => `<button data-studio-pad="song:${id}" aria-pressed="${sel === 'song:' + id}">🎵 ${escapeHtml(getLevel(id).name)} · 보통</button>`).join('');
    $('#quiz-len').hidden = true;
    $('#fail-len').hidden = true;
    $('#studio-top-label').textContent = '위 (훅)';
    $('#studio-bottom-label').textContent = '아래 (유도)';
    return;
  }
  if (tile) {
    const mine = !!(my.buf && my.bpm);
    if (!(st.tileSong === 'my' && mine) && !TILE_SONGS.some((t) => t.id === st.tileSong)) st.tileSong = TILE_SONGS[0].id;
    const useMine = st.tileSong === 'my';
    $('#tile-laps-wrap').hidden = useMine;
    $('#stile-opts').hidden = !useMine;
    $$('#stile-diff button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.sdiff === my.sdiff)));
    $('#tile-laps').value = String([1, 2, 4].includes(st.tileLaps) ? st.tileLaps : 1);
    $('#studio-levels').innerHTML = (mine ? `<button class="chip-hot" data-studio-tile="my" aria-pressed="${useMine}">🎵 ${escapeHtml(my.name || '내 노래')} · ${my.bpm} BPM</button>` : '') + TILE_SONGS.map((t, i) => {
      const lv = tileLevel(t.id);
      return lv ? `<button data-studio-tile="${t.id}" aria-pressed="${t.id === st.tileSong}">${i + 1}. ${escapeHtml(lv.name)} · ${TILE_DIFF[t.diff]}</button>` : '';
    }).join('');
    $('#quiz-len').hidden = true;
    $('#fail-len').hidden = true;
    $('#studio-top-label').textContent = '위 (훅)';
    $('#studio-bottom-label').textContent = '아래 (유도)';
    return;
  }
  $$('#studio-format button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.format === (st.format || 'play')));
  if (isQuizFormat() || isFailFormat()) {
    $('#studio-levels').innerHTML = LEVELS.map((l) => `<button data-studio-level="${l.id}" aria-pressed="${l.id === st.level}">${levelLabel(l)} · ${l.name}</button>`).join('');
  } else {
    $('#studio-levels').innerHTML =
      (coverOn() ? `<button class="chip-hot" data-studio-level="${BEAT_ID}" aria-pressed="${st.level === BEAT_ID}">${beatChipText()}</button>` : '') +
      STUDIO_CHALLENGES.map(
        (n) => `<button class="chip-hot" data-studio-level="ch${n}" aria-pressed="${st.level === 'ch' + n}">🔥 레벨업 챌린지 Lv.1→${n}</button>`
      ).join('') +
      STUDIO_LEVELS.map((l) => `<button class="chip-hot" data-studio-level="${l.id}" aria-pressed="${l.id === st.level}">🎬 릴스용 · ${l.name} (느리게)</button>`).join('') +
      LEVELS.map((l) => `<button data-studio-level="${l.id}" aria-pressed="${l.id === st.level}">${l.id}. ${l.name}</button>`).join('');
  }
  fillQuizBars();
}
/** 🥁 드럼 / 🎹 타일 바꾸기: 기본 문구 그대로였으면 그 게임 기본 문구로 */
function pickStudioGame(game) {
  const st = state.studio;
  const prevSub = curCoverSub();
  st.game = game === 'tile' ? 'tile' : game === 'pad' && padOn() ? 'pad' : 'drum';
  if (st.game === 'tile' || st.game === 'pad') {
    const top = $('#studio-top');
    const bottom = $('#studio-bottom');
    const want = STUDIO_TEXT[st.game];
    const all = [STUDIO_TEXT.level, STUDIO_TEXT.quiz, STUDIO_TEXT.fail, STUDIO_TEXT.beat, STUDIO_TEXT.beatSteady, STUDIO_TEXT.tile, STUDIO_TEXT.pad, ...STUDIO_CHALLENGES.map(STUDIO_TEXT.challenge)];
    if (!top.value.trim() || all.some((d) => d.top === top.value.trim())) top.value = want.top;
    if (!bottom.value.trim() || all.some((d) => d.bottom === bottom.value.trim())) bottom.value = want.bottom;
    renderStudioLevels();
  } else {
    renderStudioLevels();
    pickStudioLevel(st.level);
  }
  refreshCoverSub(prevSub);
}
function pickStudioFormat(f) {
  const st = state.studio;
  st.format = f;
  // 노래 맞히기·실패 영상은 진짜 곡만 (레벨업 챌린지·박자 맞추기는 곡이 아님)
  const real = typeof st.level === 'number' && getLevel(st.level);
  pickStudioLevel(f === 'quiz' && !real ? 2 : f === 'fail' && !real ? (getLevel(9) ? 9 : 2) : st.level);
  renderStudioLevels();
}

/** 영상 화면에 그릴 문구 */
function studioOverlay(lv) {
  const st = state.studio;
  if (lv.quiz) return { top: st.top, bottom: st.bottom, quiz: true, answer: lv.name, composer: lv.composer, bottomEnd: '프로필 링크에서 직접 쳐보기' };
  if (isFailFormat() && typeof lv.id === 'number') return { top: st.top, bottom: st.bottom, fail: true, label: `${levelLabel(lv)} · ${lv.composer} ${lv.name}`, bottomEnd: '프로필 링크에서 도전' };
  return {
    top: st.top,
    bottom: st.bottom,
    challenge: !!lv.challenge,
    steady: !!lv.steady,
    countdown: lv.synced ? lv.syncCountdown || 0 : 0,
    endText: lv.steady ? '클리어!' : '',
    label: lv.beat ? `${lv.songName} · ${beatStyleName(lv.beatStyle, lv.beatDiff)}` : lv.challenge ? '레벨업 챌린지' : lv.studioOnly ? `${lv.composer} ${lv.name}` : `${levelLabel(lv)} · ${lv.composer} ${lv.name}`,
  };
}

function openStudio() {
  if (state.game) state.game.stop();
  const st = state.studio;
  st.active = false;
  $('#screen-game').classList.remove('studio-mode');
  if ($('#screen-tplay').classList.contains('reel')) {
    stopTile();
    $('#screen-tplay').classList.remove('reel');
  }
  if ($('#screen-padplay').classList.contains('reel')) {
    stopPad();
    $('#screen-padplay').classList.remove('reel');
  }
  if (isQuizFormat() && (typeof st.level !== 'number' || !getLevel(st.level))) st.level = 2;
  if (isFailFormat() && (typeof st.level !== 'number' || !getLevel(st.level))) st.level = getLevel(9) ? 9 : 2;
  renderStudioLevels();
  $$('#studio-mode button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.mode === st.mode));
  $('#studio-top').value = st.top;
  $('#studio-bottom').value = st.bottom;
  $('#studio-end').value = st.endText ?? TILE_END.big;
  $('#studio-endsub').value = st.endSub ?? TILE_END.sub;
  const ok = canRecordFile();
  $('#studio-file').disabled = !ok;
  $('#studio-file').checked = ok && st.file;
  $('#studio-skin').checked = st.skin !== false;
  $('#studio-file-hint').textContent = ok
    ? '켜면 이 화면이 그대로 소리까지 영상 파일로 저장돼요. 끄면 폰 화면 녹화로 찍으면 돼요.'
    : '이 브라우저는 바로 저장이 안 돼요. 폰 화면 녹화(제어센터)로 찍어주세요.';
  closeModal('modal-studio-done');
  fillCoverForm();
  fillBeatForm();
  show('screen-studio');
}

// ---------------- 🎵 유행곡 박자 맞추기 (운영자 전용, /?thumb=okay 기기에서만) ----------------
//   노래 BPM 에 맞춘 레벨업 챌린지(빠르기 고정). 노래는 게임에 안 넣고 인스타 편집기에서 입힘 (저작권)
const beatSaved = () => beatOpts(load('beatReel', null) || {});

// ---------------- 🎧 화면 녹화로 박자 자동 맞추기 (운영자 전용) ----------------
//   인스타에서 쓸 노래 구간을 고르고, 그 구간이 처음부터 재생되는 걸 화면 녹화 → 그 영상을 여기서 고름.
//   소리가 시작되는 순간 = 인스타 구간 시작 = 우리 영상 0초. 거기서 BPM·첫 박(쿵)을 찾아,
//   드럼 영상의 첫 쿵이 '영상 0초 + (구간 시작 → 첫 박) + 한 마디 단위'에 오게 녹화함.
//   노래는 영상에 안 넣음 (인스타에서 같은 구간을 넣으면 맞음). 파일은 이 폰 메모리에만 (어디에도 안 올림)
const sync = { url: null, name: '', firstBeat: null, t0: 0, bpm: null };
const syncCalib = () => Number(load('syncCalib', 0)) || 0;
/** 박자 맞추기 판: 녹화 중이면 첫 쿵이 노래 박에 오게 시작 시각을 정해 줌 */
/** 카운트다운(초): 영상 0초부터 노래가 나오고, 드럼은 이만큼 뒤의 첫 쿵부터 */
const syncCountdown = () => Math.max(0, Math.min(20, Number(load('syncCountdown', 5)) || 0));
/** 채보 첫 쿵의 녹화 속 시각: 노래 구간 시작 + 카운트다운 뒤의 첫 '쿵' 박 (쿵 박은 2박 간격) */
function syncChartStart() {
  if (sync.firstBeat == null) return null;
  const beat = 60 / (beatSaved().bpm || sync.bpm || 120);
  const k = Math.max(0, Math.ceil((sync.t0 + syncCountdown() - sync.firstBeat) / (beat * 2) - 1e-6));
  return sync.firstBeat + k * beat * 2;
}
function withSync(lv) {
  const st = state.studio;
  const start = syncChartStart();
  if (start == null) return lv;
  // 확인용: 화면 녹화의 노래를 같이 틂 (채보 첫 쿵 = 노래의 그 박). 영상에도 들어감
  if ($('#sync-play').checked && audio.trackBuffer(sync.url)) {
    lv.song = { ...lv.song, audio: { src: sync.url, offset: start, gain: 1 } };
    lv.withSong = true;
  }
  // 녹화는 '노래 구간 시작' 순간부터 (영상 0초 = 인스타 노래 0초). 카운트다운 동안 노래가 흐르고 드럼은 그 뒤 첫 쿵부터
  if (!st.active || !st.file) return lv;
  lv.synced = true;
  lv.syncLead = start - sync.t0; // 노래 구간 시작 → 첫 쿵
  lv.syncCountdown = syncCountdown();
  // 카운트다운을 쓰면 우리 숫자(5·4·3·2·1)로, 아니면 자동 연주 영상엔 3·2·1 안 보이게
  lv.hideCountIn = lv.syncCountdown > 0 || state.auto;
  // 녹화 시작이 판 시작보다 앞서야 하니, 카운트인 한 마디보다 길면 판을 그만큼 늦게 시작
  const countIn = (60 / lv.bpm) * 4 * COUNT_IN_BARS;
  lv.leadIn = Math.max(0, lv.syncLead - countIn) + 0.3;
  return lv;
}
/** 이 폰의 녹화 지연(ms, 찍은 영상을 재서 자동) */
const syncLag = () => Number(load('syncLag', 0)) || 0;
/** 노래 구간 시작 순간에 녹화 시작 (첫 쿵 - lead - 지연·보정) */
function scheduleSyncRec(g) {
  const st = state.studio;
  const lv = g.level;
  const c0 = g.startTime + g.tempo.barStart(COUNT_IN_BARS) - lv.syncLead - (syncLag() + syncCalib()) / 1000;
  const go = () => {
    if (state.game !== g || !st.active) return;
    // 마지막 몇 ms 는 소리 시계를 보며 기다림 (타이머 오차 줄이기)
    const end = performance.now() + 60;
    while (audio.ctx.currentTime < c0 && performance.now() < end) {}
    startRecorder();
  };
  setTimeout(go, Math.max(0, (c0 - audio.ctx.currentTime) * 1000 - 40));
}
/** '1:02.5' · '62.5' → 초 (비우면 null) */
function parseTime(v) {
  const t = String(v || '').trim().replace(/[^\d:.]/g, '');
  if (!t) return null;
  const parts = t.split(':').map(Number);
  const sec = parts.length > 1 ? parts[0] * 60 + parts[1] : parts[0];
  return Number.isFinite(sec) && sec >= 0 ? sec : null;
}
const fmtTime = (x) => `${Math.floor(x / 60)}:${(x % 60).toFixed(2).padStart(5, '0')}`;
/** 녹화에서 소리가 처음 나는 시각 (10ms 단위, 가장 큰 소리의 5%를 넘는 첫 순간) */
function soundStart(mono, sr) {
  const hop = Math.round(sr * 0.01);
  const n = Math.floor(Math.min(mono.length, sr * 90) / hop);
  const rms = new Float32Array(n);
  let mx = 0;
  for (let f = 0; f < n; f++) {
    let e = 0;
    for (let i = f * hop; i < (f + 1) * hop; i++) e += mono[i] * mono[i];
    rms[f] = Math.sqrt(e / hop);
    if (rms[f] > mx) mx = rms[f];
  }
  for (let f = 0; f < n; f++) if (rms[f] > mx * 0.05) return f * 0.01;
  return 0;
}
/**
 * 찍힌 영상에서 첫 쿵이 실제로 몇 초에 나왔나 재서, 폰마다 다른 녹화 지연을 「싱크 보정」에 자동 반영.
 *   (카운트인 똑딱을 껐으니 영상의 첫 소리 = 첫 쿵) 어긋났으면 한 번 더 찍으면 맞음
 */
async function syncSelfCheck(blob, computed, lead) {
  try {
    const ab = await blob.arrayBuffer();
    const buf = await new Promise((res, rej) => {
      const q = audio.ctx.decodeAudioData(ab, res, rej);
      if (q && q.then) q.then(res, rej);
    });
    const m = monoOf(buf);
    let mx = 0;
    for (let i = 0; i < m.length; i++) if (Math.abs(m[i]) > mx) mx = Math.abs(m[i]);
    let at = -1;
    for (let i = 0; i < m.length; i++)
      if (Math.abs(m[i]) > mx * 0.3) {
        at = i / buf.sampleRate;
        break;
      }
    if (at < 0) return;
    const d = at - computed; // 이 폰의 녹화 지연 (− 면 영상 소리가 계산보다 빠름)
    if (Math.abs(d) > 0.4) return;
    const lag = Math.round((-d * 1000) / 5) * 5;
    const off = Math.round((at - lead) * 1000); // 이번 영상: 첫 쿵이 노래 박보다 이만큼 늦음
    save('syncLag', lag);
    if (Math.abs(off - syncCalib()) > 15)
      $('#studio-done-msg').textContent += ` · 이번 영상은 드럼이 ${Math.abs(off)}ms ${off < 0 ? '빨라요' : '늦어요'}. 이 폰에 맞게 자동으로 맞췄으니 「다시 찍기」 한 번 하면 딱 맞아요.`;
  } catch {}
}
/** 🥁 노래 따라: 화면 녹화 소리로 채보 (같은 설정이면 다시 안 만듦) */
let songCache = null;
function songBars(o) {
  if (o.style !== 'song' || sync.firstBeat == null) return null;
  const buf = audio.trackBuffer(sync.url);
  if (!buf) return null;
  const first = syncChartStart();
  const key = [sync.url, first, o.bpm, o.rounds, o.diff].join('|');
  if (songCache && songCache.key === key) return songCache.bars;
  const r = songChart(monoOf(buf), buf.sampleRate, { firstBeat: first, bpm: o.bpm, bars: o.rounds * ROUND_BARS, diff: o.diff });
  songCache = { key, bars: r.bars, covered: r.covered };
  return r.bars;
}
/** 🥁 비트: 화면 녹화가 있으면 마디마다 노래 세기 → 하이라이트는 더 어렵게 */
let energyCache = null;
function beatEnergy(o) {
  if (o.style !== 'steady' || sync.firstBeat == null) return null;
  const buf = audio.trackBuffer(sync.url);
  if (!buf) return null;
  const first = syncChartStart();
  const key = [sync.url, first, o.bpm, o.rounds].join('|');
  if (energyCache && energyCache.key === key) return energyCache.e;
  const e = barEnergy(monoOf(buf), buf.sampleRate, { firstBeat: first, bpm: o.bpm, bars: o.rounds * ROUND_BARS });
  energyCache = { key, e };
  return e;
}
/** 노래 따라 안내 한 줄 */
function songInfoText() {
  const o = beatSaved();
  if (o.style === 'steady') {
    const e = beatEnergy(o);
    if (!e) return '';
    const peak = e.filter((x) => x != null && x >= 0.62).length;
    return peak ? `비트: 화면 녹화에서 센 구간(하이라이트) ${peak}마디를 찾아 더 어렵게, 조용한 구간은 쉽게 만들었어요` : '비트: 녹화한 구간이 처음부터 끝까지 비슷한 세기라 같은 난이도로 쭉 가요';
  }
  if (o.style !== 'song') return '';
  if (sync.firstBeat == null) return '노래 따라는 위에서 화면 녹화 영상을 넣고 박자를 찾아야 만들어져요 (그 전엔 비트로 쳐요)';
  songBars(o);
  const c = songCache ? songCache.covered : 0;
  const all = o.rounds * ROUND_BARS;
  return c >= all ? `노래 따라: ${all}마디 전부 노래 소리대로 만들었어요` : `노래 따라: ${all}마디 중 ${c}마디만 녹화 소리가 있어서, 뒤는 기본 쿵짝이에요 (더 길게 화면 녹화하면 끝까지)`;
}
let syncPreview = null;
function stopSyncPreview() {
  if (syncPreview) {
    syncPreview.pause();
    syncPreview = null;
  }
}
/**
 * 노래·영상 파일 열기 (기다린 시간·파일 크기를 onTick 으로 알려 줌).
 *   아이폰의 영상 파일은 바로 못 여니 시도하지 않음 → null (영상 소리 읽기 버튼으로)
 *   그 밖에도 limit 초 안에 못 열면 null
 */
async function openTrackFile(url, file, onTick, limit = 12) {
  const isVideo = /^video\//.test(file.type) || /\.(mov|mp4|m4v|qt)$/i.test(file.name);
  const mb = file.size / 1048576;
  const t0 = performance.now();
  const tick = () => onTick(Math.floor((performance.now() - t0) / 1000), mb);
  tick();
  const timer = setInterval(tick, 500);
  const race = (p, sec) => Promise.race([p, new Promise((r) => setTimeout(() => r(null), sec * 1000))]);
  let buf = null;
  // 아이폰 영상(.mov)은 decodeAudioData 로 바로 못 풂 → 영상 상자에서 소리(AAC)만 꺼내서 풂 (몇 초, 영상 길이 그대로)
  if (isVideo && phoneOs() === 'ios') buf = await race(videoAudio(url, file), limit * 2);
  else {
    buf = await race(audio.loadTrack(url), limit);
    if (!buf && isVideo) buf = await race(videoAudio(url, file), limit);
  }
  clearInterval(timer);
  return buf;
}
/** 영상 파일 → 소리만 꺼내서 AudioBuffer (못 하면 null). 꺼낸 소리는 trackBuffer(url) 로도 씀 */
async function videoAudio(url, file) {
  try {
    const aac = await videoToAac(file);
    if (!aac) return null;
    const ctx = audio.ensure();
    const buf = await new Promise((res, rej) => {
      const q = ctx.decodeAudioData(aac.buffer, res, rej);
      if (q && q.then) q.then(res, rej);
    });
    if (!buf || buf.duration < 1) return null;
    audio._trackBufs ??= new Map();
    audio._trackBufs.set(url, buf);
    return buf;
  } catch (e) {
    console.warn('videoAudio', e);
    return null;
  }
}
const fmtMb = (mb) => (mb >= 10 ? Math.round(mb) : mb.toFixed(1)) + 'MB';
/** 영상 소리 읽기 진행: 지난 초/전체 초 + 남은 시간 */
const capText = (t, d) => `영상 소리 읽는 중… ${Math.floor(t)}/${Math.round(d)}초 · 약 ${Math.max(1, Math.round(d - t))}초 남음 (화면을 끄지 마세요)`;
async function syncPick(file) {
  stopSyncPreview();
  if (sync.url) URL.revokeObjectURL(sync.url);
  sync.url = URL.createObjectURL(file);
  sync.name = file.name;
  sync.firstBeat = null;
  $('#sync-panel').hidden = false;
  $('#sync-name').textContent = file.name;
  audio.unlock();
  const buf = await openTrackFile(sync.url, file, (t, mb) => ($('#sync-result').textContent = `여는 중… ${t}초 (파일 ${fmtMb(mb)}, 보통 몇 초면 돼요)`));
  if (!buf) {
    // 아이폰 사파리는 화면 녹화(.mov)를 바로 못 풀어서 → 영상을 소리 없이 한 번 재생하며 소리를 읽음 (버튼을 눌러야 재생됨)
    $('#sync-result').innerHTML = '<b>「박자 찾기」를 눌러 주세요.</b> 영상을 소리 없이 한 번 재생하면서 소리를 읽어요 (영상 길이만큼, 최대 1분 걸려요)';
    $('#sync-detect-btn').textContent = '박자 찾기';
    return;
  }
  syncDetect();
}
/**
 * 영상(.mov 등)을 소리 없이 재생하면서 소리를 그대로 받아 적음 → AudioBuffer (최대 30초)
 *   첫 소리·첫 박의 '간격'만 쓰므로 받아 적기 시작이 조금 늦어도 결과는 같음
 */
function captureMediaAudio(url, onProgress, maxSec = 60, stereo = false) {
  return new Promise((resolve) => {
    const ctx = audio.ensure();
    const v = document.createElement('video');
    v.src = url;
    v.playsInline = true;
    v.setAttribute('playsinline', '');
    v.preload = 'auto';
    let src;
    let sp;
    let mute;
    const chunks = [];
    let done = false;
    const MAX = maxSec;
    // 아이폰이 화면 밖 영상을 멈추지 않게 화면에 아주 작게 붙여 둠 + 화면 꺼짐 막기
    v.style.cssText = 'position:fixed;left:0;top:0;width:2px;height:2px;opacity:0.01;pointer-events:none;z-index:-1';
    document.body.appendChild(v);
    let lock = null;
    try {
      navigator.wakeLock && navigator.wakeLock.request('screen').then((l) => (done ? l.release() : (lock = l))).catch(() => {});
    } catch {}
    // 중간에 멈추면(다른 앱·화면 꺼짐 등) 다시 재생
    const resume = () => {
      if (!done && v.paused && !v.ended) v.play().catch(() => {});
    };
    v.onpause = () => setTimeout(resume, 300);
    const onVis = () => document.visibilityState === 'visible' && resume();
    document.addEventListener('visibilitychange', onVis);
    const finish = (ok = true) => {
      if (done) return;
      done = true;
      const want = Math.min(MAX, v.duration || 0);
      try {
        v.onpause = null;
        v.pause();
        src && src.disconnect();
        sp && sp.disconnect();
        mute && mute.disconnect();
        v.remove();
        document.removeEventListener('visibilitychange', onVis);
        lock && lock.release();
      } catch {}
      const len = chunks.reduce((a, c) => a + c[0].length, 0);
      if (!ok || len < ctx.sampleRate * 3) return resolve(null);
      // 좌우 그대로 (유저 맵 음 따기가 가운데 소리=보컬을 골라 듣는 데 씀)
      const nch = chunks.some((c) => c[1] !== c[0]) ? 2 : 1;
      const buf = ctx.createBuffer(nch, len, ctx.sampleRate);
      for (let k = 0; k < nch; k++) {
        const ch = buf.getChannelData(k);
        let o = 0;
        for (const c of chunks) {
          ch.set(c[k], o);
          o += c[k].length;
        }
      }
      // 영상보다 한참 짧게 읽혔으면 표시 (부른 쪽이 안내)
      if (want > 0 && buf.duration < want - 2) buf.partial = want;
      resolve(buf);
    };
    try {
      src = ctx.createMediaElementSource(v);
      sp = ctx.createScriptProcessor(4096, 2, 1);
      mute = ctx.createGain();
      mute.gain.value = 0; // 스피커로는 안 나감
      src.connect(sp);
      sp.connect(mute);
      mute.connect(ctx.destination);
    } catch {
      return resolve(null);
    }
    sp.onaudioprocess = (e) => {
      if (done || v.paused) return;
      const ib = e.inputBuffer;
      const a = new Float32Array(ib.getChannelData(0));
      if (!stereo || ib.numberOfChannels < 2) {
        // 모노로 (긴 노래는 폰 메모리 아끼기)
        const b = ib.numberOfChannels > 1 ? ib.getChannelData(1) : a;
        for (let i = 0; i < a.length; i++) a[i] = (a[i] + b[i]) * 0.5;
        chunks.push([a, a]);
      } else chunks.push([a, new Float32Array(ib.getChannelData(1))]);
    };
    v.ontimeupdate = () => {
      onProgress && onProgress(v.currentTime, Math.min(MAX, v.duration || MAX));
      if (v.currentTime >= MAX) finish();
    };
    v.onended = () => finish();
    v.onerror = () => finish(false);
    setTimeout(() => finish(), (MAX + 15) * 1000);
    const p = v.play();
    if (p && p.catch) p.catch(() => finish(false));
  });
}
function syncListen() {
  if (!sync.url) return;
  if (syncPreview) return stopSyncPreview();
  const a = new Audio(sync.url);
  a.currentTime = sync.firstBeat != null ? sync.firstBeat : parseTime($('#sync-start').value) ?? 0;
  a.play().catch(() => {});
  syncPreview = a;
  setTimeout(() => syncPreview === a && stopSyncPreview(), 8000);
}
let syncCapturing = false;
async function syncDetect() {
  if (!sync.url) return toast('화면 녹화 영상을 먼저 골라 주세요');
  let buf = audio.trackBuffer(sync.url);
  if (!buf) {
    if (syncCapturing) return;
    syncCapturing = true;
    await audio.unlock();
    $('#sync-result').textContent = '소리 읽는 중… (영상이 끝날 때까지 기다려 주세요)';
    buf = await captureMediaAudio(sync.url, (t, d) => ($('#sync-result').textContent = capText(t, d)));
    syncCapturing = false;
    if (!buf) {
      $('#sync-result').textContent = '영상 소리를 못 읽었어요. 화면 녹화할 때 소리가 들어갔는지 확인하고 다시 골라 주세요';
      return;
    }
    audio._trackBufs ??= new Map();
    audio._trackBufs.set(sync.url, buf); // 다시 찾기 때는 바로
    $('#sync-detect-btn').textContent = '박자 다시 찾기';
  }
  stopSyncPreview();
  const mono = monoOf(buf);
  // 구간 시작: 비우면 녹화에서 소리가 처음 나는 순간 (인스타 구간이 재생되기 시작한 때)
  const manual = parseTime($('#sync-start').value);
  const start = manual ?? soundStart(mono, buf.sampleRate);
  if (start >= buf.duration - 6) return toast('녹화가 너무 짧아요. 노래가 10초 넘게 나오게 녹화해 주세요');
  const free = detectBeat(mono, buf.sampleRate, { start });
  // 탭/직접 쓴 BPM 이 감지값(또는 그 두 배·절반)과 가까우면 그 근처에서 다시 정밀하게 → 사람이 세는 쪽(쿵짝 빠르기)을 따름
  const want = Number($('#beat-bpm').value) || 0;
  let r = free;
  if (free && want) {
    for (const m of [1, 2, 0.5]) {
      if (Math.abs(free.bpm * m - want) / want < 0.04) {
        r = detectBeat(mono, buf.sampleRate, { start, hintBpm: want }) || free;
        break;
      }
    }
  }
  if (!r) return toast('박자를 못 찾았어요. 다른 구간으로 해 보세요');
  sync.firstBeat = r.firstBeat;
  sync.t0 = start;
  sync.bpm = r.bpm;
  $('#beat-bpm').value = Math.round(r.bpm * 10) / 10;
  saveBeatForm();
  pickBeat();
  $('#sync-result').innerHTML =
    `<b>${Math.round(r.bpm * 10) / 10} BPM</b> · 노래 시작(${fmtTime(start)}) 뒤 ${(r.firstBeat - start).toFixed(2)}초에 첫 박` +
    `${r.confidence < 0.3 ? ' · <b>박이 잘 안 들려요</b>(소리 크게 다시 녹화)' : ''}<br>` +
    '이대로 녹화하면 드럼이 이 박에 맞춰 나와요. 드럼이 2배로 바쁘면 ÷2 누르고 다시 「박자 찾기」' +
    (songInfoText() ? `<br>${songInfoText()}` : '');
}
function beatChipText() {
  const o = beatSaved();
  return `🎵 박자 맞추기 · ${beatStyleName(o.style, o.diff)} · ${o.title || o.bpm + ' BPM'}`;
}
function fillBeatForm() {
  $('#beat-block').hidden = !coverOn();
  if (!coverOn()) return;
  const o = beatSaved();
  $('#beat-bpm').value = o.bpm;
  $('#beat-title').value = o.title;
  $('#beat-click').checked = o.click;
  $('#sync-calib').textContent = `${syncCalib() > 0 ? '+' : ''}${syncCalib()}ms`;
  $('#sync-cd').textContent = syncCountdown() ? `${syncCountdown()}초` : '없음';
  // 버튼은 한 번만 만듦 (BPM 칸을 고치다 바로 형식을 누르면, 다시 그리는 사이 누른 게 사라짐)
  if (!$('#beat-style').children.length)
    $('#beat-style').innerHTML = BEAT_STYLES.map((x) => `<button type="button" data-beat-style="${x.id}"><b>${x.name}</b><small>${x.desc}</small></button>`).join('');
  $$('#beat-style button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.beatStyle === o.style));
  if (!$('#beat-diff').children.length)
    $('#beat-diff').innerHTML = BEAT_DIFFS.map((x) => `<button type="button" data-beat-diff="${x.id}"><b>${x.name}</b><small>${x.desc}</small></button>`).join('');
  $$('#beat-diff button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.beatDiff === o.diff));
  $('#beat-diff').hidden = o.style === 'levelup';
  const sel = $('#beat-rounds');
  const key = `${o.bpm}|${o.style}`;
  if (!sel.options.length || sel.dataset.key !== key) {
    sel.innerHTML = Array.from({ length: BEAT_MAX_ROUNDS }, (_, i) => {
      const r = i + 1;
      const text = o.style === 'levelup' ? `Lv.1→${r}` : `${r * 4}마디`;
      return `<option value="${r}">${text} · 약 ${Math.round(beatSeconds({ bpm: o.bpm, rounds: r }))}초</option>`;
    }).join('');
    sel.dataset.key = key;
  }
  sel.value = String(o.rounds);
}
/** 폼 → 저장 (패턴 시드는 그대로 → 같은 채보로 다시 찍을 수 있음) */
function saveBeatForm({ reroll = false } = {}) {
  const prev = beatSaved();
  const o = beatOpts({
    bpm: $('#beat-bpm').value,
    rounds: $('#beat-rounds').value,
    title: $('#beat-title').value.trim(),
    click: $('#beat-click').checked,
    style: ($('#beat-style [aria-pressed="true"]') || {}).dataset?.beatStyle || prev.style,
    diff: ($('#beat-diff [aria-pressed="true"]') || {}).dataset?.beatDiff || prev.diff,
    seed: reroll ? undefined : prev.seed,
  });
  save('beatReel', o);
  fillBeatForm();
  const chip = $(`#studio-levels [data-studio-level="${BEAT_ID}"]`);
  if (chip) chip.textContent = beatChipText();
  return o;
}
function pickBeat() {
  saveBeatForm();
  state.studio.format = 'play'; // 박자 맞추기는 '그냥 치기' 형식 안에 있음
  pickStudioLevel(BEAT_ID);
  renderStudioLevels();
  toast(songInfoText() || `${beatChipText()} 골랐어요`, songInfoText() ? 3500 : 1600);
}
// 탭으로 BPM 재기: 마지막 12번 탭 간격의 중앙값 (2초 쉬면 새로 잼)
const beatTaps = [];
function beatTap(e) {
  e.preventDefault();
  const now = e.timeStamp || performance.now();
  if (beatTaps.length && now - beatTaps[beatTaps.length - 1] > 2000) beatTaps.length = 0;
  beatTaps.push(now);
  if (beatTaps.length > 13) beatTaps.shift();
  const gaps = beatTaps.slice(1).map((t, i) => t - beatTaps[i]).sort((a, b) => a - b);
  if (gaps.length < 3) {
    $('#beat-tap-bpm').textContent = '탭';
    $('#beat-tap-msg').textContent = `${beatTaps.length}번… 계속 톡톡`;
    return;
  }
  const bpm = Math.round((60000 / gaps[gaps.length >> 1]) * 2) / 2;
  $('#beat-tap-bpm').textContent = `${bpm} BPM`;
  $('#beat-tap-msg').textContent = beatTaps.length >= 8 ? '좋아요! 숫자가 안 바뀌면 그게 BPM (2초 쉬면 새로 재요)' : `${beatTaps.length}번… 8번 넘게 톡톡`;
  $('#beat-bpm').value = bpm;
  if (beatTaps.length >= 8) saveBeatForm();
}

// ---------------- 🖼 릴스 썸네일 (운영자 전용, /?thumb=okay) ----------------
const coverOn = () => load('thumbTool', false) === true;
const coverSubOf = (lv) => (!lv ? '' : isQuizFormat() ? '노래 맞히기 퀴즈' : lv.beat ? `${lv.songName} · ${beatStyleName(lv.beatStyle, lv.beatDiff)}` : lv.challenge ? `${lv.composer} ${lv.songName} · 레벨업 챌린지` : `${lv.composer} ${lv.name}`);
/** 🎹 타일이면 고른 타일 곡 이름 배지 */
const tileCoverSub = (id = state.studio.tileSong) => {
  const lv = tileLevel(id);
  return lv ? `${lv.composer} ${lv.name} · 피아노 타일` : '';
};
/** 지금 고른 것(드럼 단계 / 타일 곡)의 자동 곡 배지 */
const padCoverSub = () => {
  const pk = studioPadPick();
  return pk.level ? `${pk.level.composer} ${pk.level.name} · 쿵짝 패드` : '';
};
const curCoverSub = () => (isPadStudio() ? padCoverSub() : isTileStudio() ? tileCoverSub() : coverSubOf(playable(state.studio.level)));
/** 곡·게임을 바꿀 때: 배지가 자동 값(prev)이었으면 새 자동 값으로 (직접 고쳤으면 그대로) */
function refreshCoverSub(prev) {
  if (!coverOn()) return;
  const sub = $('#cover-sub');
  if (!sub.value.trim() || sub.value.trim() === prev) sub.value = curCoverSub();
}
/** 썸네일 칸 채우기: 직접 쓴 문구는 기억, 곡 배지는 곡을 바꾸면 따라 바뀜(직접 고쳤으면 그대로) */
function fillCoverForm() {
  $('#cover-block').hidden = !coverOn();
  if (!coverOn()) return;
  const saved = load('coverText', null) || { l1: '엄지 두 개로', l2: '따라 쳐봐!', bottom: '프로필 링크에서 바로 해보기' };
  $('#cover-l1').value = saved.l1 ?? '';
  $('#cover-l2').value = saved.l2 ?? '';
  $('#cover-bottom').value = saved.bottom ?? '';
  $('#cover-sub').value = saved.subFixed ? saved.sub || '' : curCoverSub();
}
function saveCoverForm() {
  const sub = $('#cover-sub').value.trim();
  save('coverText', { l1: $('#cover-l1').value.trim(), l2: $('#cover-l2').value.trim(), bottom: $('#cover-bottom').value.trim(), sub, subFixed: sub !== curCoverSub() });
}
/** 🖼 릴스 썸네일: 고른 곡의 게임 화면 + 직접 쓴 문구로 1080×1920 표지 */
async function studioCover() {
  const st = state.studio;
  const padS = isPadStudio();
  const tile = isTileStudio() && !padS;
  const song = tile ? tileSong(tileId(st.tileSong)) || tileSong(tileId(TILE_SONGS[0].id)) : null;
  const lv = tile || padS ? null : playable(st.level);
  if (!padS && (tile ? !song : !lv)) return;
  saveCoverForm();
  const l1 = $('#cover-l1').value.trim();
  const l2 = $('#cover-l2').value.trim();
  const top = l1 && l2 ? `${l1}\n${l2}` : l1 || l2 || '엄지로 드럼 쳐봐!';
  const sub = $('#cover-sub').value.trim();
  const bottom = $('#cover-bottom').value.trim();
  toast('썸네일 만드는 중…', 1500);
  try {
    await fontsReady(top + sub + bottom);
    // 🎨 「꾸미기」 체크를 따라 썸네일에도 장착한 스킨·무대·드럼 (끄면 원래 맵·기본 콩)
    const skin = $('#studio-skin').checked;
    applyDeco(); // 장착한 것 최신으로 (첫 판 전이면 아직 안 불렸을 수 있음)
    const deco = skin ? { bgPick: renderer.bgPick, kitPick: renderer.kitPick, photoDim: renderer.photoDim, bgPhoto: renderer.bgPhoto, uiStyle: renderer.uiStyle } : null;
    let canvas;
    if (padS) {
      // 🎲 쿵짝 패드 썸네일: 진짜 패드 판을 자동으로 쳐서 주사위가 굴러가는 순간
      const pk = studioPadPick();
      canvas = await makePadCover({ level: pk.level, chart: pk.chart, title: top, sub, bottom });
    } else if (tile) {
      // 🎹 타일 썸네일: 「꾸미기」 체크면 장착한 타일 스킨, 끄면 기본 타일
      const tskin = skin ? tileSkin() : { key: 'basic', palette: null, fx: null };
      canvas = await makeTileCover({ audio, songId: song.id, skin: tskin, hue: TILE_HUES[(song.order - 1) % TILE_HUES.length], title: top, sub, bottom });
    } else {
      if (!skin) applyNoteColors('basic');
      try {
        canvas = await makeReelCover({ lv, title: top, sub, bottom, deco });
      } finally {
        if (!skin) applyDeco();
      }
    }
    const blob = await new Promise((res) => canvas.toBlob(res, 'image/png'));
    const file = new File([blob], `okaystra-cover-${padS ? 'pad' : tile ? 'tile-' + song.id : lv.id}.png`, { type: 'image/png' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({ files: [file] });
        return;
      } catch (e) {
        if (e && e.name === 'AbortError') return;
      }
    }
    $('#share-title').textContent = '릴스 썸네일';
    $('#share-hint').textContent = '이미지를 길게 눌러 저장하고, 릴스 올릴 때 커버로 고르세요!';
    $('#share-img').src = canvas.toDataURL('image/png');
    openModal('modal-share');
  } catch (e) {
    console.error(e);
    toast('썸네일을 만들지 못했어요. 다시 해 주세요');
  }
}

async function studioStart() {
  const st = state.studio;
  st.top = $('#studio-top').value.trim();
  st.bottom = $('#studio-bottom').value.trim();
  st.endText = $('#studio-end').value.trim();
  st.endSub = $('#studio-endsub').value.trim();
  st.file = $('#studio-file').checked;
  st.skin = $('#studio-skin').checked;
  st.quizBars = Number($('#quiz-bars').value || st.quizBars || 8);
  st.failSec = Number($('#fail-secs').value || st.failSec || 12);
  st.tileLaps = Number($('#tile-laps').value || st.tileLaps || 1);
  st.padLen = Number($('#pad-len').value);
  if (!PAD_LENS.includes(st.padLen)) st.padLen = 30;
  st.padBeat = $('#pad-speed').value;
  if (isPadStudio()) st.padIntro = $('#pad-intro').value.trim();
  if (!PAD_BEATS.includes(st.padBeat)) st.padBeat = 's150';
  save('studio', { level: st.level, mode: st.mode, top: st.top, bottom: st.bottom, file: st.file, skin: st.skin, format: st.format || 'play', quizBars: st.quizBars, failSec: st.failSec, game: st.game || 'drum', tileSong: st.tileSong, tileLaps: st.tileLaps, endText: st.endText, endSub: st.endSub, padSel: st.padSel, padLen: st.padLen, padBeat: st.padBeat, padIntro: st.padIntro });
  if (isPadStudio()) return studioPadStart();
  if (isTileStudio()) return studioTileStart();
  const playId = studioPlayId();
  closeModal('modal-studio-done');
  await audio.unlock();
  st.active = true;
  state.auto = st.mode === 'auto';
  // 9:16 화면을 먼저 깔고 카운트다운
  show('screen-game');
  $('#screen-game').classList.add('studio-mode');
  const lv = playable(playId) || getLevel(1);
  renderer.studio = studioOverlay(lv);
  renderer.studioSkin = st.skin !== false; // 🎨 상점에서 장착한 스킨·무대·드럼도 영상에 (2026-11-23 사용자)
  setKit(lv);
  await fontsReady(`${renderer.studio.top || ''}${renderer.studio.bottom || ''}${renderer.studio.label || ''}`);
  await new Promise((r) => requestAnimationFrame(r));
  await renderer.resize(Math.min(3, Math.max(2, 1080 / ($('#game-canvas').clientWidth || 390))));
  renderer.draw({ now: -1, notes: [], approach: 1.5, beatDur: 60 / lv.bpm, combo: 0, score: 0, playing: false }, performance.now() / 1000);
  const box = $('#studio-count');
  box.hidden = false;
  $('#studio-count-msg').textContent = st.file ? '녹화 준비 중… 화면 그대로 영상으로 저장돼요' : '폰 화면 녹화 켜셨나요? 곧 시작해요 (곡이 멈추면 화면을 톡)';
  for (const n of ['3', '2', '1']) {
    $('#studio-count-num').textContent = n;
    await new Promise((r) => setTimeout(r, 800));
    if (!st.active) {
      box.hidden = true;
      return;
    }
  }
  box.hidden = true;
  if (playId === BEAT_ID && sync.firstBeat != null && !st.file) toast('「영상 파일로 바로 저장」을 켜야 화면 녹화한 노래 박에 맞춰져요', 3000);
  // 박자 맞추기(화면 녹화로 맞춤)는 녹화를 '노래 구간 시작' 순간에 시작 → startLevel 뒤에
  if (st.file && !(playId === BEAT_ID && sync.firstBeat != null)) startRecorder();
  await startLevel(playId);
}

function startRecorder(cv = $('#game-canvas')) {
  const st = state.studio;
  try {
    const mime = pickMime();
    const v = cv.captureStream(60);
    const a = audio.captureStream();
    const stream = new MediaStream([...v.getVideoTracks(), ...a.getAudioTracks()]);
    const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 8_000_000 });
    st.chunks = [];
    st.mime = mime;
    rec.ondataavailable = (e) => e.data && e.data.size && st.chunks.push(e.data);
    rec.start(250);
    st.recorder = rec;
    st.recCtx = audio.ctx.currentTime; // 영상 0초 = 이 소리 시각 (첫 쿵이 영상 몇 초인지 계산용)
  } catch (e) {
    st.recorder = null;
    toast('영상 저장을 시작하지 못했어요. 화면 녹화로 찍어주세요.');
  }
}

function stopRecorder() {
  const st = state.studio;
  const rec = st.recorder;
  st.recorder = null;
  if (!rec || rec.state === 'inactive') return Promise.resolve(null);
  return new Promise((resolve) => {
    rec.onstop = () => resolve(new Blob(st.chunks, { type: (st.mime || 'video/webm').split(';')[0] }));
    rec.stop();
  });
}

/** 💀 실패 영상: 하트가 다 떨어짐 → '띠로리' + 그대로 끝 (studioFinish 가 도발 문구 장면을 찍음) */
function studioFailDeath() {
  const g = state.game;
  if (!g || !state.studio.active) return;
  g.giveUp();
  try {
    audio.aww();
  } catch {}
}

async function studioFinish(res) {
  const st = state.studio;
  // 마지막 장면(환호하는 마스코트)을 잠깐 더 담기
  const g = state.game;
  const t0 = performance.now();
  const died = !!(res.failed && g && g.level.failReel);
  await new Promise((resolve) => {
    (function hold() {
      const rt = performance.now() / 1000;
      renderer.draw(
        {
          now: died ? g.diedAt : g.endTime,
          notes: died ? g.notes : [],
          dead: died,
          lives: died ? 0 : null,
          maxLives: MAX_LIVES,
          progress: res.progress,
          approach: g.approach,
          beatDur: g.beat,
          combo: g.combo,
          score: res.score,
          playing: false,
          finished: true,
          round: g.roundInfo || null,
          cleared: res.challenge ? res.roundsCleared : 0,
        },
        rt
      );
      // 노래 맞히기: 정답이 뜨는 장면을 넉넉히
      if (performance.now() - t0 < (renderer.studio && (renderer.studio.quiz || died) ? 3600 : res.challenge ? 2400 : 1500)) requestAnimationFrame(hold);
      else resolve();
    })();
  });
  // 박자 맞추기: 첫 쿵이 영상 몇 초에 나오나 (인스타에서 노래 첫 박을 여기에 맞춤)
  const firstHit = g && g.level.beat && st.recorder && st.recCtx != null ? g.startTime + g.tempo.barStart(COUNT_IN_BARS) - st.recCtx : null;
  const blob = await stopRecorder();
  st.active = false;
  state.auto = false;
  const video = $('#studio-video');
  if (st.blobUrl) URL.revokeObjectURL(st.blobUrl);
  st.blob = blob;
  if (blob && blob.size) {
    st.blobUrl = URL.createObjectURL(blob);
    video.src = st.blobUrl;
    video.onloadedmetadata = () => {
      try {
        video.currentTime = 0.1;
      } catch {}
    };
    video.hidden = false;
    $('#btn-studio-save').hidden = false;
    $('#studio-done-msg').textContent =
      g && g.level.withSong
        ? '노래를 같이 넣은 확인용 영상이에요. 박이 맞으면, 인스타에 올릴 건 「노래도 같이 틀기」를 끄고 다시 찍으세요 (노래는 인스타에서 넣기)'
        : g && g.level.synced
        ? (g.level.syncCountdown ? `영상 0초부터 노래가 나오고, ${g.level.syncCountdown}초 카운트다운 뒤 첫 박(영상 ${g.level.syncLead.toFixed(2)}초)부터 드럼이에요. ` : '') + '영상 0초 = 노래 구간 시작이에요. 인스타에서 같은 노래·같은 구간을 넣고 노래 클립을 맨 앞(0초)에 붙이면 맞아요. 드럼이 노래보다 빠르면 「싱크 보정」을 +, 늦으면 −로 바꿔 다시 찍기'
        : firstHit != null && firstHit > 0
        ? `영상이 만들어졌어요. 첫 쿵은 영상 약 ${firstHit.toFixed(1)}초예요. 인스타에서 영상 앞을 그만큼 잘라내고, 노래는 하이라이트 첫 박(첫 강세)부터 시작하게 고르면 박자가 맞아요.`
        : '영상이 만들어졌어요. 저장해서 릴스에 올려보세요!';
    // 보정 없이 첫 쿵이 와야 할 영상 시각과 비교 (보정값은 그 차이만큼)
    if (g && g.level.synced && !g.level.withSong && state.studio.mode === 'auto' && firstHit != null) syncSelfCheck(blob, firstHit, g.level.syncLead);
  } else {
    video.hidden = true;
    $('#btn-studio-save').hidden = true;
    $('#studio-done-msg').textContent = '화면 녹화를 멈추고 사진 앱에서 확인하세요. 위아래를 9:16으로 잘라 쓰면 딱 맞아요.';
  }
  if (!res.auto && !res.challenge && !res.failed && !isQuizId(res.levelId)) saveBest(res);
  openModal('modal-studio-done');
}

/** 🎹 타일로 영상 찍기: 9:16 타일 화면에 위·아래 문구, 자동 연주(늘 PERFECT·안 죽음) / 내가 직접. 코인·기록·랭킹 없음 */
async function studioTileStart() {
  const st = state.studio;
  // 🎵 내 노래 파일로: 박자 자리에 타일 + 노래가 영상에 같이 (2026-11-28 사용자)
  let mine = null;
  if (st.tileSong === 'my') {
    mine = mySongTile({ diff: my.sdiff, start: parseTime($('#stile-start').value), len: Number($('#stile-len').value) || 0 });
    if (!mine) return toast('타일을 못 만들었어요. 시작 위치나 길이를 바꿔 보세요');
  }
  const song = mine ? null : tileSong(tileId(st.tileSong)) || tileSong(tileId(TILE_SONGS[0].id));
  if (!song && !mine) return;
  closeModal('modal-studio-done');
  await audio.unlock();
  st.active = true;
  stopTilePreview();
  stopTile();
  tp.map = null;
  tp.room = null;
  tp.my = false;
  tp.practice = 0;
  tp.gen = (tp.gen || 0) + 1;
  const scr = $('#screen-tplay');
  scr.classList.add('reel');
  show('screen-tplay');
  tpLayers(null);
  tpStage();
  audio.ensure();
  await Promise.race([audio.loadPiano(), new Promise((r) => setTimeout(r, 3000))]);
  if (audio.orchOn) audio.loadOrch().catch(() => {});
  const label = mine ? `🎵 ${my.name || '내 노래'}` : `🎹 ${song.level.composer} ${song.level.name}`;
  await fontsReady(`${st.top}${st.bottom}${label}${st.endText || ''}${st.endSub || ''}별개클리어다이아달성완주에서탈락%…0123456789`);
  if (!st.active) return;
  const skin = st.skin !== false ? tileSkin() : { key: 'basic', palette: null, fx: null };
  const g = new TileGame({
    audio,
    canvas: $('#tp-canvas'),
    songId: mine ? 0 : song.id,
    lap: mine ? mine.lap : null,
    songAudio: mine ? { buf: my.buf, offset: mine.offset } : null,
    skin,
    hue: mine ? 200 : TILE_HUES[(song.order - 1) % TILE_HUES.length],
    auto: st.mode === 'auto',
    reel: { top: st.top, bottom: st.bottom, label, end: st.endText || st.endSub ? { big: st.endText, sub: st.endSub } : null },
    maxLaps: mine ? 1 : [1, 2, 4].includes(st.tileLaps) ? st.tileLaps : 1,
    onEnd: (r) => studioTileFinish(r),
  });
  if (isLocalDev()) window.__tg = g;
  tp.game = g;
  g.resize(); // 「시작」 화면을 먼저 그려 둠
  const box = $('#tp-count');
  box.hidden = false;
  $('#tp-count-msg').textContent = st.file ? '녹화 준비 중… 화면 그대로 영상으로 저장돼요' : st.mode === 'auto' ? '폰 화면 녹화 켜셨나요? 곧 시작해요' : '폰 화면 녹화 켜셨나요? 「시작」 타일을 누르면 시작해요';
  for (const n of ['3', '2', '1']) {
    $('#tp-count-num').textContent = n;
    await new Promise((r) => setTimeout(r, 800));
    if (!st.active || tp.game !== g) {
      box.hidden = true;
      return;
    }
  }
  box.hidden = true;
  if (st.file) startRecorder($('#tp-canvas'));
  g.start();
}
/** 🎲 쿵짝 패드로 영상 찍기: 9:16 패드 화면에 위·아래 문구, 자동 연주(멜로디 박자대로 맞는 패드) / 내가 직접. 기록 없음 */
async function studioPadStart() {
  const st = state.studio;
  const pk = studioPadPick();
  if (!pk.level) return;
  closeModal('modal-studio-done');
  await audio.unlock();
  st.active = true;
  stopPad();
  const scr = $('#screen-padplay');
  scr.classList.add('reel');
  show('screen-padplay');
  padLayers(null);
  padStageSize();
  audio.ensure();
  await Promise.race([audio.loadPiano(), new Promise((r) => setTimeout(r, 3000))]);
  const auto = st.mode === 'auto';
  const bt = String(st.padBeat || 's150');
  const steady = auto && bt[0] === 's';
  const speed = auto && bt[0] === 'm' ? Number(bt.slice(1)) || 1 : 1;
  const bpm = steady ? Number(bt.slice(1)) : Math.round(pk.level.bpm * speed);
  const label = `🎲 ${pk.level.name} · ${bpm} BPM`;
  await fontsReady(`${st.top}${st.bottom}${label}${st.endText || ''}${st.endSub || ''}${st.padIntro ?? PAD_INTRO}주사위개완성초클리어실수딱!PERFECTCLEAR0123456789/`);
  if (!st.active) return;
  padStageSize();
  const g = new PadGame({
    audio,
    canvas: $('#pad-canvas'),
    level: pk.level,
    chart: pk.chart,
    auto: st.mode === 'auto',
    maxSec: st.padLen || 0,
    speed,
    beat: steady ? 60 / bpm : 0,
    intro: st.padIntro ?? PAD_INTRO,
    countIn: steady ? 3 : 0,
    reel: { top: st.top, bottom: st.bottom, label, end: st.endText || st.endSub ? { big: st.endText, sub: st.endSub } : null },
    onEnd: (r) => studioPadFinish(r),
  });
  pad.game = g;
  g.resize();
  g._draw(performance.now()); // 첫 화면을 먼저 그려 둠
  const box = $('#pad-count');
  box.hidden = false;
  $('#pad-count-msg').textContent = st.file ? '녹화 준비 중… 화면 그대로 영상으로 저장돼요' : st.mode === 'auto' ? '폰 화면 녹화 켜셨나요? 곧 시작해요' : '폰 화면 녹화 켜셨나요? 끝나면 패드를 쳐요';
  for (const n of ['3', '2', '1']) {
    $('#pad-count-num').textContent = n;
    await new Promise((r) => setTimeout(r, 800));
    if (!st.active || pad.game !== g) {
      box.hidden = true;
      return;
    }
  }
  box.hidden = true;
  if (st.file) startRecorder($('#pad-canvas'));
  g.start();
}
async function studioPadFinish(r) {
  pad.game = null;
  const msg = r.complete ? `영상이 만들어졌어요 (${r.time.toFixed(1)}초 · 실수 ${r.miss}). 저장해서 릴스에 올려보세요!` : `영상이 만들어졌어요 (주사위 ${r.done}개). 저장해서 릴스에 올려보세요!`;
  return studioReelDone(msg, 300);
}
async function studioTileFinish(r) {
  if (tp.game) tp.game = null;
  const st = state.studio;
  return studioReelDone(`영상이 만들어졌어요 (${fmt(r.tiles)}점). 저장해서 릴스에 올려보세요!`, st.endText || st.endSub ? 400 : 1200);
}
/** 타일·패드 영상이 끝남 → 녹화 멈추고 저장 창 */
async function studioReelDone(doneMsg, tail) {
  const st = state.studio;
  if (!st.active) return;
  // 마지막 장면(별·다이아 / 끝 문구)을 잠깐 더 담기 — 끝 문구는 판이 이미 3.8초 보여 줌
  await new Promise((res) => setTimeout(res, tail));
  const blob = await stopRecorder();
  st.active = false;
  const video = $('#studio-video');
  if (st.blobUrl) URL.revokeObjectURL(st.blobUrl);
  st.blob = blob;
  if (blob && blob.size) {
    st.blobUrl = URL.createObjectURL(blob);
    video.src = st.blobUrl;
    video.onloadedmetadata = () => {
      try {
        video.currentTime = 0.1;
      } catch {}
    };
    video.hidden = false;
    $('#btn-studio-save').hidden = false;
    $('#studio-done-msg').textContent = doneMsg;
  } else {
    video.hidden = true;
    $('#btn-studio-save').hidden = true;
    $('#studio-done-msg').textContent = '화면 녹화를 멈추고 사진 앱에서 확인하세요. 위아래를 9:16으로 잘라 쓰면 딱 맞아요.';
  }
  openModal('modal-studio-done');
}

async function studioSave() {
  const st = state.studio;
  if (!st.blob) return;
  const ext = st.blob.type.includes('mp4') ? 'mp4' : 'webm';
  const file = new File([st.blob], `okaystra-${isPadStudio() ? 'pad-' + String(st.padSel || 'st:0').replace(':', '') : isTileStudio() ? 'tile-' + st.tileSong : isQuizFormat() ? 'quiz-' + st.level : isFailFormat() ? 'fail-' + st.level : isChallengeId(st.level) ? 'challenge' : st.level + '단계'}.${ext}`, { type: st.blob.type });
  try {
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({ files: [file] });
      return;
    }
  } catch (e) {
    if (e && e.name === 'AbortError') return;
  }
  const a = document.createElement('a');
  a.href = st.blobUrl;
  a.download = file.name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  if (ext === 'webm') toast('webm 파일이에요. 인스타에 안 올라가면 mp4로 변환해 주세요', 3500);
}

async function studioStop() {
  const st = state.studio;
  st.active = false;
  $('#studio-count').hidden = true;
  if (state.game) state.game.stop();
  stopTile();
  stopPad();
  await stopRecorder();
  state.auto = false;
  $('#screen-game').classList.remove('studio-mode');
  renderer.studio = null;
  openStudio();
}

// ---------------- 이벤트 연결 ----------------
// ---------------- 🏆 랭킹전 (실시간 매칭 → 안 잡히면 고스트) ----------------
//   실시간 상대를 RANKED_WAIT_MS 동안 찾고(5초마다 물어봄), 붙으면 서버가 바로 시작 시각을 정함.
//   안 잡히면 비슷한 점수인 사람의 예전 판(고스트)과 겨룸. 판이 끝나면 /api/ranked 로 결과 한 번 → 엘로 점수.
const RANKED_WAIT_MS = 20_000;
const roomUi = { round: 0, newMode: 'versus' };
const rk = { info: null, infoAt: 0, sub: null, game: null };
const TIER_UI = { bronze: ['🥉', '브론즈'], silver: ['🥈', '실버'], gold: ['🥇', '골드'], diamond: ['💎', '다이아'], master: ['👑', '마스터'] };
const TIER_MIN = { bronze: 0, silver: 1100, gold: 1300, diamond: 1500, master: 1700 };
const tierOfRating = (r) => Object.keys(TIER_MIN).reduce((t, k) => (r >= TIER_MIN[k] ? k : t), 'bronze');
const tierHtml = (key, rating) => `${TIER_UI[key] ? TIER_UI[key][0] + ' ' + TIER_UI[key][1] : ''}${rating != null ? ` <b>${fmt(rating)}</b>` : ''}`;
function roomOtherName() {
  const o = state.roomClient && state.roomClient.other;
  if (!o) return '상대';
  return o.rt != null ? `${TIER_UI[tierOfRating(o.rt)][0]}${o.name}` : o.name;
}
/** 서버 방 이름 규칙(글자·숫자·_ . 공백, 12자)에 맞춘 내 이름 */
function myRoomName() {
  const raw = (state.me && state.me.player && state.me.player.username) || load('roomName', '') || '';
  return raw.replace(/[^\p{L}\p{N}_. ]/gu, '').trim().slice(0, 12) || '드러머';
}
function roomErrText(e) {
  const k = (e && (e.data && e.data.error)) || (e && e.message) || '';
  return (
    {
      rate_limited: '잠시 뒤 다시 해 주세요',
      busy: '서버가 붐벼서 멀티는 잠시 쉬어요 · 혼자 치기는 그대로예요',
      no_server: '지금은 서버에 연결할 수 없어요',
      room_gone: '대결이 끝났어요',
      daily_limit: '오늘 랭킹전은 다 쳤어요! 내일 다시 만나요 (하루 30판)',
      confirm_required: '🏆 랭킹전은 팔로워 인증을 받아야 할 수 있어요',
      confirm_pending: '🏆 랭킹전은 팔로워 인증을 받아야 할 수 있어요',
    }[k] || '연결이 불안정해요. 잠시 뒤 다시 해 주세요'
  );
}
/** 대결 창에서 보일 칸: entry(처음) · wait(랭킹전 상대 찾는 중) · lobby(친구 방 대기실) */
function roomPanel(which) {
  $('#room-entry').hidden = which !== 'entry';
  $('#room-wait').hidden = which !== 'wait';
  $('#room-lobby').hidden = which !== 'lobby';
}
/** 랭킹전·건의하기 잠금: 팔로워 인증 안 했으면 true (개발용 ?gate=open 이면 풀림) */
function followGated() {
  return state.cfg.gateMode !== 'open' && !isConfirmed() && !freePass();
}
function openRoom(code) {
  if (followGated()) {
    openVerify(null, { label: '⚔️ 친구 대결은 팔로워만', then: () => openRoom(code) });
    return;
  }
  const c = state.roomClient;
  const friend = c.active && c.room && !c.room.pub;
  roomPanel(friend ? 'lobby' : c.active && c.waiting ? 'wait' : 'entry');
  if (friend) renderFriendRoom(c.room);
  else {
    $('#room-name').value = load('roomName', '') || myRoomName();
    if (code) $('#room-code').value = code;
    $$('#room-mode-new [data-mode]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.mode === roomUi.newMode)));
    showRushWaiting();
  }
  openModal('modal-room');
}
function renderRoom(room) {
  const c = state.roomClient;
  if (!room || !c.active) return;
  if (room.pub !== 'ranked') return renderFriendRoom(room);
  // 상대가 붙으면 서버가 정한 시각에 같이 시작
  if (room.status === 'playing' && room.startAt && room.round !== roomUi.round) {
    roomUi.round = room.round;
    stopWaitTimer();
    const startAt = c.toLocal(room.startAt);
    if (startAt - Date.now() > -2000) {
      closeModal('modal-room');
      rk.game = { kind: 'live', levelId: room.level };
      startLevel(room.level, { room: { startAt, mode: 'versus', round: room.round, ranked: true } });
      return;
    }
  }
  if ($('#screen-result').classList.contains('in-room')) renderRoomResult();
}
function stopWaitTimer() {
  clearInterval(roomUi.waitTimer);
  roomUi.waitTimer = null;
}
/** 🏆 랭킹전 시작: 실시간 상대 찾기 → RANKED_WAIT_MS 안에 안 잡히면 고스트 */
async function rankedGo() {
  if (followGated()) return openRoom();
  if (needsCalibration()) {
    closeModal('modal-room');
    openCalibration({ required: true, after: () => openRoom() });
    return;
  }
  if (rk.info && rk.info.me && rk.info.me.left <= 0) return toast(roomErrText({ message: 'daily_limit' }), 3000);
  // 소리는 사용자가 누를 때만 켤 수 있어서 지금 켜 둠 (상대를 찾으면 타이머로 시작)
  await audio.unlock();
  roomUi.round = 0;
  const c = state.roomClient;
  try {
    if (c.active) await c.leave();
    const waiting = await c.quick(myRoomName(), 'ranked');
    if (!waiting) return; // 바로 붙음 → renderRoom 이 시작
  } catch (e) {
    toast(roomErrText(e), 3000);
    return;
  }
  openModal('modal-room');
  roomPanel('wait');
  const t0 = Date.now();
  const tick = async () => {
    if (!c.active || !c.waiting) return stopWaitTimer();
    const left = Math.max(0, Math.ceil((RANKED_WAIT_MS - (Date.now() - t0)) / 1000));
    $('#room-wait-title').textContent = `실시간 상대 찾는 중… ${left}초`;
    $('#room-wait-sub').textContent = '안 잡히면 비슷한 실력의 고스트와 겨뤄요';
    if (Date.now() - t0 < RANKED_WAIT_MS) return;
    stopWaitTimer();
    // 마지막으로 한 번 더 확인 (그 사이 누가 붙었으면 실시간으로)
    await c.poll();
    if (!c.active || !c.waiting) return;
    await c.leave();
    rankedGhost();
  };
  stopWaitTimer();
  tick();
  roomUi.waitTimer = setInterval(tick, 1000);
}
async function rankedGhost() {
  $('#room-wait-title').textContent = '👻 고스트 불러오는 중…';
  $('#room-wait-sub').textContent = '';
  let r;
  try {
    r = await state.api.ranked({ action: 'ghost' });
  } catch (e) {
    roomPanel('entry');
    toast(roomErrText(e), 3000);
    return;
  }
  closeModal('modal-room');
  const g = { ...r.ghost, name: `👻${r.ghost.name}`, rt: r.ghost.rating };
  rk.game = { kind: 'ghost', gid: r.gid, levelId: g.levelId };
  toast(`👻 ${r.ghost.name} 님의 기록과 대결! ${TIER_UI[tierOfRating(g.rating)][0]} ${fmt(g.rating)}`, 2600);
  startLevel(g.levelId, { room: { ghost: g, gid: r.gid, mode: 'versus' } });
}
/** 판 끝 → 결과 보내기 (실시간은 상대가 끝날 때까지 몇 번 다시) */
async function submitRanked(res) {
  const sub = rk.sub;
  if (!sub || sub.res !== res || sub.state !== 'idle') return;
  sub.state = 'sending';
  const c = state.roomClient;
  const body = { action: 'result', levelId: res.levelId, score: res.score, timeline: res.timeline, died: !!(res.failed || res.died) };
  if (res.room.ghost) Object.assign(body, { kind: 'ghost', gid: res.room.gid });
  else Object.assign(body, { kind: 'live', code: sub.code, slot: sub.slot, key: sub.key });
  try {
    const d = await state.api.ranked(body);
    if (d.wait) {
      sub.state = sub.tries++ < 30 ? 'idle' : 'error';
      if (sub.state === 'idle') setTimeout(() => submitRanked(res), 4000);
      return;
    }
    sub.state = 'done';
    sub.data = d;
    rk.infoAt = 0;
    if (d.tierUp && TIER_UI[d.tierUp] && d.delta > 0) setTimeout(() => toast(`🎉 ${TIER_UI[d.tierUp].join(' ')} 승급!`, 3200), 600);
    if (!res.room.ghost) c.leave();
  } catch (e) {
    sub.state = 'error';
    sub.err = e;
  }
  renderRoomResult();
}
/** 결과 화면: 랭킹전 / 친구 대결 결과 */
function renderRoomResult() {
  const res = state.lastResult;
  if (!res || !res.room) return;
  if (res.room.ranked || res.room.ghost) renderRankedResult();
  else if (res.room.rush) renderRushResult();
  else if (res.room.sum) renderSumResult();
  else renderFriendResult();
  vsEndSync($('#res-room'), res);
}

// ----- ⚔️ 멀티 끝 → 점수 창 (2026-11-27 사용자 '바로 끝나니까 잘못 눌려서 다시 멀티를 돌린다') -----
// 판이 끝나 '새 상대 찾기·한 판 더' 버튼이 뜨는 순간 점수 창을 먼저 덮음 → 치던 손가락이 버튼을 못 누름.
// 확인을 눌러 창을 닫은 뒤에도 잠깐은 결과 버튼을 무시.
const VSEND_OK_MS = 900; // 창이 뜬 뒤 이 시간 동안은 '확인'도 안 눌림
const VSEND_AFTER_MS = 700; // 창을 닫은 뒤 이 시간 동안 결과 버튼 무시
const vsEnd = { key: null, openedAt: -Infinity, closedAt: -Infinity };
const VSEND_BTNS = ['room-again', 'room-next', 'room-leave', 'rush-next', 'tvs-leave', 'tvs-rush', 'tvs-again'];
/** box 안에 결과 버튼이 떠 있으면(= 최종 결과) 점수 창을 띄우고, 이미 떠 있으면 내용만 새로 */
function vsEndSync(box, key) {
  if (!box || !key || !box.querySelector('.room-acts, .tp-res-btns')) return;
  const modal = $('#modal-vsend');
  if (vsEnd.key !== key) {
    vsEnd.key = key;
    vsEnd.openedAt = performance.now();
    modal.hidden = false;
    const ok = $('#vsend-ok');
    ok.disabled = true;
    setTimeout(() => (ok.disabled = false), VSEND_OK_MS);
  } else if (modal.hidden) return; // 이미 확인하고 닫았음 → 다시 안 띄움
  const body = $('#vsend-body');
  body.innerHTML = box.innerHTML;
  body.querySelectorAll('.room-acts, .tp-res-btns').forEach((x) => x.remove());
}
function vsEndClose() {
  if (performance.now() - vsEnd.openedAt < VSEND_OK_MS) return;
  $('#modal-vsend').hidden = true;
  vsEnd.closedAt = performance.now();
}
/** 점수 창이 떠 있거나 막 닫은 직후면 결과 버튼 입력을 막음 */
function vsEndBlocks(action) {
  if (!VSEND_BTNS.includes(action)) return false;
  return !$('#modal-vsend').hidden || performance.now() - vsEnd.closedAt < VSEND_AFTER_MS;
}
/** 🎵 결과 화면: 3곡 합산 (곡 사이엔 다음 곡 기다림, 3곡 끝나면 합계로 승패) */
function renderSumResult() {
  const c = state.roomClient;
  const box = $('#res-room');
  const res = state.lastResult;
  const sm = res && res.room && res.room.sum;
  if (!sm) return;
  box.hidden = false;
  const u = roomUi.sum && roomUi.sum.setFrom === sm.setFrom ? roomUi.sum : (roomUi.sum = { setFrom: sm.setFrom, mine: [], theirs: [] });
  u.mine[sm.idx] = res.score;
  const sameSet = c.active && c.room && c.room.sum && c.room.sum.setFrom === sm.setFrom;
  const o = c.active ? c.other : null;
  // 상대 곡별 점수: 서버에 쌓인 것 + 이번 곡은 실시간으로 받은 끝 점수
  if (sameSet && o && o.sums) o.sums.forEach((v, i) => v != null && (u.theirs[i] = v));
  if (sameSet && o && o.final && c.room.round === res.room.round) u.theirs[sm.idx] = o.final.score;
  if (o && o.name) u.opName = o.name;
  const name = escapeHtml(u.opName || '상대');
  const total = (a) => a.reduce((t, v) => t + (v || 0), 0);
  const last = sm.idx >= sm.n - 1;
  const gone = !c.active || !o || (o.left && !(o.final && c.room.round === res.room.round));
  const nextUp = sameSet && c.room.round > res.room.round;
  const opDone = u.theirs[sm.idx] != null;
  const rows = Array.from({ length: sm.n }, (_, i) =>
    `<div class="room-row"><span><small>${i + 1}곡</small></span><span>${u.mine[i] == null ? '-' : fmt(u.mine[i])}</span><span>${u.theirs[i] == null ? '-' : fmt(u.theirs[i])}</span></div>`
  ).join('');
  const table = `<div class="room-row"><span></span><span>나</span><span>${name}</span></div>${rows}
    <div class="room-row"><span><b>합계</b></span><span><b>${fmt(total(u.mine))}</b></span><span><b>${fmt(total(u.theirs))}</b></span></div>`;
  const acts = '<div class="room-acts"><button class="btn btn-primary" data-action="room-again">한 판 더</button><button class="btn btn-ghost" data-action="room-leave">방 나가기</button></div>';
  let head;
  if (gone && !(last && opDone)) {
    head = `<div class="room-word win">승리! 🎉</div><div class="room-why">${name} 님이 나갔어요</div>`;
    box.innerHTML = head + table + acts;
    return;
  }
  if (!opDone) {
    const pct = o && o.live ? ` ${Math.round((o.live.progress || 0) * 100)}%` : '';
    box.innerHTML = `<div class="room-word">${name} 님 아직 치는 중…${pct}</div><div class="room-why">${last ? '끝나면 합계로 승패가 나와요' : `둘 다 끝나면 ${sm.idx + 2}곡째가 이어져요`}</div>${table}`;
    return;
  }
  if (!last) {
    box.innerHTML = `<div class="room-word">${sm.idx + 1}곡 끝! ${nextUp ? `${sm.idx + 2}곡째 곧 시작해요…` : `${sm.idx + 2}곡째 준비 중…`}</div>${table}`;
    return;
  }
  const r = roomOutcome('versus', total(u.mine), total(u.theirs)).result;
  head = `<div class="room-word ${r}">${{ win: '승리! 🎉', lose: '아쉽게 패배…', draw: '무승부!' }[r]}</div><div class="room-why">3곡 합계로 승부</div>`;
  box.innerHTML = head + table + acts;
}
/** 결과 화면: 랭킹전 결과 (승패 · 점수 변화) */
function renderRankedResult() {
  const c = state.roomClient;
  const box = $('#res-room');
  const res = state.lastResult;
  if (!res || !res.room) return;
  box.hidden = false;
  if (!rk.sub || rk.sub.res !== res) rk.sub = { res, state: 'idle', tries: 0, code: c.code, slot: c.slot, key: c.key };
  const sub = rk.sub;
  const mine = res.score;
  const died = !!(res.failed || res.died);
  const word = { 1: '승리! 🎉', 0: '아쉽게 패배…', 0.5: '무승부!' };
  const cls = { 1: 'win', 0: 'lose', 0.5: 'draw' };
  let opName, theirs, result = null, why = '';
  if (res.room.ghost) {
    const g = res.room.ghost;
    opName = g.name;
    theirs = g.score;
    result = died ? 0 : mine === theirs ? 0.5 : mine > theirs ? 1 : 0;
    if (died) why = '목숨을 다 썼어요';
  } else {
    const o = c.active ? c.other : null;
    opName = o ? roomOtherName() : sub.opName || '상대';
    if (o) sub.opName = opName;
    theirs = o && o.final ? o.final.score : o && o.live ? o.live.score : null;
    if (theirs != null) sub.theirs = theirs;
    else theirs = sub.theirs ?? null;
    if (sub.data) result = sub.data.result;
    else if (o && o.final) result = !!o.final.died !== died ? (died ? 0 : 1) : mine === o.final.score ? 0.5 : mine > o.final.score ? 1 : 0;
    else if (o && o.left) result = 1;
    if (result === 1 && ((o && o.left && !o.final) || (sub.data && sub.data.opGone))) why = '상대가 나갔어요';
    else if (result === 1 && o && o.final && o.final.died) why = `${escapeHtml(o.name)} 님이 먼저 목숨을 다 썼어요`;
    else if (result === 0 && died) why = '내가 먼저 목숨을 다 썼어요';
  }
  if (sub.data && sub.data.void) result = null;
  let head;
  if (sub.data && sub.data.void) head = '<div class="room-word">상대가 시작 전에 나갔어요 · 점수 변화 없음</div>';
  else if (result == null) head = `<div class="room-word">${escapeHtml(opName)} 님 아직 치는 중…</div>`;
  else head = `<div class="room-word ${cls[result]}">${word[result]}</div>${why ? `<div class="room-why">${why}</div>` : ''}`;
  let rating = '';
  if (sub.state === 'done' && sub.data && !sub.data.void) {
    const d = sub.data;
    rating = `<div class="rk-delta ${d.delta >= 0 ? 'up' : 'down'}">${tierHtml(d.tier, d.rating)} <span>${d.delta >= 0 ? '+' : ''}${d.delta}</span></div>${d.placement ? `<div class="room-why">배치고사 ${d.placement}판 남음</div>` : ''}`;
  } else if (sub.state === 'error') rating = `<div class="room-why">${roomErrText(sub.err)} · 점수 반영이 안 됐어요</div>`;
  else rating = '<div class="room-why">점수 계산 중…</div>';
  box.innerHTML = `${head}${rating}
    <div class="room-row"><span>나<b>${fmt(mine)}</b></span><span>VS</span><span>${escapeHtml(opName)}<b>${theirs == null ? '-' : fmt(theirs)}</b></span></div>
    <div class="room-acts"><button class="btn btn-primary" data-action="room-next">🏆 한 판 더</button><button class="btn btn-ghost" data-action="room-leave">나가기</button></div>`;
  // 결과가 정해지면 서버로 (실시간은 서버가 상대 점수를 확인)
  if (sub.state === 'idle' && (res.room.ghost || result != null)) submitRanked(res);
}
/** 🎲 지금 기다리는 사람 수 (창 열 때 한 번만 물어봄 — 요청 아끼려고 폴링 안 함, 10초 안에 다시 열면 그대로) */
async function showRushWaiting() {
  const el = $('#rush-wait');
  if (Date.now() - (roomUi.cntAt || 0) < 10_000) return;
  roomUi.cntAt = Date.now();
  const n = await state.roomClient.waitingCounts();
  if (!n || n.rush == null) {
    el.hidden = true;
    return;
  }
  el.hidden = false;
  el.classList.toggle('on', n.rush > 0);
  el.textContent = n.rush > 0 ? `지금 대기 ${n.rush >= 5 ? '5명+' : n.rush + '명'} · 바로 붙어요!` : '지금 대기 0명';
  const te = $('#tiles-wait');
  if (te && n.tiles != null) {
    te.hidden = false;
    te.classList.toggle('on', n.tiles > 0);
    te.textContent = n.tiles > 0 ? `지금 대기 ${n.tiles >= 5 ? '5명+' : n.tiles + '명'} · 바로 붙어요!` : '지금 대기 0명';
  }
}
// ----- 🎲 랜덤 대결 (4~18단계 무작위 · 둘 다 깨면 다음 곡 · 먼저 쓰러지면 짐) -----
const RUSH_WAIT_MAX_MS = 3 * 60_000; // 이만큼 기다려도 안 잡히면 그만 (서버 요청 아끼기)
const rush = { over: null }; // 끝난 판 결과 (방을 나간 뒤에도 결과 화면에 그대로)
async function rushGo(bracket = 'rush') {
  if (bracket !== 'tiles' && bracket !== 'rush') bracket = 'rush';
  if (followGated()) {
    openVerify(null, { label: '🎲 랜덤 대결은 팔로워만', then: () => rushGo(bracket) });
    return;
  }
  if (bracket === 'rush' && needsCalibration()) {
    closeModal('modal-room');
    openCalibration({ required: true, after: rushGo });
    return;
  }
  // 소리는 사용자가 누를 때만 켤 수 있어서 지금 켜 둠 (상대를 찾으면 타이머로 시작)
  await audio.unlock();
  roomUi.round = 0;
  rush.over = null;
  const c = state.roomClient;
  try {
    if (c.active) await c.leave();
    const waiting = await c.quick(myRoomName(), bracket);
    if (!waiting) return; // 바로 붙음 → renderRoom 이 시작
  } catch (e) {
    toast(roomErrText(e), 3000);
    return;
  }
  openModal('modal-room');
  roomPanel('wait');
  const t0 = Date.now();
  const tick = async () => {
    if (!c.active || !c.waiting) return stopWaitTimer();
    const sec = Math.floor((Date.now() - t0) / 1000);
    $('#room-wait-title').textContent = `${bracket === 'tiles' ? '🎹' : '🎲'} 상대 찾는 중… ${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
    $('#room-wait-sub').textContent = '누가 들어오면 바로 시작해요 · 친구에게 랜덤 대결 들어오라고 해 보세요!';
    if (Date.now() - t0 < RUSH_WAIT_MAX_MS) return;
    stopWaitTimer();
    await c.poll();
    if (!c.active || !c.waiting) return;
    await c.leave();
    roomPanel('entry');
    toast('지금은 상대가 없어요. 조금 뒤에 다시 해 보세요', 3200);
  };
  stopWaitTimer();
  tick();
  roomUi.waitTimer = setInterval(tick, 1000);
}
/** 결과 화면: 랜덤 대결 (둘 다 깼으면 다음 곡 기다림 / 누가 쓰러졌으면 승패) */
function renderRushResult() {
  const c = state.roomClient;
  const box = $('#res-room');
  const res = state.lastResult;
  if (!res || !res.room) return;
  box.hidden = false;
  const acts = '<div class="room-acts"><button class="btn btn-hot" data-action="rush-next">🎲 새 상대 찾기</button><button class="btn btn-ghost" data-action="room-leave">나가기</button></div>';
  if (rush.over && rush.over.res === res) {
    box.innerHTML = rush.over.html + acts;
    return;
  }
  const round = res.room.round || 1;
  const o = c.active && c.room && c.room.round === round ? c.other : c.active && c.room && c.room.round > round ? { next: true } : null;
  const iDied = !!(res.failed || res.died);
  const mine = res.score;
  let r = null, why = '', theirs = null;
  if (o && o.next) {
    // 다음 곡이 벌써 정해짐 → 곧 시작 (renderFriendRoom 이 시작함)
    box.innerHTML = `<div class="room-word win">둘 다 깼어요! 🎉</div><div class="room-why">${round + 1}곡째 곧 시작해요…</div>`;
    return;
  }
  if (!c.active || !o || (o.left && !o.final)) {
    if (iDied) r = 'lose', why = '내가 먼저 목숨을 다 썼어요';
    else r = 'win', why = '상대가 나갔어요';
  } else if (iDied || (o.final && o.final.died)) {
    theirs = o.final ? o.final.score : o.live ? o.live.score : null;
    if (iDied && !(o.final && o.final.died)) r = 'lose', why = '내가 먼저 목숨을 다 썼어요';
    else if (!iDied) r = 'win', why = `${escapeHtml(o.name)} 님이 먼저 목숨을 다 썼어요`;
    else {
      r = roomOutcome('versus', mine, theirs).result;
      why = '둘 다 쓰러져서 점수로';
    }
  } else if (o.final) {
    box.innerHTML = `<div class="room-word win">둘 다 깼어요! 🎉</div><div class="room-why">다른 곡으로 ${round + 1}곡째 준비 중…</div>
      <div class="room-row"><span>나<b>${fmt(mine)}</b></span><span>VS</span><span>${escapeHtml(o.name)}<b>${fmt(o.final.score)}</b></span></div>`;
    return;
  } else {
    box.innerHTML = `<div class="room-word">${escapeHtml(o.name)} 님 아직 치는 중… ${o.live ? Math.round((o.live.progress || 0) * 100) + '%' : ''}</div><div class="room-why">상대도 깨면 다른 곡이 바로 이어져요</div>`;
    return;
  }
  const word = { win: '승리! 🎉', lose: '아쉽게 패배…', draw: '무승부!' };
  const name = o && o.name ? escapeHtml(o.name) : '상대';
  const html = `<div class="room-word ${r}">${word[r]}</div><div class="room-why">${why} · ${round}곡째에서 끝 (${round - 1}곡 같이 깸)</div>
    <div class="room-row"><span>나<b>${fmt(mine)}</b></span><span>VS</span><span>${name}<b>${theirs == null ? '-' : fmt(theirs)}</b></span></div>`;
  rush.over = { res, html };
  box.innerHTML = html + acts;
  if (c.active) c.leave(); // 판이 끝났으니 방에서 나옴
}
async function rushNext() {
  $('#screen-result').classList.remove('in-room');
  $('#res-room').hidden = true;
  document.body.classList.remove('room-game');
  show('screen-title');
  refreshTitle();
  openRoom();
  rushGo();
}
// ----- 👫 친구 대결 방 (코드로 만들고 들어가기) -----
function renderFriendRoom(room) {
  const c = state.roomClient;
  if (!room || !c.active) return;
  // 둘 다 준비 → 새 판 시작 (서버가 정한 시각에)
  if (room.status === 'playing' && room.startAt && room.round !== roomUi.round) {
    roomUi.round = room.round;
    const startAt = c.toLocal(room.startAt);
    if (startAt - Date.now() > -2000) {
      closeModal('modal-room');
      closeModal('modal-vsend');
      // 🎹 타일 곡이면 타일 대결 (시즌 2)
      if (tileSong(room.level)) {
        stopWaitTimer();
        rk.game = null;
        tilePlay(tileSong(room.level).id, { room: { startAt, round: room.round, pub: room.pub || null } });
        return;
      }
      // 개인전 + 방장이 '무제한'을 켰으면 서바이벌 (곡이 끝나도 둘 다 살아 있으면 끝없이 빨라짐). 아니면 원래 곡으로 점수 승부
      rk.game = null;
      if (room.pub === 'rush') {
        stopWaitTimer();
        startLevel(room.level, { room: { startAt, mode: 'versus', round: room.round, rush: true } });
        return;
      }
      // 🎵 3곡 합산: 하트 없이 끝까지, 지난 곡 점수를 더해서 보여 줌
      const sm = room.sum;
      const idx = sm ? room.round - sm.setFrom : -1;
      if (room.mode === 'versus' && sm && idx >= 0 && idx < sm.songs.length) {
        if (!roomUi.sum || roomUi.sum.setFrom !== sm.setFrom) roomUi.sum = { setFrom: sm.setFrom, mine: [], theirs: [] };
        const o = c.other;
        if (o && o.sums) o.sums.forEach((v, i) => v != null && (roomUi.sum.theirs[i] = v));
        const add = (a) => a.slice(0, idx).reduce((t, v) => t + (v || 0), 0);
        startLevel(room.level, { room: { startAt, mode: 'versus', round: room.round, sum: { idx, n: sm.songs.length, setFrom: sm.setFrom, prevMe: add(roomUi.sum.mine), prevOp: add(roomUi.sum.theirs) } } });
        return;
      }
      startLevel(room.mode === 'versus' && room.endless ? levelSurvivalId(room.level) : room.level, { room: { startAt, mode: room.mode, round: room.round } });
      return;
    }
  }
  if ($('#screen-result').classList.contains('in-room')) renderRoomResult();
  if (tp.room && !$('#tp-over').hidden) renderTileVs();
  // 🎲 랜덤 대결은 대기실 없음 (붙으면 바로 시작)
  if (room.pub === 'rush' || room.pub === 'tiles') {
    if (c.waiting && !$('#modal-room').hidden) roomPanel('wait');
    return;
  }
  // 빠른 대결: 아직 상대가 없으면 '찾는 중' 화면
  if (c.waiting) {
    roomUi.wasWaiting = true;
    roomPanel('wait');
    return;
  }
  if (roomUi.wasWaiting) {
    roomUi.wasWaiting = false;
    if (c.other) toast(`상대를 찾았어요! '준비!'를 누르면 시작해요`, 2800);
  }
  stopWaitTimer();
  roomPanel('lobby');
  const pub = !!room.pub;
  $('#room-code-show').textContent = room.code;
  // 빠른 대결 방은 코드·모드·곡 고르기 없음 (곡은 무작위)
  $('#room-code-box').hidden = pub;
  $('#room-mode').hidden = pub;
  $('#room-level').closest('.field').hidden = pub;
  const lk = $('#room-link');
  lk.hidden = !c.other;
  lk.classList.toggle('on', c.realtime);
  lk.textContent = c.realtime ? '⚡ 실시간 연결됨 — 점수가 바로바로 보여요' : '🔄 실시간 연결 중… (안 되면 조금 늦게 보여요)';
  const host = c.isHost;
  // 개인전 규칙: 점수 승부 / 💎 무제한(서바이벌) — 방장이 고름 (빠른 대결 방도)
  const versus = room.mode === 'versus';
  const tileRoom = !!tileSong(room.level);
  $('#room-rule').hidden = !versus || tileRoom;
  $('#room-rule-note').hidden = !versus || tileRoom;
  $('#room-mode').hidden = pub || tileRoom;
  $('#room-part').hidden = tileRoom;
  const rule = room.endless ? 'endless' : room.sum3 && !pub ? 'sum3' : 'score';
  $$('#room-rule [data-rule]').forEach((b) => {
    const on = b.dataset.rule === rule;
    b.hidden = b.dataset.rule === 'sum3' && pub; // 🎵 3곡 합산은 친구 방만
    b.setAttribute('aria-pressed', String(on));
    b.disabled = !host && !on;
  });
  const by = host ? '' : ' (방장이 골라요)';
  $('#room-rule-note').textContent =
    rule === 'endless'
      ? `💎 무제한: 곡이 끝나도 둘 다 살아 있으면 끝없이 빨라져요. 먼저 쓰러지면 져요${by}`
      : rule === 'sum3'
        ? `🎵 3곡 합산: 하트 없이 3곡을 끝까지 쳐요. 점수 합이 높으면 이겨요 (2·3곡은 비슷한 난이도로 무작위)${by}`
        : `🏆 점수 승부: 곡이 끝났을 때 점수가 높으면 이겨요. 먼저 쓰러지면 바로 져요${by}`;
  $$('#room-mode [data-mode]').forEach((b) => {
    b.setAttribute('aria-pressed', String(b.dataset.mode === room.mode));
    b.disabled = !host && b.dataset.mode !== room.mode;
  });
  const sel = $('#room-level');
  const drumOpts = LEVELS.filter((lv) => !lv.long).map((lv) => {
    const ok = lv.id <= FREE_UPTO || isConfirmed() || freePass();
    return `<option value="${lv.id}"${ok ? '' : ' disabled'}>${levelLabel(lv)} · ${lv.name}${ok ? '' : ' (잠김)'}</option>`;
  }).join('');
  // 🎹 시즌 2: 피아노 타일 곡도 (타일 대결 = 3바퀴 동안 친 타일 수 승부)
  const tileOpts = s2On() || tileSong(room.level)
    ? TILE_SONGS.map((t) => {
        const song = tileSong(tileId(t.id));
        const ok = !tileLocked(song);
        return `<option value="${song.key}"${ok ? '' : ' disabled'}>🎹 ${song.level.name} · ${TILE_DIFF[t.diff]}${ok ? '' : ' (잠김)'}</option>`;
      }).join('')
    : '';
  const opts = tileOpts ? `<optgroup label="🎹 피아노 타일">${tileOpts}</optgroup><optgroup label="🥁 드럼">${drumOpts}</optgroup>` : drumOpts;
  if (sel.dataset.sig !== opts) {
    sel.innerHTML = opts;
    sel.dataset.sig = opts;
  }
  if (document.activeElement !== sel) sel.value = String(room.level);
  sel.disabled = !host;
  $('#room-level-note').textContent = host ? '(방장이 골라요)' : '(방장이 고른 곡)';
  const me = c.me;
  const other = c.other;
  $('#room-players').innerHTML = ['a', 'b']
    .map((s) => {
      const p = room.players[s];
      if (!p) return `<div class="room-player empty"><b>빈 자리</b><small>친구를 기다려요…</small></div>`;
      const mine = s === c.slot;
      const lost = !mine && p.ago > 15000;
      const lastRes = p.final ? `<span class="last">지난 판 ${fmt(p.final.score)}점</span>` : '';
      return `<div class="room-player ${mine ? 'me' : ''}"><b>${escapeHtml(p.name)}${mine ? ' (나)' : ''}</b>
        <small>${s === room.host ? '👑 방장 · ' : ''}${p.part === 'piano' ? '🎹 피아노' : '🥁 드럼'}</small><br>
        <span class="rdy ${p.ready ? 'on' : ''}">${lost ? '연결 끊김?' : p.ready ? '준비 완료' : '준비 전'}</span>${lastRes}</div>`;
    })
    .join('');
  $('#room-ready').textContent = me && me.ready ? '준비 취소' : '준비!';
  $('#room-hint').textContent = !other
    ? `친구에게 코드 ${room.code} 를 알려 주세요. 들어오면 같이 '준비!'`
    : pub && !(me && me.ready) && !other.ready
      ? `${other.name} 님과 붙었어요! 둘 다 '준비!'를 누르면 시작 (곡은 무작위)`
    : me && me.ready && !other.ready
      ? `${other.name} 님이 준비하면 바로 시작해요`
      : !(me && me.ready) && other.ready
        ? `${other.name} 님은 준비 완료! '준비!'를 누르면 시작해요`
        : tileRoom
          ? '🎹 타일 대결: 같은 곡을 동시에 · 3바퀴 동안 많이 친 사람이 이겨요!'
          : room.mode === 'team'
          ? '팀전: 둘의 점수를 합쳐요. 피아노 파트는 곧 나와요!'
          : room.endless
            ? '💎 무제한 서바이벌: 먼저 목숨을 다 쓰면 져요!'
            : rule === 'sum3'
              ? '🎵 3곡 합산: 같은 곡 3개를 이어서 · 합계로 승부!'
              : '개인전: 같은 곡을 동시에 치고 점수로 승부!';
}
async function roomCreate() {
  const name = $('#room-name').value.trim();
  if (!name) return toast('이름을 적어 주세요');
  save('roomName', name);
  try {
    roomUi.round = 0;
    await state.roomClient.create(name, roomUi.newMode, s2On() ? tileId(TILE_SONGS[0].id) : 1);
  } catch (e) {
    toast(roomErrText(e), 2800);
  }
}
async function roomJoin() {
  const name = $('#room-name').value.trim();
  const code = $('#room-code').value.replace(/\D/g, '');
  if (!name) return toast('이름을 적어 주세요');
  if (code.length !== 4) return toast('코드 4자리를 적어 주세요');
  save('roomName', name);
  try {
    roomUi.round = 0;
    await state.roomClient.join(code, name);
  } catch (e) {
    toast(roomErrText(e), 2800);
  }
}
async function roomReady() {
  const c = state.roomClient;
  if (!c.active) return;
  const want = !(c.me && c.me.ready);
  if (want && needsCalibration()) {
    closeModal('modal-room');
    openCalibration({ required: true, after: () => openRoom() });
    return;
  }
  // 소리는 사용자가 누를 때만 켤 수 있어서 '준비' 때 미리 켜 둠 (시작은 타이머로)
  if (want) await audio.unlock();
  c.send({ ready: want }, true);
}
async function roomShare() {
  const c = state.roomClient;
  if (!c.active) return;
  const url = `${location.origin}/?room=${c.code}`;
  const text = `오케이스트라 대결 방에 들어와! 코드 ${c.code}`;
  if (navigator.share) {
    try {
      await navigator.share({ title: '오케이스트라 대결', text, url });
      return;
    } catch (e) {
      if (e && e.name === 'AbortError') return;
    }
  }
  try {
    await navigator.clipboard.writeText(`${text}\n${url}`);
    toast('링크를 복사했어요! 친구에게 보내 주세요');
  } catch {
    toast(`코드 ${c.code} 를 친구에게 알려 주세요`, 3000);
  }
}
function renderFriendResult() {
  const c = state.roomClient;
  const box = $('#res-room');
  const res = state.lastResult;
  if (!res || !res.room) return;
  box.hidden = false;
  const o = c.other;
  const mine = res.score;
  const theirs = o && o.final ? o.final.score : null;
  const team = res.room.mode === 'team';
  const surv = !!levelSurvivalBase(res.levelId);
  const word = { win: '승리! 🎉', lose: '아쉽게 패배…', draw: '무승부!' };
  let head;
  if ((surv ? !res.died : res.stopped) && (!c.active || !o || !o.final)) head = `<div class="room-word win">${word.win} ${c.active && o ? '' : '상대가 나갔어요'}</div>`;
  else if (!c.active) head = '<div class="room-word">방이 닫혔어요</div>';
  else if (!o) head = '<div class="room-word">친구가 나갔어요</div>';
  else if (theirs == null) head = `<div class="room-word">${escapeHtml(o.name)} 님 ${surv ? '결과 기다리는 중…' : '아직 치는 중… ' + (o.live ? Math.round((o.live.progress || 0) * 100) + '%' : '')}</div>`;
  else if (team) head = `<div class="room-word win">🤝 팀 점수 ${fmt(roomOutcome('team', mine, theirs).team)}</div>`;
  else if (surv || res.failed || res.stopped || o.final.died) {
    // 누가 목숨을 다 써서 판이 끝났으면 쓰러진 쪽이 짐 (서바이벌은 둘 다 쓰러지면 더 오래 버틴 쪽)
    const r = surv
      ? survivalOutcome({ died: !!res.died, survived: res.survived, score: mine }, { died: !!o.final.died, survived: o.final.survived, score: theirs })
      : !!res.failed !== !!o.final.died
        ? res.failed ? 'lose' : 'win'
        : roomOutcome('versus', mine, theirs).result;
    const why = r === 'win' ? `${escapeHtml(o.name)} 님이 먼저 목숨을 다 썼어요` : r === 'lose' ? '내가 먼저 목숨을 다 썼어요' : '';
    head = `<div class="room-word ${r}">${word[r]}</div>${why ? `<div class="room-why">${why}</div>` : ''}`;
  } else {
    const r = roomOutcome('versus', mine, theirs).result;
    head = `<div class="room-word ${r}">${{ win: '승리! 🎉', lose: '아쉽게 패배…', draw: '무승부!' }[r]}</div>`;
  }
  const other = o ? `${escapeHtml(o.name)}<b>${theirs == null ? (o.live ? fmt(o.live.score) : '-') : fmt(theirs)}</b>` : '-';
  box.innerHTML = `${head}
    <div class="room-row"><span>나<b>${fmt(mine)}</b></span><span>${team ? '+' : 'VS'}</span><span>${other}</span></div>
    <div class="room-acts"><button class="btn btn-primary" data-action="room-again">${c.room && c.room.pub ? '이 상대와 한 판 더' : '한 판 더'}</button>${c.room && c.room.pub ? '<button class="btn btn-hot" data-action="room-next">새 상대 찾기</button>' : ''}<button class="btn btn-ghost" data-action="room-leave">방 나가기</button></div>`;
}
async function roomAgain() {
  const c = state.roomClient;
  $('#screen-result').classList.remove('in-room');
  $('#res-room').hidden = true;
  document.body.classList.remove('room-game');
  show('screen-title');
  if (c.active) await c.again();
  openRoom();
}

/** 결과 화면: 랭킹전 한 판 더 */
async function roomNext() {
  if (state.roomClient.active) await state.roomClient.leave();
  $('#screen-result').classList.remove('in-room');
  $('#res-room').hidden = true;
  document.body.classList.remove('room-game');
  show('screen-title');
  refreshTitle();
  rankedGo();
}
async function roomLeave() {
  stopWaitTimer();
  if (state.roomClient.active) await state.roomClient.leave();
  roomUi.round = 0;
  document.body.classList.remove('room-game');
  if ($('#screen-result').classList.contains('in-room')) {
    $('#screen-result').classList.remove('in-room');
    $('#res-room').hidden = true;
    refreshTitle();
    show('screen-title');
    openRoom();
    return;
  }
  roomPanel('entry');
}
async function roomAgain() {
  const c = state.roomClient;
  $('#screen-result').classList.remove('in-room');
  $('#res-room').hidden = true;
  document.body.classList.remove('room-game');
  show('screen-title');
  if (c.active) await c.again();
  openRoom();
}

/** 랭킹전 판을 중간에 그만둠 → 진 판 (실시간은 방을 나가면 서버가 처리) */
function rankedQuit() {
  const g = rk.game;
  rk.game = null;
  if (!g) return;
  if (g.kind === 'live') state.roomClient.leave();
  else state.api.ranked({ action: 'result', kind: 'ghost', quit: true, gid: g.gid, levelId: g.levelId }).catch(() => {});
  rk.infoAt = 0;
  toast('랭킹전을 그만둬서 진 판이 됐어요', 2600);
}

// ---------------- 📲 홈 화면에 추가 (앱처럼) ----------------
// 안드로이드 크롬은 설치 창을 바로 띄울 수 있음 (beforeinstallprompt). 아이폰은 안내만
let installPrompt = null;
const isStandalone = () => (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
const phoneOs = () => (/iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1) ? 'ios' : /Android/i.test(navigator.userAgent) ? 'android' : '');
function initA2hs() {
  // 이미 홈 화면 아이콘으로 열었으면 버튼 숨김
  if (isStandalone()) {
    $('#btn-a2hs').hidden = true;
    $('#btn-a2hs').parentElement.classList.add('two');
  }
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    installPrompt = e;
    $('#a2hs-install').hidden = false;
  });
  window.addEventListener('appinstalled', () => {
    installPrompt = null;
    $('#a2hs-install').hidden = true;
    closeModal('modal-a2hs');
    toast('홈 화면에 추가됐어요! 이제 아이콘으로 바로 들어와요');
  });
}
function openA2hs() {
  const os = phoneOs();
  $('#a2hs-tip-inapp').hidden = !isInApp();
  $('#a2hs-install').hidden = !installPrompt;
  // 내 폰 안내를 맨 위에 + 강조
  $$('#modal-a2hs .a2hs-os').forEach((el) => {
    el.classList.toggle('me', el.dataset.os === os);
    el.style.order = '';
  });
  const box = $('#modal-a2hs .sheet');
  const mine = os && $(`#modal-a2hs .a2hs-os[data-os="${os}"]`);
  if (mine) box.insertBefore(mine, box.querySelector('.a2hs-os'));
  openModal('modal-a2hs');
}
async function a2hsInstall() {
  if (!installPrompt) return;
  const p = installPrompt;
  installPrompt = null;
  $('#a2hs-install').hidden = true;
  try {
    await p.prompt();
  } catch {}
}

// ---------------- 업데이트 소식 · 건의하기 ----------------
const visibleNews = () => newsFor(s2On());
function refreshNewsDot() {
  const seen = load('newsSeen', '') === visibleNews()[0].id;
  $('#news-dot').hidden = seen;
  $('#gear-dot').hidden = seen; // 업데이트 버튼이 설정 안으로 가서 톱니에도 빨간 점 (2026-11-24)
  if ($('#gear-dot2')) $('#gear-dot2').hidden = $('#gear-dot3').hidden = seen;
}
function openNews() {
  const seen = load('newsSeen', '');
  const NEWS = visibleNews();
  const seenIdx = NEWS.findIndex((n) => n.id === seen);
  $('#news-list').innerHTML = NEWS.map(
    (n, i) => `<article class="news-item ${seenIdx < 0 ? (i === 0 ? 'new' : '') : i < seenIdx ? 'new' : ''}">
      <h4>${n.title} <small>${n.date}</small>${(seenIdx < 0 ? i === 0 : i < seenIdx) ? '<em>NEW</em>' : ''}</h4>
      <ul>${n.items.map((t) => `<li>${t}</li>`).join('')}</ul></article>`
  ).join('');
  save('newsSeen', NEWS[0].id);
  refreshNewsDot();
  openModal('modal-news');
}
const suggestState = { kind: 'song', sending: false };
function openSuggest() {
  if (followGated()) {
    openVerify(null, { label: '💬 건의하기는 팔로워만', then: openSuggest });
    return;
  }
  $('#suggest-text').value = load('suggestDraft', '');
  $('#suggest-contact').value = load('suggestContact', '');
  $('#suggest-count').textContent = `${[...$('#suggest-text').value].length} / 500`;
  // 자주 묻는 질문이 먼저 보이게 입력칸에 바로 포커스 주지 않음(폰 자판이 가림)
  openModal('modal-suggest');
}
async function sendSuggest() {
  const text = $('#suggest-text').value.trim();
  if ([...text].length < 2) {
    toast('내용을 조금만 더 적어 주세요');
    return;
  }
  if (suggestState.sending) return;
  suggestState.sending = true;
  $('#suggest-send').disabled = true;
  try {
    const contact = $('#suggest-contact').value.trim();
    await state.api.suggest(suggestState.kind, text, contact);
    if (contact) save('suggestContact', contact);
    save('suggestDraft', '');
    $('#suggest-text').value = '';
    closeModal('modal-suggest');
    toast('고마워요! 건의가 잘 전달됐어요 💌', 2600);
  } catch (e) {
    toast(e.status === 429 ? '조금 있다가 다시 보내 주세요 (1시간에 5개까지)' : '보내지 못했어요. 잠시 뒤 다시 해 주세요', 2800);
  } finally {
    suggestState.sending = false;
    $('#suggest-send').disabled = false;
  }
}

// ---------------- 🎹 시즌 2 피아노 미리보기 · 투표 (2026-11-23) ----------------
//   A 타일(세로) / B 건반(가로) 을 쳐 보고 한 표 (이용 등록한 계정당 한 번, 넣으면 바로 결과)
//   치는 건 연습판: 기록·랭킹·코인·서버 요청 없음. 투표만 요청 1번 (+ 이미 투표한 폰은 화면 열 때 결과 1번)
//   B 는 가로 화면: 폰이 세로면 무대(.p2-stage)를 90° 돌려 그림 (회전 잠금이어도 폰만 돌리면 됨)
const P2_POLL = 'piano2';
// ---------------- 🥁 쿵짝 패드 미리보기 (2026-11-28, 운영자만 /?pad=okay) ----------------
//   위 주사위 칸을 순서대로 읽고 같은 눈 패드(쿵·짝·챙)를 누를 때마다 한 칸 채움(박자 판정 없음, 누를 때마다 멜로디 다음 음).
//   기록 = 시간·실수, 폰에만(padBest), 서버·랭킹·코인 없음
const pad = { song: Number(load('padSong', PAD_SONGS[0])) || PAD_SONGS[0], diff: load('padDiff', 'normal') || 'normal', tab: load('padTab', 'stage') === 'song' ? 'song' : 'stage', stage: Number(load('padStage', 0)) || 0, game: null, run: null, last: null, from: 'screen-home2' };
/** 🎯 딱! 스테이지 한 줄 설명: 「짝 쭉 → 쿵 딱!」 */
function padStageSub(sg) {
  const nm = (i) => PADS[i].name;
  const mains = (Array.isArray(sg.main) ? sg.main : [sg.main]).map(nm).join('·');
  const hit = typeof sg.hit === 'number' ? nm(sg.hit) : sg.hit === 'next' ? '다음 것' : '다른 것';
  return `${mains} 쭉 → ${hit} 딱! · ${sg.at === 'end' ? `${sg.every}개째마다` : `${sg.every}개 안에 하나`}`;
}
/** 지금 고른 판: { level, chart, key, name, rank: 랭킹 칸 'p3' | null } (o.stage·o.song 으로 다른 판도) */
function padPick(o = {}) {
  const tab = o.tab || pad.tab;
  if (tab === 'stage') {
    const n = Math.max(0, Math.min(PAD_STAGES.length - 1, o.stage ?? pad.stage));
    const lv = getLevel(PAD_STAGES[n].song);
    return { level: lv, chart: padStageChart(lv, n), key: `st:${n}`, name: `스테이지 ${n + 1} · ${lv.name}`, rank: padKey(n), n };
  }
  const id = o.song ?? pad.song;
  const diff = o.diff || pad.diff;
  const lv = getLevel(id);
  return { level: lv, chart: padChart(lv, diff), key: `${id}:${diff}`, name: `연습 · ${lv.name} · ${(PAD_DIFFS.find((d) => d.id === diff) || {}).name || ''}`, rank: null };
}
/** 🎬 쿵짝 패드 영상 찍기 (운영자 기기만 /?pad=okay) — 미니게임 자체는 2026-11-30 부터 모두에게 */
function padOn() {
  return !!load('padPreview', false);
}
function refreshPadBtn() {
  const b = $('#mb-mini');
  if (b) b.hidden = false;
}
/** 작은 주사위 그림 (눈 n개, 색 c = 0 쿵·1 짝·2 챙, null = 상아색) */
const padDieHtml = (n, c = null, cls = '') => `<i class="pd pd${n} ${c == null ? 'ivory' : 'c' + c} ${cls}">${'<u></u>'.repeat(n)}</i>`;
/** 폰에 남긴 내 기록 → 기록(ms) */
const padRecLocal = (b) => (b && Number.isFinite(b.time) ? (Number.isFinite(b.rec) ? b.rec : padRecMs(b.timeMs ?? b.time * 1000, b.miss || 0)) : null);
function openPad() {
  stopPad();
  closeModal('modal-modes');
  const act = $$('.screen.active')[0];
  if (act && !['screen-pad', 'screen-padplay', 'screen-padrank'].includes(act.id)) pad.from = act.id;
  renderPad();
  show('screen-pad');
}
function renderPad() {
  if (!PAD_SONGS.includes(pad.song)) pad.song = PAD_SONGS[0];
  if (!PAD_DIFFS.some((d) => d.id === pad.diff)) pad.diff = 'normal';
  const bests = load('padBest', {}) || {};
  $$('#pad-tabs button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.id === pad.tab)));
  $('#pad-diffs').hidden = pad.tab === 'stage';
  const mainOf = (sg) => (Array.isArray(sg.main) ? sg.main[0] : sg.main);
  if (pad.tab === 'stage') {
    $('#pad-songs').innerHTML = PAD_STAGES.map((sg, n) => {
      const lv = getLevel(sg.song);
      const b = bests[`st:${n}`];
      const rec = padRecLocal(b);
      const m = mainOf(sg);
      return `<button type="button" class="pd-card ${n === pad.stage ? 'on' : ''}" data-action="pad-stage" data-id="${n}">
        <span class="pd-num">${n + 1}</span>${padDieHtml(PADS[m].shape, m, 'pd-main')}
        <b>${escapeHtml(lv.name)}</b><small>${escapeHtml(padStageSub(sg).split(' · ')[0])}</small>
        <em class="pd-best ${rec == null ? 'none' : ''}">${rec == null ? '기록 없음' : `${padRecText(rec)}${b.miss ? ` · 헛침 ${b.miss}` : ''}`}</em></button>`;
    }).join('');
    $('#pad-diff-hint').textContent = '같은 주사위가 쭉 이어지다 하나 딱! · 다 채우면 기록이 랭킹에 올라가요';
    $('#pad-go-sub').textContent = `스테이지 ${pad.stage + 1} · ${getLevel(PAD_STAGES[pad.stage].song).name}`;
    return;
  }
  $('#pad-songs').innerHTML = PAD_SONGS.map((id, i) => {
    const lv = getLevel(id);
    const b = bests[`${id}:${pad.diff}`];
    const rec = padRecLocal(b);
    return `<button type="button" class="pd-card ${id === pad.song ? 'on' : ''}" data-action="pad-song" data-id="${id}">
      <span class="pd-num">♪</span>${padDieHtml((i % 3) + 1, i % 3, 'pd-main')}
      <b>${escapeHtml(lv.name)}</b><small>${escapeHtml(lv.composer || '')}</small>
      <em class="pd-best ${rec == null ? 'none' : ''}">${rec == null ? '기록 없음' : padRecText(rec)}</em></button>`;
  }).join('');
  $('#pad-diffs').innerHTML = PAD_DIFFS.map((d) => {
    const cells = padChart(getLevel(pad.song), d.id).cells;
    const odd = Math.round((cells.filter((c) => c.odd).length / cells.length) * 100);
    return `<button type="button" data-action="pad-diff" data-id="${d.id}" class="${d.id === pad.diff ? 'on' : ''}">${d.name}<small>바뀜 ${odd}%</small></button>`;
  }).join('');
  $('#pad-diff-hint').textContent = '연습은 랭킹에 안 올라가요';
  $('#pad-go-sub').textContent = `연습 · ${getLevel(pad.song).name}`;
}
function padStageSize() {
  const st = $('#pad-stage');
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const w = Math.min(vw, Math.round(vh * ($('#screen-padplay').classList.contains('reel') ? 9 / 16 : 0.62)));
  st.style.width = w + 'px';
  st.style.height = vh + 'px';
  st.style.left = Math.round((vw - w) / 2) + 'px';
}
window.addEventListener('resize', () => {
  if (!$('#screen-padplay').classList.contains('active')) return;
  padStageSize();
  if (pad.game) pad.game.resize();
});
function padLayers(id) {
  for (const x of ['pad-paused', 'pad-over']) $('#' + x).hidden = x !== id;
}
async function padPlay() {
  stopPad();
  show('screen-padplay');
  padStageSize();
  padLayers(null);
  audio.ensure();
  await audio.unlock();
  const pk = padPick();
  const gen = (pad.gen = (pad.gen || 0) + 1);
  // 🏆 랭킹전이면 판 토큰 (랭킹에 올릴 수 있는 사람만 — 요청 아끼기)
  pad.run = null;
  const runP = pk.rank && state.api && state.api.mode === 'server' && isConfirmed() && !rankLocked() ? state.api.startRun(pk.rank).then((x) => x && x.runToken && gen === pad.gen && (pad.run = { key: pk.rank, tok: x.runToken })).catch(() => {}) : Promise.resolve();
  const orch = audio.orchOn ? audio.loadOrch() : Promise.resolve();
  await Promise.race([Promise.all([audio.loadPiano(), orch, runP]), new Promise((r) => setTimeout(r, 3000))]);
  if (!$('#screen-padplay').classList.contains('active') || gen !== pad.gen) return;
  padStageSize();
  const g = new PadGame({
    audio,
    canvas: $('#pad-canvas'),
    level: pk.level,
    chart: pk.chart,
    onEnd: (r) => padEnd(r, pk),
  });
  pad.game = g;
  g.start();
}
function stopPad() {
  if (pad.game) pad.game.stop();
  pad.game = null;
}
function padEnd(r, pk = padPick()) {
  pad.game = null;
  pad.last = r;
  const bests = load('padBest', {}) || {};
  const key = pk.key;
  const isNew = padBetter(r, bests[key]);
  if (isNew) {
    bests[key] = { time: r.time, timeMs: r.timeMs, rec: r.rec, miss: r.miss, stars: r.stars, at: Date.now() };
    save('padBest', bests);
  }
  $('#pad-res-song').textContent = pk.name;
  $('#pad-res-new').hidden = !isNew;
  $('#pad-res-break').innerHTML = r.miss ? `시간 <b>${padRecText(r.timeMs)}</b> + 헛침 <b>${r.miss}</b> × ${PAD_MISS_SEC}초` : `시간 <b>${padRecText(r.timeMs)}</b> · 헛침 없음 🎯`;
  $('#pad-res-stats').innerHTML =
    `<span><small>헛침</small><b>${r.miss}</b></span><span><small>최대 콤보</small><b>${r.maxCombo}</b></span>` +
    `<span><small>주사위</small><b>${r.cells}</b></span><span><small>1초에</small><b>${r.speed.toFixed(1)}번</b></span>`;
  const el = $('#pad-res-score');
  const t0 = performance.now();
  const step = () => {
    const k = Math.min(1, (performance.now() - t0) / 900);
    el.textContent = padRecText(r.rec * (1 - Math.pow(1 - k, 3)));
    if (k < 1 && !$('#pad-over').hidden) requestAnimationFrame(step);
  };
  padLayers('pad-over');
  requestAnimationFrame(step);
  // 🔔 환호는 판이 끝나는 순간 PadGame 이 이미 냄 (주사위·금화 쏟아질 때)
  padSubmit(r, pk);
}
/** 🏆 랭킹에 올리기 (랭킹전만) */
async function padSubmit(r, pk) {
  const rk = $('#pad-res-rank');
  rk.hidden = true;
  const say = (html) => {
    if (pad.last !== r) return;
    rk.innerHTML = html;
    rk.hidden = false;
  };
  if (!pk.rank) return say('🎵 연습 판은 랭킹에 안 올라가요');
  if (!state.api || state.api.mode !== 'server') return say('📴 서버가 쉬는 중 · 기록은 이 폰에 남아요');
  if (rankLocked()) return say('🏆 랭킹은 <button class="link" data-action="login-open">카카오 로그인</button> 하면 올라가요');
  if (!isConfirmed()) return say('🏆 랭킹에 올리려면 <button class="link" data-action="rank-join">이용 등록</button>');
  const run = pad.run && pad.run.key === pk.rank ? pad.run : null;
  pad.run = null;
  if (!run) return say('랭킹에 못 올렸어요 (서버 연결) · 다음 판에 다시');
  say('기록 올리는 중…');
  try {
    const out = await state.api.submitScore({ runToken: run.tok, level: pk.rank, timeMs: r.timeMs, miss: r.miss, taps: r.taps, maxCombo: r.maxCombo });
    refreshCoins();
    if (out.improved && out.rank) say(`🏆 스테이지 ${pk.n + 1} 랭킹 <b>${out.rank}위</b>!`);
    else if (out.improved) say(out.over ? '🏆 랭킹에 올라갔어요 · 200위 밖' : '🏆 랭킹에 올라갔어요!');
    else say(`내 최고 기록 <b>${padRecText(out.rec)}</b> 그대로예요`);
  } catch (e) {
    if (e && e.status === 409) return;
    say('랭킹에 못 올렸어요. 다음 판에 다시 해 볼게요');
  }
}

// ----- 🏆 쿵짝 패드 랭킹 (패드 총합 · 스테이지별) — 주사위 시상대 -----
const prk = { tab: 'total', stage: 0, from: 'screen-pad' };
function openPadRank(stage) {
  const act = $$('.screen.active')[0];
  if (act && act.id !== 'screen-padrank') prk.from = act.id === 'screen-padplay' ? 'screen-pad' : act.id;
  if (Number.isInteger(stage)) {
    prk.tab = 'stage';
    prk.stage = stage;
  }
  stopPad();
  padLayers(null);
  show('screen-padrank');
  renderPadRank();
}
async function renderPadRank() {
  $$('#prk-tabs [data-prtab]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.prtab === prk.tab)));
  const chips = $('#prk-stages');
  chips.hidden = prk.tab !== 'stage';
  if (prk.tab === 'stage') {
    chips.innerHTML = PAD_STAGES.map((sg, n) => `<button type="button" data-prstage="${n}" aria-pressed="${n === prk.stage}">${n + 1}</button>`).join('');
    const on = chips.querySelector('[aria-pressed="true"]');
    if (on) on.scrollIntoView({ block: 'nearest', inline: 'center' });
  }
  $('#prk-note').innerHTML =
    prk.tab === 'total'
      ? `깬 스테이지가 많은 순 · 같으면 기록 합이 짧은 순<br>기록 = 시간 + 헛침 1번당 ${PAD_MISS_SEC}초`
      : `<b>스테이지 ${prk.stage + 1} · ${escapeHtml(getLevel(PAD_STAGES[prk.stage].song).name)}</b><br>기록 = 시간 + 헛침 1번당 ${PAD_MISS_SEC}초 · 같으면 먼저 낸 사람이 위`;
  const list = $('#prk-list');
  if (!state.api || state.api.mode !== 'server') return void (list.innerHTML = '<p class="prk-empty">서버에 연결되면 순위가 보여요</p>');
  list.innerHTML = '<p class="prk-empty">주사위 굴리는 중…</p>';
  const want = `${prk.tab}:${prk.stage}`;
  try {
    const d = prk.tab === 'total' ? await state.api.hall('pad') : await state.api.leaderboard(padKey(prk.stage));
    if (`${prk.tab}:${prk.stage}` !== want || !$('#screen-padrank').classList.contains('active')) return;
    const total = prk.tab === 'total';
    const recOf = (e) => (total ? (e.n || 0) * PAD_SCORE_BASE - e.score : e.rec ?? padRecOfScore(e.score));
    const main = (e) => padRecText(recOf(e));
    const sub = (e) => (total ? `${e.n || 0}스테이지` : e.miss ? `헛침 ${e.miss}` : '헛침 0 🎯');
    const entries = d.entries || [];
    const top = entries.filter((e) => e.rank >= 1 && e.rank <= 3).slice(0, 3);
    const pods = [1, 0, 2]
      .filter((i) => top[i])
      .map((i) => {
        const e = top[i];
        return `<div class="prk-pod p${e.rank} ${e.me ? 'me' : ''}"><span class="prk-pav">${avatarHtml(e.av, e.username, 'av-lg')}</span><b class="prk-pn">${escapeHtml(e.username || '')}</b><span class="prk-ps">${main(e)}</span><small>${sub(e)}</small>
          <span class="prk-block">${padDieHtml(e.rank, null, 'rank-die')}</span></div>`;
      })
      .join('');
    const row = (e, mine = false) =>
      `<div class="prk-row ${e.me || mine ? 'me' : ''}"><span class="r">${e.rank || '-'}</span>${avatarHtml(e.av, e.username, 'av-sm')}<span class="n">${escapeHtml(e.username || '')}</span><span class="s">${main(e)}<small>${sub(e)}</small></span></div>`;
    const rest = entries.filter((e) => !top.includes(e));
    let html = entries.length ? (pods ? `<div class="prk-pods">${pods}</div>` : '') + rest.map((e) => row(e)).join('') : '<p class="prk-empty">🎲 아직 기록 없음</p>';
    if (d.me && !entries.some((e) => e.me)) html += `<div class="prk-mine">${row({ ...d.me, username: state.me.player?.username || '나', av: state.me.player?.av, rank: d.me.rank || (d.me.cap ? `${d.me.cap}+` : null) }, true)}</div>`;
    list.innerHTML = html;
  } catch {
    list.innerHTML = '<p class="prk-empty">순위를 못 불러왔어요. 잠시 뒤에 다시 해 주세요</p>';
  }
}
document.addEventListener('click', (e) => {
  const t = e.target.closest && e.target.closest('[data-prtab],[data-prstage]');
  if (!t) return;
  if (t.dataset.prtab) prk.tab = t.dataset.prtab === 'stage' ? 'stage' : 'total';
  else prk.stage = Number(t.dataset.prstage) || 0;
  renderPadRank();
});

const P2_NAME = { tiles: 'A 타일', keys: 'B 건반' };
const p2 = { song: 1, style: null, game: null, fast: !!load('p2Fast', false) };
function p2Tried() {
  return load('p2Tried2', {}) || {};
}
function p2Bests() {
  return load('p2Best', {}) || {};
}
function openP2() {
  if (!P2_SONGS.some((x) => x.id === p2.song)) p2.song = P2_SONGS[0].id;
  renderP2();
  show('screen-p2');
  const mine = load('p2Vote', null);
  if (mine && state.api && state.api.mode === 'server') {
    state.api.poll(P2_POLL).then((r) => {
      if (r && r.counts) {
        save('p2Vote', { ...mine, counts: r.counts });
        renderP2();
      }
    }, () => {});
  }
}
function renderP2() {
  const tried = p2Tried();
  const bests = p2Bests();
  $('#p2-songs').innerHTML = P2_SONGS.map((x) => {
    const lv = getLevel(x.id);
    return `<button type="button" data-p2song="${x.id}" class="${x.id === p2.song ? 'on' : ''}"><b>${escapeHtml(lv.name)}</b><small>${escapeHtml(lv.composer || '')}</small><em class="d-${x.diff === '쉬움' ? 1 : x.diff === '보통' ? 2 : 3}">${x.diff}</em></button>`;
  }).join('');
  const fb = $('#p2-fast');
  fb.classList.toggle('on', p2.fast);
  fb.setAttribute('aria-pressed', String(p2.fast));
  $$('#screen-p2 [data-done]').forEach((el) => (el.hidden = !tried[el.dataset.done]));
  $$('#screen-p2 [data-best]').forEach((el) => {
    const b = bests[`${el.dataset.best}:${p2.song}${p2.fast ? ':f' : ''}`];
    el.textContent = b ? `최고 ${b.score.toLocaleString()}` : '';
  });
  const both = !!(tried.tiles && tried.keys);
  const mine = load('p2Vote', null);
  $$('#screen-p2 [data-action="p2-vote"]').forEach((b) => {
    b.disabled = !both || (!!mine && mine.choice === b.dataset.choice);
    b.classList.toggle('mine', !!mine && mine.choice === b.dataset.choice);
  });
  const hint = $('#p2-vote-hint');
  hint.textContent = mine ? '다른 쪽을 누르면 표를 바꿀 수 있어요' : both ? '투표하면 🪙 500코인 · 나중에 바꿀 수 있어요' : `둘 다 쳐 보면 투표할 수 있어요 (${(tried.tiles ? 1 : 0) + (tried.keys ? 1 : 0)}/2)`;
  const box = $('#p2-result');
  box.hidden = !mine;
  if (mine) {
    const c = mine.counts || {};
    const a = c.a || 0;
    const b = c.b || 0;
    const total = Math.max(1, a + b);
    const row = (k, name, n) => {
      const pct = Math.round((n / total) * 100);
      const lead = n >= (k === 'a' ? b : a) && n > 0;
      return `<div class="p2-bar ${mine.choice === k ? 'mine' : ''} ${lead ? 'lead' : ''}"><span class="p2-bar-name">${name}${mine.choice === k ? ' <em>내 표</em>' : ''}</span><b>${pct}%</b><span class="p2-bar-track"><i style="width:${pct}%"></i></span><small>${n.toLocaleString()}표</small></div>`;
    };
    box.innerHTML = row('a', 'A 타일', a) + row('b', 'B 건반', b) + `<p class="hint">지금까지 ${(a + b).toLocaleString()}명 투표 · 많이 받은 쪽이 시즌 2에 나와요</p>`;
  }
}
/** 무대 크기·회전: 건반은 가로(폰이 세로면 90° 돌림), 타일은 세로(넓은 화면이면 가운데 폭만) */
function p2Stage() {
  const st = $('#p2-stage');
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const rot = p2.style === 'keys' && vh > vw;
  st.classList.toggle('rot', rot);
  st.classList.toggle('land', p2.style === 'keys');
  if (p2.style === 'keys') {
    st.style.width = (rot ? vh : vw) + 'px';
    st.style.height = (rot ? vw : vh) + 'px';
    st.style.left = rot ? vw + 'px' : '0px';
  } else {
    const w = Math.min(vw, Math.round(vh * 0.66));
    st.style.width = w + 'px';
    st.style.height = vh + 'px';
    st.style.left = Math.round((vw - w) / 2) + 'px';
  }
  return rot;
}
window.addEventListener('resize', () => {
  if (!$('#screen-p2play').classList.contains('active')) return;
  p2Stage();
  if (p2.game) p2.game.resize();
});
function p2Layers(id) {
  for (const x of ['p2-turn', 'p2-paused', 'p2-over']) $('#' + x).hidden = x !== id;
}
async function p2Play(style) {
  if (style) p2.style = style;
  stopP2();
  show('screen-p2play');
  p2Stage();
  const ctx = audio.ensure();
  audio.unlock();
  // 가로 건반인데 폰이 세로: 돌려 달라고 먼저 (시작 버튼)
  if (p2.style === 'keys' && window.innerHeight > window.innerWidth && !p2.turned) {
    p2Layers('p2-turn');
    drawP2Idle();
    return;
  }
  p2Layers(null);
  await p2Begin(ctx);
}
async function p2Begin() {
  p2Layers(null);
  await audio.unlock();
  await Promise.race([audio.loadPiano(), new Promise((r) => setTimeout(r, 3000))]);
  if (!$('#screen-p2play').classList.contains('active')) return;
  p2Stage();
  const g = new PianoPreview({
    audio,
    canvas: $('#p2-canvas'),
    level: getLevel(p2.song),
    style: p2.style,
    fast: p2.fast,
    offsetMs: state.settings.offsetMs || 0,
    bias: Number(load('p2Bias', 0)) || 0,
    rotated: () => $('#p2-stage').classList.contains('rot'),
    onEnd: (r) => p2End(r),
  });
  p2.game = g;
  g.start();
}
/** 돌려 달라는 안내 뒤에 깔 빈 무대 (게임 그림 한 장) */
function drawP2Idle() {
  const g = new PianoPreview({ audio, canvas: $('#p2-canvas'), level: getLevel(p2.song), style: p2.style, onEnd: () => {} });
  g.resize();
  g.startTime = 0;
  g.state = 'paused';
  g.pausedAt = -5;
  g._draw(-5);
}
function stopP2() {
  if (p2.game) p2.game.stop();
  p2.game = null;
}
function p2End(r) {
  p2.game = null;
  if (r.style === 'keys' && Number.isFinite(r.bias)) save('p2Bias', Math.round(r.bias * 1000) / 1000);
  const tried = p2Tried();
  tried[p2.style] = 1;
  save('p2Tried2', tried);
  const bests = p2Bests();
  const key = `${p2.style}:${p2.song}${p2.fast ? ':f' : ''}`;
  const isNew = !bests[key] || r.score > bests[key].score;
  if (isNew) {
    bests[key] = { score: r.score, stars: r.stars, at: Date.now() };
    save('p2Best', bests);
  }
  const lv = getLevel(p2.song);
  $('#p2-res-song').textContent = `${lv.name} · ${P2_NAME[p2.style]}${p2.fast ? ' · ⚡' : ''}`;
  $('#p2-res-buddy').src = `assets/mascot/${r.stars >= 2 ? 'kong_cheer' : r.stars === 1 ? 'kong_idle' : 'kong_miss'}.webp`;
  $$('#p2-res-stars i').forEach((el, i) => {
    el.className = i < r.stars ? 'on' : '';
    el.style.animationDelay = `${0.25 + i * 0.22}s`;
  });
  $('#p2-res-grade').textContent = r.full ? 'FC' : r.grade;
  $('#p2-res-grade').className = 'g-' + (r.full ? 'fc' : r.grade.toLowerCase());
  $('#p2-res-new').hidden = !isNew || r.score <= 0;
  const tot = Math.max(1, r.notes + r.wrong);
  const rows = [
    ...(r.style === 'tiles'
      ? [['맞힘', r.hit, 'p', `${r.hit} / ${r.notes}`]]
      : [
          ['PERFECT', r.perfect, 'p', r.perfect],
          ['GREAT', r.great, 'g', r.great],
        ]),
    ['놓침', r.miss, 'm', r.miss],
    ['헛침', r.wrong, 'w', r.wrong],
  ];
  $('#p2-res-stats').innerHTML =
    `<div class="p2-res-acc"><span>맞힌 비율</span><b>${Math.round(r.accuracy * 100)}%</b><span>최대 콤보</span><b>${r.maxCombo}</b></div>` +
    rows.map(([n, v, c, txt]) => `<div class="p2-jrow j-${c}"><span>${n}</span><i><u style="width:${Math.round((v / tot) * 100)}%"></u></i><b>${txt}</b></div>`).join('') +
    (r.holdMax ? `<div class="p2-jrow j-h"><span>꾹 보너스</span><i><u style="width:${Math.round(r.holdPct * 100)}%"></u></i><b>+${r.bonus.toLocaleString()}</b></div>` : '') +
    (r.topSpeed > 1.01 ? `<div class="p2-res-acc"><span>최고 빠르기</span><b>×${r.topSpeed.toFixed(2)}</b></div>` : '');
  const other = p2.style === 'tiles' ? 'keys' : 'tiles';
  $('#p2-res-next').textContent = tried[other] ? '투표하러 가기' : `${P2_NAME[other]}도 쳐 보기`;
  // 점수 올라가는 숫자
  const el = $('#p2-res-score');
  const t0 = performance.now();
  const step = () => {
    const k = Math.min(1, (performance.now() - t0) / 900);
    el.textContent = Math.round(r.score * (1 - Math.pow(1 - k, 3))).toLocaleString();
    if (k < 1 && !$('#p2-over').hidden) requestAnimationFrame(step);
  };
  p2Layers('p2-over');
  requestAnimationFrame(step);
  audio.unlock().then(() => audio.sfxFile(r.stars >= 2 ? 'cheer' : 'combo', 0.7)).catch(() => {});
}
function p2Pause() {
  if (p2.game && p2.game.pause()) p2Layers('p2-paused');
}
async function p2Vote(choice) {
  const tried = p2Tried();
  if (!tried.tiles || !tried.keys) return toast('둘 다 쳐 보면 투표할 수 있어요');
  const prev = load('p2Vote', null);
  if (prev && prev.choice === choice) return;
  if (!state.api || state.api.mode !== 'server') return toast('서버가 쉬는 중이에요. 조금 뒤에 다시 해 주세요');
  try {
    const r = await state.api.vote(P2_POLL, choice);
    save('p2Vote', { choice: r.mine || choice, counts: r.counts || {}, at: Date.now() });
    renderP2();
    if (r.bonus > 0) {
      addServerCoins(r.bonus);
      audio.sfxFile('gift', 0.7);
      return toast(`투표 고마워요! 🪙 ${r.bonus.toLocaleString()}코인 받았어요`);
    }
    toast(r.changed ? `${choice === 'a' ? 'A 타일' : 'B 건반'}로 표를 바꿨어요` : r.already ? '이미 이쪽에 투표했어요' : '투표했어요! 고마워요');
  } catch (e) {
    if (e && e.status === 401) {
      toast('투표는 이용 등록 후에 할 수 있어요');
      askNickname(true);
    } else toast('투표를 못 보냈어요. 조금 뒤에 다시 해 주세요');
  }
}
document.addEventListener('click', (e) => {
  const b = e.target.closest && e.target.closest('[data-p2song]');
  if (!b) return;
  p2.song = Number(b.dataset.p2song);
  renderP2();
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) p2Pause();
});

// ======================= 🎹 시즌 2 (2026-11-26) =======================
//   일반 유저는 운영자가 admin 에서 「시즌 2 열기」를 누르기 전엔 지금 화면 그대로.
//   미리보기: /?s2=okay 로 들어온 기기만 (?s2=off 로 끔). 화면 어디에도 링크 없음
//   켜지면: 새 첫 화면(screen-home2) · 게임 시작 → 🎹 피아노 타일(시즌 2 랭킹) / 🥁 드럼(랭킹 없음) / 🔒 시즌 3 · 출석·퀘스트 · 카카오 로그인
function s2On() {
  if (load('s2Preview', false)) return true;
  if (state.cfg.s2Open != null) return !!state.cfg.s2Open;
  // 2026-11-27 시즌 2 공개: 서버 답을 받기 전에도 새 첫 화면 (시즌 1 화면이 잠깐 떴다 사라지던 것). 서버가 '닫힘'이라 한 적 있는 폰만 예전 화면
  return load('s2OpenSeen', true) !== false;
}
function applyS2Mode() {
  const on = s2On();
  document.documentElement.classList.toggle('s2', on);
  if (!on) {
    // 서버가 시즌 2 를 닫았으면(운영자가 되돌림) 예전 첫 화면으로
    const tabs = $('#s2-tabs');
    if (tabs) tabs.hidden = true;
    document.documentElement.classList.remove('has-tabs');
    if ($('#screen-home2').classList.contains('active')) show('screen-title');
  }
}
// 🎹 원근 보기는 11-26 밤 사진처럼 다시 만들며 없앰 (클래식 타일만)
const tileView = () => 'tile';
const tileBests = () => load('tileBest', {}) || {};
const tileLocked = (song) => state.cfg.gateMode !== 'open' && tileClosed(song) && !isConfirmed() && !freePass();
/**
 * 🔓 난이도 단계 열기 (2026-11-27 사용자 '드럼처럼 각 단계마다 1곡을 깨면 다음 단계 — 보통 한 곡 깨면 어려움, 어려움 한 곡 깨면 지옥'):
 *   쉬움은 처음부터. 바로 아래 단계 곡 하나를 깨면(첫 바퀴 끝 = 별 3개) 다음 단계가 열림.
 *   그 단계(이상) 곡을 이미 친 기록이 있으면 열린 채로 (예전부터 치던 사람이 갑자기 잠기지 않게). 폰 기록(tileBest)만 봄 — 요청 없음
 */
function tileTierOpen(diff, best = tileBests()) {
  if (diff <= 1) return true;
  return TILE_SONGS.some((t) => {
    const b = best[t.id];
    return !!b && ((t.diff === diff - 1 && b.laps >= 1) || t.diff >= diff);
  });
}
const tileTierLocked = (song, best) => !!song && !tileTierOpen(song.diff, best);
const tileTierMsg = (d) => `${TILE_DIFF[d - 1]} 한 곡 깨면 열려요`;
const tp = { song: TILE_SONGS[0].id, game: null, runToken: null, last: null, heavyOk: {} };

/**
 * 📶 서버에 올라간 내 타일 최고 기록 (곡마다) — 이걸 못 넘은 판은 바로 안 보냄
 *   시즌이 바뀌면 서버도 곡별 기록을 새로 시작하니 비움 (2026-12-07, 안 비우면 시즌 3 기록이 늦게·낮게 올라감)
 */
function tileSrv() {
  const n = seasonAt().n;
  const sn = load('tileSrvSn', null);
  if (sn !== n) {
    // 처음(표시 없음)이고 아직 시즌 2 면 지금 값이 이 시즌 것 → 그대로
    if (sn != null || n >= 3) save('tileSrvBest2', {});
    save('tileSrvSn', n);
  }
  return load('tileSrvBest2', {}) || {};
}
/** 🏆 화면 글자 속 시즌 번호 (2026-12-07: 12-17 에 시즌 3 으로 넘어가도 「시즌 2」가 남지 않게) */
function seasonNums() {
  const n = seasonAt().n;
  $$('.sn-n').forEach((el) => (el.textContent = n));
  $$('.sn-next').forEach((el) => (el.textContent = n + 1));
  const gm = $('#gift-msg');
  if (gm) gm.placeholder = `예) 다들 고마워요! 시즌 ${n}에서 만나요`;
}
function refreshHome2() {
  seasonNums();
  if (!s2On()) return;
  $$('.coin-num2').forEach((el) => (el.textContent = fmt(getCoins())));
  $$('.gem-num').forEach((el) => (el.textContent = fmt(gemTotal())));
  const gd = $('#gear-dot');
  if (gd) $('#gear-dot2').hidden = $('#gear-dot3').hidden = gd.hidden;
  refreshMeChip();
  const sn = seasonAt();
  $('#s2-start-sub').textContent = sn.n >= 2 && sn.end ? seasonLeftText().replace(/^🏆 /, '🎹 ') : `🎹 시즌 ${sn.n} 랭킹 진행 중`;
  // 📅 출석·퀘스트·오늘의 노래·다 같이 퀘스트는 아래 탭 「이벤트」 화면 (2026-11-27 첫 화면 깔끔하게)
  const a = attView();
  const qv = questView();
  // 받을 보상이 있으면 「이벤트」 탭에 빨간 점
  $('#h2-tab-dot').hidden = !(qv.left || !a.done || (state.cfg.s2Community || []).some((c) => c.done && !communityClaimed(c.id)));
  $('#h2-streak').textContent = String(a.streak || 0);
  const foot = $('#title-foot2');
  foot.innerHTML = state.me.guest ? `<b>${escapeHtml(state.me.player?.username || '')}</b> 님, 오늘도 좋은 하루!` : handle() ? `만든 곳 <a href="https://instagram.com/${handle()}" target="_blank" rel="noopener">${atHandle()}</a>` : '';
}

/** 첫 화면 「오늘의 노래」 카드 (날마다 바뀌는 타일 곡 하나, 요청 없음) */
function renderHomeToday() {
  const box = $('#h2-today');
  if (!box) return;
  const hot = tileToday();
  const song = tileSong(tileId(hot.id));
  if (!song) return;
  const b = tileBests()[hot.id];
  const st = bestStars(b);
  const i = TILE_SONGS.indexOf(hot);
  // 한국 자정까지 남은 시간
  const now = Date.now() + 9 * 3600e3;
  const left = 86400e3 - (now % 86400e3);
  const h = Math.floor(left / 3600e3);
  $('#h2-today-left').textContent = h >= 1 ? `${h}시간 후에 바뀌어요` : `${Math.max(1, Math.ceil(left / 60e3))}분 후에 바뀌어요`;
  box.innerHTML = `<button class="h2-today-card" data-tplay="${hot.id}" style="--h:${TILE_HUES[i % TILE_HUES.length]}">
      ${tileCoverHtml(hot, i, true)}
      <span class="h2-today-info">
        <b>${escapeHtml(song.level.name)}</b>
        <small>${escapeHtml(song.level.composer)} ${diffBadge(hot.diff, true)}</small>
        <span class="h2-today-score"><em>최고</em><strong>${b ? fmt(b.tiles) : 0}</strong></span>
        <span class="h2-today-stars">${tileStarsHtml(st.stars, st.gems)}</span>
      </span>
      <span class="h2-play">플레이</span>
    </button>`;
}
/** 첫 화면 「다 같이 퀘스트」 (팔로워 2천 명 → 모두에게 2천 코인) + 팔로우하러 가기 */
function renderHomeComm() {
  const comm = state.cfg.s2Community || [];
  const wrap = $('#h2-comm-wrap');
  if (!wrap) return;
  wrap.hidden = !comm.length;
  $('#h2-comm').innerHTML = comm
    .map((c) => {
      const got = communityClaimed(c.id);
      const pct = c.done ? 100 : Math.min(100, Math.round((c.now / Math.max(1, c.goal)) * 100));
      const follow = /팔로/.test(c.title) && handle();
      const act = got
        ? '<span class="h2-comm-btn got">받음 ✓</span>'
        : c.done
          ? `<button class="h2-comm-btn ready" data-cq="${escapeHtml(c.id)}">🪙 ${fmt(c.reward)} 받기</button>`
          : follow
            ? `<a class="h2-comm-btn ig" href="https://www.instagram.com/${handle()}/" target="_blank" rel="noopener">${icon('insta')} 팔로우하러 가기</a>`
            : '';
      return `<div class="h2-comm-card"><span class="h2-comm-ico">${escapeHtml(c.icon)}</span><span class="h2-comm-txt"><b>${escapeHtml(c.title)}</b><small>달성하면 모두에게 <i class="coin-ico"></i> ${fmt(c.reward)}${follow ? ` · @${escapeHtml(handle())}` : ''}</small></span><span class="h2-comm-bar"><i style="width:${pct}%"></i><em>${c.done ? '달성!' : `${fmt(c.now)} / ${fmt(c.goal)}`}</em></span>${act}</div>`;
    })
    .join('');
}

// ----- 게임 시작 → 고르기 -----
function openModes() {
  const best = tileBests();
  const n = Object.values(best).filter((b) => b && b.laps >= 1).length;
  $('#mb-tiles-sub').textContent = n ? `★ 받은 곡 ${n}/${TILE_SONGS.length} · 바퀴마다 빨라져요` : '명곡을 타일로 · 바퀴마다 빨라져요';
  // 🎲 미니게임 쿵짝 패드 (2026-11-30 공개)
  refreshPadBtn();
  {
    const pb = load('padBest', {}) || {};
    const done = PAD_STAGES.filter((_, i) => pb[`st:${i}`]).length;
    $('#mb-pad-sub').textContent = done ? `스테이지 ${done}/${PAD_STAGES.length} 깸 · 시간 + 헛침으로 1등` : '주사위 눈만큼 톡톡 · 시간 + 헛침으로 1등';
  }
  openModal('modal-modes');
}

// ----- 🎹 타일 곡 고르기 -----
/** 별 3개 + 다이아 (직접 그린 SVG — 이모지 안 씀) */
const GEM_SVG = '<svg viewBox="0 0 24 24" class="gem-i" aria-hidden="true"><path d="M7 4h10l5 5.5L12 21 2 9.5z" fill="#3aa8e8"/><path d="M7 4h10l5 5.5H2z" fill="#a9e8ff"/><path d="M7 4h10l-5 5.5z" fill="#e6f9ff"/><path d="M8.5 9.5h7L12 21z" fill="#7fd7ff"/><path d="M7 4h10l5 5.5L12 21 2 9.5z" fill="none" stroke="#1d6fa3" stroke-width="1.4" stroke-linejoin="round"/></svg>';
/** ◇ 빈 다이아 (별처럼 비어 있다가 둘째 바퀴에서 차오름, 11-26 사용자) */
const GEM_EMPTY_SVG = '<svg viewBox="0 0 24 24" class="gem-i empty" aria-hidden="true"><path d="M7 4h10l5 5.5L12 21 2 9.5z" fill="rgba(59,42,74,0.05)" stroke="rgba(59,42,74,0.32)" stroke-width="1.6" stroke-linejoin="round"/></svg>';
function tileStarsHtml(stars, gems) {
  return `<span class="t-stars">${[0, 1, 2].map((i) => `<i class="${i < stars ? 'on' : ''}">★</i>`).join('')}</span>${stars >= 3 ? `<span class="t-gems">${[0, 1, 2].map((i) => (i < gems ? GEM_SVG : GEM_EMPTY_SVG)).join('')}</span>` : ''}`;
}
/**
 * 🏷 난이도 뱃지 (2026-11-27 사용자 '난이도 표시를 멋지게'): 아이콘 + 글자 + 칸(1~5), 난이도마다 색·빛
 *   쉬움 새싹 · 보통 별 · 어려움 불꽃 · 지옥 해골 · 지옥+ 뿔 달린 해골(무지개 테두리가 돎)
 */
const DIFF_ICO = [
  '',
  '<path d="M12 21v-8M12 13c0-4 2.5-7 7-7 0 4.5-3 7-7 7zM12 15c0-3-2-5.5-6-5.5 0 3.5 2.5 5.5 6 5.5z" fill="currentColor" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>',
  '<path d="M12 2.8l2.7 6 6.5.6-4.9 4.3 1.5 6.4L12 16.8 6.2 20.1l1.5-6.4L2.8 9.4l6.5-.6z" fill="currentColor"/>',
  '<path d="M12 2c1 4 6 6 6 12a6 6 0 0 1-12 0c0-3 1.5-4.5 3-6 0 2 1 3 2 3 0-3-1-6 1-9z" fill="currentColor"/><path d="M12 13c1.5 1.5 3 2.5 3 4.5a3 3 0 0 1-6 0c0-1.5 1-2.5 3-4.5z" fill="rgba(255,255,255,0.55)"/>',
  '<path d="M12 2.5c-4.7 0-8 3.2-8 7.6 0 2.6 1.2 4.4 3 5.4V19a1.5 1.5 0 0 0 1.5 1.5H10v-2h1.2v2h1.6v-2H14v2h1.5A1.5 1.5 0 0 0 17 19v-3.5c1.8-1 3-2.8 3-5.4 0-4.4-3.3-7.6-8-7.6z" fill="currentColor"/><circle cx="8.8" cy="10.8" r="2.1" fill="#3a0010"/><circle cx="15.2" cy="10.8" r="2.1" fill="#3a0010"/><path d="M12 13.2l-1.2 2.2h2.4z" fill="#3a0010"/>',
  '<path d="M3 2.5c.5 3 1.8 4.8 3.8 5.6M21 2.5c-.5 3-1.8 4.8-3.8 5.6" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" fill="none"/><path d="M12 5c-4.4 0-7.5 3-7.5 7.1 0 2.4 1.1 4.1 2.8 5V20a1.3 1.3 0 0 0 1.3 1.3h1.5v-1.8h1.2v1.8h1.4v-1.8h1.2v1.8h1.5a1.3 1.3 0 0 0 1.3-1.3v-2.9c1.7-.9 2.8-2.6 2.8-5C19.5 8 16.4 5 12 5z" fill="currentColor"/><path d="M7.2 11.2l3.3 1.4-.4 1.2-2.2-.3zM16.8 11.2l-3.3 1.4.4 1.2 2.2-.3z" fill="#ff2e5f"/><path d="M12 14.6l-1 1.8h2z" fill="#2a0030"/>',
];
function diffBadge(d, mini = false) {
  const pips = mini ? '' : `<span class="db-pips">${[1, 2, 3, 4, 5].map((k) => `<i class="${k <= d ? 'on' : ''}"></i>`).join('')}</span>`;
  return `<em class="diff-badge d${d}${mini ? ' mini' : ''}"><svg viewBox="0 0 24 24" aria-hidden="true">${DIFF_ICO[d] || ''}</svg><b>${TILE_DIFF[d]}</b>${pips}</em>`;
}
/** 곡 표지: 곡마다 색이 다른 그라데이션 + 내려오는 타일 무늬 + 음표 */
const TILE_HUES = [28, 340, 200, 265, 150, 12, 300, 185, 45, 230, 320, 95, 255, 5, 170, 280, 210, 355, 120];
/** 🖼 곡 표지 그림 (2026-11-27 사용자, ElevenLabs 3D 쿵콩이·짝콩이) + 표지 누르면 곡 설명 */
const COVER_V = 3;
const TILE_INFO = {
  1: '프랑스 민요 「아, 어머니께 말씀드릴게요」 멜로디예요. 모차르트가 이 노래로 변주곡을 만들었고, 영어 동요 「Twinkle Twinkle Little Star」 로 전 세계에 퍼졌어요.',
  2: '베토벤 교향곡 9번 마지막 악장의 합창 멜로디예요. 귀가 거의 들리지 않던 베토벤이 완성한 곡으로, 지금은 유럽연합의 노래이기도 해요.',
  3: '1857년 미국의 제임스 로드 피어폰트가 만든 노래예요. 원래는 추수감사절 노래였다는 이야기도 있지만, 지금은 대표 크리스마스 노래가 됐어요.',
  4: '독일 작곡가 파헬벨이 1700년쯤 쓴 곡이에요. 같은 코드 진행 위로 멜로디가 돌림노래처럼 쌓여서, 결혼식에서 많이 연주돼요.',
  5: '미국 흑인 영가에서 온 노래로, 뉴올리언스 장례 행렬 밴드가 돌아올 때 신나게 연주하던 곡이에요. 루이 암스트롱의 연주로 유명해졌어요.',
  6: '모차르트가 1787년에 쓴 현악 합주곡이에요. 이름은 독일어로 「작은 밤의 음악」 이라는 뜻이에요.',
  7: '스티븐 포스터가 1848년에 만든 노래예요. 미국 서부로 금을 찾아 떠나던 사람들이 즐겨 부르며 널리 퍼졌어요.',
  8: '베토벤 교향곡 5번의 첫머리 「따따따 따—」 예요. 베토벤이 「운명은 이렇게 문을 두드린다」 고 했다는 이야기에서 「운명」 이라는 이름이 붙었어요.',
  9: '노르웨이 작곡가 그리그가 연극 「페르 귄트」 를 위해 쓴 곡이에요. 주인공이 산속 트롤 왕의 궁전에 숨어드는 장면이라, 조용히 시작해서 점점 빨라져요.',
  10: '오펜바흐의 오페레타 「지옥의 오르페우스」 에 나오는 곡이에요. 파리 무대에서 치마를 들고 다리를 높이 차는 캉캉 춤의 음악으로 유명해요.',
  11: '「래그타임의 왕」 스콧 조플린이 1902년에 쓴 피아노곡이에요. 엇박이 통통 튀는 래그타임 리듬이 특징이에요.',
  12: '러시아 민요로, 「행상인」 이라는 뜻이에요. 전 세계 사람들에게는 블록 쌓기 게임 음악으로 더 익숙한 멜로디예요.',
  13: '모차르트 피아노 소나타 11번의 마지막 악장이에요. 그 시절 유행하던 오스만 튀르크 군악대 소리를 피아노로 흉내 냈어요.',
  14: '림스키코르사코프의 오페라 「술탄 황제 이야기」 에 나오는 곡이에요. 왕자가 벌로 변해 날아가는 장면이라 음이 쉴 새 없이 빠르게 움직여요.',
  15: '로시니의 마지막 오페라 「윌리엄 텔」 의 서곡이에요. 아들 머리 위 사과를 화살로 맞힌 스위스 영웅 이야기이고, 말 달리는 듯한 끝부분이 유명해요.',
  16: '모차르트가 세상을 떠나기 3년 전에 쓴 교향곡이에요. 모차르트 교향곡 중 드물게 단조라서 쓸쓸하면서도 급한 느낌이에요.',
  17: '멕시코 민요로, 「바퀴벌레」 라는 뜻이에요. 멕시코 혁명 때 가사를 바꿔 가며 널리 불렀어요.',
  18: '베토벤이 1810년쯤 쓴 피아노 소품이에요. 「엘리제」 가 누구인지는 지금도 수수께끼예요. 악보 글씨를 「테레제」 로 잘못 읽었다는 이야기도 있어요.',
  24: '리스트가 1851년에 낸 「파가니니 대연습곡」 3번이에요. 「캄파넬라」 는 이탈리아어로 「작은 종」 이라는 뜻이고, 높은 D# 음이 종처럼 계속 울려요. 피아노 곡 중에서도 손꼽히게 어려운 곡이에요. ✨ 이 곡엔 PERFECT+ 가 있어요.',
  25: '우크라이나 작곡가 레온토비치가 1916년에 새해 민요 「쉬쉬드릭」 으로 만든 합창곡이에요. 제비가 날아와 풍년을 알려 주는 노래인데, 네 음이 종처럼 쉬지 않고 울려서 미국에서 「캐롤 오브 더 벨즈」 라는 크리스마스 노래가 됐어요. ✨ 이 곡엔 PERFECT+ 가 있어요.',
  102: '웨일스 지방의 새해 노래 멜로디에 1862년 영어 가사가 붙은 캐럴이에요. 「팔라라라라」 후렴은 원래 하프 소리를 흉내 낸 거래요. ✨ 이 곡엔 PERFECT+ 가 있어요.',
  103: '영국 서쪽 지방에서 크리스마스에 집집마다 돌며 부르던 민요예요. 노래 중간에 「무화과 푸딩 가져와요!」 라고 조르는 가사가 있어요. ✨ 이 곡엔 PERFECT+ 가 있어요.',
  104: '쇼팽이 1834년에 쓴 피아노곡이에요. 오른손이 쉴 새 없이 16분음표로 몰아치는 동안 왼손은 셋잇단으로 흘러 두 손 박자가 서로 엇갈려요. 쇼팽은 이 곡을 마음에 들어 하지 않아 생전엔 내지 않았고, 세상을 떠난 뒤에 나왔어요. ✨ 이 곡엔 PERFECT+ 가 있어요.',
  26: '베토벤이 1801년에 쓴 피아노 소나타 14번 〈월광〉의 마지막 3악장이에요. 조용한 1악장과 달리 밑에서 위로 치솟는 펼침화음과 두 번의 큰 화음으로 몰아쳐요. 〈월광〉이라는 이름은 베토벤이 아니라 그가 죽은 뒤 한 평론가가 1악장을 듣고 달빛 비친 호수 같다고 해서 붙었어요. ✨ 이 곡엔 PERFECT+ 가 있어요.',
  101: '비발디가 1725년에 낸 바이올린 협주곡 「사계」 중 봄 1악장이에요. 악보에 봄을 노래하는 시를 적어 두었고, 중간에 바이올린이 새소리를 흉내 내요. ✨ 이 곡엔 PERFECT+ 가 있어요.',
};
/** 🌸 신곡 (newUntil 날짜까지, 한국 시간): 오늘의 노래 자리에 먼저 · 곡 줄에 신곡 딱지 */
const tileIsNew = (t) => !!(t && t.newUntil) && new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10) <= t.newUntil;
function tileCoverHtml(t, i, big = false) {
  const h = TILE_HUES[i % TILE_HUES.length];
  return `<span class="t-cover ${big ? 'big' : ''}" style="--h:${h}" data-tcover="${t.id}"><i></i><i></i><i></i><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 17.5a2.5 2.5 0 1 1-1.2-2.1V5.6l10-2.1v11.9a2.5 2.5 0 1 1-1.2-2.1V7.1l-7.6 1.6z" fill="#fff"/></svg><img src="assets/covers/${t.id}.webp?v=${COVER_V}" alt="" loading="lazy" onerror="this.remove()"></span>`;
}
function openTileInfo(id) {
  const song = tileSong(tileId(id));
  if (!song) return;
  const t = TILE_SONGS.find((x) => x.id === id);
  $('#tinfo-img').src = `assets/covers/${id}.webp?v=${COVER_V}`;
  $('#tinfo-name').textContent = song.level.name;
  $('#tinfo-sub').innerHTML = `${escapeHtml(song.level.composer)} ${t ? diffBadge(t.diff, true) : ''}`;
  $('#tinfo-text').textContent = TILE_INFO[id] || '';
  $('#tinfo-play').dataset.tplay = String(id);
  $('#tinfo-practice').dataset.tsongid = String(id);
  openModal('modal-tinfo');
}
const tl = { filter: 'all', pick: null };
/** 내 최고 기록의 별·다이아 (첫 바퀴를 못 돌았으면 그때 받은 별) */
const bestStars = (b) => (!b ? { stars: 0, gems: 0 } : b.laps >= 2 ? { stars: 3, gems: 3 } : b.laps === 1 ? { stars: 3, gems: Math.min(2, b.gems || 0) } : { stars: Math.min(2, b.stars || 0), gems: 0 });
/** 오늘의 추천: 날짜로 고른, 이 폰에서 열린 곡 하나 */
function tileToday() {
  const best = tileBests();
  const open = TILE_SONGS.filter((t) => !tileLocked(tileSong(tileId(t.id))) && tileTierOpen(t.diff, best));
  const day = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
  let h = 0;
  for (const ch of day) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  // 신곡이 여럿이면 가장 늦게 나온 것(newUntil 늦은 것) 먼저
  const fresh = open.filter(tileIsNew).sort((a, b) => b.newUntil.localeCompare(a.newUntil))[0];
  if (fresh) return fresh;
  return (open.length ? open : TILE_SONGS)[h % (open.length || TILE_SONGS.length)];
}
function renderTiles() {
  setTimeout(retryTilePend, 1500); // 📶 맡겨 둔 타일 판 (없으면 아무것도 안 함)
  const best = tileBests();
  const v = tileView();
  $$('#tl-view button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.tview === v)));
  $$('#tl-filter button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.tfilter === tl.filter)));
  // 🔥 오늘의 추천 (큰 카드)
  const hot = tileToday();
  const hs = tileSong(tileId(hot.id));
  const hb = best[hot.id];
  const hi = TILE_SONGS.indexOf(hot);
  const hst = bestStars(hb);
  $('#tl-hero').innerHTML = `<button class="tl-hero-card" data-tplay="${hot.id}" style="--h:${TILE_HUES[hi % TILE_HUES.length]}">
      <span class="tl-hero-fall"><i></i><i></i><i></i><i></i><i></i><i></i></span>
      <span class="tl-hero-tag"><span class="live-dot"></span>${tileIsNew(hot) ? `${hot.tag || '🌸'} 신곡 · ✨ PERFECT+` : `오늘의 노래 · 시즌 ${seasonAt().n} 랭킹 중`}</span>
      <b class="tl-hero-name">${escapeHtml(hs.level.name)}</b>
      <small class="tl-hero-sub">${escapeHtml(hs.level.composer)} ${diffBadge(hot.diff, true)}${hb ? ` · 내 최고 ${fmt(hb.tiles)}` : ''}</small>
      <span class="tl-hero-stars">${tileStarsHtml(hst.stars, hst.gems)}</span>
      <span class="tl-hero-play"><svg viewBox="0 0 24 24"><path d="M8 5.5v13l11-6.5z" fill="currentColor"/></svg>플레이</span>
    </button>`;
  const rows = TILE_SONGS.map((t, i) => ({ t, i }))
    .filter(({ t }) => tl.filter === 'all' || (tl.filter === '4' ? t.diff >= 4 : String(t.diff) === tl.filter))
    .sort((a, b) => tileIsNew(b.t) - tileIsNew(a.t)); // 🌸 신곡 먼저
  $('#tl-list').innerHTML = rows
    .map(({ t, i }) => {
      const song = tileSong(tileId(t.id));
      const lv = song.level;
      const b = best[t.id];
      const tier = tileTierLocked(song, best);
      const lock = tier || tileLocked(song);
      const { stars: st, gems } = bestStars(b);
      const tag = lock ? '' : !b || tileIsNew(t) ? '<em class="t-tag new">NEW</em>' : '';
      const pips = [1, 2, 3, 4, 5].map((k) => `<i class="${k <= t.diff ? 'on' : ''}"></i>`).join('');
      void pips;
      return `<div class="tl-row d${t.diff} ${lock ? 'locked' : ''} ${tl.pick === t.id ? 'pick' : ''}" data-tsong="${t.id}" role="button" tabindex="0">
      <span class="tl-no">${i + 1}</span>
      ${tileCoverHtml(t, i)}
      <span class="tl-info"><b>${escapeHtml(lv.name)}${tag}</b><small>${escapeHtml(lv.composer)}${t.pplus ? '<em class="t-tag pplus">PERFECT+</em>' : ''}</small>${tier ? `<span class="tl-lock">${icon('lock')}${tileTierMsg(t.diff)}</span>` : tileStarsHtml(st, gems)}${b ? `<span class="tl-best">최고 ${fmt(b.tiles)}</span>` : ''}</span>
      ${diffBadge(t.diff)}
      <button class="tl-go" data-tplay="${t.id}" aria-label="${escapeHtml(lv.name)} 시작">${lock ? icon('lock') : '플레이'}</button>
    </div>`;
    })
    .join('');
}
/** 곡을 누르면: 고른 표시 + 멜로디 앞부분을 피아노로 살짝 들려줌 (요청 없음). 다시 누르거나 ▶ 면 시작 */
let tilePreviewAt = 0;
let tilePreviewBus = null;
function stopTilePreview() {
  if (!tilePreviewBus) return;
  try {
    tilePreviewBus.disconnect();
  } catch {}
  tilePreviewBus = null;
}
async function tilePreview(songId) {
  const song = tileSong(tileId(songId));
  if (!song) return;
  if (tl.pick === songId && performance.now() - tilePreviewAt > 250) return tilePlay(songId);
  tl.pick = songId;
  $$('#tl-list .tl-row').forEach((r) => r.classList.toggle('pick', Number(r.dataset.tsong) === songId));
  tilePreviewAt = performance.now();
  try {
    await audio.unlock();
    audio.loadPiano();
    const lap = tileLap(songId);
    const sd = 15 / lap.bpm;
    const t0 = audio.ctx.currentTime + 0.05;
    const first = lap.notes[0].at;
    // 미리듣기는 따로 된 소리 줄로 → 판을 시작하면 바로 끔 (2026-11-27 '게임 중인데 다른 노래가 들려')
    stopTilePreview();
    const bus = audio.ctx.createGain();
    bus.connect(audio.sfxBus);
    tilePreviewBus = bus;
    for (const n of lap.notes) {
      const at = (n.at - first) * sd;
      if (at > 2.6) break;
      if (audio.piano) audio.pianoNote(t0 + at, n.midi, Math.min(0.6, n.len * sd), 0.6, bus);
    }
  } catch {}
}
function openTiles() {
  closeModal('modal-modes');
  renderTiles();
  show('screen-tiles');
}
function setTileView(v) {
  save('tileView', v === 'road' ? 'road' : 'tile');
  $$('[data-tview]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.tview === tileView())));
}

// ----- 🎹 타일 치기 -----
function tpStage() {
  const st = $('#tp-stage');
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  // 🎬 영상 찍기는 9:16
  const w = Math.min(vw, Math.round(vh * ($('#screen-tplay').classList.contains('reel') ? 9 / 16 : 0.62)));
  st.style.width = w + 'px';
  st.style.left = Math.round((vw - w) / 2) + 'px';
}
window.addEventListener('resize', () => {
  if (!$('#screen-tplay').classList.contains('active')) return;
  tpStage();
  if (tp.game) tp.game.resize();
});
function tpLayers(id) {
  for (const x of ['tp-paused', 'tp-over']) $('#' + x).hidden = x !== id;
}
function stopTile() {
  closeModal('modal-tiledie');
  if (tp.game) tp.game.stop();
  tp.game = null;
}
/** ⚔️ 타일 대결은 3바퀴까지 (점수 = 친 타일 수) */
const VS_LAPS = 3;
/** 🎨 상점에서 장착한 것 → 타일 스킨 (2026-11-27 사용자 '스킨 껴도 배경은 안 바뀌게, 대신 스킨은 타일을 꾸며줘'):
 *   배경은 늘 밝은 기본 (무대·사진 안 씀), 콩 스킨·세트 → 타일 무늬 (tilegame _paintTile) */
function tileSkin(pick = null) {
  const ui = pick ? pick.ui : decoPick('ui');
  const key = ui === 'live' || ui === 's1' || ui === 's2' ? ui : pick ? pick.notes : decoPick('notes');
  const np = NOTE_PALETTES[key] || {};
  return { key, palette: np.c || null, fx: np.fx || null };
}
/** 🎹 타일 치기: songId(시즌 2 곡) 또는 map(유저 맵 타일 { id, name, data })
 *   practice = 🐢 느리게 연습 빠르기(0.5·0.7·0.85·1, 곡 판만) — 한 바퀴만·안 죽음, 판 토큰·기록·랭킹·코인·다이아·퀘스트·출석·통계 없음 */
async function tilePlay(songId = tp.song, { room = null, map = null, practice = 0 } = {}) {
  const song = map ? null : tileSong(tileId(songId));
  const mlap = map ? mapTileLap(map.data) : null;
  if (!song && !mlap) return;
  // 이상한 값이 오면 연습 70% 로 (랭킹 판으로 바뀌지 않게)
  const prac = !room && !map && song && practice ? (TILE_PRACTICE_RATES.includes(Number(practice)) ? Number(practice) : 0.7) : 0;
  const plap = prac ? practiceLap(songId, prac) : null;
  if (prac && !plap) return;
  // ⚔️ 친구 도전장 곡은 단계 잠금 없이 (드럼 도전장처럼)
  const tvs = !room && !map && song && state.tvs && state.tvs.song === songId ? state.tvs : null;
  if (!room && song && !tvs && tileTierLocked(song)) return tileTierToast(song);
  if (!room && song && tileLocked(song)) return openVerify(null);
  // ✨ PERFECT+ 곡은 처음 한 번 시작 전에 설명 (2026-11-28 사용자) — 연습은 건너뜀 (처음 진짜 판 때 뜸)
  if (!room && song && !prac && hasPplus(songId) && !load('pplusSeen', false)) return openPplusInfo(songId);
  // 📱 아주 빠른 곡(heavy) + 느린 폰으로 보이면 시작 전에 한 번 경고 (2026-12-01 사용자, 앱 켜 있는 동안 곡마다 한 번) — 연습은 안 죽어서 건너뜀
  if (!room && song && !prac && song.heavy && !tp.heavyOk[songId] && lowEndDevice()) return openLowEnd(songId);
  if (!map) tp.song = songId;
  tp.map = map;
  tp.room = room;
  tp.my = false;
  tp.vsDone = false;
  tp.practice = prac;
  tp.pracAfter = null;
  // 판은 하나만 (두 번 누르면 판이 둘 생겨 노래가 겹쳐 들리던 것, 2026-11-27)
  const gen = (tp.gen = (tp.gen || 0) + 1);
  stopTilePreview();
  stopTile();
  $('#screen-tplay').classList.remove('reel');
  show('screen-tplay');
  tpLayers(null);
  tpStage();
  audio.ensure();
  await audio.unlock();
  await Promise.race([audio.loadPiano(), new Promise((r) => setTimeout(r, 3000))]);
  // 🎻 현악·금관 반주 (2026-11-27 '건반만 있어서 심심해') — 기다리지 않음, 받아지면 그때부터 같이
  if (audio.orchOn) audio.loadOrch().catch(() => {});
  // 랭킹에 올릴 수 있는 사람만 판 토큰 (요청 아끼기). 시즌 2 를 열기 전엔 서버가 기록을 안 올림(미리보기)
  tp.runToken = null;
  if (song && !room && !prac && state.api && state.api.mode === 'server' && isConfirmed()) {
    try {
      // 🎟 기록을 못 넘어 안 올린 판의 토큰을 그대로 다시 씀 (같은 곡 · 그 뒤 다른 판 토큰을 안 받았을 때 · 30분 안) → 서버 요청 없음
      const k = tp.keep;
      if (k && k.song === songId && k.seq === state.api.runSeq && Date.now() - k.at < 30 * 60_000) tp.runToken = k.tok;
      else {
        tp.runToken = (await state.api.startRun(tileId(songId))).runToken;
        tp.keep = { song: songId, tok: tp.runToken, seq: state.api.runSeq, at: Date.now(), sentAt: Date.now(), held: 0 };
      }
    } catch (e) {
      if (e && e.status === 403) {
        show('screen-tiles');
        return openVerify(null);
      }
      // 📶 판 토큰을 못 받았으면(연결 잠깐 끊김) 치는 동안 뒤에서 두 번 더 받아 봄 → 못 받으면 그 판은 랭킹에 못 올라감 (2026-12-02)
      const want = tileId(songId);
      const retry = (n) =>
        setTimeout(() => {
          if (gen !== tp.gen || tp.runToken || !state.api || state.api.mode !== 'server') return;
          state.api.startRun(want).then(
            (x) => {
              if (gen === tp.gen && !tp.runToken && x && x.runToken) {
                tp.runToken = x.runToken;
                tp.keep = { song: songId, tok: x.runToken, seq: state.api.runSeq, at: Date.now(), sentAt: Date.now(), held: 0 };
              }
            },
            () => n < 2 && retry(n + 1)
          );
        }, n === 1 ? 2500 : 8000);
      retry(1);
    }
  }
  if (!$('#screen-tplay').classList.contains('active') || gen !== tp.gen) return;
  stopTile();
  tpStage();
  const c = state.roomClient;
  // 마지막으로 본 상대 (랜덤 대결은 상대가 나가면 방에서 아예 빠져서 — 그래도 점수·쓰러짐은 기억)
  let seen = null;
  const vs = room
    ? {
        name: (c.other && c.other.name) || '상대',
        other: () => {
          const same = c.active && c.room && c.room.round === room.round;
          const o = same ? c.other : null;
          if (!o) {
            // 같은 판인데 상대가 방에 없음 = 나감 (먼저 쓰러졌다고 보낸 게 있으면 쓰러짐)
            if (!same || !seen) return seen;
            return { ...seen, done: true, left: !seen.died };
          }
          seen = { score: o.final ? o.final.score : o.live ? o.live.score : 0, lives: o.live ? o.live.lives : null, done: !!o.final || !!o.left, died: !!(o.final && o.final.died), left: !!o.left && !o.final };
          return seen;
        },
        onLive: (live) => c.active && c.send({ live }),
      }
    : null;
  tp.vsName = vs ? vs.name : null;
  const hue = song ? TILE_HUES[(song.order - 1) % TILE_HUES.length] : 220;
  const g = new TileGame({
    audio,
    canvas: $('#tp-canvas'),
    songId: song ? songId : 0,
    lap: mlap || plap,
    skin: tileSkin(),
    hue,
    onEnd: (r) => tileEnd(r),
    onDeath: room || map || prac ? null : (info) => tileDeath(info),
    invincible: !!(map && map.mode === 'tfree') || !!prac,
    maxLaps: room ? VS_LAPS : map ? MAP_TILE_LAPS : prac ? 1 : undefined,
    practice: prac,
    vs,
    ghost: tvs && !prac ? tvs : null,
  });
  if (isLocalDev()) window.__tg = g; // 내 컴퓨터에서 시험할 때만
  tp.game = g;
  if (!prac) trackPlayStart(song ? tileId(songId) : UM_ID);
  // 대결: 서버가 정한 시각에 같이 시작 (그때까지는 'VS 상대' 화면). 혼자면 맨 아래 「시작」 타일을 누르면 시작
  g.start(room ? Math.max(0.35, (room.startAt - Date.now()) / 1000) : 0);
}
/** ✨ PERFECT+ 설명 창 (곡 시작 전 한 번, 「시작!」 = 그 곡 바로 시작) */
/**
 * 📱 느린 폰 짐작 (2026-12-01 사용자 '폰 기종이 낮은 사람 판별이 가능하면 플레이 누르면 안 될 수 있다고 경고'):
 *   브라우저는 기종을 정확히 안 알려 줘서 짐작만 — iOS 16 못 올리는 아이폰(7 이하) · 메모리 3GB 이하·코어 4개 이하 안드로이드 ·
 *   이 폰에서 지난 타일 판 화면이 15% 넘게 버벅임(tileJank). 아니면 ''
 */
function lowEndDevice() {
  const ua = navigator.userAgent || '';
  const ig = ua.match(/; iOS (\d+)[_.]/);
  const ios = ua.match(/(?:iPhone|CPU) OS (\d+)[_.]/);
  const safariV = ua.match(/Version\/(\d+)/);
  // 사파리 26↑ 는 주소창 정보의 iOS 숫자가 18.x 로 고정 → 사파리 버전 = iOS 버전 (deviceLabel 과 같은 방법)
  let iosMajor = ig ? +ig[1] : ios ? +ios[1] : 0;
  if (!ig && ios && safariV && +safariV[1] >= 26) iosMajor = +safariV[1];
  // 🍎 2026-12-01 사용자 'iOS 27 이하면 안 눌릴 수 있다 뜨게' — 아이폰 WebKit 은 두 손가락이 겹치면 터치를 빠뜨림(두 칸 타일)
  if (iosMajor && iosMajor <= 27) return 'ios';
  if (/Android/i.test(ua)) {
    const mem = navigator.deviceMemory;
    const cores = navigator.hardwareConcurrency;
    if (mem && mem <= 3) return 'mem';
    if (cores && cores <= 4) return 'cpu';
  }
  if (Number(load('tileJank', 0)) >= 0.15) return 'jank';
  return '';
}
function openLowEnd(songId, why = lowEndDevice()) {
  $('#lowend-why').innerHTML =
    why === 'ios' ? '🍎 아이폰(iOS 27 이하)은 <b>두 칸을 같이 누르거나 빠르게 번갈아 누르면</b> 한쪽이 <b>안 눌릴 수</b> 있어요' : '📱 폰 성능에 따라 <b>터치가 씹히거나</b> 화면이 끊길 수 있어요';
  $('#lowend-title').textContent = why === 'ios' ? '터치가 안 눌릴 수 있어요' : '이 폰에선 버벅일 수 있어요';
  $('#lowend-go').dataset.lowendGo = String(songId);
  openModal('modal-lowend');
}
function lowEndGo() {
  const id = Number($('#lowend-go').dataset.lowendGo);
  closeModal('modal-lowend');
  if (!id) return;
  tp.heavyOk[id] = true;
  tilePlay(id);
}
function openPplusInfo(songId) {
  $('#pplus-go').dataset.pplusGo = String(songId);
  openModal('modal-pplus');
}
function pplusGo() {
  const id = Number($('#pplus-go').dataset.pplusGo);
  save('pplusSeen', true);
  closeModal('modal-pplus');
  if (id) tilePlay(id);
}
/** 🔒 아직 안 열린 단계 곡을 누름 */
function tileTierToast(song) {
  toast(`🔒 ${TILE_DIFF[song.diff]} 곡은 ${tileTierMsg(song.diff)}`, 2600);
}
/** 💔 타일: 한 번 틀리면 끝 → 광고 보고 한 번 이어하기 / 결과 보기 */
function tileDeath(info) {
  const g = tp.game;
  if (!g) return;
  contOpenedAt = performance.now();
  $('#tdie-score').textContent = `${fmt(info.score)}점`;
  $('#tdie-ad').disabled = false;
  openModal('modal-tiledie');
}
async function tileContinueAd() {
  const g = tp.game;
  if (!g || g.state !== 'dead') return;
  if (performance.now() - contOpenedAt < CONT_GUARD_MS) return;
  $('#tdie-ad').disabled = true;
  closeModal('modal-tiledie');
  const r = await showRewarded(state.cfg, {
    surface: 'tile',
    beforeAd: () => audio.setVolumes({ music: 0, sfx: 0 }),
    afterAd: () => audio.setVolumes({ music: state.settings.music, sfx: state.settings.sfx }),
  });
  audio.setVolumes({ music: state.settings.music, sfx: state.settings.sfx });
  if (tp.game !== g || g.state !== 'dead') return;
  if (r === 'rewarded' && g.revive()) return;
  toast('광고를 끝까지 봐야 이어할 수 있어요');
  tileDeath({ score: g.score });
}
function tileGiveUp() {
  closeModal('modal-tiledie');
  if (tp.game) tp.game.giveUp();
}
// ⌨ 타일 판: Esc·P = 일시정지 (치는 키는 TileGame 이 받음)
window.addEventListener('keydown', (e) => {
  if (e.code !== 'Escape' && e.code !== 'KeyP') return;
  if (!$('#screen-tplay')?.classList.contains('active') || !tp.game || tp.game.state !== 'playing') return;
  if ($('#screen-tplay').classList.contains('reel')) return;
  e.preventDefault();
  tilePause();
});
function tilePause() {
  if (tp.game && tp.game.pause()) {
    const b = $('#tp-practice-p');
    b.hidden = !tileCanPractice();
    b.textContent = tp.practice ? '🐢 빠르기 바꾸기' : '🐢 느리게 연습';
    tpLayers('tp-paused');
  }
}
/** 타일 판에서 나가기: 유저 맵이면 맵 목록(만들던 중이면 만들기), 아니면 곡 목록 */
function tileBack() {
  if (tp.my) {
    // 🎵 최신곡 타일에서 나감 (녹화 중이면 버림)
    tp.my = false;
    stopRecorder();
    return openMysong();
  }
  const map = tp.map;
  tp.map = null;
  if (map && map.from === 'make') return openMapMake();
  if (map) return openMaps();
  renderTiles();
  show('screen-tiles');
}
/** 결과 카드의 별 3개 + 다이아 3개 (빈 것 → 차오름) */
function tileResStars(r) {
  const st = $('#tp-res-stars');
  st.innerHTML = [0, 1, 2].map(() => '<span>★</span>').join('') + [0, 1, 2].map(() => `<span class="gem">${GEM_EMPTY_SVG}</span>`).join('');
  [...st.children].forEach((x, i) => {
    const isGem = i >= 3;
    if (isGem ? i - 3 < r.gems : i < r.stars)
      setTimeout(() => {
        if (isGem) x.innerHTML = GEM_SVG;
        x.classList.add('on');
        try {
          audio.pianoOr('lead', audio.ctx.currentTime, 72 + i * 3, 0.4, audio.sfxBus, 0.6);
        } catch {}
      }, 500 + i * 240);
  });
}
async function tileEnd(r) {
  tp.game = null;
  tp.last = r;
  // 📱 이 폰이 판 도중 얼마나 버벅였나 (10초 넘게 친 판만) → 다음에 빠른 곡 누를 때 경고 (lowEndDevice)
  if (r && r.frames > 600) save('tileJank', Math.round(r.jank * 1000) / 1000);
  // 🐢 느리게 연습: 기록·랭킹·코인·다이아·퀘스트·출석·통계 하나도 안 건드리고 결과만
  if (r && r.practice) return tilePracticeEnd(r);
  const room = tp.room;
  const map = tp.map;
  // ⚔️ 대결: 내 결과를 상대에게
  if (room && state.roomClient.active) state.roomClient.send({ final: { score: r.tiles, stars: r.stars, grade: '', failed: r.died, died: r.died, maxCombo: r.maxCombo, accuracy: 0, lv: r.laps } }, true);
  try {
    trackPlayEnd({ result: r.complete ? 'clear' : 'fail', score: r.tiles, stars: r.stars });
  } catch {}
  const song = map ? null : tileSong(tileId(r.songId));
  // 🪙 타일 하나 = 1코인 + 코인 파티 (유저 맵 타일은 반) · 퀘스트 진행 · 출석
  const coins = map ? (map.mode === 'tfree' ? 0 : Math.floor(r.coins / 2)) : r.coins; // 🛡 무적 맵 = 코인 없음
  // 💎 다이아 바퀴에서 얻은 다이아도 코인처럼 지갑에 (곡 판만 — 유저 맵·대결은 안 셈)
  const gemTok = !map && !room && tp.runToken && !String(tp.runToken).startsWith('mock.') ? tp.runToken : null;
  //   한 곡당 평생 3개까지 (2026-11-27 사용자) — 이 폰이 곡마다 받은 수(gemGot), 서버도 따로 셈(s2.gs)
  const gemGot = load('gemGot', {}) || {};
  const gems = !map && !room && (gemTok || !isConfirmed()) ? Math.max(0, Math.min(3, r.gems || 0) - (gemGot[r.songId] || 0)) : 0;
  if (gems > 0) save('gemGot', { ...gemGot, [r.songId]: (gemGot[r.songId] || 0) + gems });
  if (coins > 0 || gems > 0) addRunCoins(coins, gemTok, gems);
  noteTilePlay(map ? { ...r, songId: 'm' + map.id } : r);
  const att = noteAttendance(isConfirmed());
  // 내 최고 기록 (폰)
  const bests = tileBests();
  const old = map ? null : bests[r.songId];
  const isNew = !map && r.tiles > 0 && (!old || r.tiles > old.tiles);
  if (!map && !room && (isNew || (old && (r.laps > old.laps || r.stars > (old.stars || 0) || (r.gems || 0) > (old.gems || 0))))) {
    bests[r.songId] = { tiles: Math.max(r.tiles, old ? old.tiles : 0), laps: Math.max(r.laps, old ? old.laps : 0), stars: Math.max(r.stars, (old && old.stars) || 0), gems: Math.max(r.gems || 0, (old && old.gems) || 0), at: Date.now() };
    save('tileBest', bests);
  }
  // 결과 카드
  $('#tp-res-song').textContent = map ? `🎹 ${map.name} · ${map.by ? map.by + ' 님 맵' : '유저 맵'}` : `${song.order}. ${song.level.name} · ${song.level.composer}`;
  tileResStars(r);
  $('#tp-res-new').hidden = !isNew || !!room;
  $('#tp-res-rank').hidden = true;
  $('#tp-res-stats').innerHTML = `<div><b>${r.laps}</b><small>바퀴</small></div><div><b>${r.maxCombo}</b><small>최대 연속</small></div><div><b>${r.perfect || 0}</b><small>PERFECT</small></div>${r.pplus != null ? `<div class="pplus-stat"><b>${r.pplus}</b><small>PERFECT+</small></div>` : ''}`;
  $('#tp-res-btns').hidden = !!room;
  $('#tp-res-maprank').hidden = !map;
  $('[data-action="tp-rank"]').hidden = !!map;
  $('#tp-res-vs').hidden = !room;
  $('#tp-res-stars').hidden = false;
  $('#tp-res-prac').hidden = true;
  tileResPracBtns(false);
  if (room) renderTileVs();
  tileTvsResult(r, !room && !map && !tp.my);
  const gifts = [];
  if (coins > 0) gifts.push(`🪙 +${fmt(coins)}${r.partyCoins ? ` <small>(코인 파티 ${fmt(map ? Math.floor(r.partyCoins / 2) : r.partyCoins)})</small>` : ''}`);
  if (gems > 0) gifts.push(`💎 +${gems}`);
  if (att) gifts.push(`📅 출석 ${att.streak}일째 +${att.reward}`);
  $('#tp-res-gift').hidden = !gifts.length;
  $('#tp-res-gift').innerHTML = gifts.join(' · ');
  tpLayers('tp-over');
  refreshCoins();
  tileResScore(r);
  if (r.complete || r.stars >= 3) setTimeout(() => audio.sfxFile('cheer', 0.6), 1400);
  // 💔 죽었을 때 창에서 「🐢 느리게 연습」 → 이 판 결과(코인·기록)는 그대로 처리한 뒤 빠르기 고르는 창
  if (tp.pracAfter != null) {
    const s = tp.pracAfter;
    tp.pracAfter = null;
    if (!room && !map) openTilePractice(s);
  }
  if (room) return; // 대결 판은 랭킹 없음
  if (map) return tileMapRank(map, r);
  // 🏆 시즌 2 랭킹에 올리기
  const rk = $('#tp-res-rank');
  const say = (html) => {
    if (tp.last !== r) return;
    rk.innerHTML = html;
    rk.hidden = false;
  };
  if (!state.api || state.api.mode !== 'server') {
    if (r.tiles > 0) say('📴 서버가 쉬는 중 · 기록은 이 폰에 남아요');
    return;
  }
  if (rankLocked()) {
    if (r.tiles > 0) say('🏆 랭킹은 <button class="link" data-action="login-open">카카오 로그인</button> 하면 올라가요');
    return;
  }
  if (!isConfirmed()) {
    if (r.tiles > 0) say('🏆 랭킹에 올리려면 <button class="link" data-action="rank-join">이용 등록</button>');
    return;
  }
  if (r.tiles <= 0) return;
  if (!tp.runToken) {
    // 판 시작 때 서버 연결이 안 돼 판 토큰이 없음 → 이 판은 랭킹에 못 올림 (조용히 넘기면 '내 최고'와 랭킹이 달라 보임)
    const known = (tileSrv())[r.songId];
    if (known == null || r.tiles > known) say('📶 판 시작 때 서버 연결이 안 돼서 이번 판은 랭킹에 못 올렸어요');
    return;
  }
  // 📉 서버에 올라간 내 최고 기록을 못 넘은 판은 바로 안 보냄 (Worker 요청 아끼기, 2026-11-27 무료 한도 점검)
  //   토큰은 다음 판에 그대로 쓰고, 코인은 5분 또는 5판마다 한 번 몰아서 보냄 (코인이 너무 오래 폰에만 있지 않게)
  const srv = tileSrv();
  const known = srv[r.songId];
  const k = tp.keep && tp.keep.tok === tp.runToken ? tp.keep : null;
  if (known != null && r.tiles <= known && k) {
    k.held++;
    if (k.held < 5 && Date.now() - k.sentAt < 5 * 60_000) {
      say(`내 최고 기록 ${fmt(known)}점 그대로예요`);
      tp.runToken = null;
      return;
    }
  }
  const sentTok = tp.runToken;
  const sentTokAt = tp.keep && tp.keep.tok === sentTok ? tp.keep.at : Date.now() - 30 * 60_000;
  try {
    const out = await state.api.submitScore({ runToken: tp.runToken, level: tileId(r.songId), tiles: r.tiles, laps: r.laps, maxCombo: r.maxCombo, missed: r.missed, wrong: r.wrong });
    tp.runToken = null;
    tp.keep = null; // 다음 판은 서버가 준 다음 판 토큰으로
    if (out && Number.isFinite(out.best) && !out.preview) {
      // 서버가 준 값 그대로 (2026-12-02: 서버 기록을 지운 곡은 폰에 남은 예전 최고가 더 높아서 새 판을 안 보냈음)
      srv[r.songId] = out.best;
      save('tileSrvBest2', srv);
    }
    refreshCoins();
    if (out.preview) say('👀 미리보기 · 시즌 2 가 열리면 랭킹에 올라가요');
    else if (out.improved && out.rank) say(`🏆 시즌 ${seasonAt().n} 랭킹 <b>${out.rank}위</b>!`);
    else if (out.improved) say(out.over ? '🏆 랭킹에 올라갔어요 · 200위 밖' : '🏆 랭킹에 올라갔어요!');
    else say(`내 최고 기록 ${fmt(out.best)}점 그대로예요`);
    retryTilePend();
  } catch (e) {
    tp.keep = null;
    if (e && e.status === 409) return;
    // 📶 연결이 끊기거나 서버가 잠깐 쉬면(400·403 거절 말고) 이 판을 폰에 맡겨 두고 다음에 다시 올림 (2026-12-02)
    if (!e || !e.status || e.status >= 429) {
      saveTilePend(r, sentTok, sentTokAt);
      tp.runToken = null;
      return say('📶 연결이 안 돼서 이 폰에 맡겨 뒀어요 · 다음에 들어오면 랭킹에 올라가요');
    }
    say('랭킹에 못 올렸어요. 다음 판에 다시 해 볼게요');
  }
}
/**
 * 📶 못 올린 타일 판 맡겨 두기 (2026-12-02 '담부턴 이런 일 안 생기게') — 곡마다 가장 높은 판 하나, 판 토큰 3시간 안만
 *   다음 판 결과·곡 목록 열 때 다시 보냄 (실패할 때만 생기니 평소 요청은 안 늘어남)
 */
const TILE_PEND_MS = 3 * 3600_000 - 5 * 60_000;
function saveTilePend(r, tok, tokAt) {
  if (!tok) return;
  const m = load('tilePend', {}) || {};
  const o = m[r.songId];
  if (o && o.body.tiles >= r.tiles) return;
  m[r.songId] = { at: Date.now(), tokAt, body: { runToken: tok, level: tileId(r.songId), tiles: r.tiles, laps: r.laps, maxCombo: r.maxCombo, missed: r.missed, wrong: r.wrong } };
  save('tilePend', m);
}
let tilePendBusy = false;
async function retryTilePend() {
  if (tilePendBusy || !state.api || state.api.mode !== 'server' || rankLocked() || !isConfirmed()) return;
  const m = load('tilePend', {}) || {};
  const ids = Object.keys(m);
  if (!ids.length) return;
  tilePendBusy = true;
  try {
    for (const id of ids) {
      const p = m[id];
      if (!p || !p.body || Date.now() - p.tokAt > TILE_PEND_MS) {
        delete m[id];
        continue;
      }
      try {
        const out = await state.api.submitScore(p.body);
        delete m[id];
        if (out && Number.isFinite(out.best) && !out.preview) {
          const srv = tileSrv();
          srv[id] = out.best;
          save('tileSrvBest2', srv);
        }
        if (out && out.improved) toast('📶 맡겨 둔 타일 기록이 랭킹에 올라갔어요');
      } catch (e) {
        if (e && e.status && e.status < 429) delete m[id]; // 거절(400·403·409)은 버림, 연결 문제면 다음에 또
        else break;
      }
    }
  } finally {
    save('tilePend', m);
    tilePendBusy = false;
  }
}
/** 결과 카드 점수 숫자 올라가기 */
function tileResScore(r) {
  const el = $('#tp-res-score');
  const t0 = performance.now();
  const step = () => {
    const k = Math.min(1, (performance.now() - t0) / 900);
    el.textContent = fmt(Math.round(r.tiles * (1 - Math.pow(1 - k, 3))));
    if (k < 1 && !$('#tp-over').hidden) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

// ----- ⚔️ 타일 도전장 (2026-12-03 사용자 '도전장 만들자') -----
//   결과 카드 「친구에게 도전장」 → 링크(?tc=) 공유, 받은 사람은 같은 곡을 치며 위에 친구 점수까지 남은 점수 · 넘으면 「넘었다!」
//   서버 요청 없음 · 링크 점수는 누구나 고칠 수 있어 랭킹엔 안 씀 · 도전장 곡은 단계 잠금 없이 열림
function tileTvsResult(r, songPlay) {
  const btn = $('#tp-tvs');
  btn.hidden = !songPlay || !r || !(r.tiles > 0);
  const ch = state.tvs;
  const out = $('#tp-res-tvs');
  if (!songPlay || !ch || ch.song !== r.songId) {
    out.hidden = true;
    btn.textContent = '⚔️ 친구에게 도전장';
    return;
  }
  const win = r.tiles > ch.score;
  const diff = Math.abs(r.tiles - ch.score);
  out.className = `tp-res-tvs ${win ? 'win' : 'lose'}`;
  out.innerHTML = win
    ? `🎉 <b>${escapeHtml(ch.name)}</b> 님을 이겼어요! <small>+${fmt(diff)}점</small>`
    : r.tiles === ch.score
      ? `🤝 <b>${escapeHtml(ch.name)}</b> 님과 같은 점수!`
      : `😤 <b>${escapeHtml(ch.name)}</b> 님까지 <b>${fmt(diff)}점</b> 모자라요`;
  out.hidden = false;
  btn.textContent = win ? '⚔️ 이겼다고 도전장 보내기' : '⚔️ 친구에게 도전장';
}
function sendTileChallenge() {
  const r = tp.last;
  if (!r || r.practice || !(r.tiles > 0)) return;
  const nick = load('nick', '') || cleanName((state.me && state.me.player && state.me.player.username) || '');
  if (!nick) {
    state.nickFor = 'tile';
    $('#nick-input').value = '';
    openModal('modal-nick');
    setTimeout(() => $('#nick-input').focus(), 50);
    return;
  }
  shareTileChallenge(nick);
}
async function shareTileChallenge(nick) {
  const r = tp.last;
  const song = r && tileSong(tileId(r.songId));
  if (!song) return;
  const code = encodeTileChallenge({ name: nick, song: r.songId, score: r.tiles, laps: r.laps, stars: r.stars, gems: r.gems || 0 });
  const url = `${siteUrl()}?tc=${code}`;
  const text = `${nick}의 피아노 타일 도전장! 🎹 ${song.level.name} ${fmt(r.tiles)}점${r.gems ? ` 💎${r.gems}` : ''}. 넘을 수 있어?`;
  try {
    if (navigator.share) {
      await navigator.share({ title: `${CONFIG.appName} 타일 도전장`, text, url });
      return;
    }
  } catch (e) {
    if (e && e.name === 'AbortError') return;
  }
  const ok = await copyText(`${text} ${url}`);
  toast(ok ? '도전장 링크를 복사했어요! 카톡·DM에 붙여넣어 보내세요' : '링크를 복사하지 못했어요', 3200);
}
function openIncomingTvs(ch) {
  const song = tileSong(tileId(ch.song));
  if (!song) return;
  state.vsIncoming = null;
  state.tvsIncoming = ch;
  $('#vs-in-name').textContent = ch.name;
  $('#vs-in-level').textContent = `🎹 피아노 타일 · ${song.level.name}`;
  $('#vs-in-score').textContent = `${fmt(ch.score)}점`;
  $('#vs-in-stars').innerHTML = starsHTML(ch.stars) + (ch.gems ? ` <span class="vs-gems">💎×${ch.gems}</span>` : '');
  $('#vs-in-hint').textContent = '치는 동안 화면 위에 친구 점수까지 남은 점수가 보여요. 넘어 보세요!';
  openModal('modal-vs');
}

// ----- 🐢 타일 느리게 연습 (2026-12-01 DM '피아노도 속도조절 연습 기능 추가해 주세요') -----
//   곡 판만 (대결·유저 맵·최신곡·영상 찍기 X). 빠르기 고르는 창 = 곡 표지 창·일시정지·죽었을 때 창·결과 카드에서
const tpr = { song: null };
const tileCanPractice = () => !tp.room && !tp.map && !tp.my && !state.studio.active && !!tileSong(tileId(tp.song));
/** 결과 카드 아래 버튼: 연습 판이면 「빠르기 바꾸기」 + 「원래대로 도전」, 아니면 「느리게 연습」 하나 */
function tileResPracBtns(prac) {
  const b = $('#tp-practice-r');
  b.hidden = !tileCanPractice();
  b.textContent = prac ? '🐢 빠르기 바꾸기' : '🐢 느리게 연습';
  $('#tp-real').hidden = !prac || b.hidden;
}
function openTilePractice(songId = tp.song) {
  const song = tileSong(tileId(songId));
  if (!song) return;
  if (tileTierLocked(song)) return tileTierToast(song);
  if (tileLocked(song)) return openVerify(null);
  const lap = tileLap(songId);
  if (!lap) return;
  tpr.song = songId;
  $('#tpr-song').textContent = `${song.order}. ${song.level.name}`;
  // 지금 연습 중인 그 곡이면 고른 빠르기 표시
  const cur = tp.practice && tp.song === songId ? tp.practice : 0;
  $$('#modal-tpractice [data-trate]').forEach((b) => {
    const r = Number(b.dataset.trate);
    b.querySelector('small').textContent = `${Math.round(lap.bpm * r)} BPM`;
    b.classList.toggle('on', r === cur);
  });
  openModal('modal-tpractice');
}
/** 🐢 연습 판 결과: 점수·PERFECT·놓침·헛침만 (별·다이아·최고 기록·랭킹·코인 없음) */
function tilePracticeEnd(r) {
  const song = tileSong(tileId(r.songId));
  $('#tp-res-song').textContent = `🐢 연습 ${Math.round(r.practice * 100)}%${song ? ` · ${song.order}. ${song.level.name}` : ''}`;
  $('#tp-res-stars').innerHTML = '';
  $('#tp-res-stars').hidden = true;
  $('#tp-res-new').hidden = true;
  $('#tp-res-rank').hidden = true;
  $('#tp-res-prac').hidden = false;
  $('#tp-res-stats').innerHTML = `<div><b>${r.perfect || 0}</b><small>PERFECT</small></div><div><b>${r.maxCombo}</b><small>최대 연속</small></div><div><b>${r.missed || 0}</b><small>놓침</small></div><div><b>${r.wrong || 0}</b><small>헛침</small></div>`;
  $('#tp-res-gift').hidden = true;
  $('#tp-res-gift').innerHTML = '';
  $('#tp-res-vs').hidden = true;
  $('#tp-res-tvs').hidden = true;
  $('#tp-tvs').hidden = true;
  $('#tp-res-maprank').hidden = true;
  $('#tp-res-btns').hidden = false;
  $('[data-action="tp-rank"]').hidden = false;
  tileResPracBtns(true);
  tpLayers('tp-over');
  tileResScore(r);
  if (!r.missed && !r.wrong) setTimeout(() => audio.sfxFile('cheer', 0.6), 900);
}

/** 🎹 유저 맵 타일: 1~3등 (판마다 요청 1번, 만들면서 쳐 본 판은 안 올림) */
function tileMapRank(map, r) {
  const ol = $('#tp-res-maptop');
  const mode = map.mode === 'tfree' ? 'tfree' : 'tiles';
  ol.innerHTML = mapTopHTML(um.top && um.top[mode]);
  if (!map.id || !state.api.mapScore || r.tiles <= 0) return;
  if (rankLocked()) return void (ol.innerHTML = '<li class="mm-empty">🔑 카카오 로그인하면 기록이 올라가요</li>');
  ol.innerHTML = '<li class="mm-empty">기록 올리는 중…</li>';
  state.api
    .mapScore(map.id, mode, r.tiles)
    .then((x) => {
      um.top = x.top || um.top;
      if (tp.last !== r) return;
      ol.innerHTML = mapTopHTML(um.top && um.top[mode]);
      const rank = (um.top && um.top[mode] ? um.top[mode] : []).findIndex((y) => y.nick === (state.me && state.me.player && state.me.player.username) && y.score === r.tiles);
      if (rank >= 0) toast(`${['🥇 1등', '🥈 2등', '🥉 3등'][rank]}! 이 맵 랭킹에 올랐어요`, 2600);
    })
    .catch(() => {
      if (tp.last === r) ol.innerHTML = '<li class="mm-empty">기록을 못 올렸어요 (서버가 바빠요)</li>';
    });
}

/** ⚔️ 타일 대결 결과: 상대가 끝날 때까지 기다렸다가 승패 */
function renderTileVs() {
  const room = tp.room;
  const r = tp.last;
  const box = $('#tp-res-vs');
  if (!room || !r || !box) return;
  const c = state.roomClient;
  const o = c.active && c.room && c.room.round === room.round ? c.other : null;
  const acts = room.pub
    ? '<div class="tp-res-btns"><button class="btn btn-ghost" data-action="tvs-leave">나가기</button><button class="btn btn-hot" data-action="tvs-rush">🎹 새 상대 찾기</button></div>'
    : '<div class="tp-res-btns"><button class="btn btn-ghost" data-action="tvs-leave">나가기</button><button class="btn btn-primary" data-action="tvs-again">한 판 더</button></div>';
  if (tp.vsDone) return;
  let res = null;
  let why = '';
  const theirs = o ? (o.final ? o.final.score : o.live ? o.live.score : 0) : null;
  // 먼저 쓰러진 쪽이 짐 (2026-11-27 사용자 '죽으면 승리!'), 둘 다 끝까지 쳤거나 둘 다 쓰러졌으면 친 타일 수로
  if (r.won === 'died' || (o && o.final && o.final.died && !r.died)) {
    res = 'win';
    why = `${escapeHtml((o && o.name) || tp.vsName || '상대')} 님이 먼저 쓰러졌어요`;
  } else if (r.won === 'left' || !c.active || !o || (o.left && !o.final)) {
    res = 'win';
    why = '상대가 나갔어요';
  } else if (r.died && !(o.final && o.final.died) && !(o.live && o.live.lives === 0)) {
    res = 'lose';
    why = '내가 먼저 쓰러졌어요';
  } else if (o.final) {
    res = r.tiles > o.final.score ? 'win' : r.tiles < o.final.score ? 'lose' : 'draw';
    why = res === 'draw' ? '친 타일 수가 같아요' : r.died ? '둘 다 쓰러져서 친 타일 수로' : '친 타일 수로';
  } else {
    box.innerHTML = `<div class="room-word">${escapeHtml(o.name)} 님 아직 치는 중… ${fmt(theirs || 0)}점</div><div class="tvs-row"><span>나 <b>${fmt(r.tiles)}</b></span><span>VS</span><span>${escapeHtml(o.name)} <b>${fmt(theirs || 0)}</b></span></div>` + acts;
    return;
  }
  const word = { win: '승리! 🎉', lose: '아쉽게 패배…', draw: '무승부!' };
  box.innerHTML = `<div class="room-word ${res}">${word[res]}</div><div class="room-why">${why}</div><div class="tvs-row"><span>나 <b>${fmt(r.tiles)}</b></span><span>VS</span><span>${escapeHtml((o && o.name) || '상대')} <b>${theirs == null ? '-' : fmt(theirs)}</b></span></div>` + acts;
  tp.vsDone = true;
  vsEndSync(box, r);
  if (res === 'win') setTimeout(() => audio.sfxFile('cheer', 0.6), 300);
  // 랜덤 대결은 판이 끝나면 방에서 나옴. 내가 먼저 쓰러져 진 거면 상대가 내 결과(쓰러짐)를 받을 때까지 조금 있다가
  if (room.pub && c.active) {
    if (res === 'lose' && r.died && !(o && o.final)) {
      const code = c.code;
      setTimeout(() => c.active && c.code === code && c.leave(), 6000);
    } else c.leave();
  }
}

// ----- 🏆 시즌 2 랭킹 -----
const sr = { tab: 'total', song: TILE_SONGS[0].id, from: 'screen-tiles' };
function openS2Rank(tab, songId) {
  if (tab) sr.tab = tab;
  if (songId) sr.song = songId;
  const act = $$('.screen.active')[0];
  if (act && act.id !== 'screen-s2rank') sr.from = act.id === 'screen-tplay' ? 'screen-tiles' : act.id;
  closeModal('modal-modes');
  show('screen-s2rank');
  renderS2Rank();
}
async function renderS2Rank() {
  $$('#sr-tabs [data-srtab]').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.srtab === sr.tab)));
  const songs = $('#sr-songs');
  songs.hidden = sr.tab !== 'song';
  if (sr.tab === 'song') {
    songs.innerHTML = TILE_SONGS.map((t) => (tileLevel(t.id) ? `<button data-srsong="${t.id}" aria-pressed="${t.id === sr.song}">${escapeHtml(tileLevel(t.id).name)}</button>` : '')).join('');
    const on = songs.querySelector('[aria-pressed="true"]');
    if (on) on.scrollIntoView({ block: 'nearest', inline: 'center' });
  }
  const list = $('#sr-list');
  if (!state.api || state.api.mode !== 'server') {
    list.innerHTML = '<p class="sr-empty">서버에 연결되면 순위가 보여요</p>';
    return;
  }
  list.innerHTML = '<p class="sr-empty">불러오는 중…</p>';
  const want = `${sr.tab}:${sr.song}`;
  try {
    const d = sr.tab === 'total' ? await state.api.hall('tiles') : await state.api.leaderboard(tileId(sr.song));
    if (`${sr.tab}:${sr.song}` !== want || !$('#screen-s2rank').classList.contains('active')) return;
    const medal = (n) => (n === 1 ? '🥇' : n === 2 ? '🥈' : n === 3 ? '🥉' : n);
    const row = (e, mine = false) => {
      const sub = sr.tab === 'total' ? `${e.n || 0}곡` : (() => {
        const { stars, gems } = lapStars(e.laps || 0);
        return e.laps ? tileStarsHtml(stars, gems) : '';
      })();
      return `<div class="sr-row ${e.me || mine ? 'me' : ''} ${e.rank <= 3 ? 'top' + e.rank : ''}" ${mine ? '' : `data-pu="${escapeHtml(e.username || '')}"`}><span class="r">${e.rank ? medal(e.rank) : '-'}</span>${avatarHtml(e.av, e.username, 'av-sm')}<span class="n">${escapeHtml(e.username || '')}</span><span class="s">${fmt(e.score)}<small>${sub}</small></span></div>`;
    };
    const entries = d.entries || [];
    // 🏆 1·2·3등은 위에 시상대로 따로 (2026-11-27 사용자 '전에처럼 1·2·3등 따로 위에 멋지게')
    const top = entries.filter((e) => e.rank >= 1 && e.rank <= 3).slice(0, 3);
    const subOf = (e) => (sr.tab === 'total' ? `${e.n || 0}곡` : e.laps ? (() => { const { stars, gems } = lapStars(e.laps || 0); return tileStarsHtml(stars, gems); })() : '');
    const pods = [1, 0, 2]
      .filter((i) => top[i])
      .map((i) => {
        const e = top[i];
        return `<div class="sr-pod p${e.rank} ${e.me ? 'me' : ''}" data-pu="${escapeHtml(e.username || '')}">${e.rank === 1 ? '<span class="sr-crown">👑</span>' : ''}<span class="sr-pav">${avatarHtml(e.av, e.username, 'av-lg')}</span>
          <b class="sr-pn">${escapeHtml(e.username || '')}</b>${e.intro ? `<em class="sr-pi">“${escapeHtml(e.intro)}”</em>` : ''}<span class="sr-ps">${fmt(e.score)}</span><small class="sr-pl">${subOf(e)}</small>
          <span class="sr-step"><i>${e.rank}</i></span></div>`;
      })
      .join('');
    const rest = entries.filter((e) => !top.includes(e));
    let html = entries.length ? (pods ? `<div class="sr-pods">${pods}</div>` : '') + rest.map((e) => row(e)).join('') : `<p class="sr-empty">${s2On() && !state.cfg.s2Open ? '👀 미리보기 · 시즌 2 가 열리면 여기에 순위가 떠요' : '아직 기록 없음'}</p>`;
    if (d.me && !entries.some((e) => e.me)) html += `<div class="sr-mine">${row({ ...d.me, username: state.me.player?.username || '나', av: state.me.player?.av, rank: d.me.rank || (d.me.cap ? `${d.me.cap}+` : null) }, true)}</div>`;
    list.innerHTML = html;
  } catch {
    list.innerHTML = '<p class="sr-empty">순위를 못 불러왔어요. 잠시 뒤에 다시 해 주세요</p>';
  }
}

// ----- 🎁 출석 · 퀘스트 -----
function renderS2Q() {
  const a = attView();
  $('#s2q-att-note').innerHTML = a.done ? `오늘 출석 완료! <b>${a.streak}일 연속</b> 🔥` : `오늘 드럼이나 타일을 <b>한 판</b> 치면 출석 <b>+${a.todayReward}</b>🪙`;
  // 🎯 오늘의 퀘스트 (11-26 사용자 '출석이랑 합치랬는데 퀘스트만 사라졌네' → 출석 창 안에 다시)
  const q = questView();
  const btn = (x, id) => (x.claimed ? '<button class="q-go got" disabled>받음 ✓</button>' : x.done ? `<button class="q-go ready" data-q="${id}">받기 +${x.reward}</button>` : `<button class="q-go" disabled>+${x.reward}</button>`);
  $('#s2q-list').innerHTML =
    q.list.map((x) => `<div class="s2q-item"><span class="q-ico">${x.icon}</span><b>${escapeHtml(x.text)}</b>${btn(x, x.id)}<span><span class="q-bar"><i style="width:${Math.round((x.now / x.goal) * 100)}%"></i></span><span class="q-num">${fmt(x.now)} / ${fmt(x.goal)}</span></span></div>`).join('') +
    `<div class="s2q-item all"><span class="q-ico">${q.all.icon}</span><b>${q.all.text}</b>${btn(q.all, q.all.id)}<span><span class="q-bar"><i style="width:${Math.round((q.all.now / q.all.goal) * 100)}%"></i></span><span class="q-num">${q.all.now} / ${q.all.goal}</span></span></div>`;
  $('#s2q-week').innerHTML = a.week.map((d) => `<div class="s2q-day ${d.on ? 'on' : ''} ${d.today ? 'today' : ''} ${d.n === 7 ? 'day7' : ''}"><span>${d.n}일</span><b>${d.n === 7 ? '🎁' : '🪙'}</b><span>${d.coins}</span></div>`).join('');
  try {
    renderHomeToday();
    renderHomeComm();
  } catch {}
  $('#ev-q-left').textContent = q.left ? `받을 보상 ${q.left}개!` : `${q.list.filter((x) => x.claimed).length}/${q.list.length} 받음`;
  $('#s2q-foot').textContent = a.done ? '출석은 매일 밤 12시에 새로 시작해요 · 하루 빠지면 1일째부터' : '드럼이든 타일이든 한 판만 치면 출석! · 하루 빠지면 1일째부터';
}
function openS2Q() {
  renderS2Q();
  show('screen-events');
}
document.addEventListener('click', (e) => {
  const t = e.target.closest && e.target.closest('[data-tcover],[data-q],[data-cq],[data-tplay],[data-tsong],[data-tview],[data-tfilter],[data-srtab],[data-srsong]');
  if (!t) return;
  if (t.dataset.q) {
    const n = claimQuest(t.dataset.q, isConfirmed());
    if (n) {
      audio.sfxFile('gift', 0.7);
      toast(`🪙 +${fmt(n)} 받았어요!`);
    }
    renderS2Q();
    refreshCoins();
    refreshHome2();
  } else if (t.dataset.cq) {
    const c = (state.cfg.s2Community || []).find((x) => x.id === t.dataset.cq);
    const n = claimCommunity(c, isConfirmed());
    if (n) {
      audio.sfxFile('gift', 0.7);
      toast(`🎉 다 같이 해냈어요! 🪙 +${fmt(n)}`);
    }
    renderS2Q();
    refreshCoins();
    refreshHome2();
  } else if (t.dataset.tcover) openTileInfo(Number(t.dataset.tcover));
  else if (t.dataset.tplay) {
    if (t.id === 'tinfo-play') closeModal('modal-tinfo');
    tilePlay(Number(t.dataset.tplay));
  }
  else if (t.dataset.tsong) {
    const song = tileSong(tileId(Number(t.dataset.tsong)));
    if (song && tileTierLocked(song)) tileTierToast(song);
    else if (song && tileLocked(song)) openVerify(null);
    else tilePreview(Number(t.dataset.tsong));
  } else if (t.dataset.tview) setTileView(t.dataset.tview);
  else if (t.dataset.tfilter) {
    tl.filter = t.dataset.tfilter;
    renderTiles();
  }
  else if (t.dataset.srtab) {
    sr.tab = t.dataset.srtab;
    renderS2Rank();
  } else if (t.dataset.srsong) {
    sr.song = Number(t.dataset.srsong);
    renderS2Rank();
  }
});
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) return;
  tilePause();
  // 🎲 쿵짝 패드: 앱을 내리면 시간이 계속 흐르지 않게 일시정지 (영상 찍기 자동 연주는 그대로)
  if (pad.game && !pad.game.auto && pad.game.pause()) padLayers('pad-paused');
});
// 더보기 창: 무엇이든 누르면 창은 닫고 그걸 엶
document.addEventListener(
  'click',
  (e) => {
    const b = e.target.closest && e.target.closest('#modal-more [data-action]');
    if (b && b.dataset.action !== 'close-more') closeModal('modal-more');
  },
  true
);

// ----- 🏛 명예의 전당 전시관 (2026-11-27 사용자 '미술관 전시회처럼, 넘기면서 1·2·3등 사진·한마디') -----
//   데이터는 /api/hall 응답의 hall (끝난 시즌 1·2·3등 + 사진·한마디) — 랭킹 창과 같은 요청(1분 기억), 새 API 없음
const gal = { all: [], list: [], i: 0, from: 'screen-title', key: '', view: 'all' };
const GAL_BOARD = { stage: '🎵 단계 총합', endless: '💎 무제한 총합', tiles: '🎹 타일 총합' };
const GAL_ORDER = { stage: 0, endless: 1, tiles: 2 };
// 2026-11-27 사용자 '단계·무제한이 밑에 줄로만 나뉘어 티가 안 남 · 1·2·3등 한 번에' → 판마다 탭 + 「1·2·3등 한눈에」(기본) / 「하나씩 크게」
async function openGallery() {
  const act = $$('.screen.active')[0];
  if (act && act.id !== 'screen-hall') gal.from = act.id;
  closeModal('modal-more');
  show('screen-hall');
  const track = $('#gal-track');
  track.hidden = false;
  $('#gal-podium').hidden = true;
  track.innerHTML = '<p class="gal-empty">작품을 거는 중…</p>';
  $('#gal-dots').innerHTML = '';
  $('#gal-tabs').innerHTML = '';
  $('#gal-stabs').innerHTML = '';
  let hall = [];
  gal.finals = {};
  gal.finalsMe = {};
  gal.live = null;
  try {
    if (state.api && state.api.hall) {
      const d = await state.api.hall('tiles', true);
      hall = d.hall || [];
      gal.finals = d.finals || {};
      gal.finalsMe = d.finalsMe || {};
      // 🎹 지금 시즌(아직 안 끝남): 타일 총합 지금 1·2·3등 (확정 아님, 2026-11-27 사용자)
      if (d.season && d.season.n >= 2) gal.live = { n: d.season.n, end: d.season.end, entries: d.entries || [], me: d.me || null };
    }
  } catch {}
  gal.all = hall.slice().sort((a, b) => a.season - b.season || (GAL_ORDER[a.board] ?? 9) - (GAL_ORDER[b.board] ?? 9) || a.rank - b.rank);
  // 시즌마다 탭 (2026-11-27 사용자 '시즌1 탭 2탭 따로') → 그 안에 판 탭(단계·무제한)
  const seasons = [...new Set(gal.all.map((h) => h.season))];
  if (gal.live && !seasons.includes(gal.live.n)) seasons.push(gal.live.n);
  seasons.sort((a, b) => a - b);
  const keys = galKeys();
  if (!keys.includes(gal.key)) gal.key = keys[0] || '';
  $('#gal-stabs').innerHTML = seasons
    .map((n) => `<button data-action="gal-season" data-season="${n}">시즌 ${n}${gal.live && gal.live.n === n ? '<small>진행 중</small>' : ''}</button>`)
    .join('');
  galPick(gal.key, 0);
}
/** 고를 수 있는 칸: 끝난 시즌은 '시즌:판', 지금 시즌은 '시즌:live' */
function galKeys() {
  const keys = [...new Set(gal.all.map((h) => `${h.season}:${h.board}`))];
  if (gal.live && !keys.some((k) => k.startsWith(`${gal.live.n}:`))) keys.push(`${gal.live.n}:live`);
  return keys;
}
function galPick(key, i) {
  gal.key = key;
  const se = Number(String(key).split(':')[0]);
  const live = String(key).endsWith(':live');
  gal.list = live ? [] : gal.all.filter((h) => `${h.season}:${h.board}` === key);
  gal.i = Math.max(0, Math.min(gal.list.length - 1, i || 0));
  // 판 탭: 고른 시즌에 판이 둘 이상일 때만
  const boards = galKeys().filter((k) => Number(k.split(':')[0]) === se && !k.endsWith(':live'));
  $('#gal-tabs').innerHTML = boards.length > 1 ? boards.map((k) => `<button data-action="gal-tab" data-key="${k}" aria-pressed="${k === key}">${GAL_BOARD[k.split(':')[1]] || k}</button>`).join('') : '';
  $('#gal-tabs').hidden = boards.length <= 1;
  $$('#gal-stabs button').forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.season) === se)));
  $('.gal-view').hidden = live;
  $$('.gal-view button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.view === gal.view)));
  renderGallery();
}
/** 🎹 지금 시즌: 「시즌 2의 주인공은 누가 될까요?」 + 지금 1·2·3등(확정 아님) + 4~10등 */
function galLiveHtml() {
  const L = gal.live;
  const e = L.entries || [];
  const endTxt = L.end ? (() => { const t = new Date(L.end + 9 * 3600e3); return `${t.getUTCMonth() + 1}월 ${t.getUTCDate()}일에 끝나요`; })() : '';
  const head = `<div class="gal-live"><span class="gal-live-tag"><i></i>LIVE · 확정 아님</span><h3>시즌 ${L.n}의 주인공은 누가 될까요?</h3>
    <p>🎹 타일 총합 지금 순위${endTxt ? ` · ${endTxt}` : ''}<br>끝날 때 1·2·3등이 명예의 전당에 걸려요</p></div>`;
  if (!e.length) return head + '<p class="gal-empty">아직 기록 없음</p>';
  const top = e.filter((x) => x.rank <= 3).slice(0, 3);
  const pods = [2, 1, 3]
    .map((r) => top.find((x) => x.rank === r))
    .filter(Boolean)
    .map((h) => {
      const pic = AVATARS.some((a) => a.id === h.av) ? avatarHtml(h.av, h.username, 'av-lg') : `<span class="gal-noimg"><b>${escapeHtml((h.username || '?').slice(0, 1))}</b></span>`;
      return `<div class="gal-pod live r${h.rank} ${h.me ? 'me' : ''}"><span class="gal-frame"><span class="gal-mat">${pic}<span class="gal-q">?</span></span></span>
        <span class="gal-pod-medal">${['🥇', '🥈', '🥉'][h.rank - 1]} 지금 ${h.rank}등</span><b>${escapeHtml(h.username || '')}</b><small>${fmt(h.score)}점<br>${h.n || 0}곡</small></div>`;
    })
    .join('');
  const rest = e.filter((x) => x.rank > 3).slice(0, 7);
  const mine = L.me && !e.some((x) => x.me) ? `<div class="rank-list gal-mine"><div class="rank-row me"><span class="r">${L.me.rank || (L.me.cap ? `${L.me.cap}+` : '-')}</span><span class="u">나 · ${escapeHtml(state.me.player?.username || '')}</span><span class="s">${fmt(L.me.score || 0)}</span><span class="g small">${L.me.n || 0}곡</span></div></div>` : '';
  const list = `<div class="gal-rank">${rest.length ? `<h4>🏆 지금 4~10등</h4><div class="rank-list">${rest
    .map((x) => `<div class="rank-row ${x.me ? 'me' : ''}"><span class="r">${x.rank}</span><span class="u">${escapeHtml(x.username)}</span><span class="s">${fmt(x.score)}</span><span class="g small">${x.n || 0}곡</span></div>`)
    .join('')}</div>` : ''}${mine}<button class="btn btn-ghost btn-sm gal-live-more" data-action="s2-rank">전체 순위 보기</button></div>`;
  return head + `<div class="gal-pods">${pods}</div>` + list;
}
function galParts(h) {
  const medal = ['🥇', '🥈', '🥉'][h.rank - 1] || '🏅';
  const pic = h.image
    ? `<img src="${escapeHtml(h.image)}" alt="${escapeHtml(h.username || '')} 사진" />`
    : `<span class="gal-noimg"><b>${escapeHtml((h.username || '?').slice(0, 1))}</b><small>사진 준비 중</small></span>`;
  const score = h.board === 'endless' && h.rounds ? `Lv.${fmt(h.rounds)} · ${fmt(h.score % 1e9)}점` : `${fmt(h.score)}점`;
  return { medal, pic, score };
}
function galSlide(h) {
  const { medal, pic, score } = galParts(h);
  return `<article class="gal-slide r${h.rank}">
      <div class="gal-light"></div>
      <div class="gal-frame"><div class="gal-mat">${pic}</div></div>
      <div class="gal-plaque">
        <span class="gal-medal">${medal} ${h.rank}등</span>
        <b>${escapeHtml(h.username || '')}</b>
        <small>시즌 ${h.season} · ${GAL_BOARD[h.board] || h.board} · ${score}</small>
      </div>
      <p class="gal-quote">${h.msg ? `“${escapeHtml(h.msg)}”` : '<span class="muted">아직 한마디가 없어요</span>'}</p>
      ${h.me ? '<button class="btn btn-ghost btn-sm" data-action="s2-hall">📷 내 사진·한마디 바꾸기</button>' : ''}
    </article>`;
}
// 한눈에: 2등 왼쪽 · 1등 가운데(크게) · 3등 오른쪽, 누르면 「하나씩 크게」로 그 사람
function galPodium(h, k) {
  const { medal, pic, score } = galParts(h);
  return `<button class="gal-pod r${h.rank}" data-action="gal-one" data-i="${k}">
      <span class="gal-frame"><span class="gal-mat">${pic}</span></span>
      <span class="gal-pod-medal">${medal} ${h.rank}등</span>
      <b>${escapeHtml(h.username || '')}</b>
      <small>${score.replace(' · ', '<br>')}</small>
      <em>${h.msg ? `“${escapeHtml(h.msg)}”` : ''}</em>
    </button>`;
}
// 4~100등: 예전 랭킹판 모양 그대로 (시즌 끝날 때 순위, 서버 settings hallfinal)
function galRest() {
  const rows = (gal.finals && gal.finals[gal.key]) || [];
  const rest = rows.filter((r) => r.rank > 3);
  if (!rest.length) return '';
  const endless = gal.key.endsWith(':endless');
  const lv = endless ? '' : `/${LAST_LEVEL_ID}`;
  return `<div class="gal-rank"><h4>🏆 시즌 ${gal.key.split(':')[0]} 최종 순위</h4><div class="rank-list">${rest
    .map(
      (e) => `<div class="rank-row ${e.me ? 'me' : ''}"><span class="r">${e.rank}</span><span class="u">${escapeHtml(e.username)}</span>
        <span class="s">${fmt(e.score)}</span><span class="g small">${endless ? `Lv.${fmt(e.rounds)}` : `${e.n}${lv}`}</span></div>`
    )
    .join('')}</div>${galMine(endless, lv)}</div>`;
}
// 맨 밑 한 칸: 내 순위 (2026-11-27 사용자) — 로그인 안 했으면 안 보임
function galMine(endless, lv) {
  const e = gal.finalsMe && gal.finalsMe[gal.key];
  if (!e) return '';
  return `<div class="rank-list gal-mine"><div class="rank-row me"><span class="r">${e.rank ? e.rank : '-'}</span><span class="u">나 · ${escapeHtml(e.username || '')}</span>
    <span class="s">${e.rank ? fmt(e.score) : '기록 없음'}</span><span class="g small">${e.rank ? (endless ? `Lv.${fmt(e.rounds || 0)}` : `${e.n || 0}${lv}`) : ''}</span></div></div>`;
}
function renderGallery() {
  const track = $('#gal-track');
  const pod = $('#gal-podium');
  const one = gal.view === 'one';
  pod.hidden = one;
  track.hidden = !one;
  $('#gal-dots').innerHTML = '';
  if (String(gal.key).endsWith(':live') && gal.live) {
    pod.hidden = false;
    track.hidden = true;
    pod.innerHTML = galLiveHtml();
    return;
  }
  if (!gal.list.length) {
    pod.hidden = true;
    track.hidden = false;
    track.innerHTML = '<p class="gal-empty">아직 전시된 작품이 없어요</p>';
    return;
  }
  if (!one) {
    const order = [2, 1, 3].map((r) => gal.list.findIndex((h) => h.rank === r)).filter((k) => k >= 0);
    pod.innerHTML = `<div class="gal-pods">${order.map((k) => galPodium(gal.list[k], k)).join('')}</div>${galRest()}`;
    return;
  }
  track.innerHTML = gal.list.map(galSlide).join('');
  $('#gal-dots').innerHTML = gal.list.map((h, i) => `<i class="${i === gal.i ? 'on' : ''}"></i>`).join('');
  track.scrollLeft = gal.i * (track.clientWidth || 0);
  track.onscroll = () => {
    const w = track.clientWidth || 1;
    const i = Math.round(track.scrollLeft / w);
    if (i !== gal.i) {
      gal.i = i;
      $$('#gal-dots i').forEach((d, k) => d.classList.toggle('on', k === i));
    }
  };
}
function galGo(d) {
  if (gal.view !== 'one') {
    // 한눈에 보기에선 화살표 = 옆 판(단계 ↔ 무제한)
    const keys = galKeys();
    const k = keys.indexOf(gal.key) + d;
    if (k >= 0 && k < keys.length) galPick(keys[k], 0);
    return;
  }
  const track = $('#gal-track');
  if (!gal.list.length) return;
  gal.i = Math.max(0, Math.min(gal.list.length - 1, gal.i + d));
  track.scrollTo({ left: gal.i * track.clientWidth, behavior: 'smooth' });
  $$('#gal-dots i').forEach((x, k) => x.classList.toggle('on', k === gal.i));
}

// ----- 🔑 카카오·구글 로그인 -----
const OA_NAME = { kakao: '카카오', google: '구글' };
const oaOn = (pv) => !!state.cfg[pv] && state.api && state.api.mode === 'server';
function refreshOauth(pv) {
  const nm = OA_NAME[pv];
  const box = $(`#${pv}-box`);
  if (!box) return;
  box.hidden = !oaOn(pv);
  const vk = $(`#verify-${pv}`);
  // 구글은 인스타·카톡 앱 안에선 로그인이 막혀도 버튼은 보임(누르면 사파리·크롬 안내, oauthGo)
  if (vk) vk.hidden = !oaOn(pv);
  if (box.hidden) return;
  const linked = !!(state.me && state.me[pv]);
  box.classList.toggle('on', linked);
  const b = $(`#${pv}-btn`);
  if (pv === 'google' && isInApp() && !linked) {
    $(`#${pv}-note`).textContent = '구글 로그인은 인스타·카톡 앱 안에선 안 돼요. 오른쪽 위 ⋯ → 사파리·크롬으로 열어서 해 주세요.';
    b.hidden = true;
    return;
  }
  const ig = pv === 'google' ? '이' : '가';
  const eul = pv === 'google' ? '을' : '를';
  const where = pv === 'google' ? '사파리·크롬·홈 화면' : '인스타 안·사파리·홈 화면';
  $(`#${pv}-note`).textContent = linked ? `✅ ${nm}${ig} 연결돼 있어요. 다른 브라우저·앱에서도 「${nm}로 로그인」으로 이 계정에 들어와요.` : state.me.guest ? `${nm}${eul} 연결해 두면 다른 브라우저·앱(${where})에서도 ${nm}로 같은 계정(기록·코인)에 들어와요.` : `예전에 ${nm}${eul} 연결한 계정이 있으면 ${nm}로 바로 들어와요.`;
  b.hidden = linked;
  b.dataset.action = state.me.guest ? `${pv}-link` : `${pv}-login`;
  b.textContent = state.me.guest ? `${nm} 연결하기` : `${nm}로 로그인`;
}
function refreshKakao() {
  refreshOauth('kakao');
  refreshOauth('google');
}
async function oauthGo(pv, mode) {
  if (!oaOn(pv)) return;
  if (pv === 'google' && isInApp()) return toast('구글 로그인은 앱 안에선 안 돼요 · ⋯ → 사파리·크롬으로 열어 주세요', 3400);
  try {
    const r = await (pv === 'google' ? state.api.googleStart(mode) : state.api.kakaoStart(mode));
    if (r && r.url) location.href = r.url;
  } catch (e) {
    toast(e && e.status === 401 ? '먼저 이용 등록을 해 주세요' : `${OA_NAME[pv]} 로그인을 시작하지 못했어요`);
  }
}
const kakaoGo = (mode) => oauthGo('kakao', mode);
const OA_MSG = (pv) => {
  const nm = OA_NAME[pv];
  return {
    login: `🔑 ${nm}로 로그인했어요!`,
    linked: `🔑 ${nm}${pv === 'google' ? '을' : '를'} 연결했어요! 다른 브라우저에서도 ${nm}로 들어올 수 있어요`,
    merged: `🔑 ${nm}로 로그인했어요! 다른 곳에서 친 기록·코인도 이 계정으로 합쳤어요`,
    taken: `이 ${nm} 계정은 다른 계정에 연결돼 있어요`,
    none: `이 ${nm} 계정에 연결된 계정이 없어요 · 다시 로그인해 주세요`,
    cancel: `${nm} 로그인을 취소했어요`,
  };
};

// ----- 🔑 카카오 로그인 · 게스트 창 (2026-11-27) -----
const LOGIN_ASK_MS = 24 * 3600 * 1000;
/** 첫 화면에서 저절로 띄울까: 처음 온 사람 · 카카오 안 한 예전 계정 (게스트·나중에를 고르면 하루 뒤 다시) */
const loginDue = () => state.api && state.api.mode === 'server' && rankLocked() && Date.now() - (Number(load('loginAskAt', 0)) || 0) > LOGIN_ASK_MS;
function openLogin({ why = '', rank = false } = {}) {
  if (!loginOn()) return;
  const old = hasAccount();
  $('#login-mascots').innerHTML = buddiesHTML('cheer', 'idle');
  $('#login-choose').hidden = false;
  $('#login-name-form').hidden = true;
  $('#login-title').textContent = old ? `${state.me.player.username} 님, 로그인` : rank ? '랭킹은 로그인한 사람만' : '오케이스트라 시작하기';
  $('#login-desc').innerHTML = old
    ? '이제 <b>랭킹은 로그인한 사람만</b> 올라가요.<br>로그인하면 지금 기록·코인 그대로 이어져요.'
    : `${why ? `<b>${escapeHtml(why)}</b> · ` : ''}카카오·구글로 로그인하면 <b>코인·기록이 저장</b>되고 <b>랭킹</b>에 올라가요.`;
  { const g = $('#login-google'); if (g) g.hidden = !oaOn('google'); }
  $('#login-guest').textContent = old ? '나중에 할게요' : '게스트로 하기';
  $('#login-guest-note').innerHTML = old ? '안 하면 <b>랭킹에 못 올라가요</b>' : '게스트는 <b>코인·기록이 저장되지 않고</b> <b>랭킹에도 못 올라가요</b>';
  openModal('modal-login');
}
function askLogin() {
  if (state.loginAskedRank) return toast('🔑 랭킹은 로그인하면 올라가요', 2600);
  state.loginAskedRank = true;
  openLogin({ rank: true });
}
/** 🙂 프로필 고르기 칸 (첫 가입 창·프로필 창이 같이 씀) */
function avatarGridHtml(cur) {
  return AVATARS.map((a) => `<button type="button" class="av-opt ${a.id === cur ? 'on' : ''}" data-av="${a.id}" aria-label="프로필 ${a.id}" aria-pressed="${a.id === cur}">${avatarHtml(a.id, '', 'av-lg')}</button>`).join('');
}
let loginAv = 'kong';
function openLoginName() {
  $('#login-mascots').innerHTML = '';
  $('#login-choose').hidden = true;
  $('#login-name-form').hidden = false;
  $('#login-err').hidden = true;
  loginAv = load('lastAv', null) || AVATARS[Math.floor(Math.random() * 8)].id;
  $('#login-av').innerHTML = avatarGridHtml(loginAv);
  $('#login-ig').value = load('lastIg', '');
  $('#login-name').value = load('lastNick', '');
  openModal('modal-login');
  setTimeout(() => $('#login-name').focus(), 50);
}
async function submitLoginName() {
  const name = $('#login-name').value.trim();
  const err = (t) => {
    $('#login-err').textContent = t;
    $('#login-err').hidden = false;
  };
  if ([...name].length < 2) return err('닉네임을 2자 이상으로 써 주세요.');
  if (!/^[\p{L}\p{N}_. ]+$/u.test(name)) return err('닉네임은 한글·영문·숫자·_ . 만 쓸 수 있어요.');
  // 인스타 아이디 (선택): @ 나 주소를 붙여 넣어도 아이디만
  let ig = $('#login-ig').value.trim().toLowerCase();
  const im = ig.match(/instagram\.com\/([^/?#\s]+)/);
  if (im) ig = im[1];
  ig = ig.replace(/^@+/, '');
  if (ig && !/^[a-z0-9._]{1,30}$/.test(ig)) return err('인스타 아이디는 영문·숫자·_ . 만 돼요 (안 적어도 돼요)');
  try {
    state.me = await state.api.guest(name, ig || undefined, loginAv);
    save('lastNick', name);
    save('lastAv', loginAv);
    if (ig) save('lastIg', ig);
    closeModal('modal-login');
    refreshTitle();
    refreshKakao();
    toast(`🔑 ${name} 님, 환영해요! 이제 코인·기록이 저장돼요`, 3000);
  } catch (e) {
    const c = e && e.data && e.data.error;
    if (c === 'bad_name') return err('쓸 수 없는 닉네임이에요.');
    if (c === 'login_required') {
      closeModal('modal-login');
      return toast('로그인 시간이 지났어요 · 카카오로 다시 로그인해 주세요', 3000);
    }
    err('지금은 등록이 안 돼요. 잠시 뒤 다시 해 주세요.');
  }
}
/** 🙂 프로필 이미지 바꾸기 창 (설정에서) */
function openAvatar() {
  $('#avatar-grid').innerHTML = avatarGridHtml(state.me.player?.av);
  openModal('modal-avatar');
}
async function pickAvatar(id) {
  if (!cleanAvatar(id) || id === state.me.player?.av) return closeModal('modal-avatar');
  try {
    const me = await state.api.avatar(id);
    state.me = { ...state.me, ...me, player: { ...(state.me.player || {}), ...(me.player || {}), av: id } };
    save('lastAv', id);
    closeModal('modal-avatar');
    if (!$('#modal-settings').hidden) openSettings();
    refreshMeChip();
    if ($('#screen-me').classList.contains('active')) renderMe();
    toast('🙂 프로필을 바꿨어요', 1800);
  } catch {
    toast('지금은 못 바꿔요. 잠시 뒤에 다시 해 주세요', 2200);
  }
}
// ----- 🙂 내 프로필 (2026-11-27 사용자 '홈 위에 내 프로필 · 나중에 소개·캐릭터·친구') -----
//   홈 왼쪽 위 = 내 프로필 동그라미(예전 ⚙️ 자리) → 「내 프로필」 화면, 설정은 그 화면 오른쪽 위 + 더보기
function meHasAcct() {
  return !!(state.me && state.me.guest && state.me.player && state.me.player.username);
}
function refreshMeChip() {
  chatSub();
  const el = $('#h2-me-av');
  if (!el) return;
  const pl = state.me && state.me.player;
  el.innerHTML = meHasAcct() ? avatarHtml(pl.av, pl.username, 'av-me') : '<span class="av av-none av-me">?</span>';
}
function renderMe() {
  const pl = (state.me && state.me.player) || {};
  const has = meHasAcct();
  $('#me-av').innerHTML = has ? avatarHtml(pl.av, pl.username, 'av-lg') : '<span class="av av-none av-lg">?</span>';
  $('#me-name').textContent = has ? pl.username : '게스트';
  $('#me-nick').hidden = !has;
  $('#me-sub').textContent = has ? (loggedIn() ? (state.me.kakao ? '카카오로 로그인 중' : '구글로 로그인 중') : '로그인하면 랭킹에 올라가요') : '프로필을 만들면 랭킹에 올라가요';
  const it = has ? cleanIntro(pl.intro) : null;
  $('#me-intro-line').innerHTML = introHtml(it);
  $('.me-card').setAttribute('style', profBgStyle(it && it.b));
  $('#me-intro-line').hidden = !it;
  $('#me-rank').textContent = '-';
  $('#me-score').textContent = '-';
  refreshHome2();
  refreshLoginCta();
  if (has && state.api && state.api.mode === 'server' && state.api.hall)
    state.api
      .hall('tiles')
      .then((d) => {
        const m = d && d.me;
        if (!m || !$('#screen-me').classList.contains('active')) return;
        $('#me-rank').textContent = m.rank ? `${m.rank}등` : m.cap ? `${m.cap}등 밖` : '-';
        $('#me-score').textContent = fmt(m.score || 0);
      })
      .catch(() => {});
}
/** 한 줄 소개 + 「🎹 피아노 · ♥ 좋아하는 곡」 */
function introHtml(it) {
  if (!it) return '';
  const lv = it.s ? tileLevel(it.s) : null;
  const line = [it.i ? { piano: '🎹 피아노', drum: '🥁 드럼', both: '🎹🥁 피아노·드럼' }[it.i] : '', lv ? `♥ ${lv.name}` : ''].filter(Boolean).join(' · ');
  return `${it.t ? `“${escapeHtml(it.t)}”` : ''}${line ? `<small>${escapeHtml(line)}</small>` : ''}`;
}
function meTab(t) {
  $$('.me-tabs button').forEach((b) => b.classList.toggle('on', b.dataset.t === t));
  $$('#screen-me [data-p]').forEach((el) => (el.hidden = el.dataset.p !== t));
  if (t === 'intro') renderIntroForm();
  if (t === 'friends') renderFriends();
}
// ----- 🙂👥 남의 프로필 · 친구 (2026-11-28 사용자 '프로필 누르면 그 사람 프로필 · 친구 추가') -----
//   랭킹에서 프로필을 누르면 /api/profile 한 번 (그 판 + 닉네임으로 서버가 찾음, igsid 는 폰에 안 옴)
//   친구 = 한쪽만 추가(팔로우처럼), 최대 30명 · 친구 탭 = 친구들 시즌 2 타일 총합 순위 (+ 나)
const pf = { cur: null, b: '' };
const fr = { list: null, at: 0, max: 30 };
function serverOn() {
  return !!(state.api && state.api.mode === 'server' && state.api.profile);
}
async function openProfile(b, u, n) {
  if (!u) return;
  if (meHasAcct() && u === state.me.player.username && b !== 'name') return openMe();
  if (!serverOn()) return toast('서버에 연결되면 볼 수 있어요', 1800);
  pf.cur = null;
  pf.b = b;
  pf.n = Number(n) || 0;
  $('#prof-body').innerHTML = '<p class="sr-empty">불러오는 중…</p>';
  openModal('modal-prof');
  try {
    const d = await state.api.profile(b, u, pf.n);
    if (pf.b !== b) return;
    pf.cur = d.p;
    renderProf();
  } catch {
    $('#prof-body').innerHTML = '<p class="sr-empty">프로필을 못 불러왔어요</p>';
  }
}
function renderProf() {
  const c = pf.cur;
  if (!c) return;
  const it = cleanIntro(c.intro);
  const rank = c.rank ? (String(c.rank).endsWith('+') ? `${c.rank.replace('+', '')}등 밖` : `${c.rank}등`) : '-';
  $('#prof-body').innerHTML = `<div class="prof-top"><span class="prof-av">${avatarHtml(c.av, c.username, 'av-lg')}</span><h2>${escapeHtml(c.username)}</h2>${it ? `<p class="me-intro-line">${introHtml(it)}</p>` : '<p class="prof-none">아직 소개가 없어요</p>'}</div>
    <div class="me-stats prof-stats"><div><small>시즌 ${seasonAt().n} 순위</small><b>${rank}</b></div><div><small>타일 총합</small><b>${fmt(c.score || 0)}</b></div><div><small>친 곡</small><b>${c.n || 0}곡</b></div></div>
    ${c.me
      ? ''
      : c.friend
        ? '<button class="btn btn-primary prof-fr" data-action="prof-play">🎮 같이 하기</button><button class="btn btn-ghost prof-fr on" data-action="prof-friend">👥 친구예요 ✓ <small>누르면 끊기</small></button>'
        : c.asked
          ? '<button class="btn btn-primary prof-fr" data-action="prof-accept">✅ 친구 요청 수락</button><button class="btn btn-ghost prof-fr" data-action="prof-reject">거절</button>'
          : c.sent
            ? '<button class="btn btn-ghost prof-fr on" data-action="prof-friend">📨 요청 보냄 <small>누르면 취소</small></button>'
            : '<button class="btn btn-primary prof-fr" data-action="prof-friend">👥 친구 요청</button>'}`;
  $('#modal-prof .prof-sheet').setAttribute('style', profBgStyle(it && it.b));
}
// 🎮 같이 하기 (2026-11-28 사용자 '친구랑 같이 게임도'): 친구 방을 만들고 방 코드를 친구에게 초대로 보냄
//   친구는 게임을 켤 때(부팅)·친구 탭을 열 때 「같이 하재요」 창을 봄 — 실시간 알림은 서버 요청이 늘어서 안 함
async function profPlay(btn) {
  const c = pf.cur;
  if (!c || !c.friend) return;
  if (followGated()) {
    closeModal('modal-prof');
    return openRoom();
  }
  if (btn) btn.disabled = true;
  try {
    const rc = state.roomClient;
    if (!(rc.active && rc.room && !rc.room.pub)) {
      roomUi.round = 0;
      await rc.create(myRoomName(), roomUi.newMode, s2On() ? tileId(TILE_SONGS[0].id) : 1);
    }
    await state.api.friendEdit({ invite: { u: c.username, code: rc.code } });
    closeModal('modal-prof');
    openRoom();
    toast(`🎮 ${c.username} 님에게 초대를 보냈어요 · 친구가 게임을 켜면 초대가 떠요 (방 코드 ${rc.code})`, 4200);
  } catch (e) {
    toast(e && e.status ? roomErrText(e) : '지금은 초대를 못 보내요. 잠시 뒤에 다시 해 주세요', 2600);
  } finally {
    if (btn) btn.disabled = false;
  }
}
const inv = { cur: null };
function checkInvite(v) {
  if (!v || !v.code || load('invSeen', 0) === v.at) return;
  const rc = state.roomClient;
  if (rc && rc.active) return;
  if ($('#screen-game')?.classList.contains('active') || $('#screen-tplay')?.classList.contains('active')) return;
  inv.cur = v;
  $('#inv-body').innerHTML = `<span class="prof-av">${avatarHtml(v.av, v.from, 'av-lg')}</span><h2>${escapeHtml(v.from)} 님이<br>같이 하자고 해요!</h2><p class="me-soon">⚔️ 친구 방 코드 <b>${escapeHtml(v.code)}</b></p>`;
  openModal('modal-invite');
}
function inviteGo() {
  const v = inv.cur;
  closeModal('modal-invite');
  if (!v) return;
  save('invSeen', v.at);
  openRoom(v.code);
  if ($('#room-code')) $('#room-code').value = v.code;
  if ($('#room-name') && !$('#room-name').value.trim()) $('#room-name').value = myRoomName();
  if (!followGated()) roomJoin();
}
async function profFriend(btn) {
  const c = pf.cur;
  if (!c) return;
  if (!meHasAcct()) {
    closeModal('modal-prof');
    return askNickname(true);
  }
  if (btn) btn.disabled = true;
  try {
    const where = { b: pf.b, u: c.username, n: pf.n || 0 };
    const d = await state.api.friendEdit(c.friend ? { del: -1, u: c.username } : c.sent ? { cancel: where } : { add: where });
    const was = c.friend ? 'friend' : c.sent ? 'sent' : 'none';
    c.friend = d.state === 'friend';
    c.sent = d.state === 'sent';
    toast(c.friend ? `👥 ${c.username} 님과 친구가 됐어요!` : c.sent ? `📨 ${c.username} 님에게 친구 요청을 보냈어요` : was === 'friend' ? '친구를 끊었어요' : '요청을 취소했어요', 2000);
    fr.at = 0;
    renderProf();
    if (!$('#screen-me').classList.contains('active')) return;
    renderFriends(true);
  } catch (e) {
    toast(e && e.message === 'full' ? `친구는 ${fr.max}명까지예요` : '지금은 안 돼요. 잠시 뒤에 다시 해 주세요', 2000);
    if (btn) btn.disabled = false;
  }
}
/** 받은 친구 요청 수락 · 거절 */
async function profAnswer(ok, btn) {
  const c = pf.cur;
  if (!c) return;
  if (btn) btn.disabled = true;
  try {
    await state.api.friendEdit(ok ? { accept: c.username } : { reject: c.username });
    c.asked = false;
    c.friend = !!ok;
    toast(ok ? `👥 ${c.username} 님과 친구가 됐어요!` : '요청을 거절했어요', 1800);
    if (state.me && state.me.frReq) state.me.frReq = Math.max(0, state.me.frReq - 1);
    refreshFrDot();
    fr.at = 0;
    renderProf();
    if ($('#screen-me').classList.contains('active')) renderFriends(true);
  } catch (e) {
    toast(e && e.message === 'full' ? `친구는 ${fr.max}명까지예요` : '지금은 안 돼요. 잠시 뒤에 다시 해 주세요', 2000);
    if (btn) btn.disabled = false;
  }
}
/** 받은 친구 요청이 있으면 빨간 점 (내 프로필 동그라미 · 친구 탭) */
function refreshFrDot() {
  const n = (fr.reqs ? fr.reqs.length : 0) || (state.me && state.me.frReq) || 0;
  const tab = $('.me-tabs [data-t="friends"]');
  if (tab) tab.classList.toggle('has-dot', n > 0);
  const d = $('#gear-dot2');
  if (d && n > 0) d.hidden = false;
}
// 🔎 닉네임으로 친구 찾기 (찾기 누를 때만 요청 1번)
async function friendSearch() {
  const q = $('#fr-q').value.trim();
  const box = $('#fr-found');
  if (!q) return void (box.innerHTML = '');
  if (!serverOn()) return toast('서버에 연결되면 찾을 수 있어요', 1800);
  box.innerHTML = '<p class="sr-empty">찾는 중…</p>';
  try {
    const d = await state.api.friendSearch(q);
    fr.found = d.list || [];
    box.innerHTML = fr.found.length
      ? fr.found.map((c, i) => `<button class="sr-row fr-row" data-ffound="${i}"><span class="r">🔎</span>${avatarHtml(c.av, c.username, 'av-sm')}<span class="n">${escapeHtml(c.username)}${cleanIntro(c.intro)?.t ? `<small>${escapeHtml(cleanIntro(c.intro).t)}</small>` : ''}</span><span class="s">${c.friend ? '<small>친구 ✓</small>' : fmt(c.score || 0)}</span></button>`).join('')
      : '<p class="sr-empty">그 닉네임은 없어요</p>';
  } catch (e) {
    box.innerHTML = `<p class="sr-empty">${e && e.status === 429 ? '너무 자주 찾았어요. 잠시 뒤에 다시' : '지금은 못 찾아요'}</p>`;
  }
}
async function renderFriends(force) {
  const box = $('#fr-list');
  if (!meHasAcct()) return void (box.innerHTML = '<p class="sr-empty">프로필을 만들면 친구를 추가할 수 있어요</p>');
  if (!serverOn()) return void (box.innerHTML = '<p class="sr-empty">서버에 연결되면 보여요</p>');
  if (force || !fr.list || Date.now() - fr.at > 2 * 60_000) {
    if (!fr.list) box.innerHTML = '<p class="sr-empty">불러오는 중…</p>';
    try {
      const d = await state.api.friends();
      setTimeout(() => checkInvite(d.invite), 300);
      fr.list = d.list || [];
      fr.reqs = d.reqs || [];
      if (state.me) state.me.frReq = fr.reqs.length;
      refreshFrDot();
      fr.max = d.max || 30;
      fr.at = Date.now();
    } catch {
      if (!fr.list) return void (box.innerHTML = '<p class="sr-empty">친구 목록을 못 불러왔어요</p>');
    }
  }
  const others = fr.list.filter((c) => !c.me);
  $('#fr-count').textContent = `${others.length}/${fr.max}`;
  const rq = fr.reqs || [];
  $('#fr-reqs').innerHTML = rq.length
    ? `<p class="fr-head">📨 받은 친구 요청 <small>${rq.length}</small></p>` +
      rq.map((c, i) => `<div class="sr-row fr-row fr-req"><span class="r">📨</span>${avatarHtml(c.av, c.username, 'av-sm')}<span class="n" data-freq="${i}">${escapeHtml(c.username)}</span><span class="s fr-req-btns"><button class="btn btn-primary" data-frok="${i}">수락</button><button class="btn btn-ghost" data-frno="${i}">거절</button></span></div>`).join('')
    : '';
  if (!others.length) {
    box.innerHTML = '<p class="sr-empty">아직 친구가 없어요<br><small>위에서 닉네임으로 찾거나, 랭킹에서 프로필을 누르고 「친구 요청」</small></p><button class="btn btn-ghost" data-action="s2-rank">🏆 시즌 ' + seasonAt().n + ' 랭킹 보기</button>';
    return;
  }
  box.innerHTML = fr.list
    .map((c, i) => {
      const it = cleanIntro(c.intro);
      return `<button class="sr-row fr-row ${c.me ? 'me' : ''}" data-fr="${i}"><span class="r">${i + 1}</span>${avatarHtml(c.av, c.username, 'av-sm')}<span class="n">${escapeHtml(c.username)}${it && it.t ? `<small>${escapeHtml(it.t)}</small>` : ''}</span><span class="s">${fmt(c.score || 0)}<small>${c.rank ? (String(c.rank).endsWith('+') ? `시즌 ${String(c.rank).replace('+', '')}등 밖` : `시즌 ${c.rank}등`) : `${c.n || 0}곡`}</small></span></button>`;
    })
    .join('');
}
document.addEventListener('click', (e) => {
  const t = e.target.closest && e.target.closest('[data-pu],[data-fr],[data-ffound],[data-freq],[data-frok],[data-frno],.sr-mine');
  if (!t) return;
  if (t.dataset.ffound != null) {
    const c = fr.found && fr.found[Number(t.dataset.ffound)];
    if (c) openProfile('name', c.username, c.n);
  } else if (t.dataset.freq != null || t.dataset.frok != null || t.dataset.frno != null) {
    const c = fr.reqs && fr.reqs[Number(t.dataset.freq ?? t.dataset.frok ?? t.dataset.frno)];
    if (!c) return;
    pf.cur = { ...c, asked: true };
    pf.b = 'req';
    if (t.dataset.frok != null) profAnswer(true, t);
    else if (t.dataset.frno != null) profAnswer(false, t);
    else {
      renderProf();
      openModal('modal-prof');
    }
  } else if (t.dataset.fr != null) {
    const c = fr.list && fr.list[Number(t.dataset.fr)];
    if (!c) return;
    if (c.me) return meTab('profile');
    pf.cur = c;
    pf.b = 'fr';
    renderProf();
    openModal('modal-prof');
  } else if (t.dataset.pu) {
    e.stopPropagation();
    openProfile(t.dataset.pb || (sr.tab === 'total' ? 'tiles' : tileId(sr.song)), t.dataset.pu);
  }
  else if (meHasAcct()) openMe();
});

// ----- 💬 채팅 (2026-11-28 사용자 '채팅 18:00~20시까지만') -----
//   열린 시간에만, 이 화면을 보고 있을 때만 5초(조용하면 10초)마다 새 글을 물어봄 · 3분 동안 안 만지면 멈춤(자리 비움)
//   보내기는 로그인(카카오·구글)한 계정만 · 연락처·링크는 서버가 막고 욕은 별표 · 글 누르면 🚩 신고
const ch = { last: 0, timer: 0, newAt: 0, touchedAt: 0, msgs: new Map(), every: 5000, open: false, sending: false };
function chatSub() {
  const w = chatWindow(Date.now());
  const el = $('#h2-chat-sub');
  if (el) el.textContent = w.open ? '● 지금 열림!' : `매일 ${chatHoursText()}`;
  $('.h2-chat')?.classList.toggle('live', w.open);
}
function openChat() {
  show('screen-chat');
  ch.touchedAt = Date.now();
  ch.newAt = Date.now();
  $('#chat-idle').hidden = true;
  const can = meHasAcct() && !rankLocked();
  $('#chat-in').placeholder = can ? `메시지 (${CHAT_MAX}자)` : '로그인하면 채팅할 수 있어요';
  chatDraw();
  chatPoll();
}
function chatWake() {
  ch.touchedAt = Date.now();
  $('#chat-idle').hidden = true;
  chatPoll();
}
function chatActive() {
  return $('#screen-chat').classList.contains('active') && !document.hidden;
}
function chatClosedHtml(next) {
  const mins = Math.max(0, Math.round((next - Date.now()) / 60000));
  const left = mins >= 60 ? `${Math.floor(mins / 60)}시간 ${mins % 60}분` : `${mins}분`;
  return `<div class="chat-closed"><b>💬 채팅은 매일 ${chatHoursText()}에 열려요</b><small>${left} 뒤에 열려요</small></div>`;
}
async function chatPoll() {
  clearTimeout(ch.timer);
  if (!chatActive()) return;
  if (Date.now() - ch.touchedAt > 3 * 60_000) {
    $('#chat-idle').hidden = false;
    return;
  }
  if (!serverOn()) {
    $('#chat-list').innerHTML = '<p class="sr-empty">서버에 연결되면 채팅할 수 있어요</p>';
    return;
  }
  try {
    const d = await state.api.chat(ch.last);
    if (!d.open) {
      ch.open = false;
      chatNotice(null);
      $('#chat-live').textContent = '';
      $('#chat-list').innerHTML = chatClosedHtml(d.next || chatWindow(Date.now()).next);
      $('#chat-form').classList.add('off');
      // 10분 안에 열리면 그때 한 번 더 물어봄
      const wait = (d.next || 0) - Date.now();
      if (wait > 0 && wait < 10 * 60_000) ch.timer = setTimeout(chatPoll, wait + 1500);
      return;
    }
    if (!ch.open) $('#chat-list').innerHTML = '';
    ch.open = true;
    $('#chat-form').classList.remove('off');
    $('#chat-live').textContent = '● LIVE';
    ch.every = d.every || 5000;
    chatNotice(d.notice);
    const fresh = (d.msgs || []).filter((x) => !ch.msgs.has(x.id));
    for (const x of d.msgs || []) {
      ch.msgs.set(x.id, x);
      ch.last = Math.max(ch.last, x.id);
    }
    if (fresh.length) {
      ch.newAt = Date.now();
      chatDraw();
    } else if (!ch.msgs.size) chatDraw();
  } catch {}
  const gap = Date.now() - ch.newAt > 30_000 ? Math.max(ch.every, 10_000) : ch.every;
  ch.timer = setTimeout(chatPoll, gap);
}
// 📢 채팅 공지 (운영자 '/공지 10 안녕하세요') — 맨 위에 고정, 시간 지나면 저절로 내려감
function chatNotice(n) {
  ch.notice = n || null;
  const el = $('#chat-notice');
  const on = !!(n && n.until > Date.now() && ch.open);
  el.hidden = !on;
  if (on) $('#chat-notice-t').textContent = n.t;
  clearTimeout(ch.noticeTimer);
  if (on) ch.noticeTimer = setTimeout(() => chatNotice(ch.notice), Math.min(n.until - Date.now() + 200, 2 ** 31 - 1));
}
function chatDraw() {
  const box = $('#chat-list');
  if (!ch.open) return;
  const near = box.scrollHeight - box.scrollTop - box.clientHeight < 80;
  const list = [...ch.msgs.values()].sort((a, b) => a.id - b.id).slice(-100);
  if (ch.msgs.size > 150) ch.msgs = new Map(list.map((x) => [x.id, x]));
  const hm = (t) => new Date(t).toLocaleTimeString('ko-KR', { hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Seoul' });
  box.innerHTML = list.length
    ? list
        .map((x) => `<div class="chat-msg ${x.mine ? 'mine' : ''}" data-cid="${x.id}">${x.mine ? '' : `<button class="chat-av" data-pb="chat:${x.id}" data-pu="${escapeHtml(x.name)}">${avatarHtml(x.av, x.name, 'av-sm')}</button>`}<div class="chat-b">${x.mine ? '' : `<button class="chat-name" data-pb="chat:${x.id}" data-pu="${escapeHtml(x.name)}">${escapeHtml(x.name)}</button>`}<p>${escapeHtml(x.text)}</p><small>${hm(x.at)}${x.mine ? '' : ` <button class="chat-rep" data-crep="${x.id}">🚩 신고</button>`}</small></div></div>`)
        .join('')
    : '<p class="sr-empty">아직 아무도 안 썼어요. 첫 인사를 남겨 보세요!</p>';
  if (near || ch.drawnOnce !== true) box.scrollTop = box.scrollHeight;
  ch.drawnOnce = true;
}
async function chatSend(e) {
  if (e) e.preventDefault();
  ch.touchedAt = Date.now();
  if (!meHasAcct()) return askNickname(true);
  if (rankLocked()) return askLogin();
  const inp = $('#chat-in');
  const text = inp.value.trim();
  if (!text || ch.sending) return;
  ch.sending = true;
  try {
    const d = await state.api.chatSend(text);
    inp.value = '';
    if (/^\/공지/.test(text)) {
      chatNotice(d.notice);
      toast(d.notice ? '📢 공지를 올렸어요' : '📢 공지를 내렸어요', 1800);
    }
    if (d.msg) {
      ch.msgs.set(d.msg.id, d.msg);
      ch.newAt = Date.now();
      chatDraw();
      $('#chat-list').scrollTop = $('#chat-list').scrollHeight;
    }
  } catch (err) {
    const why = (err && err.message) || '';
    if (why === 'login_required') askLogin();
    else
      toast(
        { contact: '🔒 연락처·링크·아이디는 보낼 수 없어요', long: `${CHAT_MAX}자까지만 보낼 수 있어요`, slow: '조금 천천히 보내 주세요', muted: '신고가 쌓여서 오늘은 채팅을 쓸 수 없어요', empty: '', cmd: '지금은 못 보내요', cmd_help: '📢 /공지 분 내용 (예: /공지 10 안녕하세요) · /공지 끄기' }[why] ?? '지금은 못 보내요',
        2200
      );
  } finally {
    ch.sending = false;
  }
}
document.addEventListener('submit', (e) => {
  if (e.target && e.target.id === 'chat-form') chatSend(e);
});
document.addEventListener('click', async (e) => {
  const r = e.target.closest && e.target.closest('[data-crep]');
  if (r) {
    if (!meHasAcct() || rankLocked()) return toast('로그인한 사람만 신고할 수 있어요', 1800);
    r.disabled = true;
    try {
      await state.api.chatReport(Number(r.dataset.crep));
      toast('🚩 신고했어요. 3번 쌓이면 가려져요', 2000);
    } catch {
      toast('지금은 신고가 안 돼요', 1800);
    }
    return;
  }
  const m = e.target.closest && e.target.closest('.chat-msg');
  if (m) m.classList.toggle('sel');
});
['touchstart', 'scroll', 'input', 'keydown'].forEach((ev) =>
  document.addEventListener(
    ev,
    (e) => {
      if (e.target && e.target.closest && e.target.closest('#screen-chat')) ch.touchedAt = Date.now();
    },
    { passive: true, capture: true }
  )
);
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && $('#screen-chat').classList.contains('active')) chatPoll();
});

function openMe(tab = 'profile') {
  closeModal('modal-more');
  show('screen-me');
  renderMe();
  meTab(tab);
}
// 📝 소개 탭: 한 줄 소개 · 주로 치는 것 · 좋아하는 곡 → /api/intro (저장 누를 때만 요청 1번)
const mi = { t: '', i: '', s: 0, b: '' };
function renderIntroForm() {
  const it = cleanIntro(state.me && state.me.player && state.me.player.intro) || {};
  mi.t = it.t || '';
  mi.i = it.i || '';
  mi.s = it.s || 0;
  mi.b = it.b || '';
  $('#mi-bg').innerHTML = PROF_BGS.map((b) => `<button data-mi-bg="${b.id}" style="${profBgStyle(b.id)}" class="${b.need && !profBgOwned(b) ? 'lock' : ''}"><span>${escapeHtml(b.name)}${b.need && !profBgOwned(b) ? ' 🔒' : ''}</span></button>`).join('');
  $('#mi-text').value = mi.t;
  $('#mi-song').innerHTML = TILE_SONGS.map((t) => (tileLevel(t.id) ? `<button data-mi-song="${t.id}">${escapeHtml(tileLevel(t.id).name)}</button>` : '')).join('');
  introMarks();
}
function introMarks() {
  $('#mi-count').textContent = `${$('#mi-text').value.length}/${INTRO_MAX}`;
  $$('#mi-inst button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.miInst === mi.i)));
  $$('#mi-song button').forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.miSong) === mi.s)));
  $$('#mi-bg button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.miBg === mi.b)));
}
/** 그림 배경 = 상점에서 그 무대(또는 세트)를 산 사람만 */
function profBgOwned(b) {
  if (!b.need) return true;
  const owned = load('decoOwned', []);
  return Array.isArray(owned) && owned.includes(b.need);
}
async function saveIntro() {
  if (!meHasAcct()) return askNickname(true);
  const intro = cleanIntro({ t: $('#mi-text').value, i: mi.i, s: mi.s, b: mi.b });
  const btn = $('#mi-save');
  btn.disabled = true;
  try {
    const me = await state.api.intro(intro);
    state.me = { ...state.me, ...me, player: { ...(state.me.player || {}), ...(me.player || {}), intro } };
    toast('📝 소개를 저장했어요', 1800);
    renderMe();
    meTab('profile');
  } catch {
    toast('지금은 저장이 안 돼요. 잠시 뒤에 다시 해 주세요', 2200);
  } finally {
    btn.disabled = false;
  }
}
document.addEventListener('click', (e) => {
  const b = e.target.closest && e.target.closest('[data-mi-inst],[data-mi-song],[data-mi-bg]');
  if (!b) return;
  if (b.dataset.miBg) {
    const pb = profBg(b.dataset.miBg);
    if (pb && !profBgOwned(pb)) return toast(`🛒 상점에서 「${pb.name}」${pb.need.startsWith('ui:') ? ' 세트' : ' 무대'}를 사면 쓸 수 있어요`, 2200);
    mi.b = mi.b === b.dataset.miBg ? '' : b.dataset.miBg;
    $('.me-card').setAttribute('style', profBgStyle(mi.b));
  } else if (b.dataset.miInst) mi.i = mi.i === b.dataset.miInst ? '' : b.dataset.miInst;
  else mi.s = mi.s === Number(b.dataset.miSong) ? 0 : Number(b.dataset.miSong);
  introMarks();
});
document.addEventListener('input', (e) => {
  if (e.target && e.target.id === 'mi-text') introMarks();
});
/** 시작 화면의 '🔑 카카오 로그인' 버튼 */
function refreshLoginCta() {
  const on = loginOn() && state.api && state.api.mode === 'server' && rankLocked();
  for (const el of $$('.login-cta')) el.hidden = !on;
}

const ACTIONS = {
  'room-open': () => openRoom(),
  'room-close': () => closeModal('modal-room'),
  'ranked-go': rankedGo,
  'rush-go': rushGo,
  'rush-next': rushNext,
  'vsend-ok': vsEndClose,
  'room-create': roomCreate,
  'room-join': roomJoin,
  'room-ready': roomReady,
  'room-share': roomShare,
  'room-again': roomAgain,
  'room-leave': roomLeave,
  'room-next': roomNext,
  'news-open': openNews,
  'shop-open': () => openShop(),
  'gem-info': () => toast(`💎 다이아 ${fmt(gemTotal())}개 · 🎹 타일 곡마다 다이아 바퀴를 끝내면 3개까지 모여요`, 2800),
  'close-shop': () => closeShop(),
  'close-shopitem': () => closeShopPreview(),
  'a2hs-open': openA2hs,
  'close-a2hs': () => closeModal('modal-a2hs'),
  'a2hs-install': a2hsInstall,
  'close-news': () => closeModal('modal-news'),
  // 🚨 긴급 공지 (새 주소 이사)
  'move-open': openMove,
  'close-move': () => closeModal('modal-move'),
  'move-ok': () => {
    save('moveNoticeOk', true);
    closeModal('modal-move');
    refreshMoveBtn();
  },
  'move-restore': () => {
    closeModal('modal-move');
    openVerify(null, { restore: true });
  },
  // 📮 기록 되찾기 요청
  'req-open': () => {
    closeModal('modal-move');
    closeModal('modal-verify');
    openReq();
  },
  'close-req': () => closeModal('modal-req'),
  'req-send': () => sendReq(),
  'req-check': () => checkReq({ manual: true }),
  'move-copy': async () => {
    const url = 'https://play.kongkong-drum.workers.dev';
    try {
      await navigator.clipboard.writeText(url);
      toast('새 주소를 복사했어요', 1600);
    } catch {
      toast(url, 3000);
    }
  },
  'move-a2hs': () => {
    closeModal('modal-move');
    document.querySelector('[data-action="a2hs-open"]').click();
  },
  'suggest-open': openSuggest,
  'maps-open': () => openMaps(),
  'p2-open': () => openP2(),
  // 🎹 시즌 2
  's2-modes': () => openModes(),
  's2-home': () => {
    if ($('#screen-home2').classList.contains('active')) {
      const sc = $('#screen-home2 .h2-scroll');
      if (sc) sc.scrollTo({ top: 0, behavior: 'smooth' });
    } else show('screen-title');
  },
  'hall-open': () => openGallery(),
  'hall-back': () => (gal.from === 'screen-events' ? openS2Q() : show(gal.from || 'screen-title')),
  'gal-prev': () => galGo(-1),
  'gal-next': () => galGo(1),
  'gal-tab': (el) => galPick(el.dataset.key, 0),
  'gal-season': (el) => {
    const n = Number(el.dataset.season);
    const k = galKeys().find((x) => Number(x.split(':')[0]) === n);
    if (k) galPick(k, 0);
  },
  'gal-view': (el) => {
    gal.view = el.dataset.view;
    galPick(gal.key, gal.i);
  },
  'gal-one': (el) => {
    gal.view = 'one';
    galPick(gal.key, Number(el.dataset.i));
  },
  'close-modes': () => closeModal('modal-modes'),
  's2-tiles': () => openTiles(),
  's2-drum': () => {
    closeModal('modal-modes');
    renderLevels();
    show('screen-levels');
  },
  's2-s3': () => toast(`🔒 시즌 ${seasonAt().n + 1}${[2, 4, 5, 9].includes((seasonAt().n + 1) % 10) ? '는' : '은'} 아직 비밀이에요 · 곧 공개할게요!`, 2600),
  's2-quests': () => openS2Q(),
  's2-more': () => openModal('modal-more'),
  'close-more': () => closeModal('modal-more'),
  's2-rank': () => openS2Rank(),
  's2rank-back': () => (sr.from === 'screen-tiles' ? (renderTiles(), show('screen-tiles')) : show(sr.from === 'screen-home2' ? 'screen-title' : sr.from || 'screen-title')),
  's2-hall': () => openRank('hall-stage'),
  'tp-pause': () => tilePause(),
  'tile-continue-ad': () => tileContinueAd(),
  'tile-giveup': () => tileGiveUp(),
  'tiles-rush-go': () => rushGo('tiles'),
  'tvs-leave': async () => {
    tpLayers(null);
    tp.room = null;
    if (state.roomClient.active) await state.roomClient.leave();
    roomUi.round = 0;
    show('screen-title');
    openRoom();
  },
  'tvs-rush': async () => {
    tpLayers(null);
    tp.room = null;
    if (state.roomClient.active) await state.roomClient.leave();
    show('screen-title');
    openRoom();
    rushGo('tiles');
  },
  'tvs-again': async () => {
    tpLayers(null);
    tp.room = null;
    show('screen-title');
    if (state.roomClient.active) await state.roomClient.again();
    openRoom();
  },
  'tp-resume': () => {
    tpLayers(null);
    if (tp.game) tp.game.resume();
  },
  'tp-again': () => (tp.my ? myTileStart() : tp.map ? tilePlay(0, { map: tp.map }) : tilePlay(tp.song, { practice: tp.practice || 0 })),
  // 🐢 타일 느리게 연습
  'tile-practice': () => (tileCanPractice() ? openTilePractice(tp.song) : toast('이 판은 연습 모드가 없어요')),
  'tile-practice-song': (el) => {
    closeModal('modal-tinfo');
    openTilePractice(Number(el.dataset.tsongid) || tp.song);
  },
  'tile-die-practice': () => {
    // 이 판 결과(코인·기록)는 그대로 처리 → 결과 카드 위에 빠르기 고르는 창
    if (!tp.game || tp.game.state !== 'dead') return;
    tp.pracAfter = tp.song;
    tileGiveUp();
  },
  'tpractice-go': (el) => {
    const rate = Number(el.dataset.trate);
    const id = tpr.song;
    closeModal('modal-tpractice');
    if (id == null || !TILE_PRACTICE_RATES.includes(rate)) return;
    tpLayers(null);
    tilePlay(id, { practice: rate });
  },
  'tpractice-close': () => closeModal('modal-tpractice'),
  'tp-real': () => tilePlay(tp.song),
  'tp-exit': () => {
    if (tp.room && state.roomClient.active) {
      state.roomClient.send({ final: { score: tp.game ? tp.game.score : 0, stars: 0, grade: '', failed: true, died: true, maxCombo: 0, accuracy: 0 } }, true);
      state.roomClient.leave();
      tp.room = null;
    }
    stopTile();
    tpLayers(null);
    tileBack();
  },
  'tp-list': () => {
    tpLayers(null);
    tileBack();
  },
  'tp-rank': () => openS2Rank('song', tp.song),
  'tile-tvs-send': sendTileChallenge,
  'login-open': () => openLogin(),
  'login-kakao': () => kakaoGo('login'),
  'login-google': () => oauthGo('google', 'login'),
  'login-guest': () => {
    save('loginAskAt', Date.now());
    closeModal('modal-login');
    if (!hasAccount()) toast('게스트로 시작해요 · 코인·기록은 저장되지 않아요', 2600);
  },
  'kakao-link': () => kakaoGo('link'),
  'kakao-login': () => kakaoGo('login'),
  'avatar-open': () => openAvatar(),
  'me-open': () => openMe(),
  'me-avatar': () => (meHasAcct() ? openAvatar() : askNickname(true)),
  'me-nick': () => askNickname(true),
  'me-tab': (el) => {
    const t = el.dataset.t;
    if (t === 'char') return toast('🎨 내 캐릭터 꾸미기는 곧 열려요!', 1800);
    if ((t === 'intro' || t === 'friends') && !meHasAcct()) return askNickname(true);
    meTab(t);
  },
  'me-intro-save': () => saveIntro(),
  'close-avatar': () => closeModal('modal-avatar'),
  'google-link': () => oauthGo('google', 'link'),
  'google-login': () => oauthGo('google', 'login'),
  'p2-play': (el) => p2Play(el.dataset.style),
  'pad-open': () => openPad(),
  'pad-song': (el) => {
    pad.song = Number(el.dataset.id);
    save('padSong', pad.song);
    renderPad();
  },
  'pad-tab': (el) => {
    pad.tab = el.dataset.id === 'song' ? 'song' : 'stage';
    save('padTab', pad.tab);
    renderPad();
  },
  'pad-stage': (el) => {
    pad.stage = Number(el.dataset.id) || 0;
    save('padStage', pad.stage);
    renderPad();
  },
  'pad-diff': (el) => {
    pad.diff = el.dataset.id;
    save('padDiff', pad.diff);
    renderPad();
  },
  'pad-play': () => padPlay(),
  'pad-pause': () => {
    if (pad.game && pad.game.pause()) padLayers('pad-paused');
  },
  'pad-resume': () => {
    padLayers(null);
    if (pad.game) pad.game.resume();
  },
  'pad-again': () => padPlay(),
  'pad-exit': () => {
    stopPad();
    padLayers(null);
    renderPad();
    show('screen-pad');
  },
  'pad-back': () => {
    stopPad();
    show(pad.from && $('#' + pad.from) ? pad.from : 'screen-home2');
    if (pad.from === 'screen-home2' || !pad.from) openModes();
  },
  'pad-rank': () => openPadRank(pad.tab === 'stage' && $('#screen-padplay').classList.contains('active') ? pad.stage : undefined),
  'pad-rank-back': () => {
    renderPad();
    show(prk.from && $('#' + prk.from) ? prk.from : 'screen-pad');
  },
  'p2-go': () => {
    p2.turned = true;
    p2Begin();
  },
  'p2-pause': () => p2Pause(),
  'p2-resume': () => {
    p2Layers(null);
    if (p2.game) p2.game.resume();
  },
  'p2-again': () => p2Play(),
  'p2-exit': () => {
    stopP2();
    p2Layers(null);
    renderP2();
    show('screen-p2');
  },
  'p2-next': () => {
    const tried = p2Tried();
    const other = p2.style === 'tiles' ? 'keys' : 'tiles';
    if (!tried[other]) return p2Play(other);
    p2Layers(null);
    renderP2();
    show('screen-p2');
    setTimeout(() => $('#p2-vote').scrollIntoView({ behavior: 'smooth', block: 'center' }), 50);
  },
  'p2-vote': (el) => p2Vote(el.dataset.choice),
  'p2-fast': () => {
    p2.fast = !p2.fast;
    save('p2Fast', p2.fast);
    renderP2();
  },
  'mm-start': (el) => startMapMode(el.dataset.mm),
  'mm-close': () => closeModal('modal-mapmode'),
  // 🚧 맵 만들기 잠시 막음 (11-22 운영자 요청). 풀 땐 MAPMAKE_OFF=false + index.html #maps-make 의 disabled·문구 되돌리기
  'mapmake-open': () => (MAPMAKE_OFF ? toast('맵 만들기는 잠시 쉬어요', 1600) : openMapMake()),
  'mk-bpm': (el) => {
    mk.bpm = Math.max(MAP_LIMITS.minBpm, Math.min(MAP_LIMITS.maxBpm, mk.bpm + Number(el.dataset.d)));
    mkSave();
    mkRender();
  },
  'mk-bar': (el) => {
    mk.bar = Math.max(0, Math.min(mk.mel.length - 1, mk.bar + Number(el.dataset.d)));
    mk.cur = 0;
    mkRender();
  },
  'mk-oct': (el) => {
    mk.oct = Math.max(2, Math.min(5, mk.oct + Number(el.dataset.d)));
    mkSave();
    mkRender();
  },
  'mk-tl-auto': () => {
    mkSnap();
    mk.tl = mkTlFromMelody();
    mkSave();
    mkRender();
  },
  'mk-tl-clear': () => {
    if (!mk.tl) mk.tl = mkTlFromMelody();
    mk.tl[mk.bar] = TL_EMPTY;
    mkSave();
    mkRender();
  },
  'mk-tl-off': () => {
    mk.tl = null;
    mkSave();
    mkRender();
  },
  'mk-baradd': () => mkBarOp('add'),
  'mk-barcopy': () => mkBarOp('copy'),
  'mk-barclear': () => mkBarOp('clear'),
  'mk-bardel': () => mkBarOp('del'),
  'mk-rest': () => mkRest(),
  'mk-back': () => mkBack(),
  'mk-play': () => mkPlayToggle(0),
  'mk-play-bar': () => mkPlayToggle(mk.bar),
  'mk-rec': () => recToggle(),
  'mk-drec': () => drecToggle(),
  'mk-undo': () => {
    if (!mkUndo) return;
    if (rec.on) recStop();
    if (drec.on) drecStop();
    mkStopPlay();
    Object.assign(mk, JSON.parse(mkUndo));
    mkUndo = null;
    $('#mk-undo').disabled = true;
    mkFixBars();
    mkRender();
    toast('되돌렸어요', 1200);
  },
  'mk-bardrumclear': () => {
    mkSnap();
    mk.drums[mk.bar] = '................';
    mk.drumsAuto = null;
    mkSave();
    mkRender();
  },
  'mk-try': () => mkPlay(false),
  'mk-upload': () => mkUpload(),
  'mk-new': () => mkNew(),
  'mk-capture': () => mkCapture(),
  'mk-transcribe': () => mkTranscribe(),
  'mk-score-make': () => mkScoreMake(),
  'mysong-open': () => openMysong(),
  'mysong-start': () => myStart(),
  'mysong-save': () => mySave(),
  'mysong-capture': () => myCapture(),
  'mysong-mul': (el) => myMul(Number(el.dataset.mul)),
  'close-suggest': () => closeModal('modal-suggest'),
  'suggest-send': sendSuggest,
  quickstart: () => tryStart(state.quickId ?? 1),
  'continue-ad': continueWithAd,
  'give-up': giveUp,
  levels: () => {
    if (state.game) state.game.stop();
    state.studio.active = false;
    $('#screen-game').classList.remove('studio-mode');
    renderer.studio = null;
    renderLevels();
    show('screen-levels');
  },
  home: () => {
    refreshTitle();
    show('screen-title');
  },
  today: () => tryStart(todayPick().id, { free: true }),
  'send-vs': sendChallenge,
  'close-vs': () => {
    state.vsIncoming = null;
    state.tvsIncoming = null;
    closeModal('modal-vs');
  },
  'accept-vs': () => {
    const tch = state.tvsIncoming;
    if (tch) {
      closeModal('modal-vs');
      state.tvsIncoming = null;
      state.tvs = tch;
      if (s2On()) tilePlay(tch.song);
      return;
    }
    const ch = state.vsIncoming;
    closeModal('modal-vs');
    if (!ch) return;
    state.vs = ch;
    state.vsIncoming = null;
    tryStart(ch.levelId, { free: true });
  },
  'close-nick': () => closeModal('modal-nick'),
  'save-nick': () => {
    const nick = cleanName($('#nick-input').value);
    if (!nick) {
      toast('이름을 한 글자 이상 써 주세요');
      return;
    }
    save('nick', nick);
    closeModal('modal-nick');
    if (state.nickFor === 'tile') shareTileChallenge(nick);
    else shareChallenge(nick);
    state.nickFor = null;
  },
  'tune-sync': () => {
    const b = $('.res-tune');
    if (!b) return;
    state.settings.offsetMs = clampOffset(Number(b.dataset.offset));
    saveSettings(state.settings);
    save('calibrated', true);
    b.remove();
    toast(`박자 보정 ${state.settings.offsetMs > 0 ? '+' : ''}${state.settings.offsetMs}ms 저장! 다시 해 보세요`, 2800);
  },
  ranking: () => {
    openRank('hall-stage');
  },
  'hall-photo': (a) => {
    hallPick = { season: Number(a.dataset.season), board: a.dataset.board, rank: Number(a.dataset.rank) };
    const f = $('#hall-photo-file');
    f.value = '';
    f.click();
  },
  'hall-msg': (a) => {
    const season = Number(a.dataset.season);
    const board = a.dataset.board;
    const rank = Number(a.dataset.rank);
    const h = ((lastHallData && lastHallData.hall) || []).find((x) => x.season === season && x.board === board && x.rank === rank);
    editHallMsg(season, board, rank, h && h.msg);
  },
  'hall-photo-del': async (a) => {
    if (!confirm('프로필 사진을 지울까요?')) return;
    try {
      await state.api.hallPhoto({ season: Number(a.dataset.season), board: a.dataset.board, rank: Number(a.dataset.rank), image: null });
      loadRank();
    } catch {
      toast('사진을 지우지 못했어요. 잠시 뒤 다시 해 주세요');
    }
  },
  settings: openSettings,
  pause: togglePause,
  resume: resumeGame,
  retry: () => {
    closeModal('modal-pause');
    closeModal('modal-continue');
    startLevel(state.levelId, { practice: state.practice });
  },
  'practice-open': () => {
    if (!canPractice(playable(state.levelId))) {
      toast('이 판은 연습 모드가 없어요. 일반 단계에서 해 보세요', 2600);
      return;
    }
    openModal('modal-practice');
  },
  'practice-close': () => closeModal('modal-practice'),
  'practice-go': (el) => {
    const rate = Number(el.dataset.rate) || 0.7;
    closeModal('modal-practice');
    closeModal('modal-pause');
    closeModal('modal-continue');
    startLevel(state.levelId, { practice: rate });
  },
  quit: () => {
    closeModal('modal-pause');
    // 🏆 랭킹전 판을 중간에 그만두면 진 판 / 친구 대결은 지금 점수로 끝낸 걸로 알림
    if (document.body.classList.contains('room-game')) {
      if (rk.game) rankedQuit();
      else if (state.roomClient.active && state.roomClient.room && state.roomClient.room.pub === 'rush') {
        state.roomClient.leave(); // 🎲 랜덤 대결을 그만두면 진 판 (상대는 내가 나간 걸 보고 이김)
        toast('랜덤 대결을 그만뒀어요', 2200);
      } else if (state.roomClient.active && state.game)
        state.roomClient.send({ final: { score: state.game.score, stars: 0, grade: 'F', failed: true, died: true, maxCombo: state.game.maxCombo, accuracy: 0 } }, true);
    }
    document.body.classList.remove('room-game');
    if (state.game) {
      const n = awardRunCoins(state.game);
      if (n > 0) toast(`코인 +${fmt(n)}`, 1800);
      state.game.stop();
    }
    if (state.levelId === MY_ID) {
      stopRecorder();
      openMysong();
      return;
    }
    if (state.levelId === UM_ID) return umQuit();
    renderLevels();
    show('screen-levels');
  },
  next: () => (typeof state.levelId === 'number' && nextOpenId(state.levelId) ? tryStart(nextOpenId(state.levelId)) : tryStart(ENDLESS_ID)),
  'submit-rank': () => {
    const id = state.lastResult && state.lastResult.levelId;
    openRank(id === ENDLESS_ID || typeof id === 'number' ? id : 1);
  },
  'close-join': () => closeModal('modal-join'),
  'rank-join': () => {
    closeModal('modal-rank');
    closeModal('modal-settings');
    askNickname(true);
  },
  'verify-open': () => openVerify(null),
  'verify-join': () => {
    closeModal('modal-verify');
    askNickname(true);
  },
  'close-tinfo': () => closeModal('modal-tinfo'),
  'close-prof': () => closeModal('modal-prof'),
  'prof-friend': (el) => profFriend(el),
  'prof-play': (el) => profPlay(el),
  'prof-accept': (el) => profAnswer(true, el),
  'prof-reject': (el) => profAnswer(false, el),
  'fr-search': () => friendSearch(),
  'chat-open': () => openChat(),
  'chat-wake': () => chatWake(),
  'invite-go': () => inviteGo(),
  'invite-later': () => {
    if (inv.cur) save('invSeen', inv.cur.at);
    closeModal('modal-invite');
  },
  'pplus-go': () => pplusGo(),
  'lowend-go': () => lowEndGo(),
  'close-lowend': () => closeModal('modal-lowend'),
  'close-pplus': () => closeModal('modal-pplus'),
  'close-verify': () => {
    state.verifyFor = null;
    closeModal('modal-verify');
  },
  share: shareResult,
  'close-rank': () => closeModal('modal-rank'),
  'close-settings': () => closeModal('modal-settings'),
  'close-share': () => closeModal('modal-share'),
  'studio-cover': () => studioCover(),
  'transfer-make': () => transferMake(),
  'restore-open': () => {
    closeModal('modal-settings');
    openVerify(null, { restore: true });
  },
  'transfer-take': () => transferTake(),
  'beat-pick': () => pickBeat(),
  'sync-detect': () => syncDetect(),
  'sync-cd': (el) => {
    const v = Math.max(0, Math.min(20, syncCountdown() + Number(el.dataset.step)));
    save('syncCountdown', v);
    $('#sync-cd').textContent = v ? `${v}초` : '없음';
  },
  'sync-calib': (el) => {
    const v = Math.max(-500, Math.min(500, syncCalib() + Number(el.dataset.step)));
    save('syncCalib', v);
    $('#sync-calib').textContent = `${v > 0 ? '+' : ''}${v}ms`;
  },
  'sync-listen': () => syncListen(),
  'beat-reroll': () => {
    saveBeatForm({ reroll: true });
    toast('패턴을 새로 뽑았어요', 1200);
  },
  'close-calibrate': () => !calib.required && closeModal('modal-calibrate'),
  calibrate: () => openCalibration(),
  'calib-done': () => {
    const after = calib.after;
    Object.assign(calib, { required: false, after: null });
    closeModal('modal-calibrate');
    if (after) after();
  },
  'calib-skip': () => {
    state.calibSkipped = true;
    const after = calib.after;
    Object.assign(calib, { required: false, after: null });
    closeModal('modal-calibrate');
    if (after) after();
  },
  'calib-start': startCalibration,
  logout: async () => {
    try {
      await state.api.logout();
    } catch {}
    state.me = { verified: false };
    closeModal('modal-settings');
    renderLevels();
    refreshTitle();
    toast('닉네임을 지웠어요');
  },
  studio: openStudio,
  'studio-start': studioStart,
  'studio-stop': studioStop,
  'studio-again': studioStart,
  'studio-save': studioSave,
  'close-studio-done': () => {
    closeModal('modal-studio-done');
    $('#screen-game').classList.remove('studio-mode');
    renderer.studio = null;
    openStudio();
  },
  'dismiss-inapp': () => {
    $('#inapp-note').hidden = true;
    save('inappDismissed', true);
  },
};

function bindActions() {
  $('#verify-fresh').addEventListener('click', () => {
    state.verifyRestore = false;
    state.verifyFresh = true;
    $('#verify-fresh').hidden = true;
    submitVerify();
  });
  $('#verify-form').addEventListener('submit', (e) => {
    e.preventDefault();
    submitVerify();
  });
  $('#login-name-form').addEventListener('submit', (e) => {
    e.preventDefault();
    submitLoginName();
  });
  // 🙂 프로필 고르기: 첫 가입 창은 표시만 바꿈(가입 때 같이 보냄), 설정의 프로필 창은 바로 저장
  $('#login-av').addEventListener('click', (e) => {
    const b = e.target.closest('[data-av]');
    if (!b) return;
    loginAv = b.dataset.av;
    $$('#login-av .av-opt').forEach((x) => {
      x.classList.toggle('on', x === b);
      x.setAttribute('aria-pressed', String(x === b));
    });
  });
  $('#avatar-grid').addEventListener('click', (e) => {
    const b = e.target.closest('[data-av]');
    if (b) pickAvatar(b.dataset.av);
  });
  $('#join-form').addEventListener('submit', (e) => {
    e.preventDefault();
    submitJoin();
  });
  // 🎤 세트 버튼 소리 (2026-11-22 사용자 '세트면 버튼 효과음도'): 세트를 끼면 버튼·칩을 누를 때 반짝 소리 (게임 치는 화면 밖에서만)
  document.addEventListener(
    'click',
    (e) => {
      if (audio.uiSet !== 'live' || $('#screen-game').classList.contains('active')) return;
      const b = e.target.closest('button, .chip, [data-act], a.btn');
      if (!b || b.disabled) return;
      audio.unlock().then(() => audio.sfxFile('live2_tap', 0.5)).catch(() => {});
    },
    true,
  );
  document.addEventListener('click', (e) => {
    const newMode = e.target.closest('#room-mode-new [data-mode]');
    if (newMode) {
      roomUi.newMode = newMode.dataset.mode;
      $$('#room-mode-new [data-mode]').forEach((b) => b.setAttribute('aria-pressed', String(b === newMode)));
      return;
    }
    const ruleBtn = e.target.closest('#room-rule [data-rule]');
    if (ruleBtn) {
      if (state.roomClient.isHost) state.roomClient.send({ endless: ruleBtn.dataset.rule === 'endless', sum3: ruleBtn.dataset.rule === 'sum3' }, true);
      return;
    }
    const roomMode = e.target.closest('#room-mode [data-mode]');
    if (roomMode) {
      if (state.roomClient.isHost) state.roomClient.send({ mode: roomMode.dataset.mode }, true);
      return;
    }
    const kindBtn = e.target.closest('#suggest-kind [data-kind]');
    if (kindBtn) {
      suggestState.kind = kindBtn.dataset.kind;
      $('#suggest-note').hidden = suggestState.kind !== 'song';
      document.querySelectorAll('#suggest-kind [data-kind]').forEach((b) => b.setAttribute('aria-pressed', String(b === kindBtn)));
      return;
    }
    const modeBtn = e.target.closest('#level-mode [data-mode]');
    if (modeBtn) {
      save('levelMode', modeBtn.dataset.mode);
      renderLevels();
      return;
    }
    const lvBtn = e.target.closest('[data-level]');
    if (lvBtn) {
      const v = lvBtn.dataset.level;
      tryStart(/^\d+$/.test(v) ? Number(v) : v);
      return;
    }
    const sl = e.target.closest('[data-studio-level]');
    if (sl) {
      const v = sl.dataset.studioLevel;
      pickStudioLevel(/^\d+$/.test(v) ? Number(v) : v);
      $$('#studio-levels button').forEach((b) => b.setAttribute('aria-pressed', b === sl));
      return;
    }
    const spd = e.target.closest('[data-studio-pad]');
    if (spd) {
      const prevSub = curCoverSub();
      state.studio.padSel = spd.dataset.studioPad;
      refreshCoverSub(prevSub);
      renderStudioLevels();
      return;
    }
    const stt = e.target.closest('[data-studio-tile]');
    if (stt) {
      const prevSub = curCoverSub();
      state.studio.tileSong = stt.dataset.studioTile === 'my' ? 'my' : Number(stt.dataset.studioTile);
      refreshCoverSub(prevSub);
      renderStudioLevels();
      return;
    }
    const sg = e.target.closest('#studio-game [data-sgame]');
    if (sg) {
      pickStudioGame(sg.dataset.sgame);
      return;
    }
    const sv = e.target.closest('#shopitem-view [data-shopview]');
    if (sv) {
      shopView = sv.dataset.shopview === 'tile' ? 'tile' : 'drum';
      if (shopPrevId) previewShop(shopPrevId);
      return;
    }
    const sf = e.target.closest('#studio-format [data-format]');
    if (sf) {
      pickStudioFormat(sf.dataset.format);
      return;
    }
    const sm = e.target.closest('#studio-mode [data-mode]');
    if (sm) {
      state.studio.mode = sm.dataset.mode;
      $$('#studio-mode button').forEach((b) => b.setAttribute('aria-pressed', b === sm));
      return;
    }
    const rm = e.target.closest('[data-rank-mode]');
    if (rm) {
      const want = rm.dataset.rankMode;
      if (want !== rankModeOf(state.rankLevel)) {
        state.rankLevel = want === 'hall' ? 'hall-stage' : want === 'endless' ? ENDLESS_ID : 1;
        renderRankTabs();
        loadRank();
      }
      return;
    }
    const tab = e.target.closest('[data-rank]');
    if (tab) {
      state.rankLevel = /^\d+$/.test(tab.dataset.rank) ? Number(tab.dataset.rank) : tab.dataset.rank;
      $$('#rank-tabs button').forEach((b) => b.setAttribute('aria-selected', b === tab));
      loadRank();
      return;
    }
    const a = e.target.closest('[data-action]');
    if (a && ACTIONS[a.dataset.action]) {
      e.preventDefault();
      // 이어하기 창이 막 뜬 직후에는 버튼 입력 무시 (이미 누르고 있던 손가락이 버튼을 치는 것 방지)
      if (a.closest('#modal-continue') && performance.now() - contOpenedAt < CONT_GUARD_MS) return;
      if (vsEndBlocks(a.dataset.action)) return; // ⚔️ 멀티 점수 창 (위)
      // 🎹 시즌 2 '더보기'·'고르기' 창에서 다른 곳으로 가면 창은 닫음
      if (a.closest('#modal-more') && a.dataset.action !== 'close-more') closeModal('modal-more');
      ACTIONS[a.dataset.action](a);
    }
  });
  // 모달 바깥 탭 → 닫기 (일시정지 모달 제외)
  $$('.modal').forEach((m) =>
    m.addEventListener('click', (e) => {
      // 💔 타일 죽었을 때 창도 (바깥 누르면 창만 닫혀 판이 멈춘 채 남았음, 2026-12-01)
      if (e.target !== m || m.id === 'modal-pause' || m.id === 'modal-continue' || m.id === 'modal-tiledie' || m.id === 'modal-vsend' || m.id === 'modal-ad' || (m.id === 'modal-calibrate' && calib.required)) return;
      m.hidden = true;
    })
  );
  // 결과 연출 중 화면을 누르면 바로 끝까지
  $('#screen-result').addEventListener('pointerdown', () => resultAnim.finish && resultAnim.finish());
  $('#beat-tap').addEventListener('pointerdown', beatTap);
  $$('[data-beat-mul]').forEach((b) =>
    b.addEventListener('click', () => {
      $('#beat-bpm').value = Number($('#beat-bpm').value || 120) * Number(b.dataset.beatMul);
      saveBeatForm();
    })
  );
  ['#beat-bpm', '#beat-rounds', '#beat-title', '#beat-click'].forEach((sel) => $(sel).addEventListener('change', () => saveBeatForm()));
  // 박자 맞추기 형식 (레벨업 / 비트) · 비트 난이도: 고르면 바로 그걸로 선택
  $('#beat-style').addEventListener('click', (e) => {
    const b = e.target.closest('[data-beat-style]');
    if (!b) return;
    $$('#beat-style button').forEach((x) => x.setAttribute('aria-pressed', x === b));
    pickBeat();
  });
  $('#beat-diff').addEventListener('click', (e) => {
    const b = e.target.closest('[data-beat-diff]');
    if (!b) return;
    $$('#beat-diff button').forEach((x) => x.setAttribute('aria-pressed', x === b));
    pickBeat();
  });
  $('#sync-file').addEventListener('change', (e) => e.target.files[0] && syncPick(e.target.files[0]));
  $('#my-file').addEventListener('change', (e) => {
    if (!e.target.files[0]) return;
    my.stEl = '#my-status';
    myPick(e.target.files[0]);
  });
  // 🎹 유저 맵
  $('#maps-sort').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-sort]');
    if (!b) return;
    um.sort = b.dataset.sort;
    $$('#maps-sort button').forEach((x) => x.setAttribute('aria-pressed', x === b));
    loadMaps();
  });
  $('#maps-list').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-map-act]');
    const card = b && b.closest('.map-card');
    if (card) mapAct(card.dataset.id, b.dataset.mapAct, b);
  });
  $('#mk-file').addEventListener('change', (e) => e.target.files[0] && mkPickFile(e.target.files[0]));
  $('#mk-score-file').addEventListener('change', (e) => {
    if (e.target.files[0]) mkPickScore(e.target.files[0]);
    e.target.value = '';
  });
  $('#mk-score-mel').addEventListener('change', mkScoreStartOpts);
  $('#mk-score-start').addEventListener('change', () => {
    mks.startTouched = true;
    mkScoreRec();
  });
  $('#mk-score-len').addEventListener('change', mkScoreRec);
  $('#hall-photo-file').addEventListener('change', (e) => hallPhotoPicked(e.target.files[0]));
  $('#gift-ok').addEventListener('click', giftOk);
  $('#gift-photo-btn').addEventListener('click', () => {
    const h = giftMode && giftMode.gift && giftMode.gift.hall;
    if (!h) return;
    hallPick = { season: h.season, board: h.board, rank: h.rank };
    const f = $('#hall-photo-file');
    f.value = '';
    f.click();
  });
  $('#gift-later').addEventListener('click', giftLater);
  $('#mk-name').addEventListener('change', () => {
    mk.name = $('#mk-name').value.trim();
    mkSave();
  });
  $('#mk-way').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-way]');
    if (!b) return;
    mk.way = b.dataset.way;
    mkSave();
    mkRender();
  });
  $('#mk-step').addEventListener('change', () => {
    mk.step = $('#mk-step').checked;
    mkSave();
    mkRender();
  });
  $('#mk-drum-more').addEventListener('toggle', () => mkGrid());
  $('#mk-deco').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-mkdeco]');
    if (!b) return;
    const [type, key] = b.dataset.mkdeco.split(':');
    const d = { ...(mk.deco || {}) };
    if (key) d[type] = key;
    else delete d[type];
    mk.deco = Object.keys(d).length ? d : null;
    mkSave();
    mkDecoRender();
  });
  $('#mk-kind').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-mkkind]');
    if (!b) return;
    mk.kind = b.dataset.mkkind === 'tiles' ? 'tiles' : 'drum';
    mkSave();
    mkRender();
  });
  $('#mk-tlgrid').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-e]');
    if (b) mkTlTap(Number(b.dataset.e), Number(b.dataset.l));
  });
  $('#mk-tdiff').addEventListener('click', (e) => {
    const sy = e.target.closest('button[data-tsync]');
    if (sy) {
      mk.tsync = sy.dataset.tsync === '1';
      mkSave();
      mkRender();
      return;
    }
    const b = e.target.closest('button[data-tdiff]');
    if (!b) return;
    mk.tdiff = Number(b.dataset.tdiff);
    mkSave();
    mkRender();
  });
  $('#maps-kind').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-kind]');
    if (!b) return;
    um.kind = b.dataset.kind;
    $$('#maps-kind button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    if (um.list) renderMaps();
  });
  $('#mk-tabs').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-tab]');
    if (!b || b.dataset.tab === mk.tab) return;
    if (rec.on) recStop();
    if (drec.on) drecStop();
    mk.tab = b.dataset.tab;
    mkSave();
    mkRender();
  });
  $('#mk-pads').addEventListener('pointerdown', (e) => {
    const b = e.target.closest('.kpad');
    if (!b) return;
    e.preventDefault();
    b.classList.remove('on');
    void b.offsetWidth;
    b.classList.add('on');
    clearTimeout(b._t);
    b._t = setTimeout(() => b.classList.remove('on'), 450);
    padHit(b.dataset.inst);
  });
  $('#mk-pads').addEventListener('contextmenu', (e) => e.preventDefault());
  $('#mk-len').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-len]');
    if (!b) return;
    mk.len = Number(b.dataset.len);
    mkSave();
    mkRender();
  });
  $('#mk-auto').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-diff]');
    if (!b) return;
    mkSnap();
    mk.drumsAuto = b.dataset.diff;
    mkFixBars();
    mkRender();
    toast(mk.drumsAuto === 'song' ? '넣은 노래의 드럼 자리로 다시 채웠어요 (↩ 되돌리기 가능)' : '드럼을 자동으로 새로 채웠어요 (↩ 되돌리기 가능)', 1800);
  });
  $('#mk-keys').addEventListener('pointerdown', (e) => {
    const k = e.target.closest('.mk-key');
    if (!k) return;
    e.preventDefault();
    k.classList.add('on');
    mkKeyDown(Number(k.dataset.midi), k);
  });
  // 건반에서 손 뗌: 녹음 중이면 음 길이가 정해짐
  const keyUp = () => {
    $$('#mk-keys .mk-key.on').forEach((x) => x.classList.remove('on'));
    for (const key of [...rec.down.keys()]) recUp(key);
  };
  for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) $('#mk-keys').addEventListener(ev, keyUp);
  $('#mk-grid').addEventListener('click', (e) => {
    const c = e.target.closest('.mk-cell');
    if (c) mkDrumTap(Number(c.dataset.step), c.dataset.inst);
  });
  // 드럼 칸 그림: 점을 누르면 지움, 빈 곳을 누르면 그 칸을 고름 (패드를 치면 거기에 들어감)
  $('#mk-droll').addEventListener('pointerdown', (e) => {
    if (drec.on) return;
    const r = e.currentTarget.getBoundingClientRect();
    const lx = 44;
    const x = e.clientX - r.left;
    if (x < lx) return void ((mk.dsel = null), mkDroll());
    const st = Math.max(0, Math.min(STEPS_PER_BAR - 1, Math.floor(((x - lx) / (r.width - lx)) * STEPS_PER_BAR)));
    const row = Math.max(0, Math.min(DROLL_ROWS.length - 1, Math.floor(((e.clientY - r.top) / r.height) * DROLL_ROWS.length)));
    const inst = { [CRASH]: 'C', [HAT]: 'H', [SNARE]: 'S', [KICK]: 'K' }[DROLL_ROWS[row][0]];
    const cells = [...(mk.drums[mk.bar] || '')];
    if (cells.length && drumCell(cells[st])[inst]) {
      cells[st] = toggleDrum(cells[st], inst);
      mk.drums[mk.bar] = cells.join('');
      mk.drumsAuto = null;
      mk.dsel = st;
      mkSave();
      mkRender();
      return;
    }
    mk.dsel = mk.dsel === st ? null : st;
    mkDroll();
  });
  $('#mk-roll').addEventListener('pointerdown', (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    mk.cur = Math.max(0, Math.min(STEPS_PER_BAR - 1, Math.floor(((e.clientX - r.left) / r.width) * STEPS_PER_BAR)));
    mkRender();
  });
  $('#my-diff').addEventListener('click', (e) => {
    const b = e.target.closest('[data-diff]');
    if (!b) return;
    my.diff = b.dataset.diff;
    save('myDiff', my.diff);
    $$('#my-diff button').forEach((x) => x.setAttribute('aria-pressed', x === b));
  });
  $('#my-from').addEventListener('click', (e) => {
    const b = e.target.closest('[data-from]');
    if (!b) return;
    my.from = b.dataset.from;
    $$('#my-from button').forEach((x) => x.setAttribute('aria-pressed', x === b));
    $('#my-start-wrap').hidden = my.from !== 'pick';
  });
  $('#my-rec').addEventListener('change', (e) => (my.rec = e.target.checked));
  $('#my-game').addEventListener('click', (e) => {
    const b = e.target.closest('[data-mygame]');
    if (!b) return;
    my.game = b.dataset.mygame === 'tile' ? 'tile' : 'drum';
    save('myGame', my.game);
    openMysong();
  });
  $('#my-tmode').addEventListener('click', (e) => {
    const b = e.target.closest('[data-tmode]');
    if (!b) return;
    my.tmode = b.dataset.tmode === 'one' ? 'one' : 'free';
    save('myTmode', my.tmode);
    $$('#my-tmode button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
  });
  $('#stile-diff').addEventListener('click', (e) => {
    const b = e.target.closest('[data-sdiff]');
    if (!b) return;
    my.sdiff = b.dataset.sdiff;
    save('mySdiff', my.sdiff);
    $$('#stile-diff button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
  });
  $('#studio-tfile').addEventListener('change', (e) => {
    if (!e.target.files[0]) return;
    my.stEl = '#studio-tstatus';
    myPick(e.target.files[0]);
  });
  $('#quiz-bars').addEventListener('change', (e) => (state.studio.quizBars = Number(e.target.value)));
  $('#fail-secs').addEventListener('change', (e) => (state.studio.failSec = Number(e.target.value)));
  $('#calib-pad').addEventListener('pointerdown', (e) => {
    e.preventDefault();
    if (!audio.ctx) return;
    audio.kick(undefined, 0.6);
    if (calib.active) {
      calib.taps.push(audio.heardTime(e.timeStamp));
      calib.pTaps.push(e.timeStamp / 1000);
    }
  });
  // 오디오는 첫 터치에서 깨움 (iOS / 인앱 브라우저)
  const wake = () => audio.unlock().then(() => audio.loadPiano()).then(() => audio.orchOn && audio.loadOrch());
  window.addEventListener('pointerdown', wake, { once: true, capture: true });
  window.addEventListener('keydown', wake, { once: true, capture: true });
  // 폰이 소리를 멈췄으면(아이폰: 다른 앱 소리·화면 녹화·제어 센터·전화·알림 등) 다음 터치에서 다시 켬.
  //   iOS 는 터치 이벤트 안에서만 소리를 켤 수 있고, 다른 앱이 소리를 가져갔다 돌려주면 옛 엔진은 resume() 해도
  //   안 켜지거나 'running' 인데 시계가 멈춘 채로 남음 (곡이 '1' 에서 멈추던 것) → 그럴 땐 엔진을 새로 만들고
  //   게임은 멈췄던 자리부터 이어 감 (game.reanchor). 한 번 누를 때 여러 이벤트가 오니 1초에 한 번만
  const revive = () => {
    const ctx = audio.ctx;
    if (!ctx || ctx.state === 'closed') return;
    const g = state.game;
    // 일시정지·목숨 끝(이어하기 창·광고)은 일부러 소리를 멈춰 둔 것 → 여기서 켜면 곡이 혼자 흘러감 (광고 보는 동안 곡이 이어져서
    //   이어하자마자 죽던 것). 다시 켜는 건 게임의 resume() 이 함
    if (g && (g.state === 'paused' || g.state === 'dead')) {
      audio._visCheck = null;
      return;
    }
    const live = g && g.state === 'playing';
    let stuck = ctx.state !== 'running' || (live && g.state === 'playing' && audio.frozen);
    // 다른 앱에 갔다 돌아온 뒤 첫 터치: 'running' 이라는데 돌아온 뒤로 시계가 한 번도 안 갔으면 멈춘 것
    const vc = audio._visCheck;
    if (vc && performance.now() - vc.t > 150) {
      audio._visCheck = null;
      if (!stuck && ctx.currentTime === vc.ct) {
        stuck = true;
        audio._resumeFailed = true;
      }
    }
    if (!stuck) return;
    if (performance.now() - (audio.rebuiltAt || 0) < 1000) return;
    // 판 진행 중이거나 iOS 가 '끊김(interrupted)' 으로 잡고 있으면 엔진을 새로. 그 밖엔 그냥 다시 켜 봄
    if ((g && g.state === 'playing') || ctx.state === 'interrupted' || audio._resumeFailed) {
      audio.rebuild();
      audio._resumeFailed = false;
      if (live) g.reanchor();
      return;
    }
    audio.resetClock();
    const p = ctx.resume();
    if (p && p.then) {
      const t = setTimeout(() => (audio._resumeFailed = ctx.state !== 'running'), 500);
      p.then(() => clearTimeout(t), () => (audio._resumeFailed = true));
    }
  };
  for (const ev of ['touchstart', 'touchend', 'pointerdown', 'pointerup', 'keydown']) window.addEventListener(ev, revive, { capture: true, passive: true });
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && audio.ctx && audio.ctx.state === 'running') audio._visCheck = { ct: audio.ctx.currentTime, t: performance.now() };
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      if (state.game) awardRunCoins(state.game, false); // 🪙 앱을 닫아 버려도 그때까지 번 코인은 남게
      if (state.game && state.game.state === 'playing') {
        state.game.pause();
        $('#pause-stuck').hidden = true;
    $('#pause-title').textContent = '잠깐 쉬어요';
        openModal('modal-pause');
      }
    } else {
    }
  });
  let rz;
  window.addEventListener('resize', () => {
    canvasRect = null;
    clearTimeout(rz);
    rz = setTimeout(() => {
      if ($('#screen-game').classList.contains('active')) renderer.resize();
    }, 120);
  });
}

// ---------------- 시작 ----------------
async function boot() {
  initA2hs(); // 설치 창(beforeinstallprompt)은 일찍 올 수 있어서 맨 먼저
  $$('[data-icon]').forEach((el) => (el.innerHTML = icon(el.dataset.icon, el.hasAttribute('data-e'))));
  // 화면 글의 이모지 → 직접 그린 아이콘 (토스트·업데이트 소식 등 나중에 붙는 글까지)
  watchEmoji();
  Object.assign(state.studio, load('studio', {}), { active: false });
  buildTitle();
  bindActions();
  bindGameInput();
  coinsInit({ changed: refreshCoins });
  bindSettings();
  applyLite();
  audio.setVolumes({ music: state.settings.music, sfx: state.settings.sfx });
  audio.orchOn = state.settings.band !== 'piano';
  audio.prefetchPiano().then(() => audio.orchOn && audio.prefetchOrch());
  refreshToday();

  if (isInApp() && !load('inappDismissed', false)) $('#inapp-note').hidden = false;

  state.api = await createApi(CONFIG);
  state.roomClient = new RoomClient({
    api: state.api,
    onUpdate: renderRoom,
    onLink: () => renderRoom(state.roomClient.room),
    onError: (e) => toast(roomErrText(e), 3000),
    onGone: () => {
      roomUi.round = 0;
      toast('방이 닫혔어요', 2400);
      if (!$('#modal-room').hidden) openRoom();
      if ($('#screen-result').classList.contains('in-room')) renderRoomResult();
    },
  });
  try {
    const sc = await state.api.config();
    for (const k of ['gateMode', 'instagramHandle', 'siteUrl', 'freePassUntil', 'shopOpen', 's2Open', 's2Community', 'kakao', 'google']) {
      if (sc[k] !== undefined && sc[k] !== '' && sc[k] !== null) state.cfg[k] = sc[k];
    }
    if (sc.s2Open !== undefined) save('s2OpenSeen', !!sc.s2Open);
    if (sc.freePassUntil !== undefined) save('freePassUntil', Number(sc.freePassUntil) || 0);
  } catch {}
  const g = devParam('gate');
  if (g === 'open' || g === 'soft') state.cfg.gateMode = g;
  try {
    refundLegacyLocal();
  } catch {}
  initAds(state.cfg);
  initTracker({ enabled: state.api.mode === 'server' });
  try {
    state.me = await state.api.me();
  } catch {
    state.me = { verified: false };
  }
  setTimeout(() => {
    checkInvite(state.me && state.me.invite);
    refreshFrDot();
  }, 1800);
  refreshTitle();
  refreshNewsDot();
  refreshMoveBtn();
  checkReq();
  if (s2On() && $('#screen-title').classList.contains('active')) show('screen-title');
  // 서버가 늦게 깨서 서버 없는 모드로 시작했으면 몇 초 뒤 한 번 더 붙어 봄
  if (state.api.mode !== 'server' && !serverResting()) setTimeout(() => reconnectServer({ force: true }), 4000);
  // 옛 주소에서 넘어옴 (/?t=123456): 그쪽 기록·로그인을 자동으로 가져옴
  const bridgeCode = params.get('t');
  if (/^\d{6}$/.test(bridgeCode || '')) {
    try {
      const u = new URL(location.href);
      u.searchParams.delete('t');
      history.replaceState(null, '', u.pathname + u.search + u.hash);
    } catch {}
    takeBridgeCode(bridgeCode);
  }
  $('#room-level').addEventListener('change', (e) => {
    if (state.roomClient.isHost) state.roomClient.send({ level: /^t\d+$/.test(e.target.value) ? e.target.value : Number(e.target.value) }, true);
  });
  // 🖼 릴스 썸네일 만들기 (운영자 전용): /?thumb=okay 로 들어오면 이 기기에서 켜지고 영상 찍기 화면으로, ?thumb=off 면 끔
  // 🎬 릴스 바로 찍기 링크 (2026-12-04 사용자 '프레임 낮아서 내가 직접 녹화할게 툴 만들어줘'):
  //   /?reel=campa → 영상 찍기가 💀 라 캄파넬라 실패 영상(12초 탈락·자동 연주·파일 저장)으로 맞춰져 열림, 「녹화 시작」만 누르면 됨
  //   xmas = 🎄 위 위시 유 노래 맞히기(12마디) · tell = 💀 윌리엄 텔 실패
  //   직접: /?reel=1&fmt=fail|play|quiz&lv=곡번호&fail=8|12|18|25&bars=8|12|0&top=위문구&bottom=끝문구 — 화면 어디에도 링크 안 둠
  const reel = params.get('reel');
  if (reel) {
    const pre = REEL_PRESETS[reel] || {};
    const q = (k) => params.get(k);
    const st = state.studio;
    st.game = 'drum';
    st.format = ['fail', 'play', 'quiz'].includes(q('fmt')) ? q('fmt') : pre.format || 'fail';
    const lv = Number(q('lv') || pre.level);
    if (lv && getLevel(lv)) st.level = lv;
    const fs = Number(q('fail') || pre.failSec);
    if (FAIL_SECS.includes(fs)) st.failSec = fs;
    const qb = Number(q('bars') ?? pre.bars);
    if (QUIZ_BARS.includes(qb)) st.quizBars = qb;
    st.mode = 'auto';
    st.file = true;
    st.skin = q('skin') === '0' ? false : st.skin;
    if (q('top') ?? pre.top) st.top = q('top') ?? pre.top;
    if (q('bottom') ?? pre.bottom) st.bottom = q('bottom') ?? pre.bottom;
    save('thumbTool', true);
    try {
      const u = new URL(location.href);
      ['reel', 'fmt', 'lv', 'fail', 'bars', 'top', 'bottom', 'skin'].forEach((k) => u.searchParams.delete(k));
      history.replaceState(null, '', u.pathname + u.search + u.hash);
    } catch {}
    setTimeout(() => {
      $$('.modal').forEach((m) => (m.hidden = true));
      openStudio();
      // openStudio 가 저장된 문구를 넣으니 링크 문구로 한 번 더
      if (st.top) $('#studio-top').value = st.top;
      if (st.bottom) $('#studio-bottom').value = st.bottom;
      fillFailLen();
      fillQuizBars();
      toast('🎬 설정 끝! 맨 아래 「녹화 시작」만 누르세요', 3500);
    }, 300);
  }
  const thumb = params.get('thumb');
  if (thumb === 'okay' || thumb === 'off') {
    save('thumbTool', thumb === 'okay');
    try {
      const u = new URL(location.href);
      u.searchParams.delete('thumb');
      history.replaceState(null, '', u.pathname + u.search + u.hash);
    } catch {}
    if (thumb === 'okay') setTimeout(() => {
      openStudio();
      toast('🖼 릴스 썸네일 칸이 켜졌어요 (영상 찍기 화면 맨 아래)', 3000);
    }, 300);
  }
  // 🎬 쿵짝 패드 영상 찍기 (운영자 전용): /?pad=okay 면 이 기기에서만 영상 찍기에 🎲, ?pad=off 면 끔 (미니게임은 모두에게)
  const padP = params.get('pad');
  if (padP === 'okay' || padP === 'off') {
    save('padPreview', padP === 'okay');
    try {
      const u = new URL(location.href);
      u.searchParams.delete('pad');
      history.replaceState(null, '', u.pathname + u.search + u.hash);
    } catch {}
    if (padP === 'okay') setTimeout(() => openPad(), 300);
    else setTimeout(() => toast('🎬 쿵짝 패드 영상 찍기를 껐어요', 2000), 300);
  }
  refreshPadBtn();
  // 🖐 터치 표시: /?touch=show 면 이 기기에서 게임 중 손가락이 닿은 자리·판정을 그림 (터치 씹힘 신고 때 화면 녹화로 보려고), ?touch=off 면 끔
  const touchShow = params.get('touch');
  if (touchShow === 'show' || touchShow === 'off') {
    save('touchShow', touchShow === 'show');
    try {
      const u = new URL(location.href);
      u.searchParams.delete('touch');
      history.replaceState(null, '', u.pathname + u.search + u.hash);
    } catch {}
    setTimeout(() => toast(touchShow === 'show' ? '🖐 터치 표시를 켰어요 · 치면서 화면 녹화해 주세요' : '🖐 터치 표시를 껐어요', 3000), 300);
  }
  // 🎹 시즌 2 미리보기 (운영자 전용): /?s2=okay 면 이 기기에서만 시즌 2 화면, ?s2=off 면 끔 (admin 에서 열면 모두에게)
  const s2p = params.get('s2');
  if (s2p === 'okay' || s2p === 'off') {
    save('s2Preview', s2p === 'okay');
    try {
      const u = new URL(location.href);
      u.searchParams.delete('s2');
      history.replaceState(null, '', u.pathname + u.search + u.hash);
    } catch {}
    applyS2Mode();
    if ($('#screen-title').classList.contains('active') || $('#screen-home2').classList.contains('active')) show('screen-title');
    setTimeout(() => toast(s2p === 'okay' ? '🎹 시즌 2 미리보기를 켰어요 (이 기기만)' : '시즌 2 미리보기를 껐어요', 2600), 300);
  }
  // 🔑 카카오·구글 로그인에서 돌아옴 (/?kakao=결과 · /?google=결과)
  let oauthBack = '';
  for (const pv of ['kakao', 'google']) {
    const kk = params.get(pv);
    if (!kk) continue;
    try {
      const u = new URL(location.href);
      u.searchParams.delete(pv);
      history.replaceState(null, '', u.pathname + u.search + u.hash);
    } catch {}
    oauthBack = kk;
    if (kk === 'new') setTimeout(openLoginName, 300);
    else setTimeout(() => toast(OA_MSG(pv)[kk] || `${OA_NAME[pv]} 로그인이 안 됐어요. 다시 해 주세요`, 3400), 500);
  }
  // 🔑 처음 온 사람·카카오 안 한 예전 계정: 첫 화면에 카카오 로그인 / 게스트 창 (하루 한 번)
  if (!oauthBack && loginDue()) setTimeout(() => {
    if (!$$('.modal').some((m) => !m.hidden)) openLogin();
  }, 600);
  refreshLoginCta();
  // 📦 서버에 있는 내 기록을 이 브라우저로 (로그인하고 막 돌아왔으면 한 번 더)
  syncServerBests({ force: !!oauthBack && oauthBack !== 'new' });
  // 🛒 운영자 시험: /?shoptest=okay 면 이 기기에서만 상점 물건을 전부 써 봄 (산 것으로 안 침, 서버 안 감), ?shoptest=off 면 끔
  const shopTest = params.get('shoptest');
  if (shopTest === 'okay' || shopTest === 'off') {
    save('shopTest', shopTest === 'okay');
    try {
      const u = new URL(location.href);
      u.searchParams.delete('shoptest');
      history.replaceState(null, '', u.pathname + u.search + u.hash);
    } catch {}
    applyDeco();
    setTimeout(() => {
      if (shopTest === 'okay') {
        openShop();
        toast('🛒 이 기기에서 상점 물건을 전부 써 볼 수 있어요 · 상점에서 장착해요', 3600);
      } else toast('🛒 상점 시험 모드를 껐어요', 2000);
    }, 300);
  }
  // 친구가 보낸 방 링크 (/?room=1234)
  if (/^\d{4}$/.test(params.get('room') || '')) {
    const code = params.get('room');
    try {
      const u = new URL(location.href);
      u.searchParams.delete('room');
      history.replaceState(null, '', u.pathname + u.search + u.hash);
    } catch {}
    setTimeout(() => openRoom(code), 400);
  }
  $('#suggest-text').addEventListener('input', () => {
    const v = $('#suggest-text').value;
    $('#suggest-count').textContent = `${[...v].length} / 500`;
    save('suggestDraft', v);
  });
  renderLevels();
  // 운영자가 팔로우 확인이 안 돼서 랭킹에서 내린 사람: 들어오자마자 알림 (아이디를 다시 넣을 기회)
  if (state.me.hidden) setTimeout(() => askNickname(true), 600);
  // 앱으로 돌아올 때 인증 상태 다시 받기 (운영자가 '확인함'을 누르면 새로고침 없이 바로 열림)
  let meCheckedAt = Date.now();
  document.addEventListener('visibilitychange', async () => {
    if (document.hidden) return;
    if (state.api.mode !== 'server') return void reconnectServer();
    // 앱으로 자주 왔다 갔다 해도 10분에 한 번만, 이미 인증 끝난 사람은 안 물어봄 (요청 수 아끼기)
    if (state.me.confirmed && !state.me.hidden && !load('recoverReq', null)) return;
    if (Date.now() - meCheckedAt < 600 * 1000) return;
    meCheckedAt = Date.now();
    if (load('recoverReq', null)) return void checkReq();
    try {
      const me = await state.api.me();
      if (!me || (me.confirmed === state.me.confirmed && me.checked === state.me.checked && !!me.hidden === !!state.me.hidden)) return;
      const nowConfirmed = me.confirmed && !state.me.confirmed;
      state.me = me;
      refreshTitle();
      renderLevels();
      if (nowConfirmed) toast(`✅ 팔로워 인증 완료! ${CONFIRM_WHAT()}가 열렸어요`, 3400);
    } catch {}
  });
  if (params.get('screen') === 'levels') show('screen-levels');
  // 예전 DM 속 링크(/?k=암호)로 들어옴 → 암호는 없앴으니(11-26) 주소에서만 지움
  if (params.get('k')) {
    try {
      const u = new URL(location.href);
      u.searchParams.delete('k');
      history.replaceState(null, '', u.pathname + u.search + u.hash);
    } catch {}
  }
  // 친구가 보낸 1:1 도전장 링크로 들어옴
  if (params.get('vs')) {
    const ch = decodeChallenge(params.get('vs'));
    try {
      const u = new URL(location.href);
      u.searchParams.delete('vs');
      history.replaceState(null, '', u.pathname + u.search + u.hash);
    } catch {}
    if (ch) openIncomingVs(ch);
    else toast('도전장 링크가 깨졌어요. 다시 받아 주세요!', 3000);
  }
  // 🎹 친구가 보낸 타일 도전장 링크로 들어옴
  if (params.get('tc')) {
    const ch = decodeTileChallenge(params.get('tc'));
    try {
      const u = new URL(location.href);
      u.searchParams.delete('tc');
      history.replaceState(null, '', u.pathname + u.search + u.hash);
    } catch {}
    if (ch && s2On()) openIncomingTvs(ch);
    else toast('도전장 링크가 깨졌어요. 다시 받아 주세요!', 3000);
  }
  document.documentElement.dataset.api = state.api.mode;
  if (devParam('debug') === '1') window.__kk = { state, audio, renderer, startLevel, tilePlay };
}

boot();
