import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildOffice, findPath, isWalkable } from './office';
import { freeSeats, promotionFor, seatKey } from './seats';
import { FALLBACK_PRAYER, localMinutes, parseCityId, parseJadwal, phaseAt } from './time';
import { activityOf, heartbeatState, type PresenceRow } from './presence';
import { deskForRoute, DESK_MENUS } from './menus';
import { Office, intentOf } from './engine';

/** 2 Des 2026, jam WIB tertentu → epoch ms. */
const wib = (h: number, m = 0) => Date.UTC(2026, 11, 2, h - 7, m);

const row = (email: string, patch: Partial<PresenceRow> = {}): PresenceRow => ({
  email,
  display_name: null,
  city: 'Bogor',
  tz: 'WIB',
  sholat_optin: false,
  avatar_style: null,
  shirt_color: null,
  route: 'staf-medpro',
  state: 'aktif',
  idle_since: null,
  last_seen: new Date(wib(10)).toISOString(),
  ...patch
});

test('fase kerja, istirahat, sholat & tutup memakai jam lokal', () => {
  assert.equal(localMinutes(wib(10), 'WIB'), 600);
  assert.equal(localMinutes(wib(10), 'WITA'), 660);
  assert.equal(localMinutes(wib(10), 'WIT'), 720);
  assert.equal(phaseAt(7 * 60 + 59, true), 'tutup');
  assert.equal(phaseAt(17 * 60, true), 'tutup');
  assert.equal(phaseAt(10 * 60, true), 'kerja');
  assert.equal(phaseAt(12 * 60 + 5, true), 'dzuhur');
  assert.equal(phaseAt(12 * 60 + 5, false), 'istirahat');
  assert.equal(phaseAt(12 * 60 + 25, true), 'istirahat');
  assert.equal(phaseAt(15 * 60 + 20, true), 'ashar');
  assert.equal(phaseAt(15 * 60 + 20, false), 'kerja');
  // Dzuhur kota lebih siang dari 12.00 → jendela sholat bergeser.
  assert.equal(phaseAt(12 * 60 + 2, true, { dzuhur: 12 * 60 + 5, ashar: 15 * 60 }), 'istirahat');
  assert.equal(phaseAt(12 * 60 + 6, true, { dzuhur: 12 * 60 + 5, ashar: 15 * 60 }), 'dzuhur');
});

test('jadwal sholat myquran dibaca, data rusak → null', () => {
  assert.deepEqual(parseJadwal({ data: { jadwal: { dzuhur: '11:52', ashar: '15:14' } } }), { dzuhur: 712, ashar: 914 });
  assert.equal(parseJadwal({ data: {} }), null);
  assert.equal(parseCityId({ data: [{ id: '1301', lokasi: 'KOTA BOGOR' }] }), '1301');
  assert.equal(parseCityId({ data: [] }), null);
  assert.deepEqual(FALLBACK_PRAYER, { dzuhur: 720, ashar: 915 });
});

test('denah: jalur BFS dari pintu ke semua meja, pantry, toilet & mushola', () => {
  const m = buildOffice();
  assert.ok(isWalkable(m, m.exit[0], m.exit[1]));
  for (const d of m.desks) for (const [tx, ty] of [[d.x, d.y - 1], [d.x + 2, d.y - 1], [d.x - 1, d.y], [d.x + 3, d.y]]) {
    assert.ok(findPath(m, m.exit[0], m.exit[1], tx, ty), `meja ${d.menu} kursi ${tx},${ty}`);
  }
  for (const s of m.spots) assert.ok(findPath(m, m.exit[0], m.exit[1], s.x, s.y), `${s.area} ${s.x},${s.y}`);
  assert.equal(m.spots.filter((s) => s.area === 'Toilet').length, 1);
  assert.equal(m.spots.filter((s) => s.area === 'Mushola').length, 6);
});

