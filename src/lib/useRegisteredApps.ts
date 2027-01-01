/**
 * kit のカタログに まだ載っていない単元を、サーバの `apps` 表から補う（2026-12-04）。
 *
 * 単元の一覧は kit のカタログから作るので、kit の版が古いと、PRISM で開いた新しい単元が SOL に出なかった
 * （友情のかべ新聞：SOL の kit だけが古く、先生が開いても出なかった）。
 * `apps` 表（app_id・単元名・教科・学年・URL）は誰でも読めるので、カタログに無いものは ここから補う。
 * レベルごとの名前（カタログ）は無いが、一覧に出す・開く・取り組み具合（記録から数える）には要らない。
 * 読めないとき（ネットが切れている など）は何も足さない（今までどおりカタログだけ）。
 */
import { useEffect, useState } from 'react';
import type { AppCatalog } from 'learning-app-kit/catalog';
import { portalConfig } from './portal';

interface AppRow { app_id: string; title: string; subject: string; grade: number; url: string | null }

/** apps 表の1行を、一覧で使う最小限のカタログの形にする（レベルの辞書は空） */
export function toCatalogStub(r: AppRow): AppCatalog {
  return {
    app_id: r.app_id, title: r.title, subject: r.subject, grade: r.grade, url: r.url ?? undefined,
    generated_at: '', skill_count: 0, modules: [], misconceptions: [],
  };
}

export function useRegisteredApps(): AppCatalog[] {
  const [apps, setApps] = useState<AppCatalog[]>([]);
  useEffect(() => {
    const { supabaseUrl, supabaseKey } = portalConfig;
    if (!supabaseUrl || !supabaseKey) return;
    let alive = true;
    fetch(`${supabaseUrl}/rest/v1/apps?select=app_id,title,subject,grade,url`, {
      headers: { apikey: supabaseKey, Authorization: `Bearer ${supabaseKey}` },
    })
      .then((r) => (r.ok ? (r.json() as Promise<AppRow[]>) : []))
      .then((rows) => { if (alive && Array.isArray(rows)) setApps(rows.map(toCatalogStub)); })
      .catch(() => { /* 読めなくても カタログだけで動く */ });
    return () => { alive = false; };
  }, []);
  return apps;
}
