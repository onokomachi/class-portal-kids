/**
 * 子ども用ハブ。
 *
 * ここで1回だけ学級コードを入れれば、そこから飛んだ各単元アプリに
 * 名乗りが引きつがれる（単元アプリは別ドメインなので localStorage を共有できない）。
 *
 * 氏名はどこにも無い。サーバにあるのは「この学級の何番か」だけ。
 */
import { useEffect, useMemo, useState } from 'react';
import { getStudent, clearStudent, loadPortalConfig, type StudentIdentity } from 'learning-app-kit/sync';
import { UnlockPrompt, usePortalConfig } from 'learning-app-kit/react';
import { listGrades } from 'learning-app-kit/catalog';
import { isConfigured, portalConfig } from './lib/portal';
import { useProgress, toDueItems, toUnitProgress } from './lib/useProgress';
import {
  useActivity, useSkillTotals, toEffort, toStrengths, toNextSteps, toSelfCompare,
  toTrend, toUnitAbility, toHardSkills, useTests, toTestSeries,
} from './lib/useMine';
import { useTrials, toStairs } from './lib/useTrials';
import { useSanmon } from './lib/useSanmon';
import { useClosedAppsState } from './lib/useClosedApps';
import { useRegisteredApps } from './lib/useRegisteredApps';
import { Join } from './components/Join';
import { Hub, type HubTab } from './components/Hub';
import { SanmonTab } from './components/SanmonTab';
import { KokugoCard } from './components/KokugoCard';
import { showKokugoEntry } from './lib/useKokugo';
import { Mine } from './components/Mine';

/** 学年は端末に覚えさせる。1人1台なので毎回選ばせない。 */
const GRADE_KEY = 'kids_grade_v1';
function savedGrade(fallback: number): number {
  try {
    const v = Number(localStorage.getItem(GRADE_KEY));
    return Number.isFinite(v) && v > 0 ? v : fallback;
  } catch {
    return fallback;
  }
}

