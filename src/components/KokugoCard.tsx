/**
 * ホームの KOKUGO-CRAFT の入口（2026-12-29）。作りは CAT-WARS の入口（CatwarsCard.tsx）と同じ。
 *
 * - 出す・出さないは 呼ぶ側（lib/useKokugo.ts の showKokugoEntry）。ここは モードの 出し分けだけ。
 * - せかいが 開いている：名乗り（#c=&n=）を付けて アプリを開く。
 * - せかいは 閉じていて ことばの本は 開いている：押せる。わけと「ことばの本は できるよ」を 書く。
 * - どちらも 閉じている：🔒。押すと わけが出る。
 */
import { useState } from 'react';
import { ChevronRight, Lock } from 'lucide-react';
import { buildHandoffUrl, type StudentIdentity } from 'learning-app-kit/sync';
import { KOKUGO_URL } from 'learning-app-kit/kokugo';
import { useCatwarsModes } from '../lib/useCatwars';
import { kokugoEntry } from '../lib/useKokugo';

export function KokugoCard({ student }: { student: StudentIdentity }) {
  // ゲームのモードは 1つの返り（sanmon_modes）に ぜんぶ入っている
  const modes = useCatwarsModes(student.studentId);
  const [why, setWhy] = useState(false);
  const loading = modes === 'loading';
  const entry = modes === 'loading' || modes === 'offline' ? null : kokugoEntry(modes);
  const locked = entry?.kind === 'locked' ? entry.why : null;

  const body = (
    <>
      <div className="absolute -left-10 -bottom-12 w-44 h-44 rounded-full bg-violet-500/15 blur-3xl pointer-events-none" />
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
          <span className="kokugo-book shrink-0" aria-hidden>📖</span>
          <div className="min-w-0">
            <p className="text-[11px] font-black tracking-[0.3em] text-sky-300/80">GAME ・ こくご</p>
            <p className="kokugo-word text-lg sm:text-2xl font-black italic leading-tight whitespace-nowrap">KOKUGO-CRAFT</p>
          </div>
        </div>
        {loading ? (
          <span className="shrink-0 rounded-2xl px-4 py-2.5 font-black text-xs bg-white/10 text-sky-100/70">…</span>
        ) : locked ? (
          <span className="shrink-0 inline-flex items-center gap-1 rounded-2xl px-3 py-2.5 font-black text-xs sm:text-sm bg-white/10 text-sky-100/80 ring-1 ring-white/20 whitespace-nowrap">
            <Lock size={14} /> とじている
          </span>
        ) : (
          <span className="shrink-0 inline-flex items-center gap-1.5 rounded-2xl px-4 py-2.5 font-black text-sm whitespace-nowrap bg-gradient-to-r from-sky-400 to-violet-400 text-black shadow-[0_0_18px_rgba(167,139,250,0.45)]">
            いく <ChevronRight size={16} />
          </span>
        )}
      </div>
      {entry?.kind === 'book' ? (
        <p className="mt-3 text-xs font-bold text-amber-100 leading-relaxed flex items-start gap-1.5" data-testid="kokugo-why">
          <Lock size={14} className="text-amber-300 shrink-0 mt-0.5" />
          <span>
            せかいは とじているよ。{entry.why}
            {!entry.why.includes('ことばの本') && '（ことばの本は できるよ）'}
          </span>
        </p>
      ) : (
        <p className="mt-3 text-[11px] text-sky-100/70 leading-relaxed">ことばの本で 問題を といて、ブロックの 世界を ぼうけんしよう</p>
      )}
    </>
  );

  if (locked || loading) {
    return (
      <div className="theme-kokugo">
        <button type="button" data-testid="kokugo-entry" data-state={locked ? 'locked' : 'loading'}
          aria-label={locked ? 'KOKUGO-CRAFT（いまは とじている。おすと わけが でるよ）' : 'KOKUGO-CRAFT（よみこみちゅう）'}
          onClick={() => { if (locked) setWhy(true); }}
          className={`tap w-full text-left block hud rounded-3xl p-4 relative overflow-hidden ${locked ? 'opacity-80 grayscale-[35%]' : ''}`}>
          {body}
        </button>
        {locked && why && (
          <div role="status" className="mt-2 rounded-2xl px-4 py-3 bg-slate-900 ring-1 ring-amber-400/40 flex items-start gap-2">
            <Lock size={15} className="text-amber-300 shrink-0 mt-0.5" />
            <p className="flex-1 text-sm font-black text-amber-100 leading-relaxed" data-testid="kokugo-why">{locked}</p>
            <button type="button" onClick={() => setWhy(false)} className="tap text-[11px] text-sky-100/60 underline shrink-0">とじる</button>
          </div>
        )}
      </div>
    );
  }
  return (
    <div className="theme-kokugo">
      <a href={buildHandoffUrl(KOKUGO_URL, student.joinCode, student.number)} data-testid="kokugo-entry" data-state={entry?.kind ?? 'open'}
        className="tap block hud rounded-3xl p-4 relative overflow-hidden"
        aria-label={entry?.kind === 'book' ? 'KOKUGO-CRAFT の ことばの本を ひらく（せかいは とじている）' : 'KOKUGO-CRAFT を ひらく'}>
        {body}
      </a>
    </div>
  );
}
