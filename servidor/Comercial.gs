/* ================================================================== */
/* v4.16 · Comercial más fluido: registrar en dos toques, la fase se   */
/* pone sola, reuniones al calendario, fechas siempre AAAA-MM-DD,      */
/* empresas y particulares separados y quién lleva cada contacto       */
/* ================================================================== */

/** Al migrar: todas las fechas de «próxima acción» pasan a día AAAA-MM-DD (hora de Madrid) y la columna queda como texto. */
function comMigrate_() {
  try {
    const sh = sheet_('Contactos'), cols = SCHEMA.Contactos, n = sh.getLastRow();
    if (n >= 2) {
      const k = cols.indexOf('proxFecha') + 1, r = sh.getRange(2, k, n - 1, 1);
      const vals = r.getValues().map(x => [dayN_(x[0])]);
      if (r.setNumberFormat) r.setNumberFormat('@');
      r.setValues(vals);
      bump_('Contactos');
    }
  } catch (e) { console.error('comMigrate_ contactos', e); }
  try {
    read_('Clientes').filter(c => c.crm && c.crm.proxFecha && !/^\d{4}-\d{2}-\d{2}$/.test(String(c.crm.proxFecha))).forEach(c => { c.crm.proxFecha = dayN_(c.crm.proxFecha); update_('Clientes', c); });
  } catch (e) { console.error('comMigrate_ clientes', e); }
}

const COM_RES = {
  nocontesta: { txt: 'No contestó', contesto: false },
  enviado: { txt: 'Enviado, sin respuesta todavía', contesto: false },
  hablamos: { txt: 'Hablamos', contesto: true },
  reunion: { txt: 'Quedamos para una reunión', contesto: true },
  presupuesto: { txt: 'Pide presupuesto', contesto: true },
  no: { txt: 'No le interesa por ahora', contesto: true },
  nota: { txt: '' }
};

/**
 * Registro rápido de una acción comercial. La fase se calcula sola:
 *  hablamos/pide presupuesto → En conversación · reunión → Reunión · no → Dijo que no (vuelve en 4 meses).
 * d = { id, canal, resultado, texto, proxAccion, proxFecha, reunion: { fecha, hora, lugar }, motivo }
 */
function comRegistro_(d, u) {
  admin_(u);
  const R = COM_RES[d.resultado];
  if (!R) fail_('Elige qué ha pasado.');
  return locked_(() => {
    const c = read_('Contactos').find(x => x.id === d.id);
    if (!c) fail_('Contacto no encontrado.');
    const canal = CANALES.indexOf(d.canal) >= 0 ? d.canal : 'Nota';
    const extra = clean_(d.texto, 1500);
    let texto = [R.txt, extra].filter(Boolean).join('. ');
    if (d.resultado === 'no') { const m = clean_(d.motivo, 160); if (m) texto = 'No le interesa por ahora · motivo: ' + m + (extra ? '. ' + extra : ''); }
    if (d.resultado === 'reunion' && d.reunion) texto += ' · ' + [dayOk_(d.reunion.fecha) && dayOk_(d.reunion.fecha).split('-').reverse().join('/'), clean_(d.reunion.hora, 5), clean_(d.reunion.lugar, 120)].filter(Boolean).join(' · ');
    if (!texto) fail_('Escribe la nota.');
    const nota = note_(u, texto, d.resultado === 'nota' ? 'Nota' : canal);
    if (R.contesto === true || R.contesto === false) nota.contesto = R.contesto;
    nota.resultado = d.resultado;
    c.notas = (c.notas || []).concat([nota]);
    c.revisar = false;
    if (!c.responsable) c.responsable = u.id;
    const f0 = c.fase || 'Nuevo', antes = ['Nuevo', 'Contactado'].indexOf(f0) >= 0;
    if (d.resultado === 'nocontesta' || d.resultado === 'enviado') { if (f0 === 'Nuevo') c.fase = 'Contactado'; }
    if (d.resultado === 'hablamos' || d.resultado === 'presupuesto') { if (antes || f0 === 'Perdido' || f0 === 'Archivado') c.fase = 'Contactado'; }
    if (d.resultado === 'reunion') { if (antes || f0 === 'Perdido' || f0 === 'Archivado') c.fase = 'Negociando'; }
    // próxima acción
    if (d.proxFecha !== undefined) { c.proxFecha = dayOk_(d.proxFecha); c.proxAccion = clean_(d.proxAccion, 200); }
    if (d.resultado === 'reunion') {
      const r = d.reunion || {}, dia = dayOk_(r.fecha);
      if (!dia) fail_('Pon el día de la reunión.');
      c.proxFecha = dia; c.proxAccion = 'Reunión' + (r.hora ? ' a las ' + clean_(r.hora, 5) : '') + (r.lugar ? ' · ' + clean_(r.lugar, 120) : '');
      c.reunion = calReunion_(c.reunion, dia, clean_(r.hora, 5), clean_(r.lugar, 120), c);
    }
    if (d.resultado === 'no') {
      c.fase = 'Perdido';
      c.proxFecha = dayOk_(d.proxFecha) || shift_(day_(), 120);
      c.proxAccion = 'Volver a intentarlo' + (d.motivo ? ' (dijeron que no: ' + clean_(d.motivo, 120) + ')' : '');
    }
    // 3 intentos seguidos sin respuesta → dormido 3 meses
    let seguidos = 0;
    for (let i = c.notas.length - 1; i >= 0; i--) { const n = c.notas[i]; if (n.contesto === false) seguidos++; else if (n.contesto === true) break; }
    if (R.contesto === false && seguidos >= 3) { c.proxFecha = shift_(day_(), 90); c.proxAccion = 'Reintentar: 3 intentos sin respuesta (dormido)'; }
    c.actualizado = iso_();
    c.evento = calFollow_(c.evento, c.proxFecha, c.proxAccion, c.nombre, c.telefono);
    update_('Contactos', c);
    return c;
  });
}

/** Reunión presencial: evento con hora en el calendario de Google (1 hora), o de día completo si no hay hora. */
function calReunion_(eventId, dia, hora, lugar, c) {
  const cal = cal_(); if (!cal) return eventId || '';
  try {
    let ev = eventId ? cal.getEventById(eventId) : null;
    if (ev) { try { ev.deleteEvent(); } catch (e) {} }
    const title = 'Reunión · ' + c.nombre;
    const desc = ['Creado desde EM Operaciones.', c.contacto && 'Contacto: ' + c.contacto, c.telefono && 'Teléfono: ' + c.telefono].filter(Boolean).join('\n');
    if (/^\d{1,2}:\d{2}$/.test(hora || '')) {
      const ini = Utilities.parseDate(dia + ' ' + hora, APP.zona, 'yyyy-MM-dd HH:mm'), fin = new Date(ini.getTime() + 36e5);
      ev = cal.createEvent(title, ini, fin, { description: desc, location: lugar || c.ubicacion || '' });
    } else ev = cal.createAllDayEvent(title, new Date(dia + 'T12:00:00Z'), { description: desc, location: lugar || c.ubicacion || '' });
    return ev.getId();
  } catch (e) { console.error(e); return eventId || ''; }
}

Object.assign(PORTAL_ACTIONS, { comRegistro: comRegistro_ });

var EM_FIN = '4.16.0';
