import { test } from 'node:test';
import assert from 'node:assert/strict';
import { priceOf, buyItem, cleanOwned, legacyRefund, seasonReward, seasonRewards, SHOP_ITEMS } from '../public/js/shop.js';
import { NOTE_PALETTES } from '../public/js/render.js';
import { THEMES, SHOP_KITS } from '../public/js/themes.js';

test('가격표: 상점 전용만 팜 · 예전 맵 배경·드럼·색 콩은 안 팜(무료)', () => {
  assert.equal(priceOf('notes:galaxy'), 40000);
  assert.equal(priceOf('notes:gold'), 40000);
  assert.equal(priceOf('bg:photo'), 5000);
  for (const old of ['notes:neon', 'bg:city', 'kit:lava', 'notes:basic', 'bg:auto', 'kit:nope']) assert.equal(priceOf(old), null, old);
  assert.deepEqual(cleanOwned(['bg:sakura', 'bg:sakura', 'bg:city', 7]), ['bg:sakura']);
  // 파는 물건은 다 그림·드럼·스킨이 있음
  for (const [id] of SHOP_ITEMS) {
    const [type, key] = id.split(':');
    if (type === 'notes') assert.ok(NOTE_PALETTES[key] && NOTE_PALETTES[key].fx && NOTE_PALETTES[key].shop, id);
    if (type === 'bg' && key !== 'photo') assert.ok(THEMES[key] && THEMES[key].img, id);
    if (type === 'kit') assert.ok(SHOP_KITS[key] && SHOP_KITS[key].kit.shell, id);
  }
});

test('예전에 산 것 돌려주기', () => {
  assert.deepEqual(legacyRefund(['notes:neon', 'bg:city', 'kit:lava', 'notes:gold', 'bg:photo']), { refund: 4500, keep: ['notes:gold', 'bg:photo'] });
  assert.deepEqual(legacyRefund(null), { refund: 0, keep: [] });
});

test('사기', () => {
  let r = buyItem({ coins: 6000, owned: [] }, 'notes:flame');
  assert.equal(r.ok, true);
  assert.equal(r.wallet.coins, 1000);
  r = buyItem(r.wallet, 'notes:flame');
  assert.equal(r.already, true);
  assert.equal(r.wallet.coins, 1000);
  assert.equal(buyItem(r.wallet, 'kit:goldkit').error, 'not_enough');
  assert.equal(buyItem(r.wallet, 'notes:zzz').error, 'bad_item');
});

test('🏆 시즌 보상: 등수별 · 두 판에 다 들면 큰 것 하나 · 1·2·3등이 겹치면 더함(11-27)', () => {
  assert.deepEqual([1, 2, 3, 4, 10, 11, 50, 51, 100, 101].map(seasonReward), [100000, 70000, 50000, 10000, 10000, 5000, 5000, 3000, 3000, 0]);
  const r = seasonRewards({
    stage: [{ igsid: 'a', rank: 1 }, { igsid: 'b', rank: 2 }, { igsid: 'c', rank: 60 }],
    endless: [{ igsid: 'c', rank: 3 }, { igsid: 'a', rank: 2 }, { igsid: 'd', rank: 120 }],
  });
  const by = Object.fromEntries(r.map((x) => [x.igsid, x]));
  assert.equal(r.length, 3);
  assert.deepEqual([by.a.coins, by.a.board, by.a.rank], [170000, 'stage', 1]);
  assert.deepEqual(by.a.also, [{ board: 'endless', rank: 2 }]);
  assert.equal(by.b.coins, 70000);
  assert.deepEqual([by.c.coins, by.c.board, by.c.rank], [50000, 'endless', 3]);
});

