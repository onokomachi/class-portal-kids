/**
 * 先生がまだ開いていない単元（PRISM の SOL タブで学級ごとに決める。2026-10-26）。
 *
 * 閉じた単元は「たんげんを えらぶ」で 🔒 にし、「きょうの ふくしゅう」にも出さない（押しても アプリの中で止まるため）。
 * アプリ側でも kit の JoinGate が止めるので、ここは「押す前に分かる」ための表示。
 * SOL にもどってきたときに読みなおす（先生が授業中に開けたとき）。
 *
 * **読めないとき（2026-12-10。kit の openCache）**：kit が、きょう読めた一覧を使う。それも無ければ（`closed` が null）、
 * どの単元も「閉じている」ことにして「つうしんが うまく いかないよ」を出し、間をのばしながら 自動でやり直す
 * （以前は読めないと何も閉じなかった＝通信障害のときに、閉じた単元が開いて見えた）。
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchClosedAppsDetail, peekClosedApps } from 'learning-app-kit/sync';
import { portalConfig } from './portal';

const NONE: ReadonlySet<string> = new Set();

/** 分からないとき：どの単元も「閉じている」 */
class AllClosed extends Set<string> {
  override has(): boolean { return true; }
}
const ALL: ReadonlySet<string> = new AllClosed();

export interface ClosedAppsState {
  closed: ReadonlySet<string>;
  /** 読めず、きょうの覚えも無い（closed は「ぜんぶ閉じている」） */
  unavailable: boolean;
  /** 「もういちど ためす」：覚えも やり直しの間も 無視して読む */
  retry: () => void;
}

export function useClosedAppsState(studentId: string | null): ClosedAppsState {
  const [state, setState] = useState<{ closed: ReadonlySet<string>; unavailable: boolean }>(() => {
    const p = studentId ? peekClosedApps(studentId) : null;
    return { closed: p ?? NONE, unavailable: false };
  });
  const loadRef = useRef<(force?: boolean) => void>(() => {});

  useEffect(() => {
    if (!studentId) { setState({ closed: NONE, unavailable: false }); loadRef.current = () => {}; return; }
    let alive = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const load = (force = false) => {
      if (timer) { clearTimeout(timer); timer = undefined; }
      void fetchClosedAppsDetail(portalConfig, studentId, { force }).then((r) => {
        if (!alive) return;
        if (r.closed) { setState({ closed: r.closed, unavailable: false }); return; }
        setState({ closed: ALL, unavailable: true });
        timer = setTimeout(() => load(), Math.max(1000, r.retryInMs));
      });
    };
    loadRef.current = load;
    load();
    const onVis = () => { if (!document.hidden) load(); };
    document.addEventListener('visibilitychange', onVis);
    return () => { alive = false; if (timer) clearTimeout(timer); document.removeEventListener('visibilitychange', onVis); };
  }, [studentId]);

  const retry = useCallback(() => loadRef.current(true), []);
  return { closed: state.closed, unavailable: state.unavailable, retry };
}

export function useClosedApps(studentId: string | null): ReadonlySet<string> {
  return useClosedAppsState(studentId).closed;
}