test('kursi: utama dulu, kursi tambahan baru dipakai bila utama penuh, lalu naik ke kursi utama', () => {
  const m = buildOffice();
  const occ = new Map<string, string>();
  const medpro = m.desks.find((d) => d.menu === 'medpro')!;
  assert.deepEqual(freeSeats(m, occ, 'medpro').map(([, si]) => si), [0, 1]);
  occ.set(seatKey(medpro.idx, 0), 'a');
  occ.set(seatKey(medpro.idx, 1), 'b');
  assert.deepEqual(freeSeats(m, occ, 'medpro').map(([, si]) => si), [2, 3]);
  occ.set(seatKey(medpro.idx, 2), 'c');
  occ.delete(seatKey(medpro.idx, 0));
  assert.equal(promotionFor(occ, seatKey(medpro.idx, 0)), 'c');
  // Smart Messenger: Order masuk & Nota masing-masing punya satu meja sendiri.
  const order = m.desks.filter((d) => d.menu === 'messenger-order');
  const nota = m.desks.filter((d) => d.menu === 'messenger');
  assert.equal(order.length, 1);
  assert.equal(nota.length, 1);
  assert.deepEqual(freeSeats(m, occ, 'messenger-order').map(([d, si]) => [d.idx, si]), [[order[0].idx, 0], [order[0].idx, 1]]);
});

test('heartbeat & kehadiran: aktif, idle pendek/panjang, offline', () => {
  const now = wib(10);
  assert.deepEqual(heartbeatState(null, now), { state: 'aktif', idle_since: null });
  assert.equal(heartbeatState(now - 2 * 60_000, now).state, 'aktif');
  assert.equal(heartbeatState(now - 4 * 60_000, now).state, 'idle');
  assert.equal(activityOf(row('a@x.id'), now), 'aktif');
  assert.equal(activityOf(row('a@x.id', { state: 'idle', idle_since: new Date(now - 5 * 60_000).toISOString() }), now), 'idlePendek');
  assert.equal(activityOf(row('a@x.id', { state: 'idle', idle_since: new Date(now - 12 * 60_000).toISOString() }), now), 'idlePanjang');
  assert.equal(activityOf(row('a@x.id', { last_seen: new Date(now - 3 * 60_000).toISOString() }), now), 'offline');
  assert.equal(activityOf(row('a@x.id', { state: 'offline' }), now), 'offline');
});

test('route → meja, termasuk menu bertingkat & halaman Kantor', () => {
  assert.equal(deskForRoute('staf-training-tracking'), 'training');
  assert.equal(deskForRoute('staf-medpro-input'), 'medpro');
  assert.equal(deskForRoute('staf-gemini'), 'analisis');
  assert.equal(deskForRoute('staf-kantor'), 'kantor');
  assert.equal(deskForRoute('staf-banner-unit'), 'banner');
  assert.equal(deskForRoute('beranda'), null);
  assert.ok(DESK_MENUS.every((d) => buildOffice().desks.some((x) => x.menu === d.id)));
});

test('tujuan avatar: meja, istirahat, sholat (opt-in), idle, buka 24 jam', () => {
  const base = { id: 'a@x.id', tz: 'WIB' as const, sholat: true, route: 'staf-wof', activity: 'aktif' as const, idleSince: null, lastMenu: null, prayed: null };
  assert.deepEqual(intentOf(base, wib(10), FALLBACK_PRAYER, false), { kind: 'desk', menu: 'wof' });
  assert.equal(intentOf(base, wib(12, 5), FALLBACK_PRAYER, false).kind, 'pray');
  assert.equal(intentOf({ ...base, sholat: false }, wib(12, 5), FALLBACK_PRAYER, false).kind, 'area');
  assert.equal(intentOf({ ...base, prayed: 'dzuhur:2026-12-02' }, wib(12, 5), FALLBACK_PRAYER, false).kind, 'area');
  assert.equal(intentOf(base, wib(15, 20), FALLBACK_PRAYER, false).kind, 'pray');
  assert.deepEqual(intentOf({ ...base, prayed: 'ashar:2026-12-02' }, wib(15, 20), FALLBACK_PRAYER, false), { kind: 'desk', menu: 'wof' });
  assert.equal(intentOf(base, wib(18), FALLBACK_PRAYER, false).kind, 'desk');
  assert.equal(intentOf({ ...base, activity: 'offline' }, wib(10), FALLBACK_PRAYER, false).kind, 'away');
  assert.equal(intentOf({ ...base, activity: 'idlePanjang' }, wib(10), FALLBACK_PRAYER, false).kind, 'area');
  // Idle pendek: toilet atau pantry; toilet terisi orang lain → pantry.
  const short = { ...base, activity: 'idlePendek' as const, idleSince: '2026-12-02T03:00:00.000Z' };
  assert.ok(['toilet', 'area'].includes(intentOf(short, wib(10), FALLBACK_PRAYER, false).kind));
  assert.equal(intentOf(short, wib(10), FALLBACK_PRAYER, true).kind, 'area');
  // WITA: 11.05 WIB = 12.05 WITA → istirahat/sholat.
  assert.equal(intentOf({ ...base, tz: 'WITA' }, wib(11, 5), FALLBACK_PRAYER, false).kind, 'pray');
});

