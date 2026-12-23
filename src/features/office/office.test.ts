import { test } from 'node:test';
import assert from 'node:assert/strict';
import { inDevelopmentFor, menuAllowedFor, officePath } from './office';

test('kantor lain: Ringkasan & Konten portal kosong kecuali Ulang tahun agen & Jingle; Smart Messenger dalam pengembangan', () => {
  const STAFF_LINKS = [
    { group: 'Ringkasan', route: 'staf-statistik' },
    { group: 'Ringkasan', route: 'staf-closing-rekap' },
    { group: 'Ringkasan', route: 'staf-kelola-staf' },
    { group: 'Smart Messenger', route: 'staf-nota' },
    { group: 'Smart Messenger', route: 'staf-messenger-order' },
    { group: 'Konten portal', route: 'staf-minbur' },
    { group: 'Konten portal', route: 'staf-jingle' },
    { group: 'Konten portal', route: 'staf-ulang-tahun' },
    { group: 'Operasional', route: 'staf-bc' },
    { group: 'Finance', route: 'staf-finance-laporan' }
  ];
  const allowed = STAFF_LINKS.filter((l) => menuAllowedFor('harapan-indah', l)).map((l) => l.route);
  assert.ok(allowed.includes('staf-kelola-staf')); // tetap untuk super admin yang sedang melihat kantor ini
  assert.ok(!allowed.includes('staf-statistik'));
  assert.ok(!allowed.includes('staf-closing-rekap'));
  assert.ok(allowed.includes('staf-nota'));
  assert.ok(allowed.includes('staf-messenger-order'));
  assert.ok(!allowed.includes('staf-minbur'));
  assert.ok(allowed.includes('staf-jingle'));
  assert.ok(inDevelopmentFor('harapan-indah', 'staf-nota'));
  assert.ok(inDevelopmentFor('harapan-indah', 'staf-messenger-order'));
  assert.ok(!inDevelopmentFor('cibubur', 'staf-nota'));
  assert.ok(!inDevelopmentFor('harapan-indah', 'staf-bc'));
  assert.ok(allowed.includes('staf-ulang-tahun'));
  assert.ok(allowed.includes('staf-bc'));
  assert.ok(allowed.includes('staf-finance-laporan'));
  assert.equal(STAFF_LINKS.filter((l) => menuAllowedFor('cibubur', l)).length, STAFF_LINKS.length);
});

test('file kantor lain disimpan di folder o/<kantor>/', () => {
  assert.equal(officePath('cibubur', 'a/b.jpg'), 'a/b.jpg');
  assert.equal(officePath('harapan-indah', 'a/b.jpg'), 'o/harapan-indah/a/b.jpg');
});
