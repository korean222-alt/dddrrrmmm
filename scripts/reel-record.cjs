// 릴스 영상 자동으로 찍기 (2026-12-04, 12-09 LV·FAIL·TOP·BOTTOM 환경변수): 서버 PORT=8787 node server/index.js 띄우고 NODE_PATH=$(npm root -g) node scripts/reel-record.cjs 나올파일.webm → ffmpeg 로 mp4. 곡·형식·문구는 아래에서 바꿈
const { chromium } = require('playwright');
const fs = require('fs');
(async () => {
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required','--disable-frame-rate-limit','--disable-gpu-vsync','--enable-gpu-rasterization','--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true });
  p.on('console', m => { if (m.type() === 'error') console.log('ERR', m.text()); });
  await p.goto('http://localhost:8787/?thumb=okay');
  await p.waitForTimeout(2500);
  await p.evaluate(() => document.querySelectorAll('.modal').forEach(m => m.hidden = true));
  await p.evaluate(()=>0); await p.waitForSelector('#screen-studio.active', { timeout: 10000 });
  await p.click('[data-sgame="drum"]');
  await p.click('[data-format="fail"]');
  await p.waitForTimeout(300);
  const E = process.env;
  await p.click(`[data-studio-level="${E.LV || 24}"]`);
  await p.selectOption('#fail-secs', E.FAIL || '12');
  await p.click('#studio-mode [data-mode="auto"]');
  await p.fill('#studio-top', E.TOP || '라 캄파넬라 엄지로 치기');
  await p.fill('#studio-bottom', E.BOTTOM || '이거 깰 수 있는 사람?');
  const fc = await p.$('#studio-file'); if (!(await fc.isChecked())) await fc.check();
  console.log('levels', await p.$eval('#studio-levels', e => e.innerText.slice(0, 300)));
  await p.click('[data-action="studio-start"]');
  await p.waitForSelector('#modal-studio-done:not([hidden])', { timeout: 120000 }).catch(e => console.log('wait fail', e.message));
  const data = await p.evaluate(async () => {
    const v = document.querySelector('#studio-video');
    if (!v.src) return null;
    const blob = await (await fetch(v.src)).blob();
    const buf = new Uint8Array(await blob.arrayBuffer());
    let s = ''; for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode.apply(null, buf.subarray(i, i + 0x8000));
    return { type: blob.type, b64: btoa(s) };
  });
  if (data) { fs.writeFileSync(process.argv[2], Buffer.from(data.b64, 'base64')); console.log('saved', data.type); }
  await p.screenshot({ path: process.argv[2] + '.png' });
  await b.close();
})();
