// Tus cuentas de Lichess y Chess.com, en la versión de internet. Se conectan en /connect/ y se administran en Perfil.
window.journeyCuentas = (() => {
  const RUTA = '/api/db/cuentas';
  const S = journeySync;
  const DIA = 86400000,
    ESPERA = 30 * DIA; // entre un cambio de cuenta y el siguiente
  const todas = async ns => (await fetch('/api/db/' + ns, { cache: 'no-store' })).json();
  // {lista, antes, cambios, borradas}: las conectadas, la última que hubo en cada sitio, cuándo se cambió por otra
  // y las que quitaste con sus partidas: nube.js no las lleva a tus otros dispositivos.
  const doc = async () => (await todas('cuentas'))['cuentas/main']?.d || {};
  const leer = async () => S.cuentas(await doc());
  const pedir = async url => {
    const r = await fetch('/api/fetch?url=' + encodeURIComponent(url));
    if (!r.ok) throw r.status;
    return r.json();
  };
  const clave = c => c.sitio + '/' + c.usuario.toLowerCase();
  const lim = s => String(s ?? '').replace(/[&<>"]/g, c => '&#' + c.charCodeAt(0) + ';');
  async function guardar(d) {
    const r = await fetch(RUTA + '?p=cuentas/main', { method: 'PUT', body: JSON.stringify({ d, t: Date.now() }) });
    if (!r.ok) throw Error('guardar');
    // Le pide al navegador que no borre lo guardado cuando falte espacio.
    navigator.storage?.persist?.().catch(() => {});
  }
  const llegaron = r => (r.failed?.length ? 'No se pudo consultar ' + r.failed.join(' ni ') + '. ' : '') + (r.added === 1 ? 'Se importó 1 partida nueva.' : r.added ? `Se importaron ${r.added} partidas nuevas.` : r.failed?.length ? '' : 'No hay partidas nuevas.');

  // Quién es ese usuario: {sitio, usuario, desde, ratings}. Si no se puede saber, tira el número de error.
  const RITMOS = [['bullet', 'Bullet'], ['blitz', 'Blitz'], ['rapid', 'Rápida'], ['classical', 'Clásica']];
  const deLichess = x => ({ sitio: 'Lichess', usuario: x.username, desde: x.createdAt, ratings: RITMOS.filter(([k]) => x.perfs?.[k]?.games).map(([k, n]) => [n, x.perfs[k].rating]) });
  async function deChesscom(usuario) {
    if (!/^[\w-]{2,30}$/.test(usuario)) throw 404;
    const url = 'https://api.chess.com/pub/player/' + usuario.toLowerCase(),
      [x, r] = await Promise.all([pedir(url), pedir(url + '/stats').catch(() => ({}))]);
    return { sitio: 'Chess.com', usuario, desde: x.joined * 1000, ratings: RITMOS.filter(([k]) => r['chess_' + k]?.last).map(([k, n]) => [n, r['chess_' + k].last.rating]) };
  }

  // Volver a la misma cuenta se puede siempre; cambiarla por otra, una vez cada 30 días. Devuelve desde cuándo, o nada si ya se puede.
  const otra = (d, c) => d.antes?.[c.sitio] && d.antes[c.sitio].toLowerCase() !== c.usuario.toLowerCase();
  async function espera(c) {
    const d = await doc(),
      hasta = (d.cambios?.[c.sitio] || 0) + ESPERA;
    return otra(d, c) && hasta > Date.now() ? { hasta, antes: d.antes[c.sitio] } : null;
  }
  // La conecta. Una por sitio: para poner otra hay que desconectar la que está.
  async function conectar({ sitio, usuario }) {
    const d = await doc(),
      c = { sitio, usuario },
      lista = S.cuentas(d);
    if (lista.some(x => x.sitio === sitio) || (await espera(c))) throw Error('ocupada');
    await guardar({ lista: [...lista, c], antes: { ...d.antes, [sitio]: usuario }, cambios: otra(d, c) ? { ...d.cambios, [sitio]: Date.now() } : d.cambios || {}, borradas: marcar(d, c, false) });
  }
  function marcar(d, c, si) {
    const { [clave(c)]: _, ...b } = d.borradas || {};
    return si ? { ...b, [clave(c)]: Date.now() } : b;
  }
  async function desconectar(c, borrar) {
    const d = await doc();
    await guardar({ lista: S.cuentas(d).filter(x => !S.misma(x, c)), antes: { ...d.antes, [c.sitio]: c.usuario }, cambios: d.cambios || {}, borradas: marcar(d, c, borrar) });
  }
  // Las que bajaron de esa cuenta: [[ruta, partida]].
  const bajadas = async c => Object.entries(await todas('inbox')).filter(([, x]) => x.d?.pgn && S.misma(S.cuentaDe(x.d), c)).map(([p, x]) => [p, x.d]);

  // Perfil: qué cuentas hay. Se conectan en /connect/; acá se administran. Avisa con cambio() cuando algo es distinto.
  // contar(cuenta) dice cuántas partidas suyas hay, con las del archivo; hasta que se leen devuelve null y valen las bajadas.
  async function perfil(host, cambio, contar) {
    let abierta = '',
      nota = '',
      lista = [];
    const total = async c => contar?.(c) ?? (await bajadas(c)).length;
    async function pintar() {
      lista = await leer();
      const filas = await Promise.all(
        lista.map(async (c, i) => {
          const n = await total(c),
            url = c.sitio === 'Lichess' ? 'https://lichess.org/@/' : 'https://www.chess.com/member/',
            si = abierta === clave(c);
          return `<li><a href="${url + encodeURIComponent(c.usuario)}" target="_blank" rel="noopener">${lim(c.usuario)}</a><span class="mut">${lim(c.sitio)} · ${n === 1 ? '1 partida' : n + ' partidas'}</span><button class="lk" data-abre="${i}" aria-expanded="${si}">${si ? 'Cerrar' : 'Administrar'}</button>${si ? await panel(c, i) : ''}</li>`;
        }),
      );
      const faltan = ['Lichess', 'Chess.com'].filter(s => !lista.some(c => c.sitio === s));
      host.innerHTML = `<ul class="ctas">${filas.join('')}${faltan.map(s => `<li><b class="mut">${s}</b><span class="mut">Sin conectar</span><a class="lk" href="/connect/">Conectar</a></li>`).join('')}</ul><p class="mut" role="status">${lim(nota)}</p>`;
    }
    async function panel(c, i) {
      const n = (await bajadas(c)).length;
      return `<div class="admin"><button class="lk" data-mas="${i}">Importar partidas anteriores</button><h3>Desconectar</h3><p class="mut">Para usar otra cuenta de ${c.sitio}, primero hay que desconectar la actual. Se permite un cambio cada 30 días.</p><button class="op" data-deja="${i}"><b>Desconectar y conservar las partidas</b><span class="mut">Las partidas importadas siguen en tus estadísticas</span></button>${n ? `<button class="op" data-borra="${i}"><b>Desconectar y eliminar las partidas</b><span class="mut">Se eliminan ${n} partidas con sus análisis. No se puede deshacer</span></button>` : ''}</div>`;
    }
    const decir = t => (host.querySelector('[role=status]').textContent = nota = t);
    host.onclick = async e => {
      const b = e.target.closest('button'),
        d = b?.dataset;
      if (!d) return;
      const c = lista[d.abre ?? d.mas ?? d.deja ?? d.borra];
      if (d.abre) {
        abierta = abierta === clave(c) ? '' : clave(c);
        nota = '';
        await pintar();
        return host.querySelector(`[data-abre="${d.abre}"]`)?.focus();
      }
      // Borrar pide un segundo toque en el mismo botón.
      if (d.borra && !d.seguro) {
        d.seguro = 1;
        b.firstChild.textContent = 'Confirmar eliminación';
        return;
      }
      for (const x of host.querySelectorAll('.admin button')) x.disabled = true;
      try {
        if (d.mas) await viejas(c);
        else {
          decir(d.borra ? 'Eliminando…' : 'Desconectando…');
          const suyas = d.borra ? await bajadas(c) : [];
          await desconectar(c, !!d.borra);
          for (const [p] of suyas) for (const ns of ['inbox', 'analysis']) await fetch(`/api/db/${ns}?p=${encodeURIComponent(p)}`, { method: 'DELETE' });
          abierta = '';
          nota = d.borra ? `Se desconectó ${c.usuario} y se eliminaron sus partidas.` : `Se desconectó ${c.usuario}. Sus partidas se conservaron.`;
        }
      } catch (x) {
        console.error(x);
        nota = 'Ocurrió un error. Intentá nuevamente.';
      }
      await cambio?.();
      await pintar();
    };
    // Cada vez pide más: 500 de Lichess y un año de Chess.com, y así.
    async function viejas(c) {
      decir('Buscando partidas…');
      const k = 'cj-mas/' + clave(c),
        n = 1 + (+(localStorage.getItem(k) ?? localStorage.getItem('cj-mas')) || 0),
        r = await S.sync({ force: true, todo: true, solo: c, max: 500 * n, meses: 12 * n });
      if (!r.failed?.length) localStorage.setItem(k, n);
      nota = llegaron(r);
    }
    await pintar();
    return pintar;
  }
  return { leer, espera, conectar, bajadas, perfil, llegaron, deLichess, deChesscom };
})();
