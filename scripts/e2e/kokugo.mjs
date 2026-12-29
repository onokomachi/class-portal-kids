/**
 * KOKUGO-CRAFT の入口（ホームのカード・体験の入口）の通しの確かめ（2026-12-29）。
 *
 * 使いかた（SOL のフォルダで）:
 *   1. VITE_SUPABASE_URL=https://fake.supabase.co VITE_SUPABASE_PUBLISHABLE_KEY=pk npm run dev   （3000番）
 *   2. node scripts/e2e/kokugo.mjs        （写真は SHOTS に指定したフォルダ。指定しなければ撮らない）
 * サーバは Playwright の route でまねる（本物のサーバにはつながない）。
 * playwright は グローバルにある前提（PW_PATH か /opt/node-tools/node_modules/playwright）。
 */
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import assert from 'node:assert/strict';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PW_PATH ?? '/opt/node-tools/node_modules/playwright');

const BASE = process.env.SOL_URL ?? 'http://127.0.0.1:3000';
const SHOTS = process.env.SHOTS;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const STUDENT = { studentId: 'stu-e2e', joinCode: '4-2', number: 12 };
const APP = 'https://kokugo-craft.vercel.app';
const SIZES = { ipad: { width: 1180, height: 820 }, pc: { width: 1280, height: 800 }, phone: { width: 390, height: 844 } };

const browser = await chromium.launch({ args: ['--no-sandbox', '--no-proxy-server', '--proxy-bypass-list=<-loopback>'] });
let failed = 0;
const step = async (name, fn) => {
  try { await fn(); console.log('ok  ', name); } catch (e) { failed++; console.log('FAIL', name, '\n    ', e.message.split('\n').slice(0, 4).join('\n     ')); }
};

const hours = (active) => ({ enabled: true, active, start: '08:00', end: '15:30', modes: ['kc_world'], base: {} });
const APPS = [
  { app_id: 'sanmon', title: 'SANMON:04', subject: 'ゲーム', grade: 4, url: 'https://syo4-battlemath04pokemon.vercel.app' },
  { app_id: 'kokugo-craft', title: 'KOKUGO-CRAFT', subject: 'ゲーム', grade: 4, url: APP },
];

/** サーバのまね */
async function open({ server = {}, named = true, size = 'phone', hash = '' } = {}) {
  const ctx = await browser.newContext({ viewport: SIZES[size] });
  await ctx.addInitScript(([s, named]) => {
    try { localStorage.setItem('sol_splash_day', new Date().toLocaleDateString('ja-JP')); } catch {}
    if (named && !localStorage.getItem('lak_student_v1')) localStorage.setItem('lak_student_v1', JSON.stringify(s));
    localStorage.setItem('lak_join_choice_v1', named ? 'named' : 'skipped');
  }, [STUDENT, named]);
  const page = await ctx.newPage();
  const calls = [];
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.route('**/fake.supabase.co/**', async (route) => {
    const url = route.request().url();
    const fn = url.split('/rpc/')[1] ?? (url.includes('/rest/v1/apps') ? 'apps' : 'other');
    calls.push(fn);
    if (server.down) return route.abort('failed');
    if (server.delay?.[fn]) await new Promise((r) => setTimeout(r, server.delay[fn]));
    const json = (v) => route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(v) });
    switch (fn) {
      case 'apps': return json(server.apps ?? APPS);
      case 'my_closed_apps': return json(server.closed ?? []);
      case 'sanmon_modes': return json(server.modes ?? { kc_world: true, kc_book: true });
      case 'trial_apps': return json(server.trial ?? []);
      case 'sanmon_status': return route.fulfill({ status: 404, body: '{}' });   // SANMON の 中身は ここでは 見ない
      case 'portal_app_config': return json({ require_join: false, trial_listed: true, trial_features: {} });
      default: return json(fn.startsWith('my_') ? [] : null);
    }
  });
  await page.goto(`${BASE}/${hash}`);
  // 名乗っていない子には まず入力画面が出る（体験の入口は 出ない）
  if (!named && !hash) await page.getByRole('button', { name: /あとで/ }).click();
  return { ctx, page, calls, errors };
}

const card = (page) => page.getByTestId('kokugo-entry');
const count = (calls, fn) => calls.filter((c) => c === fn).length;
async function shot(page, name) {
  if (!SHOTS) return;
  await page.screenshot({ path: `${SHOTS}/sol-${name}.png`, fullPage: true });
}
async function noOverflow(page) {
  const [s, w] = await page.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth]);
  assert.ok(s <= w, `横にはみ出し ${s} > ${w}`);
}
const ready = (page) => page.waitForSelector('text=たんげんを えらぶ', { timeout: 10000 });
const settled = (page, state) => page.waitForFunction((s) => document.querySelector('[data-testid="kokugo-entry"]')?.getAttribute('data-state') === s, state, { timeout: 10000 });

await step('開いている学級：入口が出て、名乗りを引きつぐリンク。通信は sanmon_modes が1回ふえるだけ', async () => {
  for (const size of ['ipad', 'pc', 'phone']) {
    const { ctx, page, calls, errors } = await open({ size });
    await ready(page); await settled(page, 'open');
    const href = await card(page).getAttribute('href');
    assert.ok(href.startsWith(APP) && href.includes('n=12') && href.includes('4-2'), href);
    assert.match(await card(page).innerText(), /KOKUGO-CRAFT[\s\S]*いく/);
    // 開け閉めとアプリの表は 前から読んでいるもの（apps は 開発モードの StrictMode で 2回になる）
    assert.equal(count(calls, 'sanmon_modes'), 1, `sanmon_modes ${calls}`);
    assert.equal(count(calls, 'my_closed_apps'), 1, `my_closed_apps ${calls}`);
    if (size === 'phone') console.log('     よんだ順:', calls.join(' '));
    await noOverflow(page);
    await shot(page, `${size}-open`);
    assert.deepEqual(errors, [], errors.join(' | '));
    await ctx.close();
  }
});

