/**
 * Modern minimalist geometric vector SVG map pin icons (Apple/Google Maps style).
 * Replaces traditional OS emoji pins with crisp, consistent, high-contrast vector glyphs.
 */

const SVG_GLYPHS = {
  earthquake:
    '<circle cx="12" cy="12" r="2.6" fill="currentColor"/><circle cx="12" cy="12" r="6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-dasharray="3 2"/><circle cx="12" cy="12" r="9.5" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.75"/>',
  accident:
    '<path d="M12 3.5L21 19H3L12 3.5Z" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linejoin="round"/><line x1="12" y1="9.5" x2="12" y2="13.5" stroke="currentColor" stroke-width="2.1" stroke-linecap="round"/><circle cx="12" cy="16.4" r="1.15" fill="currentColor"/>',
  congestion:
    '<path d="M5 12h14M14.5 7.5L19 12l-4.5 4.5M9.5 7.5L14 12l-4.5 4.5" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/>',
  roadworks:
    '<rect x="3.5" y="7" width="17" height="6" rx="1.6" fill="none" stroke="currentColor" stroke-width="2"/><line x1="7" y1="13" x2="7" y2="19.5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><line x1="17" y1="13" x2="17" y2="19.5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><line x1="9" y1="7" x2="11.5" y2="13" stroke="currentColor" stroke-width="1.8"/><line x1="14" y1="7" x2="16.5" y2="13" stroke="currentColor" stroke-width="1.8"/>',
  water:
    '<path d="M12 3.2C12 3.2 6.2 10.2 6.2 14.4a5.8 5.8 0 0 0 11.6 0C17.8 10.2 12 3.2 12 3.2Z" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linejoin="round"/><path d="M9.6 15.2a2.5 2.5 0 0 0 2.4 2" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
  reservoir:
    '<path d="M3 10.5c2 1.8 4 1.8 6 0s4-1.8 6 0 4 1.8 6 0M3 15.5c2 1.8 4 1.8 6 0s4-1.8 6 0 4 1.8 6 0" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M5 7h14" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>',
  power:
    '<path d="M13.2 2.8L5.8 13h5.4l-1.4 8.2L18.2 11h-5.4l.4-8.2Z" fill="currentColor"/>',
  news:
    '<rect x="4" y="4.5" width="16" height="15" rx="2.5" fill="none" stroke="currentColor" stroke-width="2"/><line x1="8" y1="9" x2="16" y2="9" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><line x1="8" y1="12.5" x2="14" y2="12.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><line x1="8" y1="15.8" x2="12" y2="15.8" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
  breaking:
    '<circle cx="12" cy="12" r="2.4" fill="currentColor"/><path d="M7.8 7.8a6 6 0 0 0 0 8.4M16.2 7.8a6 6 0 0 1 0 8.4M4.8 4.8a10.2 10.2 0 0 0 0 14.4M19.2 4.8a10.2 10.2 0 0 1 0 14.4" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/>',
  tunnel:
    '<path d="M4 19V11a8 8 0 0 1 16 0v8" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round"/><path d="M8.5 19v-6.5a3.5 3.5 0 0 1 7 0V19" fill="none" stroke="currentColor" stroke-width="1.9"/><line x1="2.5" y1="19" x2="21.5" y2="19" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  bridge:
    '<path d="M3 16h18M6.5 6.5v11.5M17.5 6.5v11.5M3 11.5c1.8 0 3.5-2.5 3.5-5M17.5 6.5c0 2.5 1.7 5 3.5 5M6.5 6.5c1.8 4.5 9.2 4.5 11 0" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
  highway:
    '<path d="M8 3.5L4.5 20.5M16 3.5l3.5 17M12 5v3M12 11v3M12 17v3" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round"/>',
  hospital:
    '<rect x="4" y="4" width="16" height="16" rx="3" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 8v8M8 12h8" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>',
  airport:
    '<path d="M12 3l2 6.5 6.5 2.5v2l-6.5-1.5V17l2.5 2v1.5L12 19.5 7.5 20.5V19l2.5-2v-4.5L3.5 14v-2L10 9.5 12 3Z" fill="currentColor"/>',
  port:
    '<circle cx="12" cy="5.5" r="2" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M12 7.5v12M8 11h8M5.5 14.5a6.5 6.5 0 0 0 13 0" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  youbike:
    '<circle cx="6.5" cy="16" r="3" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="17.5" cy="16" r="3" fill="none" stroke="currentColor" stroke-width="2"/><path d="M6.5 16L10 9h4l3.5 7M10 9l-1-2.5M14 9l1.5-2.5" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>',
  carpark:
    '<rect x="4.5" y="4" width="15" height="16" rx="2.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M9.5 16V8h3.2a2.5 2.5 0 0 1 0 5H9.5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>',
  peak:
    '<path d="M3 19L9.5 6l4.2 7.5 2.8-4.5L21 19H3Z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>',
  park:
    '<path d="M12 3l5.5 7.5h-3L18 16H6l3.5-5.5h-3L12 3Z" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"/><line x1="12" y1="16" x2="12" y2="21" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>',
  nightmarket:
    '<path d="M5 9l1.5-4h11L19 9M4 9h16v2.2a2 2 0 0 1-4 0 2 2 0 0 1-4 0 2 2 0 0 1-4 0 2 2 0 0 1-4 0V9ZM6 13.5V19h12v-5.5" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"/>',
  attraction:
    '<path d="M12 3l2.4 5.4L20 11l-5.6 2.6L12 19l-2.4-5.4L4 11l5.6-2.6L12 3Z" fill="currentColor"/>',
  university:
    '<path d="M3 10l9-4.5L21 10l-9 4.5L3 10ZM6.5 12v4.5c0 1.4 2.5 2.5 5.5 2.5s5.5-1.1 5.5-2.5V12" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>',
  fuel:
    '<rect x="5" y="4" width="9" height="16" rx="1.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M7.5 8h4M14 9l3.5 2.5V17a1.5 1.5 0 0 1-3 0v-4" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/>',
  alert:
    '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9ZM10.3 20a2 2 0 0 0 3.4 0" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
  cleared:
    '<path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>',
  notice:
    '<circle cx="12" cy="12" r="8.5" fill="none" stroke="currentColor" stroke-width="2"/><line x1="12" y1="10.5" x2="12" y2="16" stroke="currentColor" stroke-width="2.1" stroke-linecap="round"/><circle cx="12" cy="7.5" r="1.2" fill="currentColor"/>',
};