export default function App() {
  const [student, setStudent] = useState<StudentIdentity | null>(() => getStudent());
  // 名乗っていない子には、まず入力画面を出す。ただし「あとで」で飛ばせる
  const [showJoin, setShowJoin] = useState(() => getStudent() === null);
  // PRISM の管理タブの「ログイン必須」（portal_settings.require_join）。入っていれば「あとで」を出さず、名乗るまで先へ進めない。
  // 読めないとき・まだ読んでいないときは前に読めた値（それも無ければ止めない）。アプリにもどったときにも読みなおす
  const portalCfg = usePortalConfig();
  useEffect(() => {
    if (!isConfigured) return;
    void loadPortalConfig(portalConfig);
    const onVis = () => { if (!document.hidden) void loadPortalConfig(portalConfig); };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);
  const mustJoin = !!portalCfg?.requireJoin && !student;
  const grades = useMemo(() => listGrades(), []);
  const [grade, setGrade] = useState(() => savedGrade(grades[0] ?? 4));

  const [tab, setTab] = useState<HubTab>('home');
  // 番号を変えるときは先生のパスワード（なりすまし・ぬけて戻る のいたずらを防ぐ）
  const [unlocking, setUnlocking] = useState(false);
  const { rows, loading, reload } = useProgress(student?.studentId ?? null);
  const activity = useActivity(student?.studentId ?? null);
  // 先生がまだ開いていない単元（PRISM の SOL タブ）は、ふくしゅうに出さない・単元の一覧では 🔒
  const { closed: closedApps, unavailable: accessUnavailable, known: accessKnown, retry: retryAccess } = useClosedAppsState(student?.studentId ?? null);
  const due = useMemo(() => toDueItems((rows ?? []).filter((r) => !closedApps.has(r.app_id))), [rows, closedApps]);
  // kit のカタログに まだ載っていない単元は、サーバの apps 表から補う（kit の版が古くても、先生が開いた単元が出る）
  const registeredApps = useRegisteredApps();
  const units = useMemo(() => toUnitProgress(rows ?? [], grade, Date.now(), registeredApps), [rows, grade, registeredApps]);
  const effort = useMemo(() => toEffort(activity.rows), [activity.rows]);
  const strengths = useMemo(() => toStrengths(rows ?? []), [rows]);
  const next = useMemo(() => toNextSteps(rows ?? []), [rows]);
  const compare = useMemo(() => toSelfCompare(activity.rows), [activity.rows]);
  const totals = useSkillTotals(student?.studentId ?? null);
  const trend = useMemo(() => toTrend(activity.rows), [activity.rows]);
  const ability = useMemo(() => toUnitAbility(totals.rows, grade), [totals.rows, grade]);
  const hard = useMemo(() => toHardSkills(totals.rows), [totals.rows]);
  const testRows = useTests(student?.studentId ?? null);
  const tests = useMemo(() => toTestSeries(testRows.rows, grade), [testRows.rows, grade]);
  const trialRows = useTrials(student?.studentId ?? null);
  const stairs = useMemo(() => toStairs(trialRows.rows, grade), [trialRows.rows, grade]);
  const sanmon = useSanmon(student?.studentId ?? null);

  useEffect(() => {
    try { localStorage.setItem(GRADE_KEY, String(grade)); } catch { /* 保存できなくても動く */ }
  }, [grade]);
  // SANMON タブは4年のときだけ
  useEffect(() => { if (grade !== 4 && tab === 'sanmon') setTab('home'); }, [grade, tab]);

  if (!isConfigured) {
    return (
      <div className="min-h-screen grid place-items-center p-6">
        <div className="max-w-sm card ring-1 ring-slate-100 p-6 text-center">
          <p className="font-black text-ink">まだ せっていが すんでいません</p>
          <p className="text-sm text-slate-500 mt-2">せんせいに おしえてね</p>
        </div>
      </div>
    );
  }

  if (showJoin || mustJoin) {
    return (
      <Join
        onDone={(s) => { setStudent(s); setShowJoin(false); }}
        onSkip={mustJoin ? undefined : () => setShowJoin(false)}
      />
    );
  }

  return (
    <>
      {grades.length > 1 && (
        <div className="bg-white/60 border-b border-slate-100">
          <div className="max-w-2xl mx-auto px-5 py-2 flex items-center gap-2">
            <label htmlFor="grade" className="text-[11px] font-bold text-slate-500">がくねん</label>
            <select id="grade" value={grade} onChange={(e) => setGrade(Number(e.target.value))}
              className="rounded-lg ring-1 ring-slate-200 bg-white px-2 py-1 text-xs font-bold">
              {grades.map((g) => <option key={g} value={g}>{g}年</option>)}
            </select>
          </div>
        </div>
      )}
      <Hub
        student={student}
        due={due}
        units={units}
        closedApps={closedApps}
        accessUnavailable={accessUnavailable}
        onRetryAccess={retryAccess}
        kokugo={student && showKokugoEntry(registeredApps, closedApps, accessKnown) ? <KokugoCard student={student} /> : null}
        loading={loading || activity.loading}
        onReload={() => { void reload(); void activity.reload(); void totals.reload(); void testRows.reload(); void trialRows.reload(); void sanmon.reload(); }}
        sanmon={grade === 4
          ? <SanmonTab student={student} status={sanmon.status} units={sanmon.units} onJoin={() => setShowJoin(true)} />
          : null}
        onJoin={() => setShowJoin(true)}
        onChangeStudent={() => setUnlocking(true)}
        tab={tab}
        onTab={setTab}
        mine={
          <Mine student={student} effort={effort} strengths={strengths} next={next}
            compare={compare} trend={trend} units={ability} hard={hard} tests={tests} stairs={stairs} />
        }
      />
      {unlocking && student && (
        <UnlockPrompt config={portalConfig} student={student} action="ばんごうを かえるの"
          onClose={() => setUnlocking(false)}
          onUnlocked={() => { setUnlocking(false); clearStudent(); setStudent(null); setTab('home'); setShowJoin(true); }} />
      )}
    </>
  );
}
