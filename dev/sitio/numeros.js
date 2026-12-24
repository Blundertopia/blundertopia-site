// La página con el conteo de uso: /account/numeros?k=<llave>. Acá está solo la huella de la llave; el enlace lo tiene Mau.
// Para cambiarla: elegir otra al azar y poner su SHA-256 en base64url.
export const LLAVE_NUMEROS = 'GxlpJabXzrcDM6oyxrB_AywSi2LeMPJjxnX_ay7zwWA';
export const CONTEOS = [['empezo', 'Empezaron a usarlo', 'Empezaron'], ['importo', 'Trajeron partidas', 'Partidas'], ['ejercicio', 'Terminaron un ejercicio', 'Ejercicio'], ['volvio', 'Volvieron otro día', 'Volvieron']];

export function numeros(filas) {
  const total = {}, semanas = new Map();
  for (const { dia, que, n } of filas) {
    const d = new Date(dia + 'T00:00Z');
    d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7)); // el lunes
    const k = d.toISOString().slice(0, 10), s = semanas.get(k) || semanas.set(k, {}).get(k);
    s[que] = (s[que] || 0) + n;
    total[que] = (total[que] || 0) + n;
  }
  const fecha = k => k.split('-').reverse().join('/'), base = total.empezo || 0;
  const html = `<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Números · Blundertopia</title>
<link rel="stylesheet" href="/local/fonts/plex.css"><style>
:root{color-scheme:dark}body{margin:0;background:#141815;color:#e6dfd0;font:16px/1.5 'IBM Plex Sans',system-ui,sans-serif}main{max-width:820px;margin:auto;padding:28px 16px 60px}
h1{font-size:28px;margin:0 0 4px}p,small{color:#aaaa9e}dl{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:12px;margin:20px 0}
dl div{background:#1d221d;border:1px solid #39413a;border-radius:6px;padding:14px 16px}dt{color:#c9c4b6}dd{margin:0;font-size:34px}dd small{font-size:15px}
.t{overflow-x:auto}table{border-collapse:collapse;width:100%}th,td{padding:9px 5px;border-top:1px solid #39413a;text-align:right;font-weight:400;white-space:nowrap}th{color:#aaaa9e;font-size:14px}tr>:first-child{text-align:left}
@media(max-width:430px){table{font-size:14px}th{font-size:12px}th,td{padding:9px 2px}}</style><main><h1>Uso del sitio</h1><p>${filas.length ? 'Desde el ' + fecha(filas[0].dia) + '.' : 'Todavía no hay datos.'}</p>
<dl>${CONTEOS.map(([q, t]) => `<div><dt>${t}</dt><dd>${total[q] || 0}${q !== 'empezo' && base ? ` <small>${Math.round((100 * (total[q] || 0)) / base)} %</small>` : ''}</dd></div>`).join('')}</dl>
<div class="t"><table><tr><th>Semana</th>${CONTEOS.map(c => `<th>${c[2]}</th>`).join('')}</tr>
${[...semanas].reverse().map(([k, s]) => `<tr><td>${fecha(k).replace('/20', '/')}</td>${CONTEOS.map(([q]) => `<td>${s[q] || 0}</td>`).join('')}</tr>`).join('')}</table></div>
<p>Cada navegador suma una sola vez en cada columna, en la semana en que lo hizo. Quien usa el celular y la computadora cuenta como dos. No entran quienes ya usaban el sitio antes de este conteo ni quienes piden no ser rastreados.</p></main></html>`;
  return new Response(html, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex', 'Referrer-Policy': 'no-referrer', 'Content-Security-Policy': "default-src 'none'; style-src 'self' 'unsafe-inline'; font-src 'self' data:" } });
}
