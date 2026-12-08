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
  cctv:
    '<path d="M3 10l12-4 3 6-12 4-3-6Z" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"/><path d="M16.5 11.5L21 13v3l-4.5-1.5M7 15v4H4" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>',
  webcam:
    '<circle cx="12" cy="10" r="6" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="10" r="2.2" fill="currentColor"/><path d="M8 19h8M12 16v3" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  ev:
    '<rect x="5" y="4" width="10" height="16" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M10.5 8L8 12.2h3.2L9.5 16l3.5-4.2H10L10.5 8Z" fill="currentColor"/><path d="M15 9h2.5v6a1.5 1.5 0 0 0 3 0v-3" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
  bus:
    '<rect x="5" y="4" width="14" height="14" rx="2.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M5 12h14M8 18v2M16 18v2" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><circle cx="8.5" cy="15" r="1" fill="currentColor"/><circle cx="15.5" cy="15" r="1" fill="currentColor"/>',
  mall:
    '<path d="M6 8h12l1 12H5L6 8Z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M9 8V6a3 3 0 0 1 6 0v2" fill="none" stroke="currentColor" stroke-width="2"/>',
  gov:
    '<path d="M3 10h18M5 10v8M9 10v8M15 10v8M19 10v8M3 19h18M12 4l8 5H4l8-5Z" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>',
  office:
    '<rect x="5" y="3.5" width="14" height="17" rx="1.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M9 8h2M13 8h2M9 12h2M13 12h2M10.5 20.5v-4h3v4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
  restaurant:
    '<path d="M7 4v7a2.5 2.5 0 0 0 2.5 2.5V20M7 4v4M9.5 4v4M15.5 4v16M15.5 4c2.2 0 3.5 2 3.5 5s-1.3 4.5-3.5 4.5" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/>',
  temple:
    '<path d="M4 9l8-4 8 4M6 12h12M7 12v8M12 12v8M17 12v8M4 20h16" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>',
  welfare:
    '<path d="M12 20s-7-4.5-7-9.8A4.2 4.2 0 0 1 12 7.2a4.2 4.2 0 0 1 7 3c0 5.3-7 9.8-7 9.8Z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>',
  camp:
    '<path d="M12 4L3.5 19h17L12 4ZM12 12v7M9 19l3-4 3 4" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>',
  sport:
    '<circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" stroke-width="2"/><path d="M4.8 9.5a12 12 0 0 1 14.4 0M4.8 14.5a12 12 0 0 0 14.4 0M12 4v16" fill="none" stroke="currentColor" stroke-width="1.6"/>',
  gym:
    '<path d="M6 9v6M18 9v6M3.5 10.5v3M20.5 10.5v3M6 12h12" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>',
  toilet:
    '<circle cx="8" cy="6" r="1.8" fill="currentColor"/><path d="M6 10h4v4H9v5H7v-5H6v-4Z" fill="currentColor"/><circle cx="16" cy="6" r="1.8" fill="currentColor"/><path d="M14 10h4l1 5h-2v4h-2v-4h-2l1-5Z" fill="currentColor"/>',
  store:
    '<path d="M4 9l1.5-4.5h13L20 9v2a2 2 0 0 1-4 0 2 2 0 0 1-4 0 2 2 0 0 1-4 0 2 2 0 0 1-4 0V9Z" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"/><path d="M5.5 13v6.5h13V13" fill="none" stroke="currentColor" stroke-width="1.9"/>',
  water_tap:
    '<path d="M12 4s5 6 5 10a5 5 0 0 1-10 0c0-4 5-10 5-10Z" fill="currentColor"/>',
  school:
    '<path d="M12 4L3 8.5 12 13l9-4.5L12 4ZM5 11.5v5.5c0 1.8 3.1 3 7 3s7-1.2 7-3v-5.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>',
  clinic:
    '<circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 8.5v7M8.5 12h7" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>',
  pharmacy:
    '<rect x="5" y="4" width="14" height="16" rx="2.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 9v6M9 12h6" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>',
  aed:
    '<path d="M12 20s-7.5-4.8-7.5-10A4.3 4.3 0 0 1 12 6.8 4.3 4.3 0 0 1 19.5 10c0 5.2-7.5 10-7.5 10Z" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12.5 8.5L10 12.5h2.5l-1 4 3-4.2H12l.5-3.8Z" fill="currentColor"/>',
  bank:
    '<rect x="4" y="6" width="16" height="12" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="2.5" fill="none" stroke="currentColor" stroke-width="1.9"/>',
  library:
    '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H12v16H6.5A2.5 2.5 0 0 0 4 21V5.5ZM20 5.5A2.5 2.5 0 0 0 17.5 3H12v16h5.5a2.5 2.5 0 0 1 2.5 2V5.5Z" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"/>',
  market:
    '<path d="M5 10h14l-1.2 9H6.2L5 10ZM8 10V7a4 4 0 0 1 8 0v3" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>',
  post:
    '<rect x="3.5" y="5.5" width="17" height="13" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M4 7l8 6 8-6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
  recycle:
    '<path d="M7 17l-3-5 3-5M17 7l3 5-3 5M9 5h6M9 19h6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
  event:
    '<path d="M12 2.8l2.5 5.4 5.9.8-4.3 4.1 1 5.9L12 16.2 6.9 19l1-5.9-4.3-4.1 5.9-.8L12 2.8Z" fill="currentColor"/>',
  ferry:
    '<path d="M4 15l2-6h12l2 6M4 17c2 1.5 4 1.5 6 0s4-1.5 6 0 2 1 4 0M9 9V5h6v4" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>',
  toll_gantry:
    '<path d="M4.5 19.5V8.5M19.5 19.5V8.5M3 8.5h18M7.5 12h9" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M9.5 5.5a4 4 0 0 1 5 0M10.5 15h3" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
  thsr_bullet:
    '<path d="M12 2.5C8.5 2.5 5.5 6.8 5.2 11.5L5 16.5a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2l-.2-5C18.5 6.8 15.5 2.5 12 2.5Z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M7.5 9.5c1.5-2 7.5-2 9 0l.3 2H7.2l.3-2Z" fill="currentColor" opacity="0.88"/><circle cx="8.2" cy="15.2" r="1.2" fill="currentColor"/><circle cx="15.8" cy="15.2" r="1.2" fill="currentColor"/><path d="M7 21l2-2.5M17 21l-2-2.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
  tra_express:
    '<path d="M9.5 3h5M12 3v2" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><rect x="5" y="5" width="14" height="13.5" rx="3" fill="none" stroke="currentColor" stroke-width="2"/><path d="M7.2 8h9.6v4H7.2V8Z" fill="currentColor" opacity="0.85"/><circle cx="8.5" cy="15.4" r="1.15" fill="currentColor"/><circle cx="15.5" cy="15.4" r="1.15" fill="currentColor"/><path d="M7 21l2-2.5M17 21l-2-2.5" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/>',
  tra_local:
    '<rect x="5.5" y="4.5" width="13" height="14" rx="2.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M5.5 11.5h13M12 7v4.5" stroke="currentColor" stroke-width="1.8"/><circle cx="8.5" cy="15" r="1.1" fill="currentColor"/><circle cx="15.5" cy="15" r="1.1" fill="currentColor"/><path d="M7 21l1.8-2.5M17 21l-1.8-2.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
  metro_car:
    '<rect x="6" y="4" width="12" height="14.5" rx="4" fill="none" stroke="currentColor" stroke-width="2"/><path d="M9 6.5h6" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/><rect x="8" y="8.5" width="8" height="3.8" rx="1" fill="currentColor" opacity="0.85"/><circle cx="9" cy="15.4" r="1" fill="currentColor"/><circle cx="15" cy="15.4" r="1" fill="currentColor"/><path d="M8 21l1.5-2.5M16 21l-1.5-2.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
  lrt_tram:
    '<path d="M10 2.5L12 4l2-1.5M12 4v2" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/><rect x="5" y="6" width="14" height="12.5" rx="2.8" fill="none" stroke="currentColor" stroke-width="2"/><path d="M7.5 8.5h9v4.2h-9V8.5Z" fill="currentColor" opacity="0.82"/><circle cx="8.5" cy="15.5" r="1.05" fill="currentColor"/><circle cx="15.5" cy="15.5" r="1.05" fill="currentColor"/><path d="M6.5 21h11" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
  ferry_ship:
    '<path d="M4.5 14.5L6.5 8.5h11l2 6" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"/><path d="M9 8.5V5h6v3.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M3.5 18c2 1.4 4 1.4 6 0s4-1.4 6 0 3 1.2 5 0" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/>',
  cable_car:
    '<path d="M3 5.5L21 3.5M12 4.5v3.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><rect x="6" y="8" width="12" height="10.5" rx="3" fill="none" stroke="currentColor" stroke-width="2"/><path d="M8 10.5h8v3.8H8z" fill="currentColor" opacity="0.85"/><line x1="12" y1="10.5" x2="12" y2="14.3" stroke="#ffffff" stroke-width="1.2"/>',
  heritage_train:
    '<path d="M7.5 3.5h5v2.5h-5zM9 6v2M14 4.5h2v2" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/><rect x="5" y="8" width="14" height="9" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M7.5 10.5h9v3h-9z" fill="currentColor" opacity="0.82"/><circle cx="8" cy="19" r="1.5" fill="currentColor"/><circle cx="16" cy="19" r="1.5" fill="currentColor"/>',
  hotel:
    '<path d="M3 18v-8a1 1 0 0 1 1-1h16a1 1 0 0 1 1 1v8M3 14h18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><circle cx="7" cy="10" r="1.4" fill="currentColor"/><path d="M11 14v-3.5A1.5 1.5 0 0 1 12.5 9H18a2 2 0 0 1 2 2v3" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>',
  cafe:
    '<path d="M5 10h11v4a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5v-4ZM16 11h1.8a2.2 2.2 0 0 1 0 4.4H16M8 6.5c0-1 .8-1.5.8-2.5M12 6.5c0-1 .8-1.5.8-2.5" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>',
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
  size = 28,
  pulse = false,
  label = '',
}) {
  const glyphSize = Math.round(size * 0.56);
  const pulseRing = pulse
    ? `<span style="position:absolute;inset:-4px;border-radius:999px;border:2px solid ${bg};opacity:0.45;animation:twPinPulse 1.8s ease-out infinite;pointer-events:none;"></span>`
    : '';

  if (label) {
    return `<div class="tw-pin-hit"><div style="position:relative;display:inline-flex;align-items:center;gap:4px;background:${bg};color:#ffffff;padding:4px 9px 4px 6px;border-radius:999px;border:2px solid #ffffff;box-shadow:0 3px 10px rgba(15,23,42,0.28);font-family:Inter,'Noto Sans TC',sans-serif;font-size:11px;font-weight:800;white-space:nowrap;line-height:1;">
      ${pulseRing}
      <span style="display:inline-flex;align-items:center;justify-content:center;width:17px;height:17px;border-radius:999px;background:rgba(255,255,255,0.18);">${renderSvgGlyph(type, 11)}</span>
      <span>${label}</span>
    </div></div>`;
  }

  return `<div class="tw-pin-hit"><div style="position:relative;width:${size}px;height:${size}px;border-radius:${Math.round(size * 0.34)}px;background:${bg};color:#ffffff;display:flex;align-items:center;justify-content:center;border:2px solid #ffffff;box-shadow:0 3px 10px rgba(15,23,42,0.32);">
    ${pulseRing}
    ${renderSvgGlyph(type, glyphSize)}
  </div></div>`;
}

function escapeBadgeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function buildLiveVehicleIconHtml(
  v,
  badgeTxt,
  { selected = false, textColor = '#ffffff' } = {}
) {
  let glyphType = 'metro_car';
  if (v.system === 'thsr') glyphType = 'thsr_bullet';
  else if (v.system === 'tra') glyphType = v.isExpress ? 'tra_express' : 'tra_local';
  else if (v.kind === 'LRT' || v.system === 'lrt') glyphType = 'lrt_tram';
  else if (v.kind === 'SCENIC' || v.system === 'scenic_rail') glyphType = 'heritage_train';
  else if (v.kind === 'CABLE' || v.system === 'cable_car') glyphType = 'cable_car';
  else if (v.kind === 'FERRY') glyphType = 'ferry_ship';

  const bearing = Math.round(v.bearing || 0);
  const bg = v.color || '#0b5cab';
  const delayHtml =
    v.delayMin > 0
      ? `<span class="tw-veh-delay">+${v.delayMin}</span>`
      : '';
  const dwellHtml = v.dwelling ? '<span class="tw-veh-dwell">停靠</span>' : '';

  return `<div class="tw-veh-wrap">
    <div class="tw-veh-pod${selected ? ' is-selected' : ''}${v.dwelling ? ' is-dwelling' : ''}" style="background:${bg};color:${textColor};--veh-color:${bg};">
      <span class="tw-veh-heading" style="transform:rotate(${bearing}deg);border-bottom-color:${bg};"></span>
      ${renderSvgGlyph(glyphType, 14)}
    </div>
    <span class="tw-veh-tag" style="border-left-color:${bg};">${escapeBadgeHtml(badgeTxt)}${dwellHtml}${delayHtml}</span>
  </div>`;
}
