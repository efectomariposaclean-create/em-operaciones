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
  perdido: { txt: 'No contrata', contesto: true },
  dormido: { txt: 'No es el momento', contesto: true },
  archivar: { txt: 'No encaja: descartado', contesto: true },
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
  if (d.cliente) return comRegistroCliente_(d, u, R);
  return locked_(() => {
    const c = read_('Contactos').find(x => x.id === d.id);
    if (!c) fail_('Contacto no encontrado.');
    if (d.resultado === 'perdido' && COM_MOTIVOS.indexOf(d.motivo) < 0 && !/^Otro/.test(String(d.motivo || ''))) fail_('Elige el motivo por el que no contrata.');
    if (d.resultado === 'dormido' && !dayOk_(d.proxFecha)) fail_('Pon la fecha en la que lo reactivamos.');
    const canal = CANALES.indexOf(d.canal) >= 0 ? d.canal : 'Nota';
    const extra = clean_(d.texto, 1500);
    let texto = [R.txt, extra].filter(Boolean).join('. ');
    if (d.resultado === 'no' || d.resultado === 'perdido' || d.resultado === 'archivar') { const m = clean_(d.motivo, 160); if (m) texto = R.txt + ' · motivo: ' + m + (extra ? '. ' + extra : ''); }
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
    if (d.resultado === 'no') {   // compatibilidad: «no le interesa» sin más → dormido 4 meses
      c.fase = 'Dormido';
      c.proxFecha = dayOk_(d.proxFecha) || shift_(day_(), 120);
      c.proxAccion = 'Volver a intentarlo' + (d.motivo ? ' (dijeron que no: ' + clean_(d.motivo, 120) + ')' : '');
    }
    if (d.resultado === 'perdido') { c.fase = 'Perdido'; c.proxFecha = ''; c.proxAccion = ''; c.motivo = clean_(d.motivo, 160); }
    if (d.resultado === 'dormido') { c.fase = 'Dormido'; c.proxFecha = dayOk_(d.proxFecha); c.proxAccion = clean_(d.proxAccion, 200) || 'Reactivar: volver a intentarlo'; }
    if (d.resultado === 'archivar') { c.fase = 'Archivado'; c.proxFecha = ''; c.proxAccion = ''; }
    // 3 intentos seguidos sin respuesta → dormido 3 meses
    let seguidos = 0;
    for (let i = c.notas.length - 1; i >= 0; i--) { const n = c.notas[i]; if (n.contesto === false) seguidos++; else if (n.contesto === true) break; }
    if (R.contesto === false && seguidos >= 3) { c.fase = 'Dormido'; c.proxFecha = shift_(day_(), 90); c.proxAccion = 'Reintentar: 3 intentos sin respuesta (dormido)'; }
    if (c.fase !== 'Dormido' && c.fase !== 'Perdido' && c.fase !== 'Archivado' && f0 === 'Dormido') { /* ya estaba dormido y ha contestado */ }
    if (f0 === 'Dormido' && R.contesto === true && ['hablamos', 'presupuesto'].indexOf(d.resultado) >= 0) c.fase = 'Contactado';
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


/* ================================================================== */
/* v4.17 · Una sola ficha por persona o empresa                        */
/* ================================================================== */
const COM_MOTIVOS = ['Precio', 'Ya tiene proveedor', 'No es el momento', 'No contesta', 'Otro'];
const tel9_ = t => String(t || '').replace(/\D/g, '').slice(-9);
const nomN_ = n => norm_(String(n || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\b(S\.?L\.?U?|S\.?A\.?|SOCIEDAD LIMITADA|C\.?B\.?)\b\.?/gi, ''));
/** ¿Es la misma persona o empresa? Teléfono, correo, CIF/NIF o nombre exacto (nombre solo si es empresa o tiene nombre y apellido). */
function mismaFicha_(a, b) {
  const ta = tel9_(a.telefono), tb = tel9_(b.telefono);
  if (ta.length === 9 && ta === tb) return true;
  const ea = emailsOf_(a).map(x => x.toLowerCase()), eb = emailsOf_(b).map(x => x.toLowerCase());
  if (ea.some(x => eb.indexOf(x) >= 0)) return true;
  const ca = norm_(a.cif || a.nif), cb = norm_(b.cif || b.nif);
  if (ca.length >= 8 && ca === cb) return true;
  const na = nomN_(a.nombre), nb = nomN_(b.nombre);
  const empresa = /empresa/i.test(String(a.tipo)) || /\b(S\.?L|S\.?A|SLU|COOP)\b/i.test(a.nombre || '');
  return na.length >= 6 && na === nb && (empresa || String(a.nombre || '').trim().split(/\s+/).length >= 2);
}
/** Busca la ficha existente: primero clientes, luego contactos (también archivados). */
function fichaBuscar_(o) {
  const cl = read_('Clientes').find(c => c.activo !== false && mismaFicha_(o, c));
  const ct = read_('Contactos').find(c => c.id !== o.id && mismaFicha_(o, c));
  return { cliente: cl || (ct && ct.cliente ? read_('Clientes').find(c => c.id === ct.cliente) : null) || null, contacto: ct || null };
}
/** Vuelve a Comercial con aviso y todo su historial. */
function comReactivar_(c, texto, accion, u) {
  const inactivo = ['Archivado', 'Dormido', 'Perdido'].indexOf(c.fase) >= 0;
  c.notas = (c.notas || []).concat([note_(u || null, texto, 'Nota')]);
  if (inactivo) {
    c.fase = (c.notas || []).some(n => n.contesto === true || n.resultado) ? 'Contactado' : 'Nuevo';
    c.reactivado = iso_();
    if (!u) try { pmail_(ownerMail_(), '🔁 ' + c.nombre + ' ha vuelto', 'Vuelve a Comercial', ['<b>' + esc_(c.nombre) + '</b> estaba en pausa y ha vuelto a escribir.', esc_(texto).replace(/\n/g, '<br>'), 'Su ficha vuelve a Comercial con todo su historial.']); } catch (e) {}
  }
  c.revisar = false;
  if (accion) { c.proxAccion = accion; c.proxFecha = day_(); }
  c.actualizado = iso_();
  return inactivo;
}
/** Antes de crear un contacto: si ya existe, se vincula a esa ficha (rellenando huecos) y se reactiva. */
function fichaUnica_(o) {
  const f = fichaBuscar_(o);
  const notas = o.notas || [];
  const texto = notas.length ? notas.map(n => n.texto).join('\n') : 'Ha vuelto a entrar como contacto' + (o.origen ? ' (' + o.origen + ')' : '') + '.';
  if (f.contacto && !f.contacto.cliente) {
    const c = f.contacto;
    ['contacto', 'telefono', 'email', 'vehiculo', 'ubicacion', 'cif'].forEach(k => { if (!c[k] && o[k]) c[k] = o[k]; });
    if (['Archivado', 'Dormido', 'Perdido'].indexOf(c.fase) >= 0) comReactivar_(c, texto, o.proxAccion || 'Ha vuelto: responder', null);
    else { c.notas = (c.notas || []).concat(notas.length ? notas : [note_(null, texto, 'Nota')]); if (o.proxAccion && o.proxFecha && (!c.proxFecha || o.proxFecha < c.proxFecha)) { c.proxAccion = o.proxAccion; c.proxFecha = o.proxFecha; } c.actualizado = iso_(); }
    update_('Contactos', c);
    Object.keys(o).forEach(k => delete o[k]); Object.assign(o, c, { _existia: true });
    return true;
  }
  if (f.cliente) {   // ya es cliente: la nota va a su ficha y el contacto nace enlazado (no aparece como prospecto)
    const cl = f.cliente; cl.crm = cl.crm || {};
    cl.crm.notas = (cl.crm.notas || []).concat(notas.length ? notas : [note_(null, texto, 'Nota')]);
    if (o.proxAccion) { cl.crm.proxAccion = o.proxAccion; cl.crm.proxFecha = o.proxFecha || day_(); }
    update_('Clientes', cl);
    o.cliente = cl.id; o.fase = 'Ganado'; o.proxFecha = ''; o._cliente = cl.id;
    return false;   // se guarda el contacto enlazado para no perder la referencia (solicitudes, presupuestos)
  }
  return false;
}
/** Une el historial de un contacto en la ficha del cliente (sin repetir notas). */
function fusionNotas_(cl, c) {
  cl.crm = cl.crm || {};
  const L = cl.crm.notas || [], k = n => n.at + '|' + String(n.texto || '').slice(0, 40);
  const ya = {}; L.forEach(n => ya[k(n)] = 1);
  (c.notas || []).forEach(n => { if (!ya[k(n)]) { L.push(n); ya[k(n)] = 1; } });
  L.sort((a, b) => String(a.at).localeCompare(String(b.at)));
  cl.crm.notas = L;
  ['telefono', 'email', 'contacto'].forEach(x => { if (!cl[x] && c[x]) cl[x] = c[x]; });
  if (!cl.nif && c.cif) cl.nif = c.cif;
}
/** Al dar de alta un cliente (primer servicio, factura, conversión…): el prospecto que coincida pasa a cliente con su historial. */
function clienteNuevo_(cl) {
  const L = read_('Contactos').filter(c => !c.cliente && mismaFicha_(c, cl));
  if (!L.length) return;
  L.forEach(c => {
    fusionNotas_(cl, c);
    if (c.proxAccion && c.proxFecha && ['Perdido', 'Archivado'].indexOf(c.fase) < 0 && !(cl.crm.proxFecha)) { cl.crm.proxAccion = c.proxAccion; cl.crm.proxFecha = c.proxFecha; }
    c.cliente = cl.id; c.fase = 'Ganado'; c.proxFecha = ''; c.actualizado = iso_();
    try { c.evento = calFollow_(c.evento, '', '', c.nombre, ''); } catch (e) {}
    update_('Contactos', c);
    read_('Presupuestos').filter(p => p.contacto === c.id && !p.cliente).forEach(p => { p.cliente = cl.id; update_('Presupuestos', p); });
  });
  update_('Clientes', cl);
}
/** Registro rápido sobre un cliente (seguimiento): misma pantalla, se guarda en su ficha. */
function comRegistroCliente_(d, u, R) {
  return locked_(() => {
    const cl = read_('Clientes').find(x => x.id === d.cliente);
    if (!cl) fail_('Cliente no encontrado.');
    const crm = cl.crm = cl.crm || {};
    const canal = CANALES.indexOf(d.canal) >= 0 ? d.canal : 'Nota', extra = clean_(d.texto, 1500);
    let texto = [R.txt, d.motivo && 'motivo: ' + clean_(d.motivo, 160), extra].filter(Boolean).join('. ');
    if (d.resultado === 'reunion' && d.reunion) texto += ' · ' + [dayOk_(d.reunion.fecha), clean_(d.reunion.hora, 5), clean_(d.reunion.lugar, 120)].filter(Boolean).join(' · ');
    if (!texto) fail_('Escribe la nota.');
    const n = note_(u, texto, d.resultado === 'nota' ? 'Nota' : canal); if (R.contesto === true || R.contesto === false) n.contesto = R.contesto; n.resultado = d.resultado;
    crm.notas = (crm.notas || []).concat([n]);
    if (d.proxFecha !== undefined) { crm.proxFecha = dayOk_(d.proxFecha); crm.proxAccion = clean_(d.proxAccion, 200); }
    if (d.resultado === 'reunion') { const r = d.reunion || {}, dia = dayOk_(r.fecha); if (!dia) fail_('Pon el día de la reunión.'); crm.proxFecha = dia; crm.proxAccion = 'Reunión' + (r.hora ? ' a las ' + clean_(r.hora, 5) : '') + (r.lugar ? ' · ' + clean_(r.lugar, 120) : ''); crm.reunion = calReunion_(crm.reunion, dia, clean_(r.hora, 5), clean_(r.lugar, 120), { nombre: cl.nombre, contacto: cl.contacto, telefono: cl.telefono, ubicacion: cl.direccion }); }
    if (['perdido', 'archivar', 'no'].indexOf(d.resultado) >= 0) { crm.proxFecha = ''; crm.proxAccion = ''; }
    if (d.resultado === 'dormido') { if (!dayOk_(d.proxFecha)) fail_('Pon la fecha en la que lo reactivamos.'); crm.proxAccion = clean_(d.proxAccion, 200) || 'Volver a ofrecer servicio'; }
    crm.evento = calFollow_(crm.evento, crm.proxFecha, crm.proxAccion, cl.nombre, cl.telefono);
    update_('Clientes', cl);
    return cl;
  });
}
/** Migración v4.17: el historial de los prospectos ya convertidos pasa a la ficha de su cliente. */
function comMigrate2_() {
  try {
    const cls = read_('Clientes');
    read_('Contactos').filter(c => c.cliente && (c.notas || []).length).forEach(c => {
      const cl = cls.find(x => x.id === c.cliente); if (!cl) return;
      const antes = ((cl.crm || {}).notas || []).length; fusionNotas_(cl, c);
      if (cl.crm.notas.length !== antes) update_('Clientes', cl);
    });
  } catch (e) { console.error('comMigrate2_', e); }
}


/* ================================================================== */
/* v4.18 · Carpetas antiguas, ritmo por cliente, recordatorios         */
/* manuales y documentos de siempre en el área de clientes             */
/* ================================================================== */
/** Copia los archivos de la carpeta antigua de Drive (mismo nombre) a la nueva: PDF → Contratos y documentos, imágenes → Publicidad y fotos. */
function cliMigrar_(d, u) {
  admin_(u);
  if (d.todos) {
    const t0 = Date.now(), out = { clientes: 0, copiados: 0, pendientes: 0 };
    const L = read_('Clientes').filter(c => c.activo !== false && !(c.crm && c.crm.migrado));
    for (const c of L) { if (Date.now() - t0 > 240000) { out.pendientes++; continue; } const r = cliMigrarUno_(c); out.clientes++; out.copiados += r.copiados; }
    return out;
  }
  const c = read_('Clientes').find(x => x.id === d.id); if (!c) fail_('Cliente no encontrado.');
  return cliMigrarUno_(c);
}
function cliMigrarUno_(c) {
  const nueva = locked_(() => clientFolder_(c.id)), nid = nueva.getId();
  const dest = { pdf: folderNamed_(nueva, 'Contratos y documentos'), img: folderNamed_(nueva, 'Publicidad y fotos') };
  const ya = {}; [dest.pdf, dest.img].forEach(f => { const it = f.getFiles(); while (it.hasNext()) ya[it.next().getName()] = 1; });
  const viejas = [], vistos = {};
  const add = it => { while (it.hasNext() && viejas.length < 6) { const f = it.next(); const id = f.getId(); if (id === nid || vistos[id]) continue; vistos[id] = 1; viejas.push(f); } };
  try { add(DriveApp.getFoldersByName(c.nombre)); } catch (e) {}
  try { const q = String(c.nombre).replace(/'/g, "\\'"); add(DriveApp.searchFolders("title contains '" + q + "' and trashed = false")); } catch (e) {}
  let copiados = 0, n = 0;
  const walk = (fol, depth) => {
    const it = fol.getFiles();
    while (it.hasNext() && n < 300) {
      const f = it.next(); n++;
      const mt = String(f.getMimeType()), name = f.getName();
      if (ya[name]) continue;
      const to = /^image\//.test(mt) ? dest.img : /pdf/.test(mt) ? dest.pdf : /google-apps\.(folder|shortcut)/.test(mt) ? null : dest.pdf;
      if (!to) continue;
      try { f.makeCopy(name, to); ya[name] = 1; copiados++; } catch (e) { console.error(e); }
    }
    if (depth < 2) { const sf = fol.getFolders(); while (sf.hasNext()) { const x = sf.next(); if (x.getId() !== nid) walk(x, depth + 1); } }
  };
  viejas.forEach(f => walk(f, 0));
  c.crm = c.crm || {}; c.crm.migrado = iso_(); update_('Clientes', c);
  return { copiados: copiados, carpetas: viejas.length, url: nueva.getUrl() };
}
/** Ritmo propio de cada cliente: cada cuántos días le toca el próximo servicio (0 = automático según lo que contrató). */
function cadenciaAuto_(tipo) { const t = String(tipo || ''); return /integral|complet|ozono|tapicer/i.test(t) ? 180 : /interior|manten/i.test(t) ? 75 : /exterior|lavado/i.test(t) ? 90 : 120; }
function proximoRecomendado_(cl, servs) {
  const L = (servs || read_('Servicios')).filter(s => s.cliente === cl.id && s.cerrado).sort((a, b) => String(b.cerrado).localeCompare(String(a.cerrado)));
  const ult = L[0], base = ult ? day_(ult.cerrado) : dayN_(cl.ultimo);
  if (!base) return null;
  const dias = Number((cl.crm || {}).cadencia) || cadenciaAuto_(ult && ult.tipo);
  return { fecha: shift_(base, dias), dias: dias, tipo: ult ? ult.tipo : '', auto: !Number((cl.crm || {}).cadencia) };
}
function cliCadencia_(d, u) {
  admin_(u);
  return locked_(() => {
    const cl = read_('Clientes').find(x => x.id === d.id); if (!cl) fail_('Cliente no encontrado.');
    cl.crm = cl.crm || {}; cl.crm.cadencia = Math.max(0, Math.min(730, Number(d.dias) || 0));
    update_('Clientes', cl);
    return { cadencia: cl.crm.cadencia, recomendado: proximoRecomendado_(cl) };
  });
}
/** Cada día: a los particulares que les toca, se les pone «Recordar mantenimiento» como próxima acción (sin enviar nada: lo revisa y envía el comercial). */
function tareasComercial_() {
  const hoy = day_(), servs = read_('Servicios');
  read_('Clientes').filter(c => c.activo !== false && c.tipo !== 'empresa' && !(c.crm && c.crm.proxFecha)).forEach(c => {
    const r = proximoRecomendado_(c, servs); if (!r || r.fecha > shift_(hoy, 3)) return;
    if (r.fecha < shift_(hoy, -60)) return;   // muy pasado: lo verás en Clientes › sin contacto
    c.crm = c.crm || {}; c.crm.proxAccion = 'Recordar mantenimiento' + (r.tipo ? ' (último: ' + r.tipo + ')' : ''); c.crm.proxFecha = r.fecha < hoy ? hoy : r.fecha;
    update_('Clientes', c);
  });
}
/** Área de clientes: documentos de su carpeta (contratos, certificados…) — solo PDF, ligeros y para siempre. */
function cDocsLista_(cid) {
  const key = 'cdocs:' + cid, cc = CacheService.getScriptCache().get(key);
  if (cc) return JSON.parse(cc);
  let L = [];
  try {
    const f = locked_(() => clientFolder_(cid));
    ['Contratos y documentos', 'Propuestas', 'Reuniones'].forEach(n => { const it = folderNamed_(f, n).getFiles(); while (it.hasNext() && L.length < 80) { const x = it.next(); if (/pdf/.test(String(x.getMimeType()))) L.push({ id: x.getId(), nombre: x.getName().replace(/\.pdf$/i, ''), fecha: x.getLastUpdated().toISOString().slice(0, 10), carpeta: n }); } });
  } catch (e) { console.error(e); }
  L.sort((a, b) => b.fecha.localeCompare(a.fecha));
  try { CacheService.getScriptCache().put(key, JSON.stringify(L), 600); } catch (e) {}
  return L;
}
Object.assign(PORTAL_ACTIONS, { cliMigrar: cliMigrar_, cliCadencia: cliCadencia_ });

var EM_FIN = '4.18.0';
