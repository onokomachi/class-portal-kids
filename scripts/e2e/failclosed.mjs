/**
 * 通信障害でも閉じたものが開かないこと／名乗りのある端末で体験の入口が止まること、の通しの確かめ（2026-12-10）。
 *
 * 使いかた（SOL のフォルダで）:
 *   1. VITE_SUPABASE_URL=https://fake.supabase.co VITE_SUPABASE_PUBLISHABLE_KEY=pk npm run dev   （3000番）
 *   2. node scripts/e2e/failclosed.mjs            （写真は docs/shots/failclosed-*.png）
 * サーバは Playwright の route でまねる（本物のサーバにはつながない。fake.supabase.co への通信を横取りする）。
 * playwright は グローバルにある前提（NODE_PATH=/opt/node-tools/node_modules）。
 */
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PW_PATH ?? '/opt/node-tools/node_modules/playwright');

const BASE = process.env.SOL_URL ?? 'http://127.0.0.1:3000';
const SHOTS = new URL('../../docs/shots/', import.meta.url).pathname;
const STUDENT = { studentId: 'stu-e2e', joinCode: '4-2', number: 12 };

const browser = await chromium.launch({ args: ['--no-sandbox', '--no-proxy-server', '--proxy-bypass-list=<-loopback>'] });
let failed = 0;
const step = async (name, fn) => {
  try { await fn(); console.log('ok  ', name); } catch (e) { failed++; console.log('FAIL', name, '\n    ', e.message.split('\n')[0]); }
};

/** サーバのまね。mode: 'ok'（閉じた単元あり）／'down'（つながらない）／'slow500'（500を返す） */
async function newPage(ctx, server) {
  await skipSplash(ctx);
  const page = await ctx.newPage();
  const calls = [];
  await page.route('**/fake.supabase.co/**', async (route) => {
    const url = route.request().url();
    const fn = url.split('/rpc/')[1] ?? (url.includes('/apps') ? 'apps' : 'other');
    calls.push(fn);
    if (server.mode === 'down') return route.abort('failed');
    if (server.mode === 'slow500') return route.fulfill({ status: 500, body: '{}' });
    const json = (v) => route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(v) });
    switch (fn) {
      case 'my_closed_apps': return json(server.closed ?? ['gaisu']);
      case 'trial_apps': return json([
        { app_id: 'gaisu', title: 'がい数の表し方と使い方', subject: '算数', grade: 4, url: 'https://syo4-gaisu.vercel.app' },
        { app_id: 'bai', title: '倍の見方', subject: '算数', grade: 4, url: 'https://syo4-bainomikata.vercel.app' },
      ]);
      case 'sanmon_modes': return json({ catwars: true });
      case 'portal_app_config': return json({ require_join: false, trial_listed: true, trial_features: {} });
      default: return json(fn.startsWith('my_') ? [] : null);
    }
  });
  page.calls = calls;
  return page;
}

// 起動画面（1日1回）を飛ばす
const skipSplash = (ctx) => ctx.addInitScript(() => { try { localStorage.setItem('sol_splash_day', new Date().toLocaleDateString('ja-JP')); } catch {} });

const withStudent = (ctx) => ctx.addInitScript((s) => {
  if (!localStorage.getItem('lak_student_v1')) {
    localStorage.setItem('lak_student_v1', JSON.stringify(s));
    localStorage.setItem('lak_join_choice_v1', 'named');
  }
}, STUDENT);

async function shot(page, name) { await page.screenshot({ path: `${SHOTS}failclosed-${name}.png` }); }

// ---- 1. 名乗りのある端末で 体験の入口（#trial）を開く → 止まる。ホームにもどす ----
await step('名乗りのある端末では、体験の入口が止まり、自分の SOL にもどせる', async () => {
  const ctx = await browser.newContext({ viewport: { width: 420, height: 800 } });
  await withStudent(ctx);
  const page = await newPage(ctx, { mode: 'ok' });
  await page.goto(`${BASE}/#trial`);
  await page.getByTestId('trial-blocked').waitFor({ timeout: 8000 });
  assert.match(await page.textContent('body'), /この たんまつでは たいけんは つかえないよ/);
  assert.equal(await page.getByTestId('trial-catwars').count(), 0, '体験のカードは出さない');
  assert.equal(page.url().includes('trial'), false, '#trial は URL から消えている');
  assert.ok(page.calls.every((c) => c !== 'trial_apps'), '体験のアプリ一覧も読まない');
  await shot(page, '1-trial-blocked');
  await page.getByTestId('trial-blocked-home').click();
  await page.waitForSelector('text=たんげんを えらぶ', { timeout: 8000 });
  assert.equal(await page.evaluate(() => sessionStorage.getItem('lak_trial_v1')), null);
  assert.ok(await page.evaluate(() => !!localStorage.getItem('lak_student_v1')), '名乗りはそのまま');
  await shot(page, '2-home-after-blocked');
  await ctx.close();
});

// ---- 2. 名乗っていない端末（先生・説明会）は これまでどおり 体験できる ----
await step('名乗っていない端末では、体験の入口が開く', async () => {
  const ctx = await browser.newContext({ viewport: { width: 420, height: 800 } });
  const page = await newPage(ctx, { mode: 'ok' });
  await page.goto(`${BASE}/#trial`);
  await page.waitForSelector('text=たいけんしてみよう', { timeout: 8000 });
  await page.waitForSelector('text=がい数の表し方と使い方', { timeout: 8000 });
  assert.equal(await page.getByTestId('trial-blocked').count(), 0);
  await shot(page, '3-trial-open-on-clean-device');
  await ctx.close();
});

