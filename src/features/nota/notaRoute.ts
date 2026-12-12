/**
 * Rute Smart Messenger lewat Google Maps (gratis, tanpa API key): portal membuka rute dari kantor HUB Cibubur,
 * messenger memilih rute di Maps lalu mengetik KM-nya.
 *  - 1 alamat  : rute sekali jalan Kantor → alamat; KM × 2 (pulang-pergi).
 *  - ≥2 alamat : rute keliling Kantor → A → B → … → Kantor; KM dipakai apa adanya.
 */

/**
 * Titik awal = listing Google Maps kantor (nama usaha + alamat). Memakai koordinat saja membuat Maps
 * memilih tempat terdekat (warung di sebelah), jadi dipakai nama listing-nya.
 */
export const OFFICE_MAPS_ORIGIN =
  'Brighton Cibubur - Jual Beli Sewa KPR Properti - Agen Properti Jawa Barat, Canadian Broadway CBB, Limus Nunggal, Cileungsi, Bogor';

/** Link petunjuk arah Google Maps; null bila belum ada alamat. */
export function mapsRouteUrl(addresses: string[], origin: string = OFFICE_MAPS_ORIGIN): string | null {
  const stops = addresses.map((a) => a.replace(/\s+/g, ' ').trim()).filter(Boolean);
  if (stops.length === 0) return null;
  const from = origin;
  const params = new URLSearchParams({ api: '1', origin: from, travelmode: 'driving' });
  if (stops.length === 1) {
    params.set('destination', stops[0]);
  } else {
    params.set('destination', from);
    params.set('waypoints', stops.join('|'));
  }
  return `https://www.google.com/maps/dir/?${params.toString()}`;
}

/** Jarak akumulasi untuk nota dari KM rute yang dipilih di Maps. */
export function routeDistance(routeKm: number, stopCount: number): { distanceKm: number; multiplier: 1 | 2 } {
  const multiplier = stopCount <= 1 ? 2 : 1;
  const km = Number.isFinite(routeKm) && routeKm > 0 ? routeKm : 0;
  return { distanceKm: Math.round(km * multiplier * 10) / 10, multiplier };
}
