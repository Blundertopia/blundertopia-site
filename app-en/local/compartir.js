// La ventana de Compartir: un enlace con el puzzle o la partida adentro (enlace.js).
// La abren Inicio, Corregir jugadas, el análisis, el final de una partida con Maia y lo compartido mismo.
window.journeyCompartir = (() => {
  // El enlace lo abre dev/sitio/trabajador.js, así que solo existe en internet.
  const activo = !!window.ChessJourney?.web;
  let caja, $;
  function montar() {
    caja = document.createElement('div');
    $ = s => caja.shadowRoot.querySelector(s);
    caja.attachShadow({ mode: 'open' }).innerHTML = `<style>
 *{box-sizing:border-box}
 dialog{width:min(94vw,520px);max-height:92vh;overflow:auto;overscroll-behavior:contain;background:#1d221d;border:1px solid #39413a;padding:0 20px 20px;color:#e6dfd0;font:16px/1.45 DM,system-ui}
 dialog::backdrop{background:#000a}
 h2{font:500 26px/1.1 News,serif;margin:22px 0 14px}
 img{display:block;width:100%;aspect-ratio:1200/630;background:#141815}
 p{color:#aaaa9e;font-size:15px;margin:14px 0}
 input{display:block;width:100%;min-height:46px;font:inherit;font-size:16px;color:#e6dfd0;background:#141815;border:1px solid #4a544b;padding:0 12px;text-overflow:ellipsis}
 div{display:flex;flex-wrap:wrap;align-items:center;gap:10px 18px;margin-top:14px}
 button,a{font:inherit;color:#aaaa9e;background:none;border:0;padding:0;min-height:44px;display:inline-flex;align-items:center;cursor:pointer;text-decoration:none}
 button:hover,a:hover{color:#e6dfd0}
 button.bt{background:#e6be72;color:#251b05;font-weight:650;padding:0 20px;min-width:148px;justify-content:center}
 button.b2{border:1px solid #4a544b;color:#e6dfd0;padding:0 16px}
 [hidden]{display:none}
 :focus-visible{outline:2px solid #e6be72;outline-offset:2px}
 @media(prefers-reduced-motion:no-preference){dialog[open]{animation:enter .16s ease-out}@keyframes enter{from{opacity:0;transform:translateY(8px)}}}
</style><dialog aria-labelledby="t"><h2 id="t"></h2><img alt="Link preview"><p></p><input readonly aria-label="Link"><div><button class="bt" autofocus data-c="copiar" aria-live="polite">Copy link</button><button class="b2" data-c="enviar">Send</button><a target="_blank" rel="noopener">Open</a><button data-c="cerrar">Close</button></div></dialog>`;
    document.body.append(caja);
    const d = $('dialog');
    d.onkeydown = e => e.stopPropagation(); // las teclas no mueven el tablero de abajo
    d.onclick = async e => {
      const c = e.target === d ? 'cerrar' : e.target.closest('[data-c]')?.dataset.c;
      if (c === 'cerrar') d.close();
      if (c === 'enviar') navigator.share({ title: $('h2').textContent, url: $('input').value }).catch(() => {});
      if (c === 'copiar') {
        $('input').select();
        const listo = await navigator.clipboard.writeText($('input').value).then(() => true, () => document.execCommand('copy'));
        $('.bt').textContent = listo ? 'Link copied' : 'Could not copy';
      }
    };
  }
  function mostrar(titulo, texto, ruta) {
    if (!caja) montar();
    const url = location.origin + ruta;
    $('h2').textContent = titulo;
    $('p').textContent = texto;
    $('input').value = $('a').href = url;
    $('img').src = url + '.png';
    $('.bt').textContent = 'Copy link';
    $('[data-c=enviar]').hidden = !navigator.share;
    $('dialog').showModal();
  }
  const { idioma } = window.ChessJourney;
  const abrir = p => mostrar('Share puzzle', 'No account needed to solve it. The link contains only the position and the moves: it does not include your username or the game.', '/puzzle/' + window.journeyEnlace.armar({ ...p, idioma }));
  const partida = p => mostrar('Share game', 'It can be viewed without an account. The link contains only the moves, the result and Maia\'s level: your username is not included.', '/partida/' + window.journeyEnlace.armarPartida({ ...p, idioma }, Chess));
  return { activo, abrir, partida };
})();
