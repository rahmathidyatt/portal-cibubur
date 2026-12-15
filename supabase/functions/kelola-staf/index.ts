// Kelola staf: super admin mendaftarkan akun admin baru, mereset kata sandi, menonaktifkan, dan menghapus.
// Memakai service_role (hanya ada di server). Setiap permintaan dicek: pemanggil harus super admin.

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS'
};
const SUPABASE_URL = Deno.env.get('SUPABASE_URL') ?? '';
const SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
const ANON_KEY = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
const BAN_FOREVER = '876000h';

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });
}

const service = (path: string, init: RequestInit = {}) =>
  fetch(`${SUPABASE_URL}${path}`, {
    ...init,
    headers: { apikey: SERVICE_KEY, Authorization: `Bearer ${SERVICE_KEY}`, 'Content-Type': 'application/json', ...(init.headers ?? {}) }
  });

/** Pemanggil (dari token login) + apakah super admin. */
async function caller(req: Request): Promise<{ email: string } | null> {
  const auth = req.headers.get('Authorization') ?? '';
  const [userRes, superRes] = await Promise.all([
    fetch(`${SUPABASE_URL}/auth/v1/user`, { headers: { apikey: ANON_KEY, Authorization: auth } }),
    fetch(`${SUPABASE_URL}/rest/v1/rpc/is_super_admin`, {
      method: 'POST',
      headers: { apikey: ANON_KEY, Authorization: auth, 'Content-Type': 'application/json' },
      body: '{}'
    })
  ]);
  if (!userRes.ok || !superRes.ok || (await superRes.json()) !== true) return null;
  const user = (await userRes.json()) as { email?: string };
  return user.email ? { email: user.email.toLowerCase() } : null;
}

interface AuthUser {
  id: string;
  email?: string;
  created_at?: string;
  last_sign_in_at?: string | null;
  banned_until?: string | null;
}

async function allUsers(): Promise<AuthUser[]> {
  const out: AuthUser[] = [];
  for (let page = 1; page <= 20; page++) {
    const res = await service(`/auth/v1/admin/users?page=${page}&per_page=200`);
    if (!res.ok) throw new Error('users');
    const { users } = (await res.json()) as { users: AuthUser[] };
    out.push(...users);
    if (users.length < 200) break;
  }
  return out;
}

interface AdminRow {
  role: string;
  office: string;
}

/** Peran (staf / messenger) & kantor per email dari portal_admins. */
async function rolesOf(): Promise<Map<string, AdminRow>> {
  const res = await service('/rest/v1/portal_admins?select=email,role,office');
  if (!res.ok) throw new Error('portal_admins');
  return new Map(
    ((await res.json()) as { email: string; role: string | null; office: string | null }[]).map((r) => [
      r.email.toLowerCase(),
      { role: r.role ?? 'staf', office: r.office ?? 'cibubur' }
    ])
  );
}

/** Nama kantor per kode. */
async function officeNames(): Promise<Map<string, string>> {
  const res = await service('/rest/v1/offices?select=id,name');
  if (!res.ok) throw new Error('offices');
  return new Map(((await res.json()) as { id: string; name: string }[]).map((o) => [o.id, o.name]));
}

const validRole = (r: unknown): r is 'staf' | 'messenger' => r === 'staf' || r === 'messenger';

async function emailsOf(table: string): Promise<Set<string>> {
  const res = await service(`/rest/v1/${table}?select=email`);
  if (!res.ok) throw new Error(table);
  return new Set(((await res.json()) as { email: string }[]).map((r) => r.email.toLowerCase()));
}

