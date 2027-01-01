/**
 * 体験の入口（https://class-portal-kids.vercel.app/#trial。2026-11-07 先生と決めた）。
 *
 * 学級コードを持っていない人（紹介したい先生・保護者・ほかの学級）に配るリンク。
 * 名乗りは聞かない。PRISM の管理タブで「体験に出す」にしたアプリだけを学年ごとに並べ、
 * 押すとそのアプリを #trial 付きで開く（アプリの中は体験版：答えは送らない・使える画面は PRISM の設定）。
 * 並びはサーバの trial_apps（SANMON → 学年 → 算数・国語・外国語活動 → 年間の順。apps.year_order）。
 * SANMON だけは いちばん上に、SANMON タブと同じ 緑と金の大きなカードで出す（2026-11-08 先生と決めた）。
 * CAT-WARS は、先生が PRISM の管理タブで「体験に出す」にしたとき（サーバの trial_apps が返したとき）だけ、SANMON のカードの下に
 * 同じ緑と金のカードで出す（2026-11-16 CW-5c。学年の並びには入れない。lib/solApps.ts）。
 * ムシカードバトル（teamcard）も、サーバの trial_apps が返したときだけ、CAT-WARS のカードの下に
 * 虫と森の 黄緑と琥珀のカードで出す（2026-12-12 先生の依頼。学年の並びには入れない。絵は作らず絵文字と CSS）。
 * KOKUGO-CRAFT（国語のゲーム）も、サーバの trial_apps が返したときだけ、その下に 空色と紫のカードで出す（2026-12-29。学年の並びには入れない）。
 */
import { useEffect, useMemo, useState } from 'react';
import { ChevronRight, ExternalLink, Loader2, Sparkles, Swords } from 'lucide-react';
import { fetchTrialApps, buildTrialUrl, endTrial, retryDelayMs, type TrialAppEntry } from 'learning-app-kit/sync';
import { KOKUGO_APP_ID } from 'learning-app-kit/kokugo';
import { portalConfig } from '../lib/portal';
import { onSol } from '../lib/solApps';
import { CardTitle, SubjectTag } from './kidsUi';

