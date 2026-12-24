// El día empieza a las 5 de la mañana: lo que se juega de madrugada cuenta para el día anterior.
window.journeyDay = (() => {
  const HOUR = 5;
  // Medianoche local de la fecha a la que pertenece ese momento.
  function start(t = Date.now()) {
    const d = new Date(t);
    if (d.getHours() < HOUR) d.setDate(d.getDate() - 1);
    d.setHours(0, 0, 0, 0);
    return d;
  }
  // Fecha como AAAA-MM-DD.
  function key(t) {
    const d = start(t);
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  // Número de día corrido, para restar y comparar.
  function number(t) {
    const d = start(t);
    return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000;
  }
  return { HOUR, start, key, number };
})();
