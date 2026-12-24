// Qué apertura se jugó: la última posición de la partida que tiene nombre en el catálogo (aperturas.json).
(() => {
  // Mismo hash (FNV-1a) que tools/review/book.json. No cuenta los relojes de jugadas del FEN.
  function key(fen) {
    const text = fen.split(' ').slice(0, 4).join(' ');
    let hash = 0x811c9dc5;
    for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 0x01000193) >>> 0;
    return hash.toString(36);
  }
  let catalogue = null, loading = null;
  function load() {
    return loading ??= fetch('/local/aperturas.json').then(r => r.json()).then(data => (catalogue = data));
  }
  // fens[i] es la posición después de i medias jugadas. Devuelve null si nada tiene nombre o no se cargó el catálogo.
  function find(fens, data = catalogue) {
    if (!data) return null;
    for (let i = Math.min(fens.length - 1, 40); i > 0; i--) {
      const n = data.positions[key(fens[i])];
      if (n === undefined) continue;
      const label = data.names[n];
      return { eco: label.slice(0, 3), name: label.slice(4), ply: i };
    }
    return null;
  }
  const api = { key, load, find };
  if (typeof module !== 'undefined') module.exports = api;
  else window.journeyOpenings = api;
})();
