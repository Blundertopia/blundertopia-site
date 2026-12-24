// Cuentas de blundertopia.com: entrar con Google y guardar el progreso de quien quiera sincronizarlo.
// Cada persona tiene su propio objeto (Durable Object) con su base. Nadie más que su sesión llega a él.
// De Google se guarda solo el correo, para mostrar con qué cuenta entraste. Sus llaves no se guardan.
import { DurableObject } from 'cloudflare:workers';
import { CONTEOS, LLAVE_NUMEROS, numeros } from './numeros.js';

const GOOGLE = 'https://accounts.google.com/o/oauth2/v2/auth',
  LLAVES = 'https://oauth2.googleapis.com/token';
const SESION = '__Host-blundertopia',
  PASO = '__Host-entrar';
const ANIO = 365 * 864e5,
  CUERPO = 8e6, // lo máximo por pedido
  TODO = 20e6, // y por persona, comprimido
  VUELTA = 2e6,
  DOCS = 10000, // registros por persona
  CUPO = 3000, // registros por persona y por día: el límite diario del plan gratis es de todos
  MINUTO = 90, // pedidos por persona y por minuto
  SESIONES = 20,
  AVISOS = 5000; // del conteo de uso, por día: si alguien lo infla, no gasta el límite de todos

const b64 = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const azar = () => b64(crypto.getRandomValues(new Uint8Array(32)));
const huella = async t => b64(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)));
const galleta = (req, n) => (req.headers.get('Cookie') || '').split(/;\s*/).find(c => c.startsWith(n + '='))?.slice(n.length + 1);
const poner = (n, v, seg) => `${n}=${v}; Path=/; Max-Age=${seg}; HttpOnly; Secure; SameSite=Lax`;
const json = (x, status = 200, galletas = []) => {
  const h = new Headers({ 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
  galletas.forEach(g => h.append('Set-Cookie', g));
  return new Response(JSON.stringify(x), { status, headers: h });
};
const ir = (a, galletas = []) => {
  const h = new Headers({ Location: a, 'Cache-Control': 'no-store' });
  galletas.forEach(g => h.append('Set-Cookie', g));
  return new Response(null, { status: 302, headers: h });
};

// Lee el pedido contando lo que llega: Content-Length puede faltar. Devuelve null si se pasa.
async function leer(req, tope) {
  if (+req.headers.get('Content-Length') > tope || !req.body) return null;
  const partes = [];
  let n = 0;
  for await (const p of req.body) {
    if ((n += p.byteLength) > tope) return null;
    partes.push(p);
  }
  return new Blob(partes).text();
}

export class Cuenta extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.minuto = [0, 0]; // cuál y cuántos pedidos
  }
  // Sin cuenta creada no se escribe nada.
  hay() { return this.sql.exec("SELECT 1 FROM sqlite_master WHERE name='dato'").toArray().length > 0; }
  dato(k) { return this.sql.exec('SELECT v FROM dato WHERE k=?', k).toArray()[0]?.v; }
  valida(h) { return this.hay() && this.sql.exec('SELECT 1 FROM sesion WHERE h=? AND vence>?', h, Date.now()).toArray().length > 0; }

  async entrar(correo, h) {
    this.ctx.storage.transactionSync(() => {
      this.sql.exec(`CREATE TABLE IF NOT EXISTS dato(k TEXT PRIMARY KEY, v) WITHOUT ROWID;
        CREATE TABLE IF NOT EXISTS sesion(h TEXT PRIMARY KEY, vence INTEGER) WITHOUT ROWID;
        CREATE TABLE IF NOT EXISTS doc(ns TEXT, p TEXT, rev INTEGER, t INTEGER, z TEXT, PRIMARY KEY(ns, p));
        CREATE INDEX IF NOT EXISTS doc_rev ON doc(rev);`);
      if (!this.dato('nac')) this.sql.exec("INSERT INTO dato VALUES('nac',?),('creada',?),('rev',0),('peso',0)", crypto.randomUUID(), new Date().toISOString());
      this.sql.exec("INSERT OR REPLACE INTO dato VALUES('correo',?)", correo);
      this.sql.exec('DELETE FROM sesion WHERE vence<?', Date.now());
      this.sql.exec('INSERT INTO sesion VALUES(?,?)', h, Date.now() + ANIO);
      this.sql.exec('DELETE FROM sesion WHERE h NOT IN (SELECT h FROM sesion ORDER BY vence DESC LIMIT ?)', SESIONES);
    });
  }
  async yo(h) { return this.valida(h) ? { correo: this.dato('correo'), nac: this.dato('nac'), creada: this.dato('creada') } : null; }
  async salir(h) { if (this.hay()) this.sql.exec('DELETE FROM sesion WHERE h=?', h); }
  async borrar(h) {
    if (!this.valida(h)) return false;
    await this.ctx.storage.deleteAll();
    return true;
  }

  // El conteo de uso va en un objeto aparte, que no es la cuenta de nadie: cuántos por día, y nada más.
  // Usa esta misma clase porque una nueva impediría volver a una versión anterior desde Cloudflare.
  async contar(que) {
    this.sql.exec('CREATE TABLE IF NOT EXISTS conteo(dia TEXT, que TEXT, n INTEGER, PRIMARY KEY(dia, que)) WITHOUT ROWID');
    const dia = new Date(Date.now() - 8 * 36e5).toISOString().slice(0, 10); // el de Argentina, desde las 5
    if ((this.sql.exec('SELECT sum(n) AS n FROM conteo WHERE dia=?', dia).one().n || 0) >= AVISOS) return;
    this.sql.exec('INSERT INTO conteo VALUES(?,?,1) ON CONFLICT DO UPDATE SET n=n+1', dia, que);
  }
  async conteo() {
    return this.sql.exec("SELECT 1 FROM sqlite_master WHERE name='conteo'").toArray().length ? this.sql.exec('SELECT dia, que, n FROM conteo ORDER BY dia').toArray() : [];
  }

  // Guarda lo que manda un navegador y le devuelve lo que cambió desde la última vez.
  // Un cambio entra solo si parte de la versión actual; si no, el navegador recibe esa versión, junta las dos y vuelve a mandar.
  async sinc(h, { nac, desde, cambios }) {
    if (!this.valida(h)) return { status: 401 };
    if (nac !== this.dato('nac')) return { status: 409 };
    const m = Math.floor(Date.now() / 6e4), hoy = Math.floor(m / 1440);
    if (this.minuto[0] !== m) this.minuto = [m, 0];
    if (++this.minuto[1] > MINUTO) return { status: 429 };
    let cupo = this.dato('dia') === hoy ? this.dato('cupo') : 0;
    if (cupo + cambios.length > CUPO) return { status: 429 };
    const cupoAntes = cupo;
    const hechos = [], suyos = new Set();
    let lleno = false;
    this.ctx.storage.transactionSync(() => {
      const antes = this.dato('rev');
      let rev = antes, peso = this.dato('peso'),
        cuantos = this.dato('docs') ?? this.sql.exec('SELECT count(*) AS n FROM doc').one().n;
      for (const c of cambios) {
        const a = this.sql.exec('SELECT rev, length(z) AS n FROM doc WHERE ns=? AND p=?', c.ns, c.p).toArray()[0];
        if ((a?.rev || 0) !== c.rev) continue;
        // Borrar algo que nunca llegó acá: no hay nada que guardar.
        if (!a && c.z === null) { hechos.push([c.ns, c.p, 0]); continue; }
        const mas = (c.z?.length || 0) - (a?.n || 0) + (a ? 0 : c.p.length + 100);
        if ((mas > 0 && peso + mas > TODO) || (!a && cuantos >= DOCS)) { lleno = true; continue; }
        peso += mas;
        if (!a) cuantos++;
        cupo++;
        this.sql.exec('INSERT OR REPLACE INTO doc VALUES(?,?,?,?,?)', c.ns, c.p, ++rev, c.t, c.z);
        hechos.push([c.ns, c.p, rev]);
        suyos.add(rev);
      }
      if (rev !== antes) this.sql.exec("INSERT OR REPLACE INTO dato VALUES('rev',?),('peso',?),('docs',?)", rev, peso, cuantos);
    });
    const docs = [];
    let hasta = desde, tam = 0, mas = false;
    for (const d of this.sql.exec('SELECT ns, p, rev, t, z FROM doc WHERE rev>? ORDER BY rev', desde)) {
      if (tam > VUELTA) { mas = true; break; }
      hasta = d.rev;
      if (suyos.has(d.rev)) continue;
      docs.push(d);
      tam += (d.z?.length || 0) + 100;
    }
    // Bajar también gasta, aunque diez veces menos.
    cupo += Math.floor(docs.length / 10);
    if (cupo !== cupoAntes) this.sql.exec("INSERT OR REPLACE INTO dato VALUES('dia',?),('cupo',?)", hoy, cupo);
    return { status: 200, hechos, docs, desde: hasta, mas, lleno };
  }
}