const validEmail = (e: unknown): e is string => typeof e === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e.trim()) && e.length <= 120;
const validPassword = (p: unknown): p is string => typeof p === 'string' && p.length >= 8 && p.length <= 72;

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return json({ error: 'method' }, 405);
  try {
    const me = await caller(req);
    if (!me) return json({ error: 'forbidden' }, 403);
    const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    const action = String(body.action ?? '');

    if (action === 'list') {
      const [users, roles, supers, offices] = await Promise.all([allUsers(), rolesOf(), emailsOf('portal_super_admins'), officeNames()]);
      const admins = new Set(roles.keys());
      const staff = users
        .filter((u) => u.email && admins.has(u.email.toLowerCase()))
        .map((u) => ({
          id: u.id,
          email: u.email!.toLowerCase(),
          created_at: u.created_at ?? null,
          last_sign_in_at: u.last_sign_in_at ?? null,
          disabled: !!u.banned_until && Date.parse(u.banned_until) > Date.now(),
          super_admin: supers.has(u.email!.toLowerCase()),
          role: roles.get(u.email!.toLowerCase())?.role ?? 'staf',
          office: roles.get(u.email!.toLowerCase())?.office ?? 'cibubur',
          office_name: offices.get(roles.get(u.email!.toLowerCase())?.office ?? 'cibubur') ?? 'Brighton HUB Cibubur',
          me: u.email!.toLowerCase() === me.email
        }))
        .sort((a, b) => a.email.localeCompare(b.email));
      return json({ staff });
    }

    if (action === 'create') {
      if (!validEmail(body.email)) return json({ error: 'email' }, 400);
      if (!validPassword(body.password)) return json({ error: 'password' }, 400);
      const role = body.role === undefined ? 'staf' : body.role;
      if (!validRole(role)) return json({ error: 'role' }, 400);
      const office = body.office === undefined ? 'cibubur' : String(body.office);
      if (!(await officeNames()).has(office)) return json({ error: 'office' }, 400);
      const email = body.email.trim().toLowerCase();
      const users = await allUsers();
      const existing = users.find((u) => u.email?.toLowerCase() === email);
      if (existing) {
        // Akun sudah ada (mis. pernah dihapus dari admin): pakai lagi dengan kata sandi baru.
        const res = await service(`/auth/v1/admin/users/${existing.id}`, {
          method: 'PUT',
          body: JSON.stringify({ password: body.password, ban_duration: 'none', email_confirm: true })
        });
        if (!res.ok) return json({ error: 'update' }, 500);
      } else {
        const res = await service('/auth/v1/admin/users', {
          method: 'POST',
          body: JSON.stringify({ email, password: body.password, email_confirm: true })
        });
        if (!res.ok) return json({ error: 'create' }, 500);
      }
      const ins = await service('/rest/v1/portal_admins?on_conflict=email', {
        method: 'POST',
        headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
        body: JSON.stringify({ email, role, office })
      });
      if (!ins.ok) return json({ error: 'admin' }, 500);
      return json({ ok: true });
    }

    // Aksi untuk satu akun staf: bukan diri sendiri dan bukan super admin.
    const id = String(body.id ?? '');
    if (!/^[0-9a-f-]{36}$/i.test(id)) return json({ error: 'id' }, 400);
    const userRes = await service(`/auth/v1/admin/users/${id}`);
    if (!userRes.ok) return json({ error: 'not_found' }, 404);
    const target = (await userRes.json()) as AuthUser;
    const email = target.email?.toLowerCase() ?? '';
    const [admins, supers] = await Promise.all([emailsOf('portal_admins'), emailsOf('portal_super_admins')]);
    if (!admins.has(email)) return json({ error: 'not_staff' }, 404);
    if (email === me.email || supers.has(email)) return json({ error: 'protected' }, 403);

    if (action === 'set_office') {
      const office = String(body.office ?? '');
      if (!(await officeNames()).has(office)) return json({ error: 'office' }, 400);
      // Kantor selain Cibubur belum memakai Smart Messenger: peran dikembalikan ke staf.
      const patch = office === 'cibubur' ? { office } : { office, role: 'staf' };
      const res = await service(`/rest/v1/portal_admins?email=eq.${encodeURIComponent(email)}`, {
        method: 'PATCH',
        headers: { Prefer: 'return=minimal' },
        body: JSON.stringify(patch)
      });
      return res.ok ? json({ ok: true }) : json({ error: 'update' }, 500);
    }
    if (action === 'set_role') {
      if (!validRole(body.role)) return json({ error: 'role' }, 400);
      const res = await service(`/rest/v1/portal_admins?email=eq.${encodeURIComponent(email)}`, {
        method: 'PATCH',
        headers: { Prefer: 'return=minimal' },
        body: JSON.stringify({ role: body.role })
      });
      return res.ok ? json({ ok: true }) : json({ error: 'update' }, 500);
    }
    if (action === 'reset_password') {
      if (!validPassword(body.password)) return json({ error: 'password' }, 400);
      const res = await service(`/auth/v1/admin/users/${id}`, { method: 'PUT', body: JSON.stringify({ password: body.password }) });
      return res.ok ? json({ ok: true }) : json({ error: 'update' }, 500);
    }
    if (action === 'disable' || action === 'enable') {
      const res = await service(`/auth/v1/admin/users/${id}`, {
        method: 'PUT',
        body: JSON.stringify({ ban_duration: action === 'disable' ? BAN_FOREVER : 'none' })
      });
      if (res.ok && action === 'disable') {
        // Keluar dari semua perangkat & tampil offline di Kantor.
        await service(`/rest/v1/admin_presence?email=eq.${encodeURIComponent(email)}`, {
          method: 'PATCH',
          body: JSON.stringify({ state: 'offline' })
        }).catch(() => undefined);
      }
      return res.ok ? json({ ok: true }) : json({ error: 'update' }, 500);
    }
    if (action === 'delete') {
      await service(`/rest/v1/portal_admins?email=eq.${encodeURIComponent(email)}`, { method: 'DELETE' });
      await service(`/rest/v1/admin_presence?email=eq.${encodeURIComponent(email)}`, { method: 'DELETE' }).catch(() => undefined);
      const res = await service(`/auth/v1/admin/users/${id}`, { method: 'DELETE' });
      return res.ok ? json({ ok: true }) : json({ error: 'delete' }, 500);
    }
    return json({ error: 'action' }, 400);
  } catch {
    return json({ error: 'server' }, 500);
  }
});