test('🥇 시즌 1 한정 세트: 11/27 까지 팖(등급 한정), 산 사람은 계속 가짐 · 라이브 세트 2만5천', async () => {
  const { SEASONS } = await import('../public/js/season.js');
  const { S1_SALE_END, RARITY } = await import('../public/js/shop.js');
  const end = S1_SALE_END;
  assert.equal(RARITY['ui:s1'], 'limited');
  assert.ok(end > SEASONS[0].end, '시즌 1 끝난 다음 날까지');
  assert.equal(new Date(end + 9 * 3600e3).toISOString().slice(0, 10), '2026-11-27');
  assert.equal(priceOf('ui:live'), 25000);
  assert.equal(priceOf('ui:s1'), 1111);
  assert.equal(priceOf('notes:s1'), null);
  assert.ok(NOTE_PALETTES.s1 && NOTE_PALETTES.s1.fx.tex === 's1');
  const w = { coins: 20000, owned: [] };
  assert.equal(buyItem(w, 'ui:s1', end - 1000).ok, true);
  const late = buyItem(w, 'ui:s1', end + 1000);
  assert.equal(late.ok, false);
  assert.equal(late.error, 'season_over');
  // 시즌 뒤에도 산 사람 목록엔 그대로
  assert.deepEqual(cleanOwned(['ui:s1']), ['ui:s1']);
  assert.equal(buyItem({ coins: 0, owned: ['ui:s1'] }, 'ui:s1', end + 1000).already, true);
});

test('💎 라이브 세트 = 코인 + 다이아 3개 (2026-11-27)', () => {
  const w = { coins: 30000, owned: [] };
  assert.equal(buyItem(w, 'ui:live').error, 'not_enough_gems');
  assert.equal(buyItem({ ...w, s2: { gm: 2 } }, 'ui:live').error, 'not_enough_gems');
  const r = buyItem({ ...w, s2: { gm: 5, ad: 'x' } }, 'ui:live');
  assert.equal(r.ok, true);
  assert.equal(r.wallet.coins, 5000);
  assert.equal(r.wallet.s2.gm, 2);
  assert.equal(r.wallet.s2.ad, 'x', '다른 s2 칸은 그대로');
  // 다른 물건은 다이아 안 씀
  assert.equal(buyItem({ coins: 5000, owned: [] }, 'notes:flame').ok, true);
});

test('💎 시즌 2 한정 세트: 2,222코인 + 다이아 2개 · 시즌 2 끝(12/17)까지만 · 무대·콩·크리스탈 드럼 (2026-11-30)', async () => {
  const { SEASONS } = await import('../public/js/season.js');
  const { S2_SALE_END, RARITY, gemPriceOf, onSale } = await import('../public/js/shop.js');
  const { PROF_BGS } = await import('../public/js/avatars.js');
  assert.equal(priceOf('ui:s2'), 2222);
  assert.equal(gemPriceOf('ui:s2'), 2);
  assert.equal(RARITY['ui:s2'], 'limited');
  assert.equal(S2_SALE_END, SEASONS[1].end);
  assert.equal(new Date(S2_SALE_END + 9 * 3600e3).toISOString().slice(0, 10), '2026-12-17');
  assert.ok(NOTE_PALETTES.s2 && NOTE_PALETTES.s2.set && NOTE_PALETTES.s2.fx.tex === 's2');
  assert.ok(THEMES.s2stage && THEMES.s2stage.img === 'assets/bg/s2stage.webp');
  assert.ok(SHOP_KITS.crystal);
  assert.ok(PROF_BGS.some((b) => b.id === 's2' && b.need === 'ui:s2'));
  const t = S2_SALE_END - 1000;
  assert.equal(buyItem({ coins: 3000, owned: [], s2: { gm: 1 } }, 'ui:s2', t).error, 'not_enough_gems');
  assert.equal(buyItem({ coins: 2000, owned: [], s2: { gm: 5 } }, 'ui:s2', t).error, 'not_enough');
  const ok = buyItem({ coins: 3000, owned: [], s2: { gm: 5 } }, 'ui:s2', t);
  assert.equal(ok.ok, true);
  assert.equal(ok.wallet.coins, 778);
  assert.equal(ok.wallet.s2.gm, 3);
  assert.deepEqual(ok.wallet.owned, ['ui:s2']);
  assert.equal(onSale('ui:s2', S2_SALE_END + 1000), false);
  assert.equal(buyItem({ coins: 9999, owned: [], s2: { gm: 9 } }, 'ui:s2', S2_SALE_END + 1000).error, 'season_over');
  assert.equal(buyItem({ coins: 0, owned: ['ui:s2'] }, 'ui:s2', S2_SALE_END + 1000).already, true);
});
