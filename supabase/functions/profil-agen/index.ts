// Edge function "profil-agen": baca data profil agen dari halaman publik brighton.co.id/<slug>
// untuk isi otomatis Flyer Agen & Surat Layanan (khusus admin). Hanya domain brighton.co.id yang dibaca,
// dan gambar hanya dari penyimpanan aset Brighton. Tidak ada yang disimpan.

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS'
};

const SUPABASE_URL = Deno.env.get('SUPABASE_URL') ?? '';
const ANON_KEY = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';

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

/** Slug profil dari link: hanya brighton.co.id/<slug>. */
function slugOf(raw: string): string | null {
  try {
    const u = new URL(raw.trim().startsWith('http') ? raw.trim() : `https://${raw.trim()}`);
    if (!/^(www\.)?brighton\.co\.id$/i.test(u.hostname)) return null;
    const m = /^\/([a-z0-9][a-z0-9-]{1,80})\/?$/i.exec(u.pathname);
    return m ? m[1].toLowerCase() : null;
  } catch {
    return null;
  }
}

const str = (block: string, key: string): string => {
  const m = new RegExp(`"${key}":"((?:[^"\\\\]|\\\\.)*)"`).exec(block);
  return m ? m[1].replace(/u0026/g, '&').trim() : '';
};

async function imageDataUrl(url: string): Promise<string | null> {
  if (!/^https:\/\/storage\.googleapis\.com\/brighton-assets\//.test(url)) return null;
  try {
    const res = await fetch(url, { headers: { 'User-Agent': UA } });
    if (!res.ok) return null;
    const type = res.headers.get('content-type') ?? 'image/jpeg';
    if (!/^image\/(jpeg|png|webp)/.test(type)) return null;
    const buf = new Uint8Array(await res.arrayBuffer());
    if (buf.length > 3_000_000) return null;
    let bin = '';
    for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode(...buf.subarray(i, i + 0x8000));
    return `data:${type.split(';')[0]};base64,${btoa(bin)}`;
  } catch {
    return null;
  }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return json({ error: 'method' }, 405);
  if (!(await isAdmin(req))) return json({ error: 'forbidden' }, 403);
  const body = (await req.json().catch(() => ({}))) as { url?: string };
  const slug = slugOf(String(body.url ?? ''));
  if (!slug) return json({ error: 'link' }, 400);

  const res = await fetch(`https://www.brighton.co.id/${slug}`, { headers: { 'User-Agent': UA, Accept: 'text/html' } }).catch(() => null);
  if (!res || !res.ok) return json({ error: res?.status === 404 ? 'not_found' : 'unreachable' }, 502);
  const html = (await res.text()).replace(/\\/g, '');
  const at = html.indexOf(`"URLSegment":"${slug}"`);
  if (at < 0) return json({ error: 'not_found' }, 404);
  // Objek data agen: mulai dari "data":{"ID": sebelum URLSegment.
  const start = html.lastIndexOf('"data":{"ID"', at);
  const block = html.slice(start >= 0 ? start : Math.max(0, at - 2000), at + 3000);
  const office = block.slice(Math.max(0, block.indexOf('"Office":{')));
  const photoBlock = block.slice(Math.max(0, block.indexOf('"Photo":{')));

  const code = str(block, 'Code');
  const name = str(block, 'Name').replace(new RegExp(`\\s*\\(${code}\\)\\s*$`), '').trim();
  const [photo, qr] = await Promise.all([imageDataUrl(str(photoBlock, 'Medium')), imageDataUrl(str(block, 'BarcodeImageURL'))]);
  if (!name || !code) return json({ error: 'not_found' }, 404);
  return json({
    name,
    code,
    position: str(block, 'Position'),
    phone: str(block, 'Phone') || str(block, 'Telephone'),
    officeName: str(office, 'Name'),
    officeAlias: str(office, 'OfficeAlias'),
    area: str(office, 'LocationAndProvince'),
    photo,
    qr
  });
});