const entero = x => Number.isSafeInteger(x) && x >= 0;
const bien = c => c && /^(_uso|_partidas|[a-z0-9][a-z0-9_-]{0,59})$/.test(c.ns) && typeof c.p === 'string' && c.p.length > 0 && c.p.length <= 300 && entero(c.rev) && Number.isFinite(c.t) && (c.z === null || typeof c.z === 'string');

export async function cuentas(req, env, url) {
  const ruta = url.pathname.slice('/account/'.length);
  // La dirección provisoria no tiene cuentas.
  const activo = !!(env.GOOGLE_ID && env.GOOGLE_SECRETO) && ['blundertopia.com', 'localhost'].includes(url.hostname);
  // Sin sesión, "yo" se contesta acá: la barra lo pregunta en cada página (app/local/v2.js) y no toca ninguna base, así que no gasta el freno.
  if (ruta === 'yo' && req.method === 'GET' && !(activo && galleta(req, SESION))) return json({ activo, cuenta: null });
  // Freno por conexión, antes de despertar la base de nadie.
  if (env.FRENO && !(await env.FRENO.limit({ key: req.headers.get('CF-Connecting-IP') || '' })).success) return json({}, 429);
  const conteo = () => env.CUENTAS.get(env.CUENTAS.idFromName('conteo'));
  if (ruta === 'numeros' && req.method === 'GET') return (await huella(url.searchParams.get('k') || '')) === (env.LLAVE_NUMEROS || LLAVE_NUMEROS) ? numeros(await conteo().conteo()) : json({}, 404);
  const [id, llave] = (galleta(req, SESION) || '').split('.');
  let mia = null;
  if (/^[0-9a-f]{64}$/.test(id) && llave) try { mia = env.CUENTAS.get(env.CUENTAS.idFromString(id)); } catch {}
  const h = mia && (await huella(llave));

  if (req.method === 'GET') {
    if (ruta === 'yo') {
      const c = activo && mia ? await mia.yo(h) : null;
      return json({ activo, cuenta: c && { ...c, uid: id } });
    }
    if (!activo) return json({ activo }, 404);
    const vuelta = url.origin + '/account/google';
    if (ruta === 'login') {
      const v = url.searchParams.get('volver') || '',
        volver = /^\/([a-z0-9_-]+\/)*$/.test(v) ? v : '/',
        estado = azar(), secreto = azar(), nonce = azar();
      const g = new URL(env.GOOGLE_PAGINA || GOOGLE);
      g.search = new URLSearchParams({ client_id: env.GOOGLE_ID, redirect_uri: vuelta, response_type: 'code', scope: 'openid email', state: estado, nonce, code_challenge: await huella(secreto), code_challenge_method: 'S256', prompt: 'select_account' });
      return ir(g.href, [poner(PASO, [estado, secreto, nonce, volver].join('.'), 600)]);
    }
    if (ruta === 'google') {
      const [estado, secreto, nonce, volver = '/'] = (galleta(req, PASO) || '').split('.'),
        fin = poner(PASO, '', 0),
        mal = x => ir(volver + '?login=' + x, [fin]);
      if (url.searchParams.get('error')) return mal('no');
      if (!estado || url.searchParams.get('state') !== estado) return mal('error');
      const r = await fetch(env.GOOGLE_LLAVES || LLAVES, {
        method: 'POST',
        body: new URLSearchParams({ code: url.searchParams.get('code') || '', client_id: env.GOOGLE_ID, client_secret: env.GOOGLE_SECRETO, redirect_uri: vuelta, grant_type: 'authorization_code', code_verifier: secreto }),
      }).catch(() => null);
      if (!r?.ok) { console.error('Google', r?.status, (await r?.json().catch(() => null))?.error); return mal('error'); }
      // Llega directo de Google por HTTPS: alcanza con mirar para quién es y si sigue vigente.
      let q;
      try {
        const p = (await r.json()).id_token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
        q = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(p), c => c.charCodeAt(0))));
      } catch { return mal('error'); }
      if (!['https://accounts.google.com', 'accounts.google.com'].includes(q.iss) || q.aud !== env.GOOGLE_ID || q.nonce !== nonce || !(q.exp * 1000 > Date.now()) || !q.sub) return mal('error');
      const suya = env.CUENTAS.idFromName('google:' + q.sub), nueva = azar();
      await env.CUENTAS.get(suya).entrar(q.email || '', await huella(nueva));
      return ir(volver + '?login=ok', [fin, poner(SESION, suya + '.' + nueva, ANIO / 1000)]);
    }
    return json({}, 404);
  }

  // Solo desde nuestras páginas.
  if (req.method !== 'POST' || req.headers.get('Origin') !== url.origin) return json({}, 403);
  if (ruta === 'contar') {
    const que = await leer(req, 20);
    if (!CONTEOS.some(c => c[0] === que)) return json({}, 400);
    await conteo().contar(que);
    return json({ ok: true });
  }
  if (!mia) return json({}, 401);
  const chau = [poner(SESION, '', 0)];
  if (ruta === 'salir') { await mia.salir(h); return json({ ok: true }, 200, chau); }
  if (ruta === 'borrar') return (await mia.borrar(h)) ? json({ ok: true }, 200, chau) : json({}, 401);
  if (ruta === 'sinc') {
    const t = await leer(req, CUERPO);
    if (t === null) return json({}, 413);
    let x = null;
    try { x = JSON.parse(t); } catch {}
    if (!x || !entero(x.desde) || typeof x.nac !== 'string' || !Array.isArray(x.cambios) || x.cambios.length > 300 || !x.cambios.every(bien)) return json({}, 400);
    const { status, ...r } = await mia.sinc(h, x);
    return json(r, status);
  }
  return json({}, 404);
}
