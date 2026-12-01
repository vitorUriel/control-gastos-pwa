// API (Express) conectada a Supabase (PostgreSQL). La secret key vive solo aquí, en variables de entorno.
const express = require('express'), path = require('path'), { createClient } = require('@supabase/supabase-js');
const URL_DB = process.env.SUPABASE_URL, KEY = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!URL_DB || !KEY) { console.error('Faltan las variables SUPABASE_URL y SUPABASE_SECRET_KEY'); process.exit(1); }
const sb = createClient(URL_DB, KEY, { auth: { persistSession: false, autoRefreshToken: false } });
const txt = (v, n, d = '') => String(v == null ? '' : v).trim().slice(0, n) || d;
const num = v => Math.round((+v || 0) * 100) / 100;
const fechaOk = f => { try { return new Date(f + 'T00:00:00Z').toISOString().slice(0, 10) === f; } catch (e) { return false; } };
const app = express(); app.disable('x-powered-by');
app.use((q, r, n) => {
  if (process.env.NODE_ENV === 'production' && q.headers['x-forwarded-proto'] === 'http') return r.redirect(301, 'https://' + q.headers.host + q.url);
  r.set({ 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'same-origin', 'Strict-Transport-Security': 'max-age=31536000' }); n();
});
app.use(express.json({ limit: '1mb' }));
// Sincronización: valida los datos, los guarda en Supabase (función sync_gastos) y devuelve el estado completo
app.post('/api/sync', async (q, r) => {
  const o = String(q.get('X-User') || '');
  if (!/^[a-z0-9]{16,48}$/.test(o)) return r.status(401).json({ error: 'usuario inválido' });
  const b = q.body || {};
  const gastos = (Array.isArray(b.gastos) ? b.gastos : []).slice(0, 5000).filter(g => g && g.id && num(g.monto) > 0 && num(g.monto) < 1e9)
    .map(g => ({ id: txt(g.id, 40), monto: num(g.monto), descr: txt(g.descr, 120), cat: txt(g.cat, 40, 'General'),
      fecha: fechaOk(g.fecha) ? g.fecha : new Date().toISOString().slice(0, 10), upd: Math.min(Math.floor(+g.upd) || Date.now(), 8e15), del: !!g.del }));
  const cats = [...new Set((Array.isArray(b.cats) ? b.cats : []).slice(0, 200).map(c => txt(c, 40)).filter(Boolean))];
  try {
    const { data, error } = await sb.rpc('sync_gastos', { p_owner: o, p_gastos: gastos, p_cats: cats });
    if (error) throw error;
    r.json(data);
  } catch (e) { console.error('sync:', e.message || e); r.status(502).json({ error: 'base de datos no disponible' }); }
});
// Comprueba la conexión con Supabase
app.get('/api/salud', async (q, r) => {
  const { error } = await sb.from('categorias').select('owner', { head: true, count: 'exact' }).limit(1);
  if (error) console.error('salud:', error.message);
  r.status(error ? 503 : 200).json({ ok: !error, db: error ? 'sin conexión a Supabase: revisa las variables y supabase.sql' : 'Supabase conectado' });
});
app.use(express.static(path.join(__dirname, 'public')));
app.listen(process.env.PORT || 3000, () => console.log('Servidor listo'));
