// Shared 5-decimal Google Encoded Polyline decoder for all-Taiwan bus route maps

export function decodePolylinePoints(encoded) {
  if (!encoded || typeof encoded !== 'string') return [];
  const pts = [];
  let index = 0;
  let lat = 0;
  let lng = 0;
  const len = encoded.length;

  while (index < len) {
    for (let axis = 0; axis < 2; axis++) {
      let shift = 0;
      let result = 0;
      let byteVal = 0;
      do {
        if (index >= len) break;
        byteVal = encoded.charCodeAt(index++) - 63;
        result |= (byteVal & 0x1f) << shift;
        shift += 5;
      } while (byteVal >= 0x20);
      const delta = (result & 1) !== 0 ? ~(result >> 1) : result >> 1;
      if (axis === 0) lat += delta;
      else lng += delta;
    }
    pts.push([Number((lat * 1e-5).toFixed(5)), Number((lng * 1e-5).toFixed(5))]);
  }
  return pts;
}
