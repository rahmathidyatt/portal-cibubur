// Order Smart Messenger masuk: dipanggil Apps Script di Google Sheet jawaban form setiap ada kiriman baru.
// Pengaman: header x-order-token harus sama dengan secret ORDER_WEBHOOK_SECRET.

const SUPABASE_URL = Deno.env.get('SUPABASE_URL') ?? '';
const SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
const TOKEN = Deno.env.get('ORDER_WEBHOOK_SECRET') ?? '';

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

/** Bandingkan token tanpa bocor waktu. */
function same(a: string, b: string): boolean {
  if (!a || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

function parseDate(text: string): string | null {
  const m = /^\s*(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(text ?? '');
  if (!m) return null;
  const [d, mo, y] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const dt = new Date(Date.UTC(y, mo - 1, d));
  if (dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) return null;
  return `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}
function parseDateTime(text: string): string | null {
  const date = parseDate(text);
  if (!date) return null;
  const t = /(\d{1,2}):(\d{2})(?::(\d{2}))?\s*$/.exec(text.trim());
  return `${date}T${String(t ? Number(t[1]) : 0).padStart(2, '0')}:${t?.[2] ?? '00'}:${(t?.[3] ?? '00').padStart(2, '0')}+07:00`;
}

const norm = (s: string) => s.toLowerCase().replace(/\s+/g, ' ').trim();
const FIELDS: [string, string][] = [
  ['timestamp', 'timestamp'],
  ['email', 'email address'],
  ['agent', 'nama dan kode agent'],
  ['unit', 'unit'],
  ['work_date', 'tanggal pengerjaan'],
  ['address', 'alamat lengkap'],
  ['task', 'tugas yang diberikan'],
  ['task_other', 'tugas lainnya'],
  ['owner_confirmed', 'apakah sudah konfirmasi']
];

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json({ error: 'method' }, 405);
  if (!same(req.headers.get('x-order-token') ?? '', TOKEN)) return json({ error: 'forbidden' }, 403);
  try {
    const body = (await req.json()) as { headers?: unknown[]; values?: unknown[]; rows?: unknown[][]; backfill?: boolean };
    const headers = (body.headers ?? []).map((h) => norm(String(h ?? '')));
    const today = new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10);
    const toRow = (raw: unknown[]) => {
      const values = raw.map((v) => String(v ?? '').trim());
      const get = (key: string) => {
        const label = FIELDS.find(([k]) => k === key)![1];
        const i = headers.findIndex((h) => h === label || h.startsWith(label));
        return i >= 0 ? (values[i] ?? '').slice(0, 1000) : '';
      };
      const submitted = parseDateTime(get('timestamp'));
      if (!submitted) return null;
      const email = get('email').toLowerCase();
      const workDate = parseDate(get('work_date'));
      return {
        response_key: `${get('timestamp')}|${email}`,
        submitted_at: submitted,
        email: email || null,
        agent: get('agent'),
        unit: get('unit').toUpperCase(),
        work_date: workDate,
        address: get('address'),
        task: get('task'),
        task_other: get('task_other') || null,
        owner_confirmed: get('owner_confirmed') || null,
        // Impor order lama: yang jadwalnya sudah lewat dianggap selesai.
        status: body.backfill && !(workDate && workDate >= today) ? 'selesai' : 'belum'
      };
    };
    const list = (body.rows ?? (body.values ? [body.values] : [])).slice(0, 2000).map(toRow).filter((r) => r !== null);
    if (!list.length) return json({ error: 'timestamp' }, 400);
    const res = await fetch(`${SUPABASE_URL}/rest/v1/messenger_orders?on_conflict=response_key`, {
      method: 'POST',
      headers: {
        apikey: SERVICE_KEY,
        Authorization: `Bearer ${SERVICE_KEY}`,
        'Content-Type': 'application/json',
        Prefer: 'resolution=ignore-duplicates,return=minimal'
      },
      body: JSON.stringify(list)
    });
    return res.ok ? json({ ok: true, count: list.length }) : json({ error: 'insert' }, 500);
  } catch {
    return json({ error: 'server' }, 500);
  }
});
