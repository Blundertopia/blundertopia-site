// La barra de arriba, igual en todas las páginas: las secciones, Ajustes y la lista de herramientas (tecla K).
window.journeyMenu = true;
(() => {
  const icon = d => `<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.6" fill="none" stroke-linejoin="round" stroke-linecap="round"><path d="${d}"/></svg>`;
  const NAV = [
    ['inicio', 'Inicio', '/'],
    ['jugar', 'Jugar', '/secciones/#jugar'],
    ['partidas', 'Partidas', '/secciones/#partidas'],
    ['aperturas', 'Aperturas', '/secciones/#aperturas'],
    ['entrenar', 'Entrenar', '/secciones/#entrenar'],
    ['estadisticas', 'Estadísticas', '/secciones/#est-resumen'],
    ['perfil', 'Perfil', '/profile/'],
  ];
  // En el celular las secciones van abajo, con ícono y nombre corto. Perfil queda arriba, al lado de Ajustes.
  const CEL = {
    inicio: ['Inicio', 'M4 11 12 4l8 7v9h-5v-6H9v6H4Z'],
    jugar: ['Jugar', 'M8.2 16c0-2.8 4.4-3.2 4.8-6l-4.4 2.4-3.2-2 5.2-5.6.4-2.4 2.4 2.4c4.4.4 6 5.2 4.8 11.2ZM10.8 7.6h.1M6.6 18.8h10.8M4.6 21.6h14.8'],
    partidas: ['Partidas', 'M8 6h12M8 12h12M8 18h12M4 6h.2M4 12h.2M4 18h.2'],
    aperturas: ['Aperturas', 'M12 6Q8 3 2 5v14q6-2 10 1 4-3 10-1V5Q16 3 12 6Zm0 0v14M5 9h4m-4 4h3'],
    entrenar: ['Entrenar', 'M4 4h7v4a2 2 0 1 0 4 0V4h5v7h-4a2 2 0 1 0 0 4h4v5h-7v-4a2 2 0 1 0-4 0v4H4Z'],
    estadisticas: ['Datos', 'M4 20h16M6 16v-5M11 16V6M16 16V9M20 16v-3'],
    perfil: ['Perfil', 'M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM4 21c0-9 16-9 16 0'],
  };
  const DE = { warmup: 'jugar', clean20: 'jugar', defend: 'jugar', 'tilt-guard': 'jugar', review: 'partidas', openings: 'aperturas', blunder: 'entrenar', vision: 'entrenar', puzzles: 'entrenar', endgames: 'entrenar' };
  const aj = window.ChessJourney.ajustes;
  const LENGUAS = [['es', 'Español'], ['en', 'English']],
    OTRO = LENGUAS.find(x => x[0] !== window.ChessJourney.idioma);
  const host = document.createElement('div');
  host.id = 'v2navigation';
  const root = host.attachShadow({ mode: 'open' });
  root.innerHTML = `<style>
 :host{display:block;width:100%;color:#e6dfd0;font:16px/1.4 DM,system-ui}
 *{box-sizing:border-box}
 a,button{padding:0;font:inherit;color:inherit;background:none;border:0;text-decoration:none;cursor:pointer;text-align:left}
 :focus-visible{outline:2px solid #e6be72;outline-offset:2px}
 nav{position:relative;display:flex;align-items:center;gap:6px;height:60px;padding:0 28px;border-bottom:1px solid #39413a}
 nav>a{color:#aaaa9e;font-weight:500;padding:18px 14px 17px;border-bottom:2px solid transparent;margin-bottom:-1px}
 nav>a:hover{color:#e6dfd0}
 nav>a[aria-current]{color:#e6dfd0}
 #raya{position:absolute;left:0;bottom:-1px;width:100px;height:2px;background:#e6be72;transform-origin:0 0;transform:scaleX(0);transition:transform .42s cubic-bezier(.22,.8,.24,1)}
 nav>a.marca{display:flex;align-items:center;gap:10px;font:510 26px/1 News,serif;letter-spacing:-.8px;color:#e6dfd0;padding-left:0;margin-right:22px;border:0}
 .marca>svg{width:32px;height:32px;stroke-width:1.45;color:#e6be72;margin-top:-5px}
 #peg{flex:none;width:36px;height:36px;margin-top:-7px}
 .marca em{font-weight:420;color:#e6be72}
 nav>a[data-k=perfil]{order:1;padding:0;margin:0 2px;border:0;width:42px;height:42px;display:grid;place-items:center}
 nav>a[data-k=perfil] svg{display:block;width:34px;height:34px;padding:6px;border-radius:50%;border:1.5px solid #4a544b;stroke-width:1.8;transition:background .25s,color .25s,border-color .25s}
 nav>a[data-k=perfil] span{display:none}
 nav>a[data-k=perfil]:hover svg{color:#e6dfd0;border-color:#aaaa9e}
 nav>a[data-k=perfil][aria-current] svg{background:#e6be72;border-color:#e6be72;color:#251b05}
 #guia{width:42px;height:42px;text-align:center;font-weight:600;color:#aaaa9e}
 #guia:hover{color:#e6dfd0}
 #abre{order:2}
 .otra,#entra[hidden]{display:none}
 #entra{order:1;display:flex;align-items:center;gap:8px;min-height:36px;margin:0 6px;padding:0 12px;border:1px solid #39413a;color:#e6dfd0;font-size:14px;font-weight:500;white-space:nowrap}
 #entra:hover{background:#29302a}
 #entra:not([hidden])~a[data-k=perfil]{display:none}
 /* Dentro del sitio es un enlace de texto, como Reportar. El botón de Google queda en la portada y en Perfil. */
 #entra .ap,#entra .cel{display:none}
 :host(:not([data-en=portada])) #entra{border:0;margin:0;min-height:42px;font-size:16px;color:#aaaa9e}
 :host(:not([data-en=portada])) #entra:hover{background:none;color:#e6dfd0}
 :host(:not([data-en=portada])) #entra :is(svg,.por){display:none}
 :host(:not([data-en=portada])) #entra .ap{display:inline}
 @media(max-width:560px){:host([data-en=portada]) #entra .por{display:none}:host([data-en=portada]) #entra{padding:0 9px}}
 .lengua p{position:relative;display:grid;grid-template-columns:1fr 1fr;border:1px solid #4a544b;margin:0}
 .lengua i{position:absolute;inset:0 50% 0 0;background:#e6be72;transition:transform .28s cubic-bezier(.22,.8,.24,1)}
 .lengua p.en i{transform:translateX(100%)}
 .lengua button{position:relative;min-height:42px;text-align:center;color:#aaaa9e;font-weight:500;transition:color .2s}
 .lengua button[aria-pressed=true]{color:#251b05}
 /* En la portada: la marca, el otro idioma y entrar. */
 :host([data-en=espera]) nav{visibility:hidden}
 :host([data-en=portada]) :is(nav>a[data-k],#raya,#guia,#reporta,#abre){display:none}
 :host([data-en=portada]) .otra{display:flex;align-items:center;min-height:44px;padding:0 14px;color:#aaaa9e;font-weight:500}
 :host([data-en=portada]) .otra{margin-left:auto}
 :host([data-en=portada]) .otra:hover{color:#e6dfd0}
 #reporta{margin-left:auto;min-height:42px;padding:0 12px;color:#aaaa9e;font-weight:500}
 #reporta:hover{color:#e6dfd0}
 #abre{min-height:42px;padding:0 15px;border:1px solid #39413a;font-weight:500}
 #abre:hover,#abre[aria-expanded=true]{background:#29302a}
 #aj{position:absolute;right:28px;top:60px;z-index:99;width:310px;background:#29302a;padding:8px 18px 12px;box-shadow:0 10px 30px #0008}
 #aj[hidden]{display:none}
 #aj>button,#aj>a{display:flex;justify-content:space-between;align-items:center;width:100%;min-height:44px}
 #aj>a{color:#e6be72;font-weight:500}
 #aj>a:hover{text-decoration:underline;text-underline-offset:4px}
 #aj>.lengua{border:0}
 #aj>div{border-top:1px solid #39413a;padding:10px 0;display:grid;gap:2px}
 #aj>div+a{border-top:1px solid #39413a}
 #aj small{color:#aaaa9e;font-size:14px}
 .son p{display:flex;margin:4px 0 0}
 .son p button{flex:1;min-height:38px;text-align:center;color:#aaaa9e;border-bottom:2px solid #4a544b}
 .son p button[aria-pressed=true]{color:#e6dfd0;border-color:#e6be72;font-weight:600}
 input{width:100%;accent-color:#e6be72;margin:12px 0 4px;background:none}
 input::-moz-range-track{background:#4a544b;height:4px}
 input::-moz-range-progress{background:#e6be72;height:4px}
 dialog{width:min(94vw,560px);max-height:88vh;overflow:auto;overscroll-behavior:contain;background:#1d221d;border:1px solid #39413a;padding:0 20px 16px;color:#e6dfd0}
 dialog::backdrop{background:#000a}
 dialog h3{font:500 19px News,serif;margin:20px 0 6px}
 dialog a{display:flex;align-items:center;gap:12px;min-height:44px;padding:0 8px;border-top:1px solid #39413a;font-weight:500}
 dialog a:hover{background:#29302a}
 dialog a svg{color:#e6be72;flex:none;width:20px;height:20px}
 dialog a span{font-weight:400;font-size:14px;color:#aaaa9e;margin-left:auto;text-align:right}
 #rep h2{font:500 26px/1.1 News,serif;margin:22px 0 4px}
 #rep p{color:#aaaa9e;font-size:15px;margin:0 0 12px}
 #rep textarea{display:block;width:100%;min-height:116px;resize:vertical;font:inherit;color:#e6dfd0;background:#141815;border:1px solid #4a544b;padding:10px 12px}
 #rep .pie{display:flex;align-items:center;gap:16px;margin-top:12px}
 #rep .bt{background:#e6be72;color:#251b05;font-weight:600;min-height:42px;padding:0 20px;white-space:nowrap;font-variant-numeric:tabular-nums}
 #rep .bt:disabled{background:#2c332d;color:#aaaa9e;cursor:default}
 #rep .lk{color:#aaaa9e;min-height:36px;text-decoration:underline;text-underline-offset:4px}
 #rep .lk:hover{color:#e6dfd0}
 #rep .pie a{display:inline;border:0;padding:0;color:#e6be72;text-decoration:underline;text-underline-offset:4px}
 #rep li{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:2px 14px;border-top:1px solid #39413a;padding:10px 0}
 #rep ul{list-style:none;margin:0;padding:0}
 #rep li span{white-space:pre-wrap;overflow-wrap:anywhere}
 #rep li small{color:#aaaa9e;font-size:14px;grid-column:1}
 #rep li small b{color:#7fb8a8;font-weight:500}
 nav>a[data-k]:not([data-k=perfil]) svg,nav>a[data-k] small,#abre svg,#volver{display:none}
 @media(max-width:760px){
  nav{height:54px;padding:0 8px 0 16px;gap:0}
  nav>a.marca{font-size:23px;gap:8px;margin:0;white-space:nowrap}
  .marca>svg{width:27px;height:27px}
  #peg{width:31px;height:31px}
  #reporta,#raya{display:none}
  #entra,:host(:not([data-en=portada])) #entra{min-height:44px;margin:0 0 0 auto}
  :host(:not([data-en=portada])) #entra{padding:0 8px;font-size:15px}
  :host(:not([data-en=portada])) #entra .ap{display:none}
  :host(:not([data-en=portada])) #entra .cel{display:inline}
  :host([data-en=herramienta]) #entra{margin-left:0}
  #guia{order:1;width:44px;height:44px}
  :host([data-en=herramienta]) #guia{margin-left:auto}
  :host([data-en=herramienta]) #entra:not([hidden])~#guia{margin-left:0}
  #abre{border:0;min-height:44px;width:44px;display:grid;place-items:center;color:#aaaa9e}
  #abre span{display:none}
  #abre svg{display:block;width:24px;height:24px}
  #aj{right:0;left:0;width:auto;top:54px;max-height:calc(100svh - 54px);overflow:auto}
  nav>a[data-k]{position:fixed;z-index:90;bottom:0;left:calc(var(--i)*100%/6);width:calc(100%/6 + 1px);height:calc(60px + env(safe-area-inset-bottom));margin:0;padding:8px 0 0;background:#1d221d;border:0;border-top:1px solid #39413a;display:grid;justify-items:center;align-content:start;gap:2px}
  nav>a[data-k]:not([data-k=perfil]) svg{display:block;width:24px;height:24px}
  nav>a[data-k] small{display:block;font-size:12px;line-height:1.3}
  nav>a[data-k] span{display:none}
  nav>a[aria-current]{color:#e6be72}
  nav>a[data-k=perfil]{position:static;width:44px;height:44px;margin:0 0 0 auto;padding:0;background:none;border:0;place-content:center}
  nav>a[data-k=perfil] small{display:none}
  /* Adentro de una herramienta la barra se va: queda el tablero y una flecha para volver. */
  :host([data-en=herramienta]) :is(nav>a[data-k],nav>a.marca){display:none}
  :host([data-en=herramienta]) #volver{display:flex;align-items:center;gap:6px;margin:0 auto 0 -8px;padding:0 10px 0 0;min-height:44px;border:0;color:#e6dfd0}
 }
 @media(prefers-reduced-motion:no-preference){dialog[open]{animation:enter .16s ease-out}@keyframes enter{from{opacity:0;transform:translateY(8px)}}}
 </style><nav aria-label="Secciones"><a id="volver" href="/">${icon('M15 5l-7 7 7 7')}<span></span></a><a class="marca" href="/">${window.journeyPegasus ? '<i id="peg"></i>' : icon(CEL.jugar[1])}<span>${window.journeySitio.nombre.replace(/ (\S+)$/, ' <em>$1</em>')}</span></a><a id="entra" href="/profile/" hidden><svg viewBox="0 0 48 48" width="18" height="18" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.7 1.2 9.2 3.6l6.9-6.9C35.9 2.4 30.5 0 24 0 14.6 0 6.5 5.4 2.6 13.2l8 6.2C12.4 13.7 17.7 9.5 24 9.5Z"/><path fill="#4285F4" d="M47 24.6c0-1.6-.2-3.1-.4-4.6H24v9h12.9c-.6 3-2.3 5.5-4.8 7.2l7.7 6C44.4 38 47 32 47 24.6Z"/><path fill="#FBBC05" d="M10.5 28.6a14.5 14.5 0 0 1 0-9.2l-8-6.2a24 24 0 0 0 0 21.6l8-6.2Z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.7-6c-2.2 1.5-4.9 2.3-8.2 2.3-6.3 0-11.6-4.2-13.5-9.9l-8 6.2C6.5 42.6 14.6 48 24 48Z"/></svg><span class="por">Iniciar sesión con Google</span><span class="ap">Iniciar sesión</span><span class="cel">Ingresar</span></a>${NAV.map(([k, n, u]) => `<a data-k="${k}" href="${u}" aria-label="${n}">${icon(CEL[k][1])}<span>${n}</span><small>${CEL[k][0]}</small></a>`).join('')}<i id="raya"></i><button class="otra" data-idioma="${OTRO[0]}" lang="${OTRO[0]}">${OTRO[1]}</button><button id="reporta" title="Informar un problema o sugerir un cambio">Reportar</button><button id="guia" aria-label="Guía de esta página" title="Guía de esta página">?</button><button id="abre" aria-expanded="false" aria-label="Ajustes">${icon('M4 7h9m5 0h2M4 17h2m5 0h9M18 7a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0ZM11 17a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0Z')}<span>Ajustes</span></button><div id="aj" hidden></div></nav>
 <dialog aria-label="Todas las herramientas">${window.journeyTools.map(([g, L]) => `<h3>${g}</h3>` + L.map(([n, u, h, d]) => `<a href="${u}">${icon(d)}${n}<span>${h}</span></a>`).join('')).join('')}</dialog><dialog id="rep" aria-label="Reportar"></dialog>`;
  const $ = s => root.querySelector(s),
    panel = $('#aj'),
    abre = $('#abre'),
    dialog = $('dialog');
  document.body.prepend(host);
  // Pegasus (pegasus.js) vive en el logo.
  window.journeyPegasus?.casa($('#peg'));

  // El pie, igual en todas las páginas. Con poco contenido queda abajo de la pantalla. Mientras se juega o se resuelve no aparece:
  // en las herramientas, cuando el tablero está a la vista; en Maia y en la sesión, por local/tokens.css.
  // Cafecito es solo para Argentina: el país lo marca dev/sitio/trabajador.js en la página.
  if (window.ChessJourney.web) {
    // La versión de la página que está abierta la escribe dev/sitio/armar.cjs.
    const { version = '', pais } = document.documentElement.dataset;
    const pie = document.createElement('div');
    pie.id = 'pie';
    pie.attachShadow({ mode: 'open' }).innerHTML = `<style>
 :host([hidden]){display:none!important}
 :host{display:block;position:sticky;top:100vh;clear:both;color:#aaaa9e;font:16px/1.4 DM,system-ui}
 footer{display:flex;flex-wrap:wrap;align-items:center;gap:0 28px;max-width:1720px;margin:auto;padding:14px 28px;box-sizing:border-box;border-top:1px solid #39413a}
 p{margin:0 auto 0 0}
 small{margin-left:8px;font-size:12px;color:#8a8b80}
 a{color:inherit;text-decoration:none;line-height:44px}
 a:hover{color:#e6dfd0}
 :focus-visible{outline:2px solid #e6be72;outline-offset:2px}
 @media(max-width:760px){footer{padding:14px 16px}p{flex-basis:100%}}
 </style><footer><p>Gratis y de código abierto. <small>${version}</small></p><a href="/secciones/#entrenar">Ver los ejercicios</a><a href="https://github.com/Blundertopia/blundertopia-site">Código</a><a href="https://github.com/Blundertopia/blundertopia-site/issues">Informar un problema</a><a href="/privacy/">Privacidad</a><a href="/terms/">Términos</a><a href="/creditos/">Créditos</a>${pais === 'AR' ? '<a href="https://cafecito.app/blundertopia">Donar en Cafecito</a>' : ''}<a href="https://github.com/sponsors/MauroEBordon">Donar en GitHub</a></footer>`;
    const poner = () => {
      document.body.append(pie);
      const t = document.body.dataset.studio && document.querySelector('#board');
      if (t) new ResizeObserver(() => (pie.hidden = t.offsetWidth > 0)).observe(t);
    };
    document.readyState === 'loading' ? addEventListener('DOMContentLoaded', poner) : poner();
  }
  root.querySelectorAll('nav>a[data-k]').forEach((a, i) => a.style.setProperty('--i', i));

  // Idioma: queda en una cookie, porque es el servidor el que elige qué versión de cada página manda.
  function hablar(k) {
    if (!k || k === window.ChessJourney.idioma) return;
    document.cookie = 'cj-idioma=' + k + ';path=/;max-age=31536000;samesite=lax';
    if (host.dataset.en === 'portada') sessionStorage.setItem('cj-mismo', 1); // sigue el mismo problema
    // Primero se ve el cambio en el selector y después se va la página.
    panel.querySelector('.lengua p')?.classList.toggle('en', k === 'en');
    const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!quieto) for (const m of document.querySelectorAll('main')) m.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 260, fill: 'forwards' });
    setTimeout(() => location.reload(), quieto ? 0 : 260);
  }
  $('.otra').onclick = e => hablar(e.currentTarget.dataset.idioma);

  // La sección en la que estás.
  function marcar() {
    const t = location.pathname.match(/^\/tools\/([\w-]+)/)?.[1],
      h = location.hash.slice(1),
      k = t ? DE[t] : location.pathname.startsWith('/secciones') ? (/^est/.test(h) ? 'estadisticas' : /^ap/.test(h) ? 'aperturas' : h || 'partidas') : /^\/(profile|connect)/.test(location.pathname) ? 'perfil' : /^\/(en\/|index\.html)?$/.test(location.pathname) ? 'inicio' : '';
    const sec = t && NAV.find(x => x[0] === k);
    // Quien usa alguna sección ya entró: desde ahí, Inicio es su Inicio y no la portada. En Perfil todavía puede no haber nada.
    if (k && k !== 'inicio' && k !== 'perfil') try { localStorage.setItem('cj-dentro', 1); } catch {}
    const portada = k === 'inicio' && window.journeyPortada ? document.documentElement.dataset.portada || 'espera' : 'no';
    host.dataset.en = sec ? 'herramienta' : { si: 'portada', no: '', espera: 'espera' }[portada];
    document.documentElement.style.setProperty('--barra', sec || portada === 'si' ? '0px' : '60px');
    if (sec) {
      // Si entraste desde Inicio, la flecha vuelve a Inicio.
      const desde = document.referrer === location.origin + '/' ? NAV[0] : sec;
      $('#volver').href = desde[2];
      $('#volver span').textContent = desde[1];
    }
    for (const a of root.querySelectorAll('nav>a[data-k]'))
      if (a.dataset.k === k) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    $('#guia').hidden = !k;
    rayar(k);
  }
  // La raya de la sección en la que estás. Entre una página y otra sale de donde estaba.
  let rayada = '';
  function rayar(k = rayada, anda = true) {
    const r = $('#raya'),
      poner = k => {
        const a = root.querySelector(`nav>a[data-k="${k}"]`);
        r.style.transform = a && k !== 'perfil' ? `translateX(${a.offsetLeft}px) scaleX(${a.offsetWidth / 100})` : r.style.transform.replace(/scaleX.*/, 'scaleX(0)');
      },
      quieta = k => {
        r.style.transition = 'none';
        poner(k);
        r.offsetWidth;
        r.style.transition = matchMedia('(prefers-reduced-motion: reduce)').matches ? 'none' : '';
      };
    if (!rayada) quieta(sessionStorage.getItem('cj-raya') || k);
    if (anda) poner(k);
    else quieta(k);
    sessionStorage.setItem('cj-raya', (rayada = k));
  }
  marcar();
  document.fonts.ready.then(() => rayar(rayada, false));
  addEventListener('resize', () => rayar(rayada, false));
  $('#guia').onclick = () => window.journeyGuia?.abrir();
  addEventListener('hashchange', marcar);
  // Iniciar sesión queda a la vista en todas las páginas mientras no haya sesión. Aparece solo si el sitio tiene cuentas activadas;
  // en las vistas previas no lo están, y ahí se muestra igual, hacia Perfil, para poder verlo.
  fetch('/account/yo', { cache: 'no-store' }).then(r => r.json()).then(x => {
    const e = $('#entra');
    if (x.activo) e.href = '/account/login?volver=' + encodeURIComponent(location.pathname);
    e.hidden = !!x.cuenta || !(x.activo || location.hostname.endsWith('.workers.dev'));
    // Sin sesión, el botón ocupa el lugar de Perfil, y Perfil se abre desde Ajustes.
    if (!e.hidden) host.dataset.sesion = 'no';
  }).catch(() => {});
  // La portada avisa si se muestra.
  function conPortada() {
    marcar();
  }
  if (document.documentElement.dataset.portada) conPortada();
  else addEventListener('journeyportada', conPortada);

  // Ajustes: se aplican al instante y quedan en la base (local/shim.js).
  const son = () => window.ChessSound;
  function pintar() {
    const si = k => (aj.get(k) === false ? 'No' : 'Sí'),
      s = son();
    panel.innerHTML = `<div class="lengua" role="group" aria-label="Idioma"><p class="${window.ChessJourney.idioma}"><i></i>${LENGUAS.map(([k, n]) => `<button lang="${k}" data-idioma="${k}" aria-pressed="${k === window.ChessJourney.idioma}">${n}</button>`).join('')}</p></div><button data-si="coord"><span>Coordenadas</span><b>${si('coord')}</b></button><button data-si="desliza"><span>Animación de piezas</span><b>${si('desliza')}</b></button>${window.journeyPegasus ? `<button data-si="pegasus"><span>Pegasus, la mascota</span><b>${si('pegasus')}</b></button>` : ''}
 ${s ? `<div class="son"><small>Sonido</small><input type="range" min="0" max="100" step="5" value="${s.muted ? 0 : Math.round(s.volume * 100)}" aria-label="Volumen"><p>${s.sets.map((k, i) => `<button data-son="${k}" aria-pressed="${k === s.set}">${s.setNames[i]}</button>`).join('')}</p></div>` : ''}
 ${host.dataset.sesion === 'no' ? '<a href="/profile/">Perfil</a>' : ''}<a href="/profile/#tablero">Tablero</a><a href="/tools/tilt-guard/">Pausa mental</a><a href="/creditos/">Créditos y licencias</a>${window.ChessJourney.web ? '<a href="/privacy/">Privacidad</a><a href="/terms/">Términos de uso</a>' : ''}<button data-todas><span>Todas las herramientas</span><small>K</small></button><button data-reporta>Reportar</button>`;
  }
  function abrir(si) {
    panel.hidden = !si;
    abre.setAttribute('aria-expanded', String(si));
    if (!si) return;
    pintar();
    // Las páginas sin tablero no cargan el sonido: se trae recién acá.
    if (!son()) {
      const s = document.createElement('script');
      s.src = '/sound.js';
      // Volver a dibujar mientras se está apretando un botón haría perder ese clic.
      s.onload = () => panel.hidden || (panel.matches(':active') ? setTimeout(s.onload, 50) : pintar());
      document.head.append(s);
    }
  }
  abre.onclick = () => abrir(panel.hidden);
  panel.onclick = e => {
    const b = e.target.closest('button');
    if (!b) return;
    const d = b.dataset;
    if (d.idioma) return hablar(d.idioma);
    if (d.si) aj.set(d.si, aj.get(d.si) === false), d.si === 'pegasus' && window.journeyPegasus.volver();
    else if (d.son) {
      son().set = d.son;
      if (son().muted) son().muted = false;
      ['move', 'capture', 'check'].forEach((n, i) => setTimeout(() => son().play(n), i * 380));
    } else if ('todas' in d) return abrir(false), todas();
    else if ('reporta' in d) return $('#reporta').onclick();
    pintar();
    panel.querySelector(d.si ? `[data-si=${d.si}]` : `[data-son=${d.son}]`).focus();
  };
  panel.onchange = e => {
    son().volume = e.target.value / 100;
    son().muted = +e.target.value === 0;
    son().play('move');
  };
  document.addEventListener('pointerdown', e => {
    if (!panel.hidden && !e.composedPath().some(x => x === panel || x === abre)) abrir(false);
  });

  // Reportar: lo que anotás queda en tu base (data/db.json, sección «reportes»), con la página y la partida en la que estabas.
  const rep = $('#rep'),
    RUTA = '/api/db/reportes',
    lim = s => String(s ?? '').replace(/[&<>"]/g, c => '&#' + c.charCodeAt(0) + ';');
  let borrador = '',
    donde = null,
    reloj = 0;
  // Entre un reporte y otro pasa al menos un minuto. Mientras tanto se puede seguir escribiendo.
  const falta = () => Math.min(60, Math.ceil(((+localStorage.getItem('cj-reporte') || 0) + 60000 - Date.now()) / 1000));
  function esperaRep() {
    clearTimeout(reloj);
    const b = rep.querySelector('[data-r=guardar]'),
      s = falta();
    b.disabled = s > 0;
    b.textContent = 'Guardar' + (s > 0 ? ` (${s})` : '');
    if (s > 0 && rep.open) reloj = setTimeout(esperaRep, 1000);
  }
  // Se arma al abrir, antes de que la página cambie. game y cur son la partida o el análisis de cada herramienta.
  function contexto() {
    const x = { url: location.pathname + location.search + location.hash, titulo: document.title, ventana: innerWidth + 'x' + innerHeight, errores: window.ChessJourney.errors() };
    try { x.pgn = game.pgn(); x.fen = game.fen(); } catch {}
    try { if (cur?.g) Object.assign(x, { partida: cur.g.id, jugada: cur.ply, paso: cur.step }); } catch {}
    x.texto = (document.querySelector('main,#app') || document.body).innerText.replace(/\s+/g, ' ').slice(0, 1500);
    return x;
  }
  async function lista() {
    const [r, a] = await Promise.all([fetch(RUTA, { cache: 'no-store' }).then(r => r.json()), fetch('/local/arreglados.json', { cache: 'no-store' }).then(r => r.json()).catch(() => ({}))]);
    return Object.entries(r).map(([p, x]) => ({ p, ...x.d, listo: a[x.d.t] })).sort((x, y) => y.t - x.t);
  }
  async function pintarRep(aviso = '') {
    rep.innerHTML = `<h2>Reportar</h2><p>Describí un problema o una sugerencia. Se guarda junto con la pantalla actual.</p><textarea aria-label="Descripción" maxlength="4000">${lim(borrador)}</textarea><div class="pie"><button class="bt" data-r="guardar">Guardar</button><button class="lk" data-r="cerrar">Cerrar</button><span role="status">${aviso}</span></div><h3></h3><ul></ul>`;
    esperaRep();
    const L = await lista().catch(() => []);
    if (!L.length) return;
    rep.querySelector('h3').textContent = 'Anotados';
    rep.querySelector('ul').innerHTML = L.map(x => `<li><span>${lim(x.texto)}</span><button class="lk" data-r="borrar" data-p="${lim(x.p)}">Borrar</button><small>${new Date(x.t).toLocaleDateString('es-AR', { day: 'numeric', month: 'short' })} · ${lim((x.contexto?.titulo || '').split(' · ')[0])}${x.listo ? ` · <b>Arreglado${x.listo === true ? '' : ': ' + lim(x.listo)}</b>` : ''}</small></li>`).join('');
  }
  $('#reporta').onclick = async () => {
    abrir(false);
    donde = contexto();
    rep.showModal();
    pintarRep();
    rep.querySelector('textarea').focus();
  };
  rep.oninput = e => (borrador = e.target.value);
  rep.onclick = async e => {
    if (e.target === rep) return rep.close();
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.r === 'cerrar') return rep.close();
    let aviso = '';
    try {
      if (b.dataset.r === 'borrar') {
        const r = await fetch(RUTA + '?p=' + encodeURIComponent(b.dataset.p), { method: 'DELETE' });
        if (!r.ok) throw Error(r.status);
      } else {
        const texto = borrador.trim(),
          t = Date.now();
        if (!texto) return rep.querySelector('textarea').focus();
        if (falta() > 0) return esperaRep();
        b.disabled = true;
        const r = await fetch(RUTA + '?p=lista/' + t, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ t, d: { t, texto, contexto: donde } }) });
        if (!r.ok) throw Error(r.status);
        localStorage.setItem('cj-reporte', t);
        borrador = '';
        aviso = 'Guardado.';
        // En internet lo anotado queda solo en tu navegador: para que llegue, se manda por GitHub (es público y se puede editar antes).
        const { codigo } = window.journeySitio;
        if (window.ChessJourney.web && codigo) {
          const cuerpo = texto + '\n\n---\n' + [donde.url, donde.ventana, navigator.userAgent, ...donde.errores].join('\n');
          aviso = `Guardado en este navegador. <a href="${lim(codigo + '/issues/new?' + new URLSearchParams({ title: texto.split('\n')[0].slice(0, 80), body: cuerpo.slice(0, 4000) }))}" target="_blank" rel="noopener">Enviar por GitHub</a>`;
        }
      }
    } catch {
      aviso = 'No se pudo guardar. Recargá la página e intentá nuevamente.';
    }
    pintarRep(aviso);
  };
  // Lo que escribís acá no mueve el tablero ni abre otras cosas.
  rep.onkeydown = e => {
    e.stopPropagation();
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) rep.querySelector('[data-r=guardar]').click();
  };

  function todas() {
    for (const a of dialog.querySelectorAll('a')) a.toggleAttribute('aria-current', a.href === location.href);
    dialog.showModal();
  }
  dialog.onclick = e => {
    if (e.target === dialog || e.target.closest('a')) dialog.close();
  };
  document.addEventListener(
    'keydown',
    e => {
      if (e.key === 'Escape' && !panel.hidden) {
        abrir(false);
        abre.focus();
      }
      if (rep.open || window.journeyGuia?.abierta || e.key.toLowerCase() !== 'k' || e.ctrlKey || e.metaKey || e.altKey || e.composedPath()[0].matches?.('input,textarea,select,[contenteditable]') || document.querySelector('dialog[open]')) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (dialog.open) dialog.close();
      else todas();
    },
    true,
  );
})();
