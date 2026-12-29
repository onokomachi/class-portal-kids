/**
 * KOKUGO-CRAFT（国語のブロック世界ゲーム）の入口（2026-12-29）。
 *
 * - 出すのは **学級で開いている子だけ**。アプリ全体の開け閉めは、もう読んでいる my_closed_apps（lib/useClosedApps.ts）で見る。
 *   アプリが apps 表に無い（サーバにまだ足していない）ときは「閉じていない」ように見えるので、
 *   もう読んでいる apps 表（lib/useRegisteredApps.ts）に ある ことも たしかめる。どちらも 通信は 増えない。
 * - モード（せかい kc_world・ことばの本 kc_book）は CAT-WARS と同じ読み方（lib/useCatwars.ts。サーバの sanmon_modes・30秒は使い回す）。
 *   読むのは 入口を出すときだけ（開いていない学級・名乗っていない子は 読まない）。
 * - せかいが閉じていても（平日モード・番号ごとの停止・通信が切れた）、ことばの本が開いていれば 入口は押せる。
 */
import { KOKUGO_APP_ID } from 'learning-app-kit/kokugo';
import { isModeOpen, modeLockMessage, type SanmonModes } from 'learning-app-kit/sanmon';

export function showKokugoEntry(
  apps: readonly { app_id: string }[], closed: ReadonlySet<string>, known: boolean,
): boolean {
  return known && !closed.has(KOKUGO_APP_ID) && apps.some((a) => a.app_id === KOKUGO_APP_ID);
}

/** open＝せかいに行ける／book＝せかいは閉じているが ことばの本は できる／locked＝どちらも閉じている */
export type KokugoEntry = { kind: 'open' } | { kind: 'book' | 'locked'; why: string };

export function kokugoEntry(modes: SanmonModes): KokugoEntry {
  const why = modeLockMessage(modes, 'kc_world');
  if (!why) return { kind: 'open' };
  return { kind: isModeOpen(modes, 'kc_book') ? 'book' : 'locked', why };
}
