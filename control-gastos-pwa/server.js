// API REST + base de datos SQLite + servidor de la PWA (HTTPS lo da el hosting)
const express = require('express'), Database = require('better-sqlite3'), path = require('path');
const db = new Database(process.env.DB_PATH || path.join(__dirname, 'gastos.db'));
db.exec(`CREATE TABLE IF NOT EXISTS gastos(owner TEXT,id TEXT,monto REAL,descr TEXT,cat TEXT,fecha TEXT,upd INTEGER,del INTEGER DEFAULT 0,PRIMARY KEY(owner,id))`);
const up = db.prepare(`INSERT INTO gastos(owner,id,monto,descr,cat,fecha,upd,del) VALUES(@owner,@id,@monto,@descr,@cat,@fecha,@upd,@del)
 ON CONFLICT(owner,id) DO UPDATE SET monto=@monto,descr=@descr,cat=@cat,fecha=@fecha,upd=@upd,del=@del WHERE @upd>=upd`);
const all = db.prepare('SELECT id,monto,descr,cat,fecha,upd,del FROM gastos WHERE owner=? AND del=0');
const app = express(); app.disable('x-powered-by');
app.use((q, r, n) => {
  if (process.env.NODE_ENV === 'production' && q.headers['x-forwarded-proto'] === 'http') return r.redirect(301, 'https://' + q.headers.host + q.url);
  r.set({ 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'same-origin', 'Strict-Transport-Security': 'max-age=31536000' }); n();
});
app.use(express.json({ limit: '1mb' }));
// Sincronización: recibe los gastos del dispositivo (último cambio gana) y devuelve el estado completo
app.post('/api/sync', (q, r) => {
  const o = String(q.get('X-User') || '');
  if (!/^[a-z0-9]{16,48}$/.test(o)) return r.status(401).json({ error: 'usuario inválido' });
  const a = Array.isArray(q.body && q.body.gastos) ? q.body.gastos.slice(0, 5000) : [];
  db.transaction(() => { for (const g of a) { if (!g || !g.id) continue;
    up.run({ owner: o, id: String(g.id).slice(0, 40), monto: Math.round((+g.monto || 0) * 100) / 100, descr: String(g.descr || '').slice(0, 120),
      cat: String(g.cat || 'General').slice(0, 40), fecha: String(g.fecha || '').slice(0, 10), upd: +g.upd || Date.now(), del: g.del ? 1 : 0 }); } })();
  r.json({ gastos: all.all(o) });
});
app.get('/api/salud', (q, r) => r.json({ ok: true }));
app.use(express.static(path.join(__dirname, 'public')));
app.listen(process.env.PORT || 3000, () => console.log('Servidor listo'));
