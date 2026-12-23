// Edge function "disc-cari": cari jawaban tes DISC berdasarkan nama di Google Sheet publik "Test D.I.S.C (Ready)"
// (khusus admin). Hanya jawaban mulai 1 Desember 2026 yang dicari. Tidak ada yang disimpan; email tidak dikirim balik.

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS'
};

const SUPABASE_URL = Deno.env.get('SUPABASE_URL') ?? '';
const ANON_KEY = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
const SHEET_ID = '177vyvGMiu0iWZJIPRkWO0wTEFDY1j0OsGk0rhOC-fP0';
const GID = '858789009';
const SINCE = '2026-12-01 00:00:00';

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });
}

async function isAdmin(req: Request): Promise<boolean> {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/is_portal_admin`, {
    method: 'POST',
    headers: { apikey: ANON_KEY, Authorization: req.headers.get('Authorization') ?? '', 'Content-Type': 'application/json' },
    body: '{}'
  });
  return res.ok && (await res.json()) === true;
}

/** CSV sederhana (tanda kutip ganda, baris baru di dalam kutipan). */
function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') {
      row.push(cell);
      cell = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else cell += ch;
  }
  if (cell || row.length) {
    row.push(cell);
    rows.push(row);
  }
  return rows;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return json({ error: 'method' }, 405);
  if (!(await isAdmin(req))) return json({ error: 'forbidden' }, 403);
  const body = (await req.json().catch(() => ({}))) as { name?: string };
  // Hanya huruf, angka, spasi, titik dan tanda hubung; tanda kutip dibuang agar kueri aman.
  const name = String(body.name ?? '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N} .-]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 60);
  if (name.length < 3) return json({ error: 'name' }, 400);

  const tq = `select A,B,D,E,F,G,H,I,J,K,L,M,N,O,P,Q,R,S,T,U,V,W,X,Y,Z,AA,AB,AC,AD,AE,AF,AG,AH,AI,AJ,AK,AL,AM,AN,AO,AP,AQ,AR,AS,AT,AU,AV,AW,AX,AY where A >= datetime '${SINCE}' and lower(B) contains '${name}' order by A desc limit 30`;
  const url = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/gviz/tq?gid=${GID}&tqx=out:csv&tq=${encodeURIComponent(tq)}`;
  const res = await fetch(url).catch(() => null);
  if (!res || !res.ok) return json({ error: 'unreachable' }, 502);
  const rows = parseCsv(await res.text());
  const data = rows
    .filter((r) => r.length >= 50 && !/^timestamp$/i.test(r[0].trim()))
    .map((r) => ({ timestamp: r[0].trim(), name: r[1].trim(), answers: r.slice(2, 50).map((v) => v.trim().toUpperCase()) }));
  return json({ rows: data });
});
