// Tu cuenta, en la versión de internet: entrar con Google, ver si está al día, salir y borrarla. Se dibuja en #cuenta.
// Lo que sincroniza está en nube.js y lo que corre en el servidor en dev/sitio/cuentas.js.
(async () => {
  const host = document.getElementById('cuenta'),
    nube = window.journeyNube?.aca;
  if (!host || !nube || !window.CompressionStream) return;
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const q = new URLSearchParams(location.search).get('login');
  if (q) history.replaceState(null, '', location.pathname + location.hash);
  const G = '<svg viewBox="0 0 48 48" width="18" height="18" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.7 1.2 9.2 3.6l6.9-6.9C35.9 2.4 30.5 0 24 0 14.6 0 6.5 5.4 2.6 13.2l8 6.2C12.4 13.7 17.7 9.5 24 9.5Z"/><path fill="#4285F4" d="M47 24.6c0-1.6-.2-3.1-.4-4.6H24v9h12.9c-.6 3-2.3 5.5-4.8 7.2l7.7 6C44.4 38 47 32 47 24.6Z"/><path fill="#FBBC05" d="M10.5 28.6a14.5 14.5 0 0 1 0-9.2l-8-6.2a24 24 0 0 0 0 21.6l8-6.2Z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.7-6c-2.2 1.5-4.9 2.3-8.2 2.3-6.3 0-11.6-4.2-13.5-9.9l-8 6.2C6.5 42.6 14.6 48 24 48Z"/></svg>';
  const PRIVACIDAD = '<span class="legal"><a href="/privacy/">Privacy</a> <a href="/terms/">Terms</a></span>';
  const caja = (html, nota = '') => {
    host.innerHTML = `<h2>Your account</h2>${html}<p class="mut" role="status">${nota}</p>`;
    host.hidden = false;
  };
  const decir = t => (host.querySelector('[role=status]').textContent = t);
  const boton = (id, f) => { const b = host.querySelector('#' + id); if (b) b.onclick = () => f(b); };
  // Lo que no tiene vuelta atrás pide un segundo toque en el mismo botón.
  const seguro = (b, pregunta) => {
    if (b.dataset.seguro) return true;
    const antes = b.textContent;
    b.dataset.seguro = 1; b.textContent = pregunta;
    setTimeout(() => { delete b.dataset.seguro; b.textContent = antes; }, 6000);
  };
  const mandar = ruta => fetch('/account/' + ruta, { method: 'POST' }).catch(() => ({ ok: false }));

  const estado = await fetch('/account/yo', { cache: 'no-store' }).then(r => r.json()).catch(() => null);
  if (!estado) return (await nube.cuenta()) ? caja('', 'Offline. Sync will resume automatically.') : undefined;
  if (!estado.activo) return;
  if (!estado.cuenta) {
    const vencida = await nube.cuenta();
    caja(`<p>Optional. Saves your progress and syncs it across your devices.</p><div class="fila"><a class="b2 entrar" href="/account/login?volver=${encodeURIComponent(location.pathname)}">${G}<span>Sign in with Google</span></a> ${PRIVACIDAD}</div>`,
      q === 'error' ? 'Could not sign in. Try again.' : vencida ? 'Sign in again to keep syncing.' : '');
    return;
  }
  const c = estado.cuenta;
  document.getElementById('avisoWeb')?.remove(); // con cuenta ya no está solo en este navegador
  if (!(await nube.unir(c))) {
    caja(`<p>This browser contains another account's progress. Signed in as <b>${esc(c.correo)}</b>.</p><div class="fila"><button class="bt" id="cnOtra">Use the other account</button><button class="b2" id="cnUsar">Use this account</button></div>`);
    boton('cnOtra', async () => { await mandar('salir'); location.href = '/account/login?volver=' + encodeURIComponent(location.pathname); });
    boton('cnUsar', async b => {
      if (!seguro(b, 'The other account\'s progress will be removed from this browser. Continue?')) return;
      await nube.vaciar(); await nube.unir(c); location.reload();
    });
    return;
  }
  caja(`<p><b>${esc(c.correo)}</b></p><div class="fila"><button class="b2" id="cnYa">Sync now</button><button class="b2" id="cnSalir">Sign out</button><button class="lk" id="cnBajar">Download my data</button><button class="lk mal" id="cnBorrar">Delete account</button> ${PRIVACIDAD}</div>`);
  const alDia = async () => {
    decir('Syncing…');
    try {
      const r = await nube.sincronizar();
      if (!r.cuenta) return location.reload(), false;
      decir('Sync complete.');
      // Recién entraste: que la página muestre lo que llegó.
      if (q === 'ok' && r.llegaron.size) location.reload();
      return true;
    } catch (e) {
      console.error(e);
      decir(e.status === 429 ? 'The change limit was reached. Try again later. Your progress is still saved in this browser.' : e.status === 507 ? 'The account is full. New changes are saved in this browser only.' : 'Could not sync. Your progress is still saved in this browser.');
      return false;
    }
  };
  boton('cnYa', alDia);
  boton('cnSalir', async b => {
    if (!seguro(b, 'Your progress stays in the account and is removed from this browser. Sign out?')) return;
    if (!(await alDia())) return; // sin subir todo, no se borra nada
    if (!(await mandar('salir')).ok) return decir('Offline. Try again.');
    await nube.vaciar();
    location.href = '/';
  });
  boton('cnBajar', async () => {
    if (!(await alDia())) return;
    const x = await (await fetch('/api/export')).json(),
      a = document.createElement('a');
    x.account = { email: c.correo, created: c.creada };
    a.href = URL.createObjectURL(new Blob([JSON.stringify(x, null, 1)], { type: 'application/json' }));
    a.download = 'blundertopia-cuenta.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  });
  boton('cnBorrar', async b => {
    if (!seguro(b, 'This will be permanently deleted from the server. Confirm?')) return;
    if (!(await mandar('borrar')).ok) return decir('Could not delete. Try again.');
    await nube.soltar();
    caja('', 'Account deleted. Your progress is kept in this browser only.');
  });
  alDia();
})();
