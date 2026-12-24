// El único lugar donde se conecta una cuenta de Lichess o Chess.com (versión de internet).
// Lichess confirma quién sos (OAuth con PKCE: no pide registrar la app ni ningún permiso). Chess.com no lo ofrece sin una
// solicitud, así que va el usuario y se muestra de quién es antes de traer nada.
(() => {
  if (!window.ChessJourney.web) return location.replace('/profile/');
  const host = document.getElementById('conecta'),
    $ = s => host.querySelector(s),
    C = journeyCuentas,
    X = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';'),
    LENGUA = window.ChessJourney.idioma === 'en' ? 'en' : 'es-AR',
    quieto = matchMedia('(prefers-reduced-motion: reduce)'),
    LICHESS = 'https://lichess.org',
    VUELTA = location.origin + '/connect/',
    APP = 'blundertopia.com',
    IDA = 'cj-ida'; // lo que hace falta para terminar al volver de Lichess
  const FLECHA = '<svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" aria-hidden="true"><path d="M4 12h16M14 6l6 6-6 6"/></svg>';
  // Íconos de Simple Icons (CC0): cada marca es de su dueño.
  const DIBUJO = {
    Lichess: 'M10.457 6.161a.237.237 0 0 0-.296.165c-.8 2.785 2.819 5.579 5.214 7.428.653.504 1.216.939 1.591 1.292 1.745 1.642 2.564 2.851 2.733 3.178a.24.24 0 0 0 .275.122c.047-.013 4.726-1.3 3.934-4.574a.257.257 0 0 0-.023-.06L18.204 3.407 18.93.295a.24.24 0 0 0-.262-.293c-1.7.201-3.115.435-4.5 1.425-4.844-.323-8.718.9-11.213 3.539C.334 7.737-.246 11.515.085 14.128c.763 5.655 5.191 8.631 9.081 9.532.993.229 1.974.34 2.923.34 3.344 0 6.297-1.381 7.946-3.85a.24.24 0 0 0-.372-.3c-3.411 3.527-9.002 4.134-13.296 1.444-4.485-2.81-6.202-8.41-3.91-12.749C4.741 4.221 8.801 2.362 13.888 3.31c.056.01.115 0 .165-.029l.335-.197c.926-.546 1.961-1.157 2.873-1.279l-.694 1.993a.243.243 0 0 0 .02.202l6.082 10.192c-.193 2.028-1.706 2.506-2.226 2.611-.287-.645-.814-1.364-2.306-2.803-.422-.407-1.21-.941-2.124-1.56-2.364-1.601-5.937-4.02-5.391-5.984a.239.239 0 0 0-.165-.295z',
    'Chess.com': 'M12 0a3.85 3.85 0 0 0-3.875 3.846A3.84 3.84 0 0 0 9.73 6.969l-2.79 1.85c0 .622.144 1.114.434 1.649H9.83c-.014.245-.014.549-.014.925 0 .025.003.048.006.071-.064 1.353-.507 3.472-3.62 5.842-.816.625-1.423 1.495-1.806 2.533a.33.33 0 0 0-.045.084 8.124 8.124 0 0 0-.39 2.516c0 .1.216 1.561 8.038 1.561s8.038-1.46 8.038-1.561c0-2.227-.824-4.048-2.24-5.133-4.034-3.08-3.586-5.74-3.644-6.838h2.458c.29-.535.434-1.027.434-1.649l-2.79-1.836a3.86 3.86 0 0 0 1.604-3.123A3.873 3.873 0 0 0 13.445.275c-.004-.002-.01.004-.015.004A3.76 3.76 0 0 0 12 0Z',
  };
  const icono = s => `<svg class="marca" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="${DIBUJO[s]}"/></svg>`;
  let lista = [],
    vista = null; // la cuenta que se está mirando en «Confirmar cuenta»

  const pantalla = (titulo, texto, derecha) => {
    host.innerHTML = `<div><h1>${titulo}</h1><p>${texto}</p></div><div>${derecha}</div>`;
    host.focus({ preventScroll: true });
  };
  const UNA = 'Las partidas nuevas se importan automáticamente.';

  async function elegir(nota = '') {
    lista = await C.leer();
    const fila = s => {
      const c = lista.find(c => c.sitio === s);
      return c
        ? `<div class="sitio ya">${icono(s)}<span class="n">${s}</span><span class="mut">Cuenta conectada: ${X(c.usuario)}</span></div>`
        : `<button class="sitio" data-sitio="${s}">${icono(s)}<span class="n">${s}</span><span class="mut">${s === 'Lichess' ? 'Iniciar sesión en Lichess' : 'Ingresar nombre de usuario'}</span>${FLECHA}</button>`;
    };
    pantalla(
      lista.length > 1 ? 'Cuentas conectadas' : 'Conectar cuenta',
      lista.length > 1 ? 'Las partidas nuevas se importan automáticamente.' : UNA,
      `${fila('Lichess')}${fila('Chess.com')}<div class="pie"><p class="mut" role="status">${nota}</p>${lista.length ? '<a class="lk" href="/profile/">Administrar cuentas</a>' : '<a class="lk" href="/">Cancelar</a>'}</div>`,
    );
  }

  /* ---------- Lichess ---------- */
  const b64 = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const azar = () => b64(crypto.getRandomValues(new Uint8Array(32)));
  async function irALichess() {
    const ida = { clave: azar(), estado: azar(), t: Date.now() };
    localStorage.setItem(IDA, JSON.stringify(ida));
    const reto = b64(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(ida.clave)));
    location.href = LICHESS + '/oauth?' + new URLSearchParams({ response_type: 'code', client_id: APP, redirect_uri: VUELTA, code_challenge_method: 'S256', code_challenge: reto, state: ida.estado });
  }
  async function volver(q) {
    let ida = null;
    try { ida = JSON.parse(localStorage.getItem(IDA)); } catch {}
    localStorage.removeItem(IDA);
    history.replaceState(null, '', '/connect/');
    if (q.get('error')) return elegir('No se conectó la cuenta porque no se autorizó el acceso en Lichess.');
    if (!ida || ida.estado !== q.get('state') || Date.now() - ida.t > 36e5) return elegir('La sesión de conexión venció. Intentá nuevamente.');
    pantalla('Conectar cuenta', UNA, '<div class="tramo"><p class="mut" role="status">Verificando la cuenta…</p></div>');
    try {
      const r = await fetch(LICHESS + '/api/token', { method: 'POST', body: new URLSearchParams({ grant_type: 'authorization_code', code: q.get('code'), code_verifier: ida.clave, redirect_uri: VUELTA, client_id: APP }) });
      if (!r.ok) throw r.status;
      const permiso = { Authorization: 'Bearer ' + (await r.json()).access_token };
      try {
        const y = await fetch(LICHESS + '/api/account', { headers: permiso });
        if (!y.ok) throw y.status;
        vista = C.deLichess(await y.json());
      } finally {
        // Ya sabemos quién es: el permiso no se guarda.
        fetch(LICHESS + '/api/token', { method: 'DELETE', headers: permiso }).catch(() => {});
      }
    } catch (e) {
      console.error(e);
      return elegir('No se pudo verificar la cuenta de Lichess. Intentá nuevamente.');
    }
    return mostrar();
  }

  /* ---------- Chess.com ---------- */
  function nombre(valor = '', nota = 'No se requiere contraseña. Las partidas son públicas.') {
    pantalla('Conectar cuenta', UNA, `<form class="tramo"><label for="usuario"><h2>Nombre de usuario de Chess.com</h2></label><div class="campo"><input id="usuario" name="usuario" autocomplete="off" autocapitalize="none" spellcheck="false" maxlength="30" value="${X(valor)}"><button class="lk" aria-label="Buscar">${FLECHA}</button></div><p class="mut" role="status">${nota}</p><button class="lk" type="button" data-volver>Volver</button></form>`);
    $('#usuario').focus();
  }
  async function buscar(usuario) {
    const nota = $('[role=status]'),
      b = $('.campo button');
    b.disabled = true;
    nota.textContent = 'Buscando…';
    try {
      vista = await C.deChesscom(usuario);
    } catch (e) {
      b.disabled = false;
      nota.textContent = e === 404 ? 'No existe ese usuario en Chess.com.' : e === 429 ? 'Chess.com limitó las consultas. Intentá nuevamente en un minuto.' : 'No se pudo conectar con Chess.com. Intentá nuevamente.';
      return $('#usuario').focus();
    }
    await mostrar();
  }

  /* ---------- Confirmar cuenta ---------- */
  async function mostrar() {
    const e = await C.espera(vista),
      dia = t => new Date(t).toLocaleDateString(LENGUA, { day: 'numeric', month: 'long' }),
      desde = vista.desde ? new Date(vista.desde).toLocaleDateString(LENGUA, { month: 'long', year: 'numeric' }) : '';
    const quien = `<div class="quien"><span class="mut de">${icono(vista.sitio)}${vista.sitio}</span><span class="n">${X(vista.usuario)}</span>${desde ? `<span class="mut">Miembro desde ${desde}</span>` : ''}</div>`;
    if (e) return pantalla('Cambio no disponible', `La cuenta de ${vista.sitio} se cambió hace menos de 30 días. Podrás conectar otra a partir del ${dia(e.hasta)}. La cuenta ${X(e.antes)} se puede volver a conectar en cualquier momento.`, `<div class="tramo">${quien}<button class="lk" data-volver>Volver</button></div>`);
    pantalla('Confirmar cuenta', UNA, `<div class="tramo">${quien}<div class="nums">${vista.ratings.map(([n, v]) => `<div><span class="n num">${+v}</span><span class="mut">${n}</span></div>`).join('')}</div><div class="fila"><button class="bt" data-si>Confirmar</button><button class="lk" data-no>Usar otra cuenta</button></div><p class="mut" role="status"></p></div>`);
  }

  /* ---------- llegan las partidas ---------- */
  async function traer(guardada) {
    const c = { sitio: vista.sitio, usuario: vista.usuario };
    if (!guardada)
      try {
        for (const b of host.querySelectorAll('button')) b.disabled = true;
        await C.conectar(c);
      } catch (e) {
        console.error(e);
        for (const b of host.querySelectorAll('button')) b.disabled = false;
        return ($('[role=status]').textContent = e.message === 'ocupada' ? 'Ya hay una cuenta conectada de ese sitio. Podés administrarla en Perfil.' : 'El navegador no permite guardar datos. Intentá fuera del modo privado.');
      }
    pantalla('Importando partidas', 'Esto puede tardar unos segundos.', '');
    const r = await journeySync.sync({ force: true, todo: true, solo: c }).catch(e => (console.error(e), { failed: [c.sitio] })),
      P = (await C.bajadas(c)).map(x => x[1]);
    if (r.failed?.length && !P.length) return pantalla('Cuenta conectada', `No se pudieron importar las partidas porque ${c.sitio} no respondió.`, '<div class="tramo"><button class="bt" data-otravez>Reintentar</button><a class="lk" href="/">Ir a Inicio</a></div>');
    lista = await C.leer();
    const falta = ['Lichess', 'Chess.com'].find(s => !lista.some(c => c.sitio === s)),
      sigue = `<div class="fila"><a class="bt" href="/">Ir a Inicio</a>${falta ? `<button class="lk" data-sitio="${falta}">Conectar también ${falta}</button>` : ''}</div>`;
    if (!P.length) return pantalla('Cuenta conectada', 'La cuenta no tiene partidas para importar. Las nuevas se importarán automáticamente.', `<div class="tramo">${sigue}</div>`);
    dibujar(P, sigue);
  }
  // Una marca por partida, en el mes en que se jugó.
  function dibujar(P, sigue) {
    P.sort((a, b) => a.t - b.t);
    const meses = new Map();
    for (const g of P) {
      const d = new Date(g.t),
        k = d.getFullYear() * 12 + d.getMonth();
      meses.set(k, [...(meses.get(k) || []), g]);
    }
    const M = [...meses].slice(-12),
      mx = Math.max(...M.map(([, l]) => l.length)),
      sep = mx > 70 ? 0 : 2,
      alto = Math.max(1, Math.min(14, 260 / mx - sep)),
      total = M.reduce((n, [, l]) => n + l.length, 0);
    const conAnio = (M.find(([m]) => !(m % 12)) || M[0])[0]; // el año va una vez: en enero, o al principio
    let k = 0;
    const col = ([m, l]) => `<div>${l.map(g => `<i class="${g.res}" style="animation-delay:${Math.round((k++ / total) * 2200)}ms"></i>`).join('')}</div>`;
    const mes = ([m]) => `<span>${new Date(Math.floor(m / 12), m % 12).toLocaleDateString(LENGUA, { month: 'short' })}${m === conAnio ? ` ${Math.floor(m / 12)}` : ''}</span>`;
    host.innerHTML = `<div><span class="n num cifra" aria-hidden="true"></span><p role="status"></p><div id="listo" style="margin-top:26px" hidden>${sigue}</div></div><div><div class="columnas" style="--n:${M.length};--sep:${sep}px;--alto:${alto}px" role="img" aria-label="Partidas por mes">${M.map(col).join('')}</div><div class="columnas" style="--n:${M.length};margin-top:8px;align-items:start">${M.map(mes).join('')}</div><p class="mut ch" style="margin-top:12px">${meses.size > 12 ? 'Últimos 12 meses con partidas. ' : ''}Dorado: ganadas. Claro: tablas. Gris: perdidas.</p></div>`;
    const cifra = $('.cifra'),
      t0 = performance.now();
    const paso = t => {
      const p = quieto.matches ? 1 : Math.max(0, Math.min(1, (t - t0) / 2400));
      cifra.textContent = Math.round(P.length * p).toLocaleString(LENGUA);
      if (p < 1) return requestAnimationFrame(paso);
      $('[role=status]').textContent = P.length === 1 ? 'Se importó 1 partida. Las nuevas se importarán automáticamente.' : `Se importaron ${P.length} partidas. Las nuevas se importarán automáticamente.`;
      $('#listo').hidden = false;
    };
    requestAnimationFrame(paso);
  }

  host.onclick = e => {
    const d = e.target.closest('button')?.dataset;
    if (!d) return;
    if (d.sitio === 'Lichess') irALichess().catch(x => (console.error(x), elegir('No se pudo abrir Lichess. Intentá nuevamente.')));
    else if (d.sitio) nombre();
    else if ('volver' in d) elegir();
    else if ('no' in d) vista.sitio === 'Lichess' ? elegir('Para usar otra cuenta, cerrá sesión en Lichess e iniciá sesión con ella.') : nombre(vista.usuario);
    else if ('si' in d) traer();
    else if ('otravez' in d) traer(true);
  };
  host.onsubmit = e => {
    e.preventDefault();
    const u = $('#usuario').value.trim();
    u ? buscar(u) : $('#usuario').focus();
  };
  const q = new URLSearchParams(location.search);
  if (q.has('state') && (q.has('code') || q.has('error'))) volver(q);
  else elegir();
})();