// ---- 3. 通信障害（サーバに届かない）：覚えが無ければ、どの単元も閉じる ----
await step('障害のまね：覚えが無いと、どの単元も閉じ「つうしんが うまく いかないよ」。つながると ひらく', async () => {
  const ctx = await browser.newContext({ viewport: { width: 420, height: 900 } });
  await withStudent(ctx);
  const server = { mode: 'down' };
  const page = await newPage(ctx, server);
  await page.goto(BASE);
  await page.getByTestId('access-unavailable').waitFor({ timeout: 15000 });
  const links = await page.locator('a[href*="vercel.app"]').count();
  assert.equal(links, 0, `閉じているので単元へのリンクは無い（${links}）`);
  assert.ok((await page.locator('[aria-disabled="true"]').count()) > 3, '単元は 🔒');
  assert.match(await page.textContent('body'), /つながったら できるよ/);
  await shot(page, '4-outage-no-cache-all-locked');
  // つながった → 「もういちど」で読みなおす
  server.mode = 'ok'; server.closed = ['gaisu'];
  await page.getByText('もういちど', { exact: true }).click();
  await page.waitForFunction(() => !document.querySelector('[data-testid="access-unavailable"]'), null, { timeout: 8000 });
  assert.ok((await page.locator('a[href*="vercel.app"]').count()) > 0, 'ひらいた単元は リンクになる');
  assert.equal(await page.locator('[aria-disabled="true"]').count(), 1, '先生が閉じた1つだけ 🔒');
  await shot(page, '5-recovered-only-teacher-closed-locked');
  await ctx.close();
});

// ---- 4. 通信障害：きょう読めた結果があれば、それを使う（閉じたまま・開いたまま） ----
await step('障害のまね：きょう読めた「閉じている」が残っていれば閉じたまま（バナーなし）。500 でも同じ', async () => {
  for (const mode of ['down', 'slow500']) {
    const ctx = await browser.newContext({ viewport: { width: 420, height: 900 } });
    await withStudent(ctx);
    const server = { mode: 'ok', closed: ['gaisu', 'bai'] };
    const page = await newPage(ctx, server);
    await page.goto(BASE);
    await page.waitForFunction(() => document.querySelectorAll('[aria-disabled="true"]').length === 2, null, { timeout: 8000 });
    // 覚えを10分前にして（60秒の使い回しを過ぎさせ）、つながらなくする
    await page.evaluate(() => {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k?.startsWith('lak_open_v1|closed|')) { const e = JSON.parse(localStorage.getItem(k)); e.at -= 10 * 60_000; localStorage.setItem(k, JSON.stringify(e)); }
      }
    });
    server.mode = mode;
    await page.reload();
    await page.waitForFunction(() => document.querySelectorAll('[aria-disabled="true"]').length === 2, null, { timeout: 15000 });
    assert.equal(await page.getByTestId('access-unavailable').count(), 0, 'きょうの覚えを使うので バナーは出ない');
    if (mode === 'down') await shot(page, '6-outage-with-todays-cache');
    await ctx.close();
  }
});

// ---- 5. 日付が変わった（きのうの覚え）→ 使わない ----
await step('障害のまね：きのうの覚えは使わない（閉じる）', async () => {
  const ctx = await browser.newContext({ viewport: { width: 420, height: 900 } });
  await withStudent(ctx);
  const server = { mode: 'ok', closed: [] };
  const page = await newPage(ctx, server);
  await page.goto(BASE);
  await page.waitForSelector('text=たんげんを えらぶ', { timeout: 8000 });
  await page.evaluate(() => {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k?.startsWith('lak_open_v1|closed|')) { const e = JSON.parse(localStorage.getItem(k)); e.at -= 30 * 3600_000; e.day = '2000-01-01'; localStorage.setItem(k, JSON.stringify(e)); }
    }
  });
  server.mode = 'down';
  await page.reload();
  await page.getByTestId('access-unavailable').waitFor({ timeout: 15000 });
  await ctx.close();
});

// ---- 6. 通信の数：同じ画面で何度呼んでも my_closed_apps は1回 ----
await step('通信の数：もどってきても 60秒以内は my_closed_apps を呼びなおさない', async () => {
  const ctx = await browser.newContext({ viewport: { width: 420, height: 900 } });
  await withStudent(ctx);
  const page = await newPage(ctx, { mode: 'ok', closed: [] });
  await page.goto(BASE);
  await page.waitForSelector('text=たんげんを えらぶ', { timeout: 8000 });
  for (let i = 0; i < 5; i++) {
    await page.evaluate(() => { Object.defineProperty(document, 'hidden', { value: false, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
  }
  await page.waitForTimeout(500);
  const n = page.calls.filter((c) => c === 'my_closed_apps').length;
  assert.equal(n, 1, `my_closed_apps ${n} 回`);
  await page.reload();
  await page.waitForSelector('text=たんげんを えらぶ', { timeout: 8000 });
  assert.equal((await page.evaluate(() => performance.getEntriesByType('resource').filter((r) => r.name.includes('my_closed_apps')).length)), 0, '読みなおしても 60秒以内は通信しない');
  await ctx.close();
});

await browser.close();
console.log(failed ? `\n${failed} 件 しっぱい` : '\nぜんぶ ok');
process.exit(failed ? 1 : 0);
