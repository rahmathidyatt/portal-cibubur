import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_CONTACTS, validateContact, waNumberOf } from './contactStore';

test('kontak: nomor WA dinormalisasi & validasi', () => {
  assert.equal(waNumberOf('0812-3051-3989'), '6281230513989');
  assert.equal(waNumberOf('+62 811-3009-188'), '628113009188');
  assert.equal(waNumberOf('812 3051 3989'), '6281230513989');
  assert.equal(waNumberOf('12345'), null);
  assert.equal(DEFAULT_CONTACTS.filter((c) => c.kind === 'support').length, 4);
  assert.equal(DEFAULT_CONTACTS.find((c) => c.id === 'support-finance')?.scopeEn, 'Booking Fee (UTJ), Commission & MOU');
  const base = { kind: 'support' as const, title: 'Tim Legal', titleEn: '', name: '', scope: 'Kontrak', scopeEn: '', phoneDisplay: '0812-1111-2222', defaultMessage: '' };
  assert.equal(validateContact(base), null);
  assert.match(validateContact({ ...base, phoneDisplay: '123' }) ?? '', /WhatsApp/);
  assert.match(validateContact({ ...base, kind: 'tim' }) ?? '', /nama staf/);
});