export function TrialHub() {
  const [apps, setApps] = useState<TrialAppEntry[] | null>(null);
  const [failed, setFailed] = useState(false);

  // 読めなかったら（きょう読めた一覧も無い）、間をのばしながら 自動でやり直す（5秒→10秒…最大2分。kit の retryDelayMs）
  useEffect(() => {
    let alive = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let n = 0;
    const load = () => {
      void fetchTrialApps(portalConfig).then((r) => {
        if (!alive) return;
        if (r) { setApps(r); setFailed(false); return; }
        setFailed(true);
        timer = setTimeout(load, retryDelayMs(++n));
      });
    };
    load();
    return () => { alive = false; if (timer) clearTimeout(timer); };
  }, []);

  const sanmon = apps?.find((a) => a.appId === 'sanmon') ?? null;
  const catwars = apps?.find((a) => a.appId === 'catwars') ?? null;
  const teamcard = apps?.find((a) => a.appId === 'teamcard') ?? null;
  const kokugo = apps?.find((a) => a.appId === KOKUGO_APP_ID) ?? null;
  const byGrade = useMemo(() => {
    const m = new Map<number, TrialAppEntry[]>();
    for (const a of apps ?? []) {
      // SANMON・CAT-WARS・ムシカードバトル・KOKUGO-CRAFT は 上の大きなカードで出す。ほかの「SOL に出さない」アプリは 体験の入口にも出さない（lib/solApps.ts）
      if (a.appId === 'sanmon' || a.appId === 'catwars' || a.appId === 'teamcard' || a.appId === KOKUGO_APP_ID || !onSol(a.appId)) continue;
      const g = a.grade ?? 0;
      m.set(g, [...(m.get(g) ?? []), a]);
    }
    return [...m.entries()].sort((a, b) => a[0] - b[0]);
  }, [apps]);

  return (
    <div className="min-h-screen">
      <header className="sol-header">
        <div className="max-w-2xl mx-auto px-5 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <img src="/sol-mark.jpg" alt="SOL" width={36} height={36} className="w-9 h-9 object-cover" />
            <div>
              <h1 className="sol-word sol-glow text-xl leading-tight">SOL</h1>
              <p className="text-[11px] text-mute">たいけんばん</p>
            </div>
          </div>
          <button onClick={endTrial}
            className="tap rounded-xl ring-1 ring-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-black text-mute hover:text-sky-600">
            たいけんを おわる
          </button>
        </div>
      </header>

      <main className="max-w-2xl mx-auto px-5 py-6 space-y-6">
        <section className="card ring-1 ring-amber-100 p-5">
          <h2 className="flex items-center gap-1.5 font-black hologram text-lg"><Sparkles size={18} className="text-amber-400" />たいけんしてみよう</h2>
          <p className="text-sm text-slate-600 mt-2 leading-relaxed">
            がっきゅうコードが なくても ためせるよ。たいけんでは きろくは のこらないし、つかえない ところも あるよ。
          </p>
        </section>

        {!apps && !failed && <div className="py-10 grid place-items-center"><Loader2 className="animate-spin text-mute" /></div>}
        {failed && <p role="status" data-testid="trial-failed" className="text-sm text-rose-600 text-center">つうしんが うまく いかないよ。すこし まってね。つながったら じどうで ひらくよ。</p>}
        {apps && apps.length === 0 && <p className="text-sm text-mute text-center">いまは たいけんできる アプリが ないよ。</p>}

        {sanmon && (
          <div className="theme-sanmon">
            <a href={buildTrialUrl(sanmon.url)}
              className="tap block hud rounded-3xl p-6 relative overflow-hidden" aria-label="SANMON:04 を たいけんする">
              <div className="absolute -right-12 -top-12 w-56 h-56 rounded-full bg-emerald-500/25 blur-3xl pointer-events-none" />
              <div className="absolute -left-10 -bottom-14 w-48 h-48 rounded-full bg-amber-400/15 blur-3xl pointer-events-none" />
              <p className="text-[11px] font-black tracking-[0.3em] text-emerald-300/80">GAME ・ 4ねん さんすう</p>
              <p className="hologram text-4xl sm:text-5xl font-black italic leading-tight mt-1">SANMON:04</p>
              <p className="text-xs text-emerald-100/80 mt-2 leading-relaxed">
                モンスターと いっしょに 4ねんの さんすうを ぼうけんしよう。もんだいに せいかいすると たたかえるよ。
              </p>
              <span className="mt-5 flex w-full items-center justify-center gap-2 rounded-2xl px-5 py-4 font-black text-lg bg-gradient-to-r from-emerald-500 to-amber-400 text-black shadow-[0_0_24px_rgba(52,211,153,0.55)]">
                <Swords size={22} /> <span className="whitespace-nowrap">たいけんする</span> <ChevronRight size={22} />
              </span>
            </a>
          </div>
        )}

        {catwars && (
          <div className="theme-sanmon">
            <a href={buildTrialUrl(catwars.url)} data-testid="trial-catwars"
              className="tap block hud rounded-3xl p-5 relative overflow-hidden" aria-label="CAT-WARS を たいけんする">
              <div className="absolute -right-10 -top-12 w-48 h-48 rounded-full bg-sky-500/20 blur-3xl pointer-events-none" />
              <div className="flex items-center gap-3">
                <span className="catwars-cat shrink-0" aria-hidden>🐱</span>
                <div className="min-w-0">
                  <p className="text-[11px] font-black tracking-[0.3em] text-emerald-300/80">GAME ・ 4ねん さんすう</p>
                  <p className="catwars-word text-3xl sm:text-4xl font-black italic leading-tight">CAT-WARS</p>
                </div>
              </div>
              <p className="text-xs text-emerald-100/80 mt-2 leading-relaxed">
                問題を といて ネコ軍団を 出そう。基地を きずいて、てきの 基地を せめるよ。
              </p>
              <span className="mt-4 flex w-full items-center justify-center gap-2 rounded-2xl px-5 py-3 font-black text-base bg-gradient-to-r from-sky-400 to-amber-400 text-black shadow-[0_0_20px_rgba(56,189,248,0.45)]">
                <span className="whitespace-nowrap">たいけんする</span> <ChevronRight size={20} />
              </span>
            </a>
          </div>
        )}

        {teamcard && (
          <div className="theme-teamcard">
            <a href={buildTrialUrl(teamcard.url)} data-testid="trial-teamcard"
              className="tap block hud rounded-3xl p-5 relative overflow-hidden" aria-label="ムシカードバトル を たいけんする">
              <div className="absolute -right-10 -top-12 w-52 h-52 rounded-full bg-lime-400/20 blur-3xl pointer-events-none" />
              <div className="absolute -left-10 -bottom-14 w-44 h-44 rounded-full bg-amber-500/20 blur-3xl pointer-events-none" />
              <div className="flex items-center gap-3">
                <span className="teamcard-bug shrink-0" aria-hidden>🪲</span>
                <div className="min-w-0">
                  <p className="text-[11px] font-black tracking-[0.3em] text-lime-300/80">GAME ・ 4ねん さんすう</p>
                  <p className="teamcard-word text-2xl sm:text-4xl font-black leading-tight">ムシカードバトル</p>
                </div>
              </div>
              <p className="text-xs text-lime-100/80 mt-2 leading-relaxed">
                むしを あつめて カードで たたかおう。もんだいを とくと カードの ちからが でるよ。
              </p>
              <p className="mt-2 text-lg tracking-[0.5em] opacity-80" aria-hidden>🌲🦋🐞🪲🌲</p>
              <span className="mt-3 flex w-full items-center justify-center gap-2 rounded-2xl px-5 py-3 font-black text-base bg-gradient-to-r from-lime-400 to-amber-400 text-black shadow-[0_0_20px_rgba(163,230,53,0.45)]">
                <span className="whitespace-nowrap">たいけんする</span> <ChevronRight size={20} />
              </span>
            </a>
          </div>
        )}

        {kokugo && (
          <div className="theme-kokugo">
            <a href={buildTrialUrl(kokugo.url)} data-testid="trial-kokugo"
              className="tap block hud rounded-3xl p-5 relative overflow-hidden" aria-label="KOKUGO-CRAFT を たいけんする">
              <div className="absolute -right-10 -top-12 w-52 h-52 rounded-full bg-violet-500/20 blur-3xl pointer-events-none" />
              <div className="flex items-center gap-3">
                <span className="kokugo-book shrink-0" aria-hidden>📖</span>
                <div className="min-w-0">
                  <p className="text-[11px] font-black tracking-[0.3em] text-sky-300/80">GAME ・ こくご</p>
                  <p className="kokugo-word text-2xl sm:text-4xl font-black italic leading-tight whitespace-nowrap">KOKUGO-CRAFT</p>
                </div>
              </div>
              <p className="text-xs text-sky-100/80 mt-2 leading-relaxed">
                ことばの本で 国語の 問題を といて、ブロックの 世界を ぼうけんしよう。
              </p>
              <span className="mt-4 flex w-full items-center justify-center gap-2 rounded-2xl px-5 py-3 font-black text-base bg-gradient-to-r from-sky-400 to-violet-400 text-black shadow-[0_0_20px_rgba(167,139,250,0.45)]">
                <span className="whitespace-nowrap">たいけんする</span> <ChevronRight size={20} />
              </span>
            </a>
          </div>
        )}

        {byGrade.map(([g, list]) => (
          <section key={g}>
            <CardTitle>{g ? `${g}ねん` : 'そのほか'}</CardTitle>
            <div className="grid gap-2">
              {list.map((a) => (
                <a key={a.appId} href={buildTrialUrl(a.url)}
                  className="tap card flex items-center gap-3 p-4 ring-1 ring-slate-100 hover:ring-sky-300">
                  {a.subject && <SubjectTag subject={a.subject} />}
                  <span className="min-w-0 flex-1 font-black text-ink text-sm truncate">{a.title}</span>
                  <ExternalLink size={16} className="shrink-0 text-slate-400" />
                </a>
              ))}
            </div>
          </section>
        ))}
      </main>
    </div>
  );
}
