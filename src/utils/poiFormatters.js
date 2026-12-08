// Shared POI metadata formatters for map popups and PoiDetailDrawer

const LEVEL_ZH = {
  university: '大專院校',
  high: '高中職',
  junior: '國中',
  primary: '國小',
};

export function formatOpeningHoursZh(hours, isZh = true) {
  if (!hours) return '';
  const raw = String(hours).trim();
  if (!raw) return '';
  if (/^24\/7$/i.test(raw)) {
    return isZh ? '24 小時全天營業' : 'Open 24 Hours';
  }
  if (!isZh) return raw;
  return raw
    .replace(/\bMo-Su\b/g, '每日')
    .replace(/\bMo-Fr\b/g, '週一至週五')
    .replace(/\bMo-Sa\b/g, '週一至週六')
    .replace(/\bSa-Su\b/g, '週末')
    .replace(/\bPH\b/g, '國定假日')
    .replace(/\boff\b/gi, '公休')
    .replace(/;\s*/g, ' / ');
}

export function formatStarsLabel(stars, isZh = true) {
  const n = Math.max(0, Math.min(5, Math.round(Number(stars) || 0)));
  if (!n) return '';
  const glyphs = '★'.repeat(n) + '☆'.repeat(5 - n);
  return isZh ? `${glyphs} ${n}星級` : `${glyphs} ${n}-Star`;
}

export function buildPoiPopupSummaryHtml(it, layerKey, bg, zhLabel, countyZh, escapeHtml) {
  const esc = escapeHtml || ((s) => String(s || ''));
  const headerBrand =
    it.brand && it.brand !== it.zh
      ? `<span style="display:inline-block;padding:0 5px;border-radius:999px;background:#f1f5f9;color:#334155;font-size:9.5px;font-weight:800;border:1px solid #cbd5e1;">${esc(it.brand)}</span>`
      : '';

  const chips = [];
  const pushChip = (txt, chipBg = '#f8fafc', chipFg = '#334155', chipBd = '#e2e8f0') => {
    if (!txt) return;
    chips.push(
      `<span style="display:inline-block;padding:1px 5px;border-radius:4px;background:${chipBg};color:${chipFg};border:1px solid ${chipBd};font-size:9.5px;font-weight:700;white-space:nowrap;">${esc(txt)}</span>`
    );
  };

  if (it.level) pushChip(LEVEL_ZH[it.level] || it.level, '#f5f3ff', '#6d28d9', '#ddd6fe');
  if (it.stars) pushChip(formatStarsLabel(it.stars, true), '#fffbeb', '#b45309', '#fde68a');
  if (it.rooms) pushChip(`${it.rooms} 間房`);
  if (it.levels) pushChip(`${it.levels} 樓`);
  if (it.cat) pushChip(it.cat, `${bg}14`, '#0f172a', `${bg}44`);
  if (it.network && it.network !== it.brand) pushChip(it.network, '#ecfdf5', '#047857', '#a7f3d0');
  if (it.veh) pushChip(it.veh, '#ecfdf5', '#047857', '#a7f3d0');
  if (it.kw) pushChip(`⚡ ${it.kw}`, '#ecfdf5', '#065f46', '#6ee7b7');
  if (it.cap) pushChip(`${it.cap} 席/格`);
  if (it.fee) pushChip(it.fee);
  if (it.elevM) pushChip(`海拔 ${it.elevM}m`, '#f0fdfa', '#0f766e', '#99f6e4');
  if (Array.isArray(it.fuels)) {
    it.fuels.slice(0, 4).forEach((f) => pushChip(f, '#fff7ed', '#c2410c', '#fed7aa'));
  }
  if (Array.isArray(it.sockets)) {
    it.sockets.slice(0, 4).forEach((s) => pushChip(s, '#ecfdf5', '#047857', '#a7f3d0'));
  }
  if (Array.isArray(it.tags)) {
    it.tags.slice(0, 4).forEach((t) => pushChip(t));
  }

  const lines = [];
  if (it.route && layerKey === 'traffic_cctv') {
    lines.push(`🛣 ${esc(it.route)}`);
  }
  if (it.hours) {
    lines.push(`🕒 ${esc(formatOpeningHoursZh(it.hours, true))}`);
  }
  if (it.address) {
    lines.push(`📍 ${esc(it.address)}`);
  }
  if (it.phone) {
    lines.push(`☎ ${esc(it.phone)}`);
  }

  return `<div style="min-width:210px;max-width:295px;">
    <div style="display:flex;align-items:center;justify-content:space-between;gap:5px;flex-wrap:wrap;margin-bottom:2px;">
      <span style="font-size:10.5px;font-weight:800;color:${bg};">${esc(zhLabel)}${countyZh ? ` · ${esc(countyZh)}` : ''}</span>
      ${headerBrand}
    </div>
    <div style="font-size:13.5px;font-weight:800;color:#0f172a;line-height:1.25;">${esc(it.zh)}</div>
    ${it.en && it.en !== it.zh ? `<div style="font-size:11px;color:#64748b;margin-top:1px;">${esc(it.en)}</div>` : ''}
    ${chips.length ? `<div style="display:flex;flex-wrap:wrap;gap:3px;margin-top:5px;">${chips.slice(0, 7).join('')}</div>` : ''}
    ${lines.length ? `<div style="font-size:11px;color:#334155;margin-top:5px;display:flex;flex-direction:column;gap:2px;line-height:1.35;">${lines.map((l) => `<div>${l}</div>`).join('')}</div>` : ''}
  </div>`;
}