test('mesin: 5 orang di Nota Medpro → 2 kursi utama, 2 kursi tambahan, 1 berdiri; kursi utama kosong → naik', () => {
  const office = new Office(buildOffice());
  office.reducedMotion = true;
  const now = wib(10);
  const rows = ['a', 'b', 'c', 'd', 'e'].map((n) => row(`${n}@x.id`, { last_seen: new Date(now).toISOString() }));
  office.sync(rows, now, 'a@x.id');
  office.settle(now);
  const people = [...office.people.values()];
  const desk = office.m.desks.find((d) => d.menu === 'medpro')!;
  assert.equal(people.filter((p) => p.mode === 'sit').length, 2);
  assert.equal(people.filter((p) => p.mode === 'sitSide').length, 2);
  assert.equal(people.filter((p) => p.where?.kind === 'desk' && p.where.standing).length, 1);
  assert.ok(office.deskActive(desk.idx));
  // Orang di kursi utama pindah menu → orang di kursi tambahan naik ke kursi utama.
  const mainId = office.seatOcc.get(seatKey(desk.idx, 0))!;
  office.sync(rows.map((r) => (r.email === mainId ? { ...r, route: 'staf-wof' } : r)), now, 'a@x.id');
  office.tick(now, 0);
  office.tick(now, 0);
  assert.equal(people.filter((p) => p.where?.kind === 'desk' && p.where.menu === 'medpro' && p.mode === 'sit').length, 2);
  assert.equal(office.people.get(mainId)!.where?.kind === 'desk' && (office.people.get(mainId)!.where as { menu: string }).menu, 'wof');
  // Offline → keluar lewat pintu.
  office.sync(rows.map((r) => ({ ...r, state: 'offline' as const })), now, 'a@x.id');
  office.tick(now, 0);
  assert.ok(people.every((p) => p.mode === 'off'));
  assert.equal(office.seatOcc.size, 0);
});

test('catatan di luar jam kerja: hanya di luar 08.00–17.00, sesi digabung per menu', async () => {
  const { addBeat, groupByDate, durationMin, activityMenuOf, activityLabel } = await import('./activityLog');
  const at = (iso: string) => Date.parse(iso);
  let rows = addBeat([], 'a@x.id', 'medpro', 'WIB', at('2026-12-02T05:00:00Z')); // 12.00 WIB
  assert.equal(rows.length, 0);
  rows = addBeat(rows, 'a@x.id', 'medpro', 'WIB', at('2026-12-02T12:00:00Z')); // 19.00 WIB
  rows = addBeat(rows, 'a@x.id', 'medpro', 'WIB', at('2026-12-02T12:01:00Z'));
  rows = addBeat(rows, 'a@x.id', 'medpro', 'WIB', at('2026-12-02T12:02:30Z'));
  assert.equal(rows.length, 1);
  assert.equal(durationMin(rows[0]), 3);
  rows = addBeat(rows, 'a@x.id', 'closing', 'WIB', at('2026-12-02T12:03:00Z'));
  rows = addBeat(rows, 'a@x.id', 'closing', 'WIB', at('2026-12-02T12:30:00Z')); // jeda > 2 menit → sesi baru
  assert.equal(rows.length, 3);
  // 07.30 WIB tanggal berikutnya → kelompok tanggal sendiri, terbaru dulu.
  rows = addBeat(rows, 'b@x.id', 'bc', 'WIB', at('2026-12-03T00:30:00Z'));
  const g = groupByDate(rows);
  assert.deepEqual(g.map((x) => x.date), ['2026-12-03', '2026-12-02']);
  assert.equal(activityMenuOf('staf-kelola-staf'), 'kelola-staf');
  assert.equal(activityLabel(activityMenuOf('staf-kantor')), 'Kantor');
  // Catatan lebih dari 3 bulan terhapus.
  rows = addBeat(rows, 'b@x.id', 'bc', 'WIB', at('2027-04-01T12:00:00Z'));
  assert.equal(rows.length, 1);
});
