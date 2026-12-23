import { test } from 'node:test';
import assert from 'node:assert/strict';
import { areaOf, cityOf, isAgentLink, unitOf } from './agentProfile';

test('link profil agen brighton.co.id', () => {
  assert.ok(isAgentLink('https://www.brighton.co.id/adolfesaupaulusr'));
  assert.ok(isAgentLink('brighton.co.id/namaagen/'));
  assert.ok(!isAgentLink('https://www.brighton.co.id/hubungi/alamat-kantor'));
  assert.ok(!isAgentLink('https://evil.com/brighton.co.id'));
  assert.ok(!isAgentLink(''));
});

test('unit & area dari profil', () => {
  assert.equal(unitOf('Brighton Warrior'), 'Warrior');
  assert.equal(areaOf('Cibubur - Bogor'), 'Cibubur, Bogor');
  assert.equal(areaOf('Cibubur - Bogor', ' & '), 'Cibubur & Bogor');
  assert.equal(cityOf('Cibubur - Bogor'), 'Bogor');
  assert.equal(cityOf('Bogor'), 'Bogor');
  assert.equal(cityOf(''), '');
});
