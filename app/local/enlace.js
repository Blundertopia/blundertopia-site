// Un puzzle o una partida adentro de un enlace: /puzzle/<código> y /partida/<código>. No se guarda en ningún servidor.
// El del puzzle lleva la posición, la última jugada, la que se jugó y las que sirven. Nada más: ni usuarios, ni fecha, ni la partida.
// Lo usan la app y dev/sitio/trabajador.js, que arma la vista previa.
globalThis.journeyEnlace = (() => {
  const PIEZAS = 'PNBRQKpnbrqk', ENROQUES = 'KQkq', PROMO = ' nbrq', MAX = 6;
  const cas = s => 'abcdefgh'.indexOf(s[0]) + (s[1] - 1) * 8, nom = n => 'abcdefgh'[n & 7] + ((n >> 3) + 1);
  const suma = B => B.reduce((a, b) => (a * 31 + b) % 65521, 7);
  // Una jugada en 15 bits: desde, hasta y a qué se corona.
  const jug = u => cas(u) | (cas(u.slice(2)) << 6) | (Math.max(0, PROMO.indexOf(u[4] || ' ')) << 12);
  const uci = n => nom(n & 63) + nom((n >> 6) & 63) + (PROMO[(n >> 12) & 7] || '').trim();

  // p: {fen, buenas: [uci], jugada: uci, ultima: uci o '', grave, idioma}
  function armar(p) {
    const [filas, turno, enr, paso] = p.fen.split(' '), ocupa = new Uint8Array(8), piezas = [], B = [];
    filas.split('/').forEach((f, y) => {
      let x = 0;
      for (const c of f) {
        if (+c) { x += +c; continue; }
        ocupa[y] |= 1 << x++;
        piezas.push(PIEZAS.indexOf(c));
      }
    });
    if (piezas.length % 2) piezas.push(0);
    const buenas = p.buenas.slice(0, MAX), dos = n => B.push(n & 255, n >> 8);
    B.push((turno === 'b') | (p.idioma === 'en') << 1 | !!p.grave << 2 | !!p.ultima << 3 | buenas.length << 4);
    B.push([...ENROQUES].reduce((n, c, i) => n | enr.includes(c) << i, 0) | (paso === '-' ? 0 : 'abcdefgh'.indexOf(paso[0]) + 1) << 4);
    B.push(...ocupa);
    for (let i = 0; i < piezas.length; i += 2) B.push(piezas[i] | piezas[i + 1] << 4);
    dos(jug(p.jugada));
    if (p.ultima) dos(jug(p.ultima));
    buenas.forEach(u => dos(jug(u)));
    dos(suma(B));
    return btoa(String.fromCharCode(...B)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  // Devuelve lo mismo que recibe armar(), o null si el enlace está cortado o no es una posición.
  function leer(codigo) {
    if (!/^[\w-]{24,80}$/.test(codigo || '')) return null;
    let B;
    try { B = Uint8Array.from(atob(codigo.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)); } catch { return null; }
    let i = 0;
    const dos = () => (i += 2, B[i - 2] | B[i - 1] << 8);
    const [a, b] = B, n = (a >> 4) & 7;
    i = 2;
    const ocupa = B.slice(i, (i += 8)), total = [...ocupa].reduce((s, f) => s + f.toString(2).replace(/0/g, '').length, 0);
    if (total > 32 || !n || n > MAX || B.length !== 10 + Math.ceil(total / 2) + 2 * (n + 2 + (a >> 3 & 1))) return null;
    let k = 0, mal = false;
    const filas = [...ocupa].map(f => {
      let t = '', hueco = 0;
      for (let x = 0; x < 8; x++) {
        if (!(f >> x & 1)) { hueco++; continue; }
        const p = PIEZAS[B[10 + (k >> 1)] >> (k & 1) * 4 & 15];
        k++;
        if (!p) mal = true;
        t += (hueco || '') + p;
        hueco = 0;
      }
      return t + (hueco || '');
    });
    i += Math.ceil(total / 2);
    const jugada = uci(dos()), ultima = a >> 3 & 1 ? uci(dos()) : '', buenas = Array.from({ length: n }, () => uci(dos()));
    const F = filas.join('/'), paso = b >> 4 & 15;
    if (dos() !== suma(B.slice(0, -2)) || mal || paso > 8 || F.split('K').length !== 2 || F.split('k').length !== 2) return null;
    const turno = a & 1 ? 'b' : 'w';
    const fen = [F, turno, [...ENROQUES].filter((_, j) => b >> j & 1).join('') || '-', paso ? 'abcdefgh'[paso - 1] + (turno === 'w' ? 6 : 3) : '-', 0, 1].join(' ');
    return { fen, buenas, jugada, ultima, grave: !!(a >> 2 & 1), idioma: a >> 1 & 1 ? 'en' : 'es' };
  }

  /* ---------- una partida contra Maia: /partida/<código> ---------- */
  // Lleva la posición final (para la vista previa, que no sabe las reglas) y cada jugada en un byte: su lugar entre las legales, ordenadas.
  const legales = c => c.moves({ verbose: true }).map(m => m.from + m.to + (m.promotion || '')).sort();
  const mover = (c, u) => c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] });
  const MAX_JUGADAS = 600;
  // p: {jugadas: [uci], yo: 'w' o 'b', resultado: 0 derrota, 1 tablas, 2 victoria, nivel, idioma}
  function armarPartida(p, Chess) {
    const c = new Chess(), J = p.jugadas.slice(0, MAX_JUGADAS).map(u => { const n = legales(c).indexOf(u); mover(c, u); return n; });
    const tablero = c.fen().split(' ')[0].split('/').flatMap(f => [...f.replace(/\d/g, n => '.'.repeat(n))]);
    const B = [(p.idioma === 'en') | (p.yo === 'b') << 1 | p.resultado << 2, p.nivel & 255, p.nivel >> 8];
    for (let i = 0; i < 64; i += 8) B.push(tablero.slice(i, i + 8).reduce((n, x, j) => n | (x !== '.') << j, 0));
    const piezas = tablero.filter(x => x !== '.').map(x => PIEZAS.indexOf(x));
    if (piezas.length % 2) piezas.push(0);
    for (let i = 0; i < piezas.length; i += 2) B.push(piezas[i] | piezas[i + 1] << 4);
    B.push(...J);
    const s = suma(B);
    B.push(s & 255, s >> 8);
    return btoa(String.fromCharCode(...B)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  // Sin Chess da solo los datos y el tablero final. Con Chess, también las jugadas, y null si no llevan a ese final.
  function leerPartida(codigo, Chess) {
    if (!/^[\w-]{20,860}$/.test(codigo || '')) return null;
    let B;
    try { B = Uint8Array.from(atob(codigo.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)); } catch { return null; }
    const ocupa = [...B.slice(3, 11)], total = ocupa.reduce((s, f) => s + f.toString(2).replace(/0/g, '').length, 0), fin = 11 + Math.ceil(total / 2);
    if (B.length < fin + 3 || suma(B.slice(0, -2)) !== (B.at(-2) | B.at(-1) << 8) || B[0] > 11) return null;
    let k = 0;
    const tablero = ocupa.map(f => Array.from({ length: 8 }, (_, x) => (f >> x & 1 ? PIEZAS[B[11 + (k >> 1)] >> (k++ & 1) * 4 & 15] || '?' : '.')).join('')).join('/').replace(/\.+/g, h => h.length);
    if (tablero.includes('?') || tablero.split('K').length !== 2 || tablero.split('k').length !== 2) return null;
    const p = { tablero, yo: B[0] & 2 ? 'b' : 'w', resultado: B[0] >> 2 & 3, nivel: B[1] | B[2] << 8, idioma: B[0] & 1 ? 'en' : 'es' };
    if (!Chess) return p;
    const c = new Chess();
    p.jugadas = [];
    for (const n of B.slice(fin, -2)) {
      const u = legales(c)[n];
      if (!u) return null;
      mover(c, u);
      p.jugadas.push(u);
    }
    return c.fen().split(' ')[0] === tablero ? p : null;
  }
  return { armar, leer, armarPartida, leerPartida };
})();