await step('平日モード：せかいは閉じ、ことばの本は できる（押せる）', async () => {
  for (const size of ['ipad', 'phone']) {
    const { ctx, page } = await open({ size, server: { modes: { kc_world: false, kc_book: true, _kokugo_hours: hours(true) } } });
    await ready(page); await settled(page, 'book');
    const t = await card(page).innerText();
    assert.match(t, /いまは じゅぎょうの じかん。15:30から せかいに はいれるよ（ことばの本は できるよ）/);
    assert.equal(t.match(/ことばの本は できるよ/g).length, 1, '同じ文を2回書かない');
    assert.ok((await card(page).getAttribute('href')).startsWith(APP));
    await noOverflow(page);
    await shot(page, `${size}-school-hours`);
    await ctx.close();
  }
});

await step('番号ごとの停止・先生が せかいを閉じた：ことばの本は できると書く', async () => {
  for (const [modes, why] of [
    [{ kc_world: false, kc_book: true, _kokugo_student_lock: true }, /せんせいと おはなししてね（ことばの本は できるよ）/],
    [{ kc_world: false, kc_book: true }, /先生が まだ ひらいていないよ（ことばの本は できるよ）/],
  ]) {
    const { ctx, page } = await open({ server: { modes } });
    await ready(page); await settled(page, 'book');
    assert.match(await card(page).innerText(), why);
    if (modes._kokugo_student_lock) await shot(page, 'phone-student-lock');
    await ctx.close();
  }
});

await step('せかいも ことばの本も閉じている：🔒。押すと わけが出る（リンクではない）', async () => {
  const { ctx, page } = await open({ server: { modes: { kc_world: false, kc_book: false } } });
  await ready(page); await settled(page, 'locked');
  assert.equal(await card(page).getAttribute('href'), null);
  await card(page).click();
  assert.match(await page.getByTestId('kokugo-why').innerText(), /先生が まだ ひらいていないよ/);
  await shot(page, 'phone-locked');
  await ctx.close();
});

await step('閉じている学級：入口は出ず、モードも読まない。開け閉めが分かる前にも出さない', async () => {
  const { ctx, page, calls } = await open({ server: { closed: ['kokugo-craft'], delay: { my_closed_apps: 1500 } } });
  await ready(page);
  await page.waitForTimeout(600);
  assert.equal(await card(page).count(), 0, '読み終わる前に出さない');
  await page.waitForTimeout(1500);
  assert.equal(await card(page).count(), 0);
  assert.equal(count(calls, 'sanmon_modes'), 0);
  await shot(page, 'phone-closed-class');
  await ctx.close();
});

await step('apps 表に まだ無い（サーバに足していない）・名乗っていない・通信できない：出さない', async () => {
  for (const opts of [{ server: { apps: [APPS[0]] } }, { named: false }, { server: { down: true } }]) {
    const { ctx, page, calls } = await open(opts);
    await ready(page);
    await page.waitForTimeout(1200);
    assert.equal(await card(page).count(), 0, JSON.stringify(opts));
    assert.equal(count(calls, 'sanmon_modes'), 0);
    await ctx.close();
  }
});

await step('学年を 5年にしても 入口は出る。SANMON タブの CAT-WARS は今までどおり', async () => {
  const { ctx, page, errors } = await open({ server: { modes: { kc_world: true, kc_book: true, catwars: true } } });
  await ready(page); await settled(page, 'open');
  await page.locator('#grade').selectOption('5');
  assert.equal(await card(page).count(), 1);
  await page.locator('#grade').selectOption('4');
  await page.getByRole('button', { name: 'SANMON' }).click();
  await page.getByTestId('catwars-entry').waitFor();
  assert.equal(await card(page).count(), 0, 'SANMON タブには出さない');
  assert.deepEqual(errors, [], errors.join(' | '));
  await ctx.close();
});

const TRIAL = [
  { app_id: 'gaisu', title: 'がい数の表し方と使い方', subject: '算数', grade: 4, url: 'https://syo4-gaisu.vercel.app' },
  { app_id: 'kokugo-craft', title: 'KOKUGO-CRAFT', subject: 'ゲーム', grade: 4, url: APP },
];

await step('体験の入口：出したときだけ大きいカード。4ねんの一覧には出さない', async () => {
  for (const size of ['ipad', 'pc', 'phone']) {
    const { ctx, page, errors } = await open({ size, named: false, hash: '#trial', server: { trial: TRIAL } });
    await page.getByTestId('trial-kokugo').waitFor({ timeout: 10000 });
    assert.equal(await page.locator(`a[href^="${APP}"]`).count(), 1);
    assert.match(await page.getByTestId('trial-kokugo').getAttribute('href'), /#trial/);
    assert.match(await page.textContent('body'), /がい数の表し方と使い方/);
    await noOverflow(page);
    await shot(page, `${size}-trial`);
    assert.deepEqual(errors, [], errors.join(' | '));
    await ctx.close();
  }
  const { ctx, page } = await open({ named: false, hash: '#trial', server: { trial: [TRIAL[0]] } });
  await page.waitForSelector('text=がい数の表し方と使い方', { timeout: 10000 });
  assert.equal(await page.getByTestId('trial-kokugo').count(), 0);
  assert.equal(await page.locator(`a[href^="${APP}"]`).count(), 0);
  await ctx.close();
});

await browser.close();
console.log(failed ? `\n${failed} 件 しっぱい` : '\nぜんぶ ok');
process.exit(failed ? 1 : 0);
