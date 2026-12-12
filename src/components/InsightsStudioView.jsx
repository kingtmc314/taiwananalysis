import { BarChart3, GitCompareArrows, Map as MapIcon, Sparkles } from 'lucide-react';
import AnalyticsView from './AnalyticsView';
import ComparisonView from './ComparisonView';
import SmartFinderView from './SmartFinderView';

const STUDIO_TABS = [
  { id: 'analytics', zh: '縣市總覽表', en: '22-County Overview', icon: BarChart3 },
  { id: 'compare', zh: '跨區多維比較', en: 'County Compare', icon: GitCompareArrows },
  { id: 'finder', zh: '智慧宜居配對', en: 'Livability Finder', icon: Sparkles },
];

export default function InsightsStudioView({
  lang,
  activeTab,
  onChangeTab,
  onBackToMap,
  regions,
  enrichedCounties,
  compareIds,
  setCompareIds,
  onInspectOnMap,
}) {
  const isZh = lang === 'zh';

  return (
    <div className="insights-studio">
      <div className="insights-studio-header">
        <div className="insights-tab-bar" role="tablist" aria-label="Insights Views">
          {STUDIO_TABS.map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={active}
                className={`insights-tab-btn ${active ? 'active' : ''}`}
                onClick={() => onChangeTab?.(t.id)}
              >
                <Icon size={14} />
                <span>{isZh ? t.zh : t.en}</span>
              </button>
            );
          })}
        </div>

        <button type="button" className="btn btn-sm" onClick={onBackToMap}>
          <MapIcon size={13} color="var(--accent-primary)" />
          <span>{isZh ? '返回互動地圖' : 'Back to Map'}</span>
        </button>
      </div>

      {activeTab === 'analytics' && (
        <AnalyticsView
          lang={lang}
          regions={regions}
          enrichedCounties={enrichedCounties}
          onInspectOnMap={onInspectOnMap}
        />
      )}

      {activeTab === 'compare' && (
        <ComparisonView
          lang={lang}
          enrichedCounties={enrichedCounties}
          compareIds={compareIds}
          setCompareIds={setCompareIds}
          onInspectOnMap={onInspectOnMap}
        />
      )}

      {activeTab === 'finder' && (
        <SmartFinderView
          lang={lang}
          enrichedCounties={enrichedCounties}
          onInspectOnMap={onInspectOnMap}
          onCompareTop={(ids) => {
            setCompareIds(ids);
            onChangeTab?.('compare');
          }}
        />
      )}
    </div>
  );
}
