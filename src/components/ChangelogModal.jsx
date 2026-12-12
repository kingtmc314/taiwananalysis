import { useState } from 'react';
import { BookOpen, Database, History, X } from 'lucide-react';
import {
  APP_RELEASE_DATE,
  APP_VERSION,
  CHANGELOG_RELEASES,
  DATA_SOURCES_CATALOG,
} from '../data/changelogData';

export default function ChangelogModal({
  lang,
  isOpen,
  initialTab = 'changelog',
  liveUpdatedAt,
  onClose,
}) {
  const isZh = lang === 'zh';
  const [tab, setTab] = useState(initialTab);

  if (!isOpen) return null;

  return (
    <div className="changelog-backdrop" onClick={onClose}>
      <div className="changelog-modal" onClick={(e) => e.stopPropagation()}>
        <div className="changelog-header">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
            <div>
              <div style={{ fontSize: 11, fontWeight: 700, color: '#0c6478' }}>
                {isZh ? '台脈通 TW Pulse' : 'TW Pulse'} · {APP_VERSION} ({APP_RELEASE_DATE})
              </div>
              <h2 style={{ margin: '2px 0 0', fontSize: 17, fontWeight: 800 }}>
                {isZh ? '版本更新、五大領域說明與開放資料來源' : 'Release Notes, 5-Domain Guide & Data Sources'}
              </h2>
            </div>
            <button type="button" className="btn btn-sm" onClick={onClose} style={{ padding: '4px 6px' }}>
              <X size={15} />
            </button>
          </div>

          <div style={{ display: 'flex', gap: 6, marginTop: 10, flexWrap: 'wrap' }}>
            <button
              type="button"
              className={`pill-btn ${tab === 'changelog' ? 'active' : ''}`}
              onClick={() => setTab('changelog')}
            >
              <History size={12} />
              <span>{isZh ? '版本日誌' : 'Changelog'}</span>
            </button>
            <button
              type="button"
              className={`pill-btn ${tab === 'guide' ? 'active' : ''}`}
              onClick={() => setTab('guide')}
            >
              <BookOpen size={12} />
              <span>{isZh ? '快速上手' : 'Quick Guide'}</span>
            </button>
            <button
              type="button"
              className={`pill-btn ${tab === 'sources' ? 'active' : ''}`}
              onClick={() => setTab('sources')}
            >
              <Database size={12} />
              <span>{isZh ? '開放資料來源' : 'Data Sources'}</span>
            </button>
          </div>
        </div>

        <div className="changelog-body">
          {tab === 'changelog' &&
            CHANGELOG_RELEASES.map((rel) => (
              <div key={rel.version} className="changelog-timeline-card">
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                  <span
                    style={{
                      background: '#ecfeff',
                      color: '#0c6478',
                      border: '1px solid #99f6e4',
                      padding: '2px 9px',
                      borderRadius: 999,
                      fontSize: 11.5,
                      fontWeight: 800,
                    }}
                  >
                    {rel.version}
                  </span>
                  <span style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{rel.date}</span>
                </div>
                <div style={{ fontSize: 14, fontWeight: 700, marginBottom: 8 }}>
                  {isZh ? rel.title_zh : rel.title_en}
                </div>
                <ul style={{ margin: 0, paddingLeft: 18, fontSize: 12.5, color: 'var(--text-secondary)', lineHeight: 1.65 }}>
                  {(isZh ? rel.highlights_zh : rel.highlights_en).map((h, i) => (
                    <li key={i}>{h}</li>
                  ))}
                </ul>
              </div>
            ))}

          {tab === 'guide' && (
            <div className="changelog-timeline-card" style={{ fontSize: 12.5, lineHeight: 1.7, color: 'var(--text-secondary)' }}>
              <h3 style={{ margin: '0 0 8px', fontSize: 14, color: 'var(--text-primary)' }}>
                {isZh ? '台脈通五大領域架構與跨裝置互動指引' : 'TW Pulse 5-Domain Workflow & Cross-Device Guide'}
              </h3>
              <ul style={{ margin: 0, paddingLeft: 18 }}>
                <li>
                  {isZh
                    ? '清爽單行頂欄：整合「互動地圖」、「即時服務」與「數據中心」三大模式，可隨時點擊左上角選單鈕收合左側欄，享受全螢幕空間瀏覽。'
                    : 'Single-Row Chrome: Switch between Interactive Map, Live Service Hub, and Insights Studio; collapse the left explorer panel anytime on desktop.'}
                </li>
                <li>
                  {isZh
                    ? '五大領域 64 圖層與 15 大看板：所有交通軌道、公車國道、36 條活動斷層、地質圖、商圈美食、醫療教育一應俱全，並支援桌機／平板／手機一鍵開啟。'
                    : '5 Domains & 15 Live Services: Access all 64 map overlays, multimodal routing, 36 active faults, geology, and civic hubs via the Visual Service Hub.'}
                </li>
                <li>
                  {isZh
                    ? '雙階段地圖卡片與智慧圖例：點擊地圖地標或斷層先顯示精簡氣泡，點按「詳情 ›」才開啟抽屜；手機版底部五鍵可快速切換地圖、圖層、服務、警報與分析。'
                    : '2-Stage Cards & Mobile Ready: Tapping map features opens compact popups first; mobile bottom 5-tab navigation reaches every feature effortlessly.'}
                </li>
              </ul>
            </div>
          )}

          {tab === 'sources' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {liveUpdatedAt && (
                <div style={{ fontSize: 11.5, color: '#0d9468', fontWeight: 700 }}>
                  {isZh ? '最近實時同步時間：' : 'Last Live Sync: '}
                  {new Date(liveUpdatedAt).toLocaleString()}
                </div>
              )}
              {DATA_SOURCES_CATALOG.map((src, idx) => (
                <div key={idx} className="changelog-timeline-card">
                  <div style={{ fontSize: 13.5, fontWeight: 700, marginBottom: 4 }}>
                    {isZh ? src.name_zh : src.name_en}
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.55 }}>
                    {isZh ? src.desc_zh : src.desc_en}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
