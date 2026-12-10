/**
 * 体験の入口（#trial）を、学級コードで名乗った端末で開いたときの画面（2026-12-10 先生と決めた）。
 *
 * 体験の URL からログインをやり直して、閉じた単元・ゲームの鍵や記録の送信をのがれる子がいたため、
 * 名乗りのある端末（この origin の localStorage に名乗りがある）では体験にしない（kit の `trialBlockedByStudent()`）。
 * ここは止めたことを伝えて、自分の SOL（ふつうのホーム）に もどすだけ。体験のアプリは出さない。
 * 先生の端末・説明会など、名乗っていない端末は今までどおり体験の入口（TrialHub）が開く。
 */
import { Home } from 'lucide-react';

export function TrialBlocked() {
  return (
    <div className="min-h-screen grid place-items-center p-6">
      <div role="dialog" aria-label="この たんまつでは たいけんは つかえない" data-testid="trial-blocked"
        className="max-w-sm w-full card ring-1 ring-amber-100 p-6 text-center">
        <div className="text-4xl leading-none" aria-hidden>🔒</div>
        <p className="font-black text-ink text-lg mt-3">この たんまつでは たいけんは つかえないよ</p>
        <p className="text-sm text-slate-600 mt-2 leading-relaxed">
          がっきゅうコードを いれた たんまつだよ。じぶんの SOL で あそんでね。
        </p>
        {/* #trial は kit が URL から消してある。読みなおすと ふつうのホーム（名乗りはそのまま） */}
        <button type="button" data-testid="trial-blocked-home" onClick={() => window.location.replace('/')}
          className="tap mt-5 w-full rounded-2xl px-5 py-3.5 font-black text-base bg-sky-600 text-white inline-flex items-center justify-center gap-2">
          <Home size={18} /> じぶんの SOL に もどる
        </button>
      </div>
    </div>
  );
}