export function renderSvgGlyph(type = 'notice', size = 14) {
  const path = SVG_GLYPHS[type] || SVG_GLYPHS.notice;
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" style="display:block;flex-shrink:0" aria-hidden="true">${path}</svg>`;
}

/**
 * Modern circular/squircle vector map badge (zero OS emojis)
 */
export function buildVectorPinHtml({
  type = 'notice',
  bg = '#0f172a',
  size = 26,
  pulse = false,
  label = '',
}) {
  const glyphSize = Math.round(size * 0.56);
  const pulseRing = pulse
    ? `<span style="position:absolute;inset:-4px;border-radius:999px;border:2px solid ${bg};opacity:0.45;animation:twPinPulse 1.8s ease-out infinite;pointer-events:none;"></span>`
    : '';

  if (label) {
    return `<div style="position:relative;display:inline-flex;align-items:center;gap:4px;background:${bg};color:#ffffff;padding:3px 8px 3px 5px;border-radius:999px;border:2px solid #ffffff;box-shadow:0 3px 10px rgba(15,23,42,0.28);font-family:Inter,'Noto Sans TC',sans-serif;font-size:10.5px;font-weight:800;white-space:nowrap;line-height:1;">
      ${pulseRing}
      <span style="display:inline-flex;align-items:center;justify-content:center;width:16px;height:16px;border-radius:999px;background:rgba(255,255,255,0.18);">${renderSvgGlyph(type, 11)}</span>
      <span>${label}</span>
    </div>`;
  }

  return `<div style="position:relative;width:${size}px;height:${size}px;border-radius:${Math.round(size * 0.34)}px;background:${bg};color:#ffffff;display:flex;align-items:center;justify-content:center;border:2px solid #ffffff;box-shadow:0 3px 10px rgba(15,23,42,0.32);">
    ${pulseRing}
    ${renderSvgGlyph(type, glyphSize)}
  </div>`;
}
