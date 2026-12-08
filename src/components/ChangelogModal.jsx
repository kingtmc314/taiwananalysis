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
              <div style={{ fontSize: 11, fontWeight: 700, color: '#0b5cab' }}>
                TW InfoMap Pro · {APP_VERSION} ({APP_RELEASE_DATE})
              </div>
              <h2 style={{ margin: '2px 0 0', fontSize: 17, fontWeight: 800 }}>
                {isZh ? '版本更新、圖層說明與開放資料來源' : 'Release Notes, Guide & Open Data Sources'}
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
                      background: '#eff6ff',
                      color: '#0b5cab',
                      border: '1px solid #bfdbfe',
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
                {isZh ? '雙階段地圖互動與多運具查詢' : '2-Stage Map Cards & Multimodal Tools'}
              </h3>
              <ul style={{ margin: 0, paddingLeft: 18 }}>
                <li>
                  {isZh
                    ? '乾淨開局：初次進入地圖不預載雜亂圖層，可於左側「情境模式」一鍵開啟防災天氣、雙鐵捷運、國道路況或觀光夜市，亦可一鍵「清空圖層」。'
                    : 'Clean Start: Map opens with zero clutter; enable layers via Scenario Presets or clear all in 1 tap.'}
                </li>
                <li>
                  {isZh
                    ? '雙階段卡片：點擊任何地標、震央、車站或 YouBike 站點，會先彈出精簡資訊氣泡；按下「詳情 ›」才會展開側邊完整抽屜面板。'
                    : '2-Stage UX: Tapping any pin opens a compact Leaflet popup first; click "Details ›" to open the full detail drawer.'}
                </li>
                <li>
                  {isZh
                    ? '手機友善：頂部 KPI 列保留最核心 5 項實時指標，底部 5 鍵導覽列可一鍵切換「地圖 / 圖層 / 新聞 / 路線 / 分析」。'
                    : 'Mobile Ready: Core 5 KPI chips and 5-tab bottom navigation bar for fast thumb switching.'}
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
