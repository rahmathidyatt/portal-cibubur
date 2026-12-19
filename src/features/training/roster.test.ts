import test from 'node:test';
import assert from 'node:assert/strict';
import { batchLabel, groupRoster, rosterFromAgents } from './roster';
import type { TrainingAgent } from './training';

const agent = (name: string, p: Partial<TrainingAgent>): TrainingAgent => ({ id: name, name, scores: {}, pending: {}, ...p });

test('roster training: status per batch, hilang 7 hari setelah selesai, label', () => {
  const agents = [
    agent('BUDI (AAAA)', { pending: { negosiasi: '2026-12-14' } }),
    agent('ANI (BBBB)', { scores: { negosiasi: 80, 'bisnis-bersama': 70 }, scoredBatch: { negosiasi: '2026-11-30', 'bisnis-bersama': '2026-11-30' } }),
    agent('CICI (CCCC)', { scores: { negosiasi: 50 }, scoredBatch: { negosiasi: '2026-11-30' } }),
    agent('LAMA (DDDD)', { scores: { negosiasi: 90 }, scoredBatch: { negosiasi: '2026-11-02' } })
  ];
  const r = rosterFromAgents(agents, { start: '2026-12-14', end: '2026-12-17' }, '2026-12-08');
  const g = groupRoster(r);
  assert.deepEqual(g.map((x) => [x.batchStart, x.batchEnd]), [['2026-12-14', '2026-12-17'], ['2026-11-30', '2026-12-03']]);
  assert.deepEqual(g[0].people, [{ name: 'BUDI (AAAA)', status: 'terdaftar' }]);
  assert.deepEqual(g[1].people, [{ name: 'ANI (BBBB)', status: 'lulus' }, { name: 'CICI (CCCC)', status: 'belum-lulus' }]);
  // 3 Des + 7 hari = 10 Des: tanggal 11 sudah hilang.
  assert.equal(groupRoster(rosterFromAgents(agents, null, '2026-12-11')).length, 1);
  assert.equal(batchLabel('2026-12-14', '2026-12-17', 'id'), 'Batch 14–17 Desember 2026');
  assert.equal(batchLabel('2026-12-14', '2026-12-17', 'en'), 'Batch 14–17 December 2026');
  assert.equal(batchLabel('2026-11-30', '2026-12-03', 'id'), 'Batch 30 November – 3 Desember 2026');
});

test('roster: tidak mengikuti = belum lulus (ditandai admin, atau batch selesai tanpa nilai)', async () => {
  const { cancelAllPending } = await import('./training');
  const batch = { start: '2026-12-14', end: '2026-12-17' };
  const absen = cancelAllPending(agent('EKO (EEEE)', { pending: { negosiasi: '2026-12-14' } }));
  const telat = agent('FANI (FFFF)', { pending: { negosiasi: '2026-12-14' } });
  assert.deepEqual(rosterFromAgents([absen, telat], batch, '2026-12-16').map((e) => e.status), ['belum-lulus', 'terdaftar']);
  // Sehari setelah batch selesai, nilai belum masuk → belum lulus.
  assert.deepEqual(rosterFromAgents([telat], batch, '2026-12-18').map((e) => e.status), ['belum-lulus']);
});

test('training: 12 sesi lulus → otomatis ditetapkan lulus', async () => {
  const { autoGraduate, TRAINING_MODULES } = await import('./training');
  const all = Object.fromEntries(TRAINING_MODULES.map((m) => [m.id, 60]));
  assert.equal(autoGraduate(agent('A', { scores: all })).graduated, true);
  assert.equal(autoGraduate(agent('B', { scores: { ...all, negosiasi: 59 } })).graduated, undefined);
});
