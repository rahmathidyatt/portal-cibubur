import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mapsRouteUrl, OFFICE_MAPS_ORIGIN, routeDistance } from './notaRoute';

const OFFICE = 'Brighton Cibubur, Cileungsi';

test('link Google Maps: 1 alamat sekali jalan, banyak alamat keliling', () => {
  assert.equal(mapsRouteUrl(['', '  '], OFFICE), null);
  const one = new URL(mapsRouteUrl(['Cluster Nashville Kota Wisata'], OFFICE)!);
  assert.equal(one.searchParams.get('origin'), OFFICE);
  assert.match(new URL(mapsRouteUrl(['X'])!).searchParams.get('origin')!, /^Brighton Cibubur - Jual Beli/);
  assert.ok(OFFICE_MAPS_ORIGIN.includes('Canadian Broadway'));
  assert.equal(one.searchParams.get('destination'), 'Cluster Nashville Kota Wisata');
  assert.equal(one.searchParams.get('waypoints'), null);
  const two = new URL(mapsRouteUrl(['A  1', 'B'], OFFICE)!);
  assert.equal(two.searchParams.get('destination'), OFFICE);
  assert.equal(two.searchParams.get('waypoints'), 'A 1|B');
});

test('jarak: 1 alamat ×2, banyak alamat apa adanya', () => {
  assert.deepEqual(routeDistance(3.7, 1), { distanceKm: 7.4, multiplier: 2 });
  assert.deepEqual(routeDistance(12.3, 2), { distanceKm: 12.3, multiplier: 1 });
  assert.deepEqual(routeDistance(NaN, 1), { distanceKm: 0, multiplier: 2 });
});
